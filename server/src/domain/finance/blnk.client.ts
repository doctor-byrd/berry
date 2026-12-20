import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { BlnkInit } from '@blnkfinance/blnk-typescript';
import { environment } from '../../common/environment';
import { BffException } from '../../bff';
import { DefaultSettlementAsset } from '@project/domain-finance';

export interface BlnkBalanceSnapshot {
  accountId: string;
  balanceMinor: bigint;
  inflightDebitMinor: bigint;
  inflightCreditMinor: bigint;
  availableMinor: bigint;
}

/**
 * Safely parses a Blnk minor-unit balance value (string, number, or bigint)
 * into a bigint without losing precision above Number.MAX_SAFE_INTEGER.
 */
function parseMinorBigInt(raw: unknown): bigint {
  if (typeof raw === 'bigint') return raw;
  if (raw === null || raw === undefined) return 0n;

  const str = String(raw).trim();
  if (!str) return 0n;

  // Strip any trailing decimal portion (e.g., "15000000.00" -> "15000000")
  const [integerPart] = str.split('.');
  return integerPart ? BigInt(integerPart) : 0n;
}

@Injectable()
export class BlnkClient implements OnModuleInit {
  private readonly logger = new Logger(BlnkClient.name);
  private readonly blnk: ReturnType<typeof BlnkInit>;
  private ledgerId: string | null = null;

  private readonly ledgerName = DefaultSettlementAsset.ledgerName;
  private readonly defaultCurrency = DefaultSettlementAsset.currency;
  private readonly defaultPrecision = DefaultSettlementAsset.precision;

  constructor() {
    this.blnk = BlnkInit(environment.BLNK_API_KEY, {
      baseUrl: environment.BLNK_URL,
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.ensurePlatformLedger();
    } catch (error) {
      this.logger.warn(
        `Blnk ledger bootstrap deferred (Blnk may still be starting): ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
  }

  /**
   * Idempotently ensures the platform's primary General Ledger exists in Blnk.
   */
  async ensurePlatformLedger(): Promise<string> {
    if (this.ledgerId) return this.ledgerId;

    const { Ledgers } = this.blnk;
    const listRes = await Ledgers.list();
    const existing = listRes.data?.find((l) => l.name === this.ledgerName);

    if (existing?.ledger_id) {
      this.ledgerId = existing.ledger_id;
      return this.ledgerId;
    }

    const created = await Ledgers.create({
      name: this.ledgerName,
    });

    if (!created.data?.ledger_id) {
      throw new Error('Blnk Ledgers.create did not return a ledger_id');
    }

    this.ledgerId = created.data.ledger_id;
    this.logger.log(`Created Blnk General Ledger [${this.ledgerId}]`);
    return this.ledgerId;
  }

  /**
   * Creates a user or merchant balance account inside the platform ledger.
   */
  async createWalletBalance(params: {
    ownerId: string;
    ownerType: string;
    currency?: string;
  }): Promise<string> {
    const ledgerId = await this.ensurePlatformLedger();
    const { LedgerBalances } = this.blnk;

    const res = await LedgerBalances.create({
      ledger_id: ledgerId,
      currency: params.currency ?? this.defaultCurrency,
      meta_data: {
        owner_id: params.ownerId,
        owner_type: params.ownerType,
      },
    });

    if (!res.data?.balance_id) {
      throw new BffException(
        'BLNK_ACCOUNT_CREATE_FAILED',
        'Failed to provision ledger balance account',
        502,
      );
    }

    return res.data.balance_id;
  }

  async getBalance(blnkAccountId: string): Promise<BlnkBalanceSnapshot> {
    const { LedgerBalances } = this.blnk;
    const res = await LedgerBalances.get(blnkAccountId);
    const data = res.data;

    if (!data) {
      throw new BffException(
        'BLNK_BALANCE_NOT_FOUND',
        `Ledger balance ${blnkAccountId} not found`,
        404,
      );
    }

    const balanceMinor = parseMinorBigInt(data.balance);
    const inflightDebitMinor = parseMinorBigInt(data.inflight_debit_balance);
    const inflightCreditMinor = parseMinorBigInt(data.inflight_credit_balance);
    const availableMinor =
      balanceMinor > inflightDebitMinor
        ? balanceMinor - inflightDebitMinor
        : 0n;

    return {
      accountId: blnkAccountId,
      balanceMinor,
      inflightDebitMinor,
      inflightCreditMinor,
      availableMinor,
    };
  }

  /**
   * Executes an immediate or inflight (escrow hold) double-entry posting in Blnk.
   * Source & destination support Blnk internal accounts (`@World`, `@Fees`) or balance IDs.
   */
  async recordTransaction(params: {
    source: string;
    destination: string;
    amountMinor: bigint;
    currency?: string;
    reference: string;
    description: string;
    inflight?: boolean;
    metaData?: Record<string, unknown>;
  }): Promise<string> {
    if (params.amountMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new BffException(
        'AMOUNT_OVERFLOW',
        'Transaction minor amount exceeds MAX_SAFE_INTEGER',
        400,
      );
    }

    const { Transactions } = this.blnk;

    const res = await Transactions.create({
      precise_amount: Number(params.amountMinor),
      precision: this.defaultPrecision,
      currency: params.currency ?? this.defaultCurrency,
      reference: params.reference,
      source: params.source,
      destination: params.destination,
      description: params.description,
      inflight: params.inflight ?? false,
      allow_overdraft: params.source.startsWith('@'),
      meta_data: params.metaData,
    });

    if (!res.data?.transaction_id) {
      throw new BffException(
        'LEDGER_POSTING_FAILED',
        res.message || 'Blnk transaction posting failed',
        400,
      );
    }

    return res.data.transaction_id;
  }

  /**
   * Commits or voids a previously created inflight (escrow) transaction.
   */
  async updateInflightTransaction(
    blnkTxnId: string,
    status: 'commit' | 'void',
  ): Promise<void> {
    const { Transactions } = this.blnk;
    await Transactions.updateStatus(blnkTxnId, { status });
  }
}

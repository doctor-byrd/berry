import { DataSource } from 'typeorm';
import axios, { AxiosInstance } from 'axios';
import * as jwt from 'jsonwebtoken';
import { createHmac, randomUUID } from 'crypto';
import { BlnkInit } from '@blnkfinance/blnk-typescript';
import {
  AccountStatus,
  AssetMetadata,
  AuthSession,
  CommCallSession,
  CommIdentity,
  CommerceDispute,
  CommerceIdentity,
  CommerceOrder,
  CommercePayout,
  CommRoom,
  CommRoomMember,
  CommSticker,
  CommStickerPack,
  CommUserStickerPack,
  EventOutbox,
  EventsProcessed,
  FinanceChainAccount,
  FinanceDeposit,
  FinanceLedgerRef,
  FinancePaymentIntent,
  FinanceReconciliationRun,
  FinanceTransfer,
  FinanceWallet,
  FinanceWalletStatus,
  FinanceWithdrawal,
  MiniApp,
  MiniAppGrant,
  MiniAppVersion,
  NestJwtClaims,
  Seller,
  SocialAccount,
  SocialPostMeta,
  SystemConfig,
  User,
  UserExternalAccount,
  UserProvisioning,
  UserRoles,
  WalletOwnerType,
  WebhookInbox,
} from '@project/shared-types';
import { DefaultSettlementAsset } from '@project/domain-finance';
import { MiniAppScope } from '@project/miniapp-sdk';

export interface E2ETestContext {
  http: AxiosInstance;
  dataSource: DataSource;
  createTestUser: (opts?: {
    email?: string;
    displayName?: string;
    role?: UserRoles;
    kycTier?: number;
    initialBalanceMinor?: bigint;
  }) => Promise<{
    user: User;
    wallet: FinanceWallet;
    accessToken: string;
    sessionId: string;
  }>;
  mintMiniAppToken: (params: {
    userId: string;
    appId: string;
    scopes: MiniAppScope[];
    role?: UserRoles;
    kycTier?: number;
  }) => string;
  signInternalServiceHeaders: (params: {
    method: string;
    path: string;
    body?: unknown;
    serviceId?: string;
    timestampSec?: number;
  }) => Record<string, string>;
  close: () => Promise<void>;
}

export async function createE2ETestContext(): Promise<E2ETestContext> {
  const databaseUrl =
    process.env.DATABASE_URL ??
    'postgresql://postgres:dev_password@127.0.0.1:5432/dev_db';
  const jwtSecret = process.env.JWT_SECRET ?? 'FOO_BAR';
  const blnkUrl = process.env.BLNK_URL ?? 'http://localhost:5001';
  const blnkApiKey =
    process.env.BLNK_API_KEY ?? 'dev_ledger_secure_secret_change_me';

  const dataSource = new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [
      User,
      UserExternalAccount,
      UserProvisioning,
      AuthSession,
      WebhookInbox,
      AssetMetadata,
      SystemConfig,
      EventOutbox,
      EventsProcessed,
      FinanceWallet,
      FinanceLedgerRef,
      FinancePaymentIntent,
      FinanceTransfer,
      FinanceChainAccount,
      FinanceDeposit,
      FinanceWithdrawal,
      FinanceReconciliationRun,
      Seller,
      CommerceIdentity,
      CommerceOrder,
      CommercePayout,
      CommerceDispute,
      SocialAccount,
      SocialPostMeta,
      CommIdentity,
      CommRoom,
      CommRoomMember,
      CommCallSession,
      CommStickerPack,
      CommSticker,
      CommUserStickerPack,
      MiniApp,
      MiniAppVersion,
      MiniAppGrant,
    ],
    synchronize: false,
  });

  await dataSource.initialize();

  const blnkSdk = BlnkInit(blnkApiKey, { baseUrl: blnkUrl });

  // Ensure main ledger exists in Blnk
  let ledgerId = '';
  const existingLedgers = await blnkSdk.Ledgers.list();
  const matched = existingLedgers.data?.find(
    (l) => l.name === DefaultSettlementAsset.ledgerName,
  );
  if (matched?.ledger_id) {
    ledgerId = matched.ledger_id;
  } else {
    const created = await blnkSdk.Ledgers.create({
      name: DefaultSettlementAsset.ledgerName,
    });
    ledgerId = created.data?.ledger_id ?? '';
  }

  const baseURL = axios.defaults.baseURL ?? 'http://localhost:3000';
  const http = axios.create({
    baseURL,
    validateStatus: () => true,
  });

  async function createTestUser(opts?: {
    email?: string;
    displayName?: string;
    role?: UserRoles;
    kycTier?: number;
    initialBalanceMinor?: bigint;
  }) {
    const id = randomUUID();
    const userRepo = dataSource.getRepository(User);
    const walletRepo = dataSource.getRepository(FinanceWallet);

    const user = await userRepo.save(
      userRepo.create({
        id,
        authentikSub: `e2e_sub_${id}`,
        email: opts?.email ?? `e2e_${id.slice(0, 8)}@test.berry.app`,
        displayName: opts?.displayName ?? `E2E User ${id.slice(0, 6)}`,
        role: opts?.role ?? UserRoles.USER,
        kycTier: opts?.kycTier ?? 1,
        status: AccountStatus.ACTIVE,
      }),
    );

    const balanceRes = await blnkSdk.LedgerBalances.create({
      ledger_id: ledgerId,
      currency: DefaultSettlementAsset.currency,
      meta_data: {
        owner_id: user.id,
        owner_type: 'user',
      },
    });
    const blnkAccountId = balanceRes.data?.balance_id;
    if (!blnkAccountId) {
      throw new Error(`Failed to provision Blnk balance for E2E user ${id}`);
    }

    if (opts?.initialBalanceMinor && opts.initialBalanceMinor > BigInt(0)) {
      const txRes = await blnkSdk.Transactions.create({
        amount: Number(opts.initialBalanceMinor),
        precision: DefaultSettlementAsset.precision,
        currency: DefaultSettlementAsset.currency,
        reference: `e2e_seed_${id}_${Date.now()}`,
        source: '@World',
        destination: blnkAccountId,
        description: 'E2E initial wallet funding',
        allow_overdraft: true,
      });

      if (txRes.status && txRes.status >= 400) {
        throw new Error(
          `Blnk seed transaction failed (${txRes.status}): ${JSON.stringify(txRes)}`,
        );
      }

      // Poll Blnk balance (returned in minor units) until committed
      const deadline = Date.now() + 5_000;
      while (Date.now() < deadline) {
        const snap = await blnkSdk.LedgerBalances.get(blnkAccountId);
        const bal = BigInt(String(snap.data?.balance ?? '0').split('.')[0]);
        if (bal >= opts.initialBalanceMinor) {
          break;
        }
        await new Promise((r) => setTimeout(r, 50));
      }
    }

    const wallet = await walletRepo.save(
      walletRepo.create({
        ownerType: WalletOwnerType.USER,
        ownerId: user.id,
        currency: DefaultSettlementAsset.currency,
        blnkAccountId,
        status: FinanceWalletStatus.ACTIVE,
      }),
    );

    if (opts?.initialBalanceMinor && opts.initialBalanceMinor > BigInt(0)) {
      const seedPath = '/v1/finance/internal/ramp-settlement';
      const seedOrderId = `e2e_seed_${randomUUID()}`;
      const seedBody = {
        rampOrderId: seedOrderId,
        userId: user.id,
        direction: 'credit_user',
        netAmountMinor: opts.initialBalanceMinor.toString(),
        feeMinor: '0',
        currency: DefaultSettlementAsset.currency,
        providerRef: `e2e_provider_${seedOrderId}`,
      };
      const seedRes = await http.post(seedPath, seedBody, {
        headers: {
          ...signInternalServiceHeaders({
            method: 'POST',
            path: seedPath,
            body: seedBody,
          }),
          'Idempotency-Key': `e2e:seed:${seedOrderId}`,
        },
      });
      if (seedRes.status !== 200) {
        throw new Error(
          `Failed to seed E2E balance (${seedRes.status}): ${JSON.stringify(seedRes.data)}`,
        );
      }
    }

    const sessionId = randomUUID();
    const claims: NestJwtClaims = {
      sub: user.id,
      sid: sessionId,
      role: user.role,
      kycTier: user.kycTier,
      scopes: ['*'],
    };

    const accessToken = jwt.sign(claims, jwtSecret, {
      expiresIn: '15m',
    });
    return { user, wallet, accessToken, sessionId };
  }

  function mintMiniAppToken(params: {
    userId: string;
    appId: string;
    scopes: MiniAppScope[];
    role?: UserRoles;
    kycTier?: number;
  }): string {
    const claims: NestJwtClaims = {
      sub: params.userId,
      sid: randomUUID(),
      app_id: params.appId,
      role: params.role ?? UserRoles.USER,
      kycTier: params.kycTier ?? 1,
      scopes: params.scopes,
    };
    return jwt.sign(claims, jwtSecret, {
      audience: 'miniapp',
      expiresIn: '15m',
    });
  }

  function signInternalServiceHeaders(params: {
    method: string;
    path: string;
    body?: unknown;
    serviceId?: string;
    timestampSec?: number;
  }): Record<string, string> {
    const serviceId = params.serviceId ?? 'ramp-service';
    const timestamp = String(
      params.timestampSec ?? Math.floor(Date.now() / 1000),
    );
    const bodyPayload =
      typeof params.body === 'string'
        ? params.body
        : JSON.stringify(params.body ?? {});
    const canonical = `${serviceId}:${timestamp}:${params.method.toUpperCase()}:${params.path}:${bodyPayload}`;

    const derivedKey = createHmac('sha256', jwtSecret)
      .update(`internal-service:${serviceId}`)
      .digest();

    const signature = createHmac('sha256', derivedKey)
      .update(canonical)
      .digest('hex');

    return {
      'x-service-id': serviceId,
      'x-service-timestamp': timestamp,
      'x-service-signature': signature,
    };
  }

  return {
    http,
    dataSource,
    createTestUser,
    mintMiniAppToken,
    signInternalServiceHeaders,
    close: async () => {
      if (dataSource.isInitialized) {
        await dataSource.destroy();
      }
    },
  };
}

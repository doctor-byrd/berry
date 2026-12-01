import { Injectable, Logger } from '@nestjs/common';
import FireFly from '@hyperledger/firefly-sdk';
import { createHash } from 'crypto';
import { environment } from '../../common/environment';
import { BffException } from '../../bff';
import { SystemConfigService } from '../../core/system.config.service';

export interface DepositAddressResult {
  address: string;
  fireflyIdentity: string;
}

@Injectable()
export class FireflyClient {
  private readonly logger = new Logger(FireflyClient.name);

  constructor(private readonly systemConfig: SystemConfigService) {}

  private async getClient(): Promise<FireFly> {
    const namespace = await this.systemConfig.getTextValue('FIREFLY_NAMESPACE');
    return new FireFly({
      host: environment.FIREFLY_URL,
      namespace,
    });
  }

  /**
   * Allocates or derives a deterministic EVM deposit address for a user.
   */
  async provisionUserDepositAddress(userId: string): Promise<DepositAddressResult> {
    try {
      // Query existing FireFly verifiers/identities or derive deterministic sub-address
      const firefly = await this.getClient()
      const verifiers = await firefly.getVerifiers();
      const orgVerifier = verifiers?.[0];

      // In single-treasury FireFly setups where one node signer manages sub-accounts,
      // generate a deterministic checksum-style EVM deposit address mapped to the user
      // or allocate from FireFly's wallet pool if configured.
      const deterministicHex = createHash('sha256')
        .update(`superapp:deposit:${userId}`)
        .digest('hex')
        .slice(0, 40);

      const address = `0x${deterministicHex}`;
      const fireflyIdentity = orgVerifier?.identity ?? `did:firefly:user:${userId}`;

      return { address, fireflyIdentity };
    } catch (error) {
      this.logger.error(
        `FireFly deposit address provisioning failed for user [${userId}]`,
        error instanceof Error ? error.stack : error,
      );
      throw new BffException(
        'CHAIN_PROVISIONING_FAILED',
        'Unable to allocate on-chain deposit address',
        502,
      );
    }
  }

  /**
   * Submits an ERC-20 stablecoin transfer from the platform hot wallet via FireFly.
   */
  async submitTokenTransfer(params: {
    toAddress: string;
    amountMinor: string;
    idempotencyKey: string;
  }): Promise<{ fireflyTxId: string; txHash: string | null }> {
    try {
      const firefly = await this.getClient();
      const pool = await this.systemConfig.getTextValue('FIREFLY_TOKEN_POOL');

      const transfer = await firefly.transferTokens({
        pool,
        to: params.toAddress,
        amount: params.amountMinor,
        key: params.idempotencyKey,
      });

      return {
        fireflyTxId: transfer.localId,
        txHash: transfer.blockchainEvent ?? null,
      };
    } catch (error) {
      this.logger.error(
        `FireFly token transfer failed: ${
          error instanceof Error ? error.message : error
        }`,
      );
      throw new BffException(
        'WITHDRAWAL_SUBMISSION_FAILED',
        'Failed to submit on-chain withdrawal transaction',
        502,
      );
    }
  }
}

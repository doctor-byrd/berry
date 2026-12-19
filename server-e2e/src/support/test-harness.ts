import { DataSource } from 'typeorm';
import axios, { AxiosInstance } from 'axios';
import * as jwt from 'jsonwebtoken';
import { createHmac, randomUUID } from 'crypto';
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
import { BlnkClient } from '../../../server/src/domain/finance/blnk.client';
import { environment } from '../../../server/src/common/environment';
import {
  DatabaseOptions,
  InternalServiceGuardDefaultOptions,
  JWT_EXPIRY_OPTIONS,
} from '../../../server/src/common/general';

export interface E2ETestContext {
  http: AxiosInstance;
  dataSource: DataSource;
  blnk: BlnkClient;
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
  const dataSource = new DataSource({
    type: DatabaseOptions.DATABASE_TYPE,
    url: environment.DATABASE_URL,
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

  const blnk = new BlnkClient();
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

    const blnkAccountId = await blnk.createWalletBalance({
      ownerId: user.id,
      ownerType: 'user',
      currency: DefaultSettlementAsset.currency,
    });

    if (opts?.initialBalanceMinor && opts.initialBalanceMinor > BigInt(0)) {
      await blnk.recordTransaction({
        source: '@World',
        destination: blnkAccountId,
        amountMinor: opts.initialBalanceMinor,
        currency: DefaultSettlementAsset.currency,
        reference: `e2e_seed_${id}_${Date.now()}`,
        description: 'E2E initial wallet funding',
      });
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

    const sessionId = randomUUID();
    const claims: NestJwtClaims = {
      sub: user.id,
      sid: sessionId,
      role: user.role,
      kycTier: user.kycTier,
      scopes: ['*'],
    };

    const accessToken = jwt.sign(claims, environment.JWT_SECRET, {
      expiresIn: JWT_EXPIRY_OPTIONS.FIFTEEN_MINUTES,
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
    return jwt.sign(claims, environment.JWT_SECRET, {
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
    const serviceId =
      params.serviceId ?? InternalServiceGuardDefaultOptions.DEFAULT_SERVICE_ID;
    const timestamp = String(
      params.timestampSec ?? Math.floor(Date.now() / 1000),
    );
    const bodyPayload =
      typeof params.body === 'string'
        ? params.body
        : JSON.stringify(params.body ?? {});
    const canonical = `${serviceId}:${timestamp}:${params.method.toUpperCase()}:${params.path}:${bodyPayload}`;

    const derivedKey = createHmac('sha256', environment.JWT_SECRET)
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
    blnk,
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

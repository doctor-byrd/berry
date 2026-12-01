# Berry

A modular, event-driven SuperApp monorepo built with **NestJS**, **TypeORM**, **NATS JetStream**, **BullMQ**, **FalkorDB**, **Valkey**, **MinIO**, and **Expo (React Native)**, unified by a strict, framework-free TypeScript SDK (`@project/platform-sdk`).

---

## 1. High-Level Architecture

Berry acts as a **Backend-for-Frontend (BFF) and domain orchestrator** that unifies six specialized capabilities behind a single authenticated REST/WebSocket API (`/api/v1/*`) while keeping all third-party engine details completely hidden from mobile and web clients.

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        Expo Mobile App / Web Clients                       │
│                    (Consumes ONLY @project/platform-sdk)                   │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ HTTPS + JWT + Idempotency-Key + WS
┌─────────────────────────────────────▼──────────────────────────────────────┐
│                         NestJS BFF (`server/src`)                          │
│  ┌──────────┐ ┌─────────┐ ┌──────────┐ ┌────────┐ ┌──────────┐ ┌─────────┐ │
│  │ Identity │ │ Finance │ │ Commerce │ │ Social │ │   Comm   │ │MiniApps │ │
│  └────┬─────┘ └────┬────┘ └────┬─────┘ └───┬────┘ └────┬─────┘ └────┬────┘ │
│       └────────────┴───────────┴───────────┴───────────┴────────────┘      │
│             CoreModule (PostgreSQL + Outbox Poller + BullMQ + Valkey)      │
└───┬──────────┬──────────┬──────────┬──────────┬──────────┬──────────┬──────┘
    │          │          │          │          │          │          │
    ▼          ▼          ▼          ▼          ▼          ▼          ▼
Authentik  Blnk/FireFly Vendure  GoToSocial  ejabberd   LiveKit    MinIO +
 (OIDC)    (Ledger/EVM) (Shop)   (ActivityPub)(XMPP)    (WebRTC)   FalkorDB
```

### Core Architectural Principles
1. **Strict SDK Boundary:** Mobile clients never communicate directly with Authentik, Blnk, FireFly III, Vendure, GoToSocial, or ejabberd admin APIs. Everything flows through `@project/platform-sdk`.
2. **Transactional Outbox + NATS JetStream:** Domain state mutations and outbox events are written in the **same PostgreSQL transaction**. `OutboxPollerService` relays unpublished rows to NATS JetStream streams (`IDENTITY`, `PROVISIONING`, `FINANCE`, `COMMERCE`, `SOCIAL`, `COMMUNICATIONS`, `MINIAPP`, `DLQ`) with durable consumer groups and consumer-side deduplication.
3. **Zero-Trust Provisioning Saga:** When a user registers via Authentik, `ProvisioningCoordinatorService` tracks 6 downstream provisioning steps (`AUTHENTIK`, `BLNK`, `FIREFLY`, `GOTOSOCIAL`, `EJABBERD`, `LIVEKIT`) in `user_provisioning` until every subsystem reaches `SUCCEEDED`.
4. **Financial Precision & Idempotency:** All monetary amounts are represented as **integer minor-unit strings** (`BigInt` on the server, e.g., `"1500000"` = `1.500000 USDC`). State-mutating financial and checkout endpoints enforce `Idempotency-Key` headers backed by Valkey + PostgreSQL.

---

## 2. Monorepo Structure

```text
.
├── server/                         # NestJS BFF & background workers
│   └── src/
│       ├── bff/                    # Envelope interceptor, SdkError filter, @Idempotent, @Roles, Socket.IO gateway
│       ├── common/                 # Environment config & BffException helpers
│       ├── core/                   # OutboxPollerService, EventBusService (NATS), GraphService (FalkorDB), EncryptionService
│       ├── storage/                # S3/MinIO presigned upload/download & buffer retrieval
│       └── domain/
│           ├── identity/           # OIDC PKCE, JWT/refresh rotation, Authentik webhooks, provisioning saga
│           ├── finance/            # Blnk ledger, FireFly III custody, P2P, QR intents, KYC limits, reconciliation
│           ├── commerce/           # Vendure Admin/Shop (@urql/core), multi-vendor cart, escrow checkout, D+1 payouts
│           ├── social/             # GoToSocial REST adapter, shoppable posts, FalkorDB graph, Valkey trending tags
│           ├── communications/     # ejabberd XMPP, LiveKit calls, cross-domain receipt card projectors
│           └── miniapps/           # MinIO zip hosting, fflate security scanner, Ed25519 signer, @RequireScopes guard
├── libs/
│   ├── shared-types/               # TypeORM entities, domain enums, BullMQ action constants
│   ├── sdk-core/                   # HttpClient, single-flight 401 refresh queue, Zod envelope parsing, SdkError
│   ├── domain/
│   │   ├── identity/               # @project/domain-identity (IdentityContract, IdentityClient, DTOs)
│   │   ├── finance/                # @project/domain-finance (FinanceContract, FinanceClient, DTOs)
│   │   ├── commerce/               # @project/domain-commerce (CommerceContract, CommerceClient, DTOs)
│   │   ├── social/                 # @project/domain-social (SocialContract, SocialClient, DTOs)
│   │   └── communications/         # @project/domain-communications (CommunicationsContract, CommunicationsClient, DTOs)
│   ├── miniapp-sdk/                # @project/miniapp-sdk (MiniAppsContract, MiniAppsClient, Portals bridge protocol)
│   └── platform-sdk/               # @project/platform-sdk (Unified createPlatformClient entrypoint + barrel exports)
└── secrets/                        # Local Ed25519 signing key (gitignored)
```

---

## 3. Domain Capabilities & Endpoints (`/api/v1/*`)

| Domain | Prefix | Key Capabilities | Background Workers & Event Consumers |
| :--- | :--- | :--- | :--- |
| **Identity** | `/v1/identity` | Authentik PKCE auth URL & code exchange, JWT + refresh token rotation, user profile, soft-delete & reactivation, HMAC webhook receiver. | `cg-identity-provisioning`, `cg-identity-graph-user` |
| **Finance** | `/v1/finance` | Wallet balance & ledger transactions, P2P transfers, QR payment intents (create, inspect, capture, cancel), on-chain deposits & withdrawals, KYC velocity limits. | `cg-finance-provisioner`, `EXPIRE_PAYMENT_INTENT` (every 5m), `RECONCILE_LEDGER` (hourly Blnk ↔ Besu check) |
| **Commerce** | `/v1/commerce` | Seller onboarding (isolated Vendure Channels), product catalog with Valkey cache, seller-grouped unified multi-vendor cart, Finance escrow checkout (`checkoutGroupId`), returns/disputes, fulfilment. | `PROVISION_SELLER_CHANNEL`, `RELEASE_SELLER_PAYOUT` (D+1 release every 15m) |
| **Social** | `/v1/social` | Profiles, follow/unfollow/block, Home/Explore/User/Hashtag feeds, threads, likes/reposts/bookmarks, shoppable posts (`taggedProduct`), FalkorDB friend-of-friend suggestions, Valkey trending tags. | `cg-social-provisioner`, `cg-social-graph-follows`, `cg-social-graph-posts` |
| **Communications** | `/v1/comm` | XMPP WebSocket credentials (`@xmpp/client`), 1:1 DMs, group rooms, order-linked buyer/seller threads, LiveKit audio/video call tokens. | `cg-comm-provisioner`, `cg-comm-finance-receipts`, `cg-comm-order-placed`, `cg-comm-order-shipped`, `cg-comm-dispute-opened` |
| **Mini Apps** | `/v1/miniapps` | App store catalog, granular user consent grants, Ed25519-signed bundle launches, short-lived `aud: "miniapp"` sandbox JWTs, developer portal version submission. | `VALIDATE_BUNDLE` (`fflate` zip inspection + static JS/HTML security scan + Ed25519 signing) |

---

## 4. Using `@project/platform-sdk`

`@project/platform-sdk` is framework-free (zero Node.js or NestJS dependencies) and runs cleanly in **React Native (Hermes)**, **Expo**, and **Web**.

### Initialization (Expo / React Native Example)

```typescript
import * as SecureStore from 'expo-secure-store';
import { createPlatformClient, AuthTokens } from '@project/platform-sdk';

const TOKEN_KEY = 'berry.auth.tokens';

export const platform = createPlatformClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api',
  tokenStorage: {
    async getTokens(): Promise<AuthTokens | null> {
      const raw = await SecureStore.getItemAsync(TOKEN_KEY);
      return raw ? (JSON.parse(raw) as AuthTokens) : null;
    },
    async setTokens(tokens: AuthTokens): Promise<void> {
      await SecureStore.setItemAsync(TOKEN_KEY, JSON.stringify(tokens));
    },
    async clearTokens(): Promise<void> {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    },
  },
  onSessionExpired: async () => {
    // Navigate user back to Login screen
  },
});
```

### Automatic Behaviors Built into `HttpClient`
* **Envelope Unwrapping & Zod Validation:** Every response `{ ok: true, data, meta }` is unwrapped and validated against its Zod schema at runtime.
* **Single-Flight 401 Refresh:** If multiple concurrent requests receive `401 Unauthorized`, `HttpClient` pauses all in-flight callers, executes `POST /v1/identity/auth/refresh` once, saves the rotated tokens, and replays all queued requests.
* **Normalized `SdkError`:** Any API or network failure throws an `SdkError` with `code`, `message`, `status`, and `requestId`.

### Domain Usage Examples

#### Identity & Provisioning Gate
```typescript
const me = await platform.identity.getMe();
if (me.status === 'provisioning') {
  const status = await platform.identity.getProvisioningStatus();
  // Poll until status.ready === true
}
```

#### Finance (Wallet, QR Intent & P2P Transfer)
```typescript
const wallet = await platform.finance.getWallet(); // { balanceMinor: "25000000", currency: "USDC", ... }

// Send 5.00 USDC P2P (automatically injects Idempotency-Key)
const transfer = await platform.finance.createTransfer({
  payeeUserId: recipientId,
  currency: 'USDC',
  amount: '5000000',
  memo: 'Coffee split',
});
```

#### Commerce (Multi-Vendor Cart & Escrow Checkout)
```typescript
// Add items from two different sellers into one unified cart
await platform.commerce.addCartItem({
  sellerId: sellerAId,
  productVariantId: '101',
  quantity: 1,
});
const cart = await platform.commerce.addCartItem({
  sellerId: sellerBId,
  productVariantId: '205',
  quantity: 2,
});

// Single checkout splits payment into per-seller Finance escrow intents + Vendure orders
const receipt = await platform.commerce.checkout({
shippingAddress: {
fullName: 'Jane Doe',
streetLine1: '123 Main St',
city: 'Austin',
postalCode: '78701',
countryCode: 'US',
},
});
```

#### Social (Feed & Shoppable Post)
```typescript
const feed = await platform.social.getFeed({ feed: 'home', limit: 20 });

await platform.social.createPost({
  content: 'Loving this handcrafted mug! #ceramics',
  visibility: 'public',
  taggedProduct: {
    sellerId: sellerAId,
    productId: '42',
  },
});
```

#### Communications (@xmpp/client + LiveKit Calls)

```typescript
// Fetch XMPP credentials for @xmpp/client WebSocket connection
const creds = await platform.comm.getCredentials();
// Connect @xmpp/client to creds.websocketUrl using creds.jid & creds.password

// Start an audio or video call inside any room
const call = await platform.comm.startCall({ roomId, kind: 'video' });
// Pass call.serverUrl and call.token to @livekit/react-native
```

#### Mini Apps (Consent, Launch & Ed25519 Verification)

```typescript
await platform.miniapps.grantConsent(appId, {
  scopes: ['profile:read', 'finance:pay'],
});

const bundle = await platform.miniapps.launchMiniApp(appId);
// 1. Download zip from bundle.bundleDownloadUrl
// 2. Verify SHA-256 === bundle.bundleSha256 and Ed25519 signature using bundle.signingPublicKey
// 3. Mount in @ionic/portals-react-native passing bundle.scopedAccessToken
```

## 5. Local Development Setup

1. Generate the Mini App Ed25519 Signing Key

```sh
mkdir -p secrets
openssl genpkey -algorithm Ed25519 -out secrets/miniapp-signing.pem
chmod 600 secrets/miniapp-signing.pem
```


2. Configure Environment Variables (server/.env)

Ensure your .env includes endpoints and credentials for:
• Core: DATABASE_*, VALKEY_*, NATS_URL, FALKORDB_*, JWT_SECRET, ENCRYPTION_KEY
• Storage: STORAGE_ENDPOINT, STORAGE_PORT, STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY, STORAGE_BUCKET
• Identity: AUTHENTIK_URL, AUTHENTIK_CLIENT_ID, AUTHENTIK_CLIENT_SECRET, AUTHENTIK_API_TOKEN
• Finance: BLNK_URL, BLNK_API_KEY, FIREFLY_URL, FIREFLY_WEBHOOK_SECRET
• Commerce: VENDURE_SHOP_API_URL, VENDURE_ADMIN_API_URL, VENDURE_ADMIN_USERNAME, VENDURE_ADMIN_PASSWORD
• Social: GOTOSOCIAL_URL, GOTOSOCIAL_ADMIN_TOKEN
• Communications: EJABBERD_API_URL, EJABBERD_XMPP_DOMAIN, EJABBERD_CONFERENCE_DOMAIN, EJABBERD_WS_URL, EJABBERD_ADMIN_TOKEN, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET
• Mini Apps: MINIAPP_SIGNING_PRIVATE_KEY_PATH=./secrets/miniapp-signing.pem

3. Build SDK Libraries & Run the BFF

```sh
# Build all SDK packages
npx nx build platform-sdk

# Start the NestJS BFF + NATS/BullMQ workers
npx nx serve server
```


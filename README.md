# Berry

A complete, modular, event-driven Super App platform built with **Expo (React Native)**, **NestJS**, **TypeORM**, **NATS JetStream**, **BullMQ**, **FalkorDB**, **Valkey**, and **MinIO**, unified by a strict, framework-free TypeScript SDK (`@project/platform-sdk`).

---

## 1. High-Level Platform Architecture

Berry is a full-stack **Super App platform**—combining a cross-platform **Expo Mobile & Web Client (`mobile/`)**, a **contracts-first TypeScript SDK suite (`libs/`)**, and an **event-driven NestJS backend (`server/`)** that orchestrates six integrated domains (`Identity`, `Finance`, `Commerce`, `Social`, `Communications`, and `Mini Apps`) behind a single authenticated REST/WebSocket API (`/v1/*`).

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        Expo Mobile App / Web Clients                       │
│                    (Consumes ONLY @project/platform-sdk)                   │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ HTTPS + JWT + Idempotency-Key + WS
┌─────────────────────────────────────▼──────────────────────────────────────┐
│                   NestJS Platform API & Workers (`server/src`)             │
│  ┌──────────┐ ┌─────────┐ ┌──────────┐ ┌────────┐ ┌──────────┐ ┌─────────┐ │
│  │ Identity │ │ Finance │ │ Commerce │ │ Social │ │   Comm   │ │MiniApps │ │
│  └────┬─────┘ └────┬────┘ └────┬─────┘ └───┬────┘ └────┬─────┘ └────┬────┘ │
│       └────────────┴───────────┴───────────┴───────────┴────────────┘      │
│             CoreModule (PostgreSQL + Outbox Poller + BullMQ + Valkey)      │
└───┬──────────┬──────────┬──────────┬──────────┬──────────┬──────────┬──────┘
    │          │          │          │          │          │          │
    ▼          ▼          ▼          ▼          ▼          ▼          ▼
Authentik  Blnk/FireFly Vendure   Pleroma    ejabberd   LiveKit    MinIO +
 (OIDC)    (Ledger/EVM) (Shop)   (ActivityPub)(XMPP)    (WebRTC)   FalkorDB
```

### Core Architectural Principles
1. **Strict SDK Boundary:** Mobile and web clients never communicate directly with Authentik, Blnk, FireFly III, Vendure, Pleroma, or ejabberd admin APIs. Every operation flows through `@project/platform-sdk`.
2. **Transactional Outbox + NATS JetStream:** Domain state mutations and outbox events are written in the **same PostgreSQL transaction**. `OutboxPollerService` relays unpublished rows to NATS JetStream streams (`IDENTITY`, `PROVISIONING`, `FINANCE`, `COMMERCE`, `SOCIAL`, `COMMUNICATIONS`, `MINIAPP`, `DLQ`) with durable consumer groups and consumer-side deduplication.
3. **Zero-Trust Provisioning Saga:** When a user registers via Authentik, `ProvisioningCoordinatorService` tracks downstream provisioning steps (`AUTHENTIK`, `BLNK`, `FIREFLY`, `PLEROMA`, `EJABBERD`, `LIVEKIT`, `FALKORDB`) in `user_provisioning` until every subsystem reaches `SUCCEEDED`.
4. **Financial Precision & Idempotency:** All monetary amounts are represented as **integer minor-unit strings** (`BigInt` on both server and mobile client, e.g., `"1500000"` = `1.500000 USDC`). State-mutating financial and checkout endpoints enforce `Idempotency-Key` headers backed by Valkey + PostgreSQL.

---

## 2. Monorepo Structure

```text
.
├── mobile/                         # Expo SDK 56 (React Native + Web) SuperApp client
│   ├── global.css                  # NativeWind / Tailwind CSS entry stylesheet
│   ├── tailwind.config.js          # NativeWind v4 preset & content paths
│   ├── nativewind-env.d.ts         # TypeScript declarations for NativeWind & CSS imports
│   └── src/
│       ├── app/                    # File-based Expo Router screens & layouts ONLY
│       │   ├── (tabs)/             # 4-tab shell: Home, Chats, Services, Profile
│       │   ├── chats/              # Real-time XMPP + GiftedChat threads
│       │   ├── calls/              # Platform-split LiveKit WebRTC call stage (.native.tsx + web fallback)
│       │   ├── wallet/             # Balances, P2P transfer, QR receive/scan, EVM withdrawal
│       │   ├── commerce/           # Marketplace catalog, product detail, cart, orders, seller portal
│       │   ├── social/             # ActivityPub timeline, threads, profiles, bookmarks
│       │   └── miniapps/           # Mini App Store, cryptographic WebView host, developer portal
│       ├── components/             # Reusable UI & domain components (auth, chat, miniapps, navigation, social, ui)
│       ├── lib/                    # Platform SDK client, AppXmppSession, bundle verifier, bridge scripts, design tokens
│       ├── stories/                # Isolated Storybook component stories
│       └── tests/                  # Isolated Jest / React Native Testing Library specs
├── server/                         # NestJS platform API & background workers
│   └── src/
│       ├── bff/                    # Envelope interceptor, SdkError filter, @Idempotent, @Roles, Socket.IO gateway
│       ├── common/                 # Environment config & BffException helpers
│       ├── core/                   # OutboxPollerService, EventBusService (NATS), GraphService (FalkorDB), EncryptionService
│       ├── storage/                # S3/MinIO presigned upload/download & buffer retrieval
│       └── domain/
│           ├── identity/           # OIDC PKCE, JWT/refresh rotation, Authentik webhooks, provisioning saga
│           ├── finance/            # Blnk ledger, FireFly III custody, P2P, QR intents, KYC limits, reconciliation
│           ├── commerce/           # Vendure Admin/Shop (@urql/core), multi-vendor cart, escrow checkout, D+1 payouts
│           ├── social/             # Pleroma (masto.js) adapter, shoppable posts, FalkorDB graph, Valkey trending tags
│           ├── communications/     # ejabberd XMPP, LiveKit calls & Data Rooms (Protobuf), cross-domain receipt card projectors
│           └── miniapps/           # MinIO zip hosting, fflate + .wasm validator, Ed25519 signer, worker_threads Wasm hook runner
├── libs/
│   ├── shared-types/               # TypeORM entities, domain enums, BullMQ action constants, @bufbuild/protobuf schemas
│   ├── sdk-core/                   # HttpClient, single-flight 401 refresh queue, Zod envelope parsing, SdkError
│   ├── domain/
│   │   ├── identity/               # @project/domain-identity (IdentityContract, IdentityClient, DTOs)
│   │   ├── finance/                # @project/domain-finance (FinanceContract, FinanceClient, DTOs)
│   │   ├── commerce/               # @project/domain-commerce (CommerceContract, CommerceClient, DTOs)
│   │   ├── social/                 # @project/domain-social (SocialContract, SocialClient, DTOs)
│   │   └── communications/         # @project/domain-communications (CommunicationsContract, CommunicationsClient, DTOs)
│   ├── miniapp-sdk/                # @project/miniapp-sdk (MiniAppsContract, MiniAppsClient, WebView bridge protocol)
│   └── platform-sdk/               # @project/platform-sdk (Unified createPlatformClient entrypoint + barrel exports)
│   └── wasm/                       # @project/wasm (Shared platform wasm modules written in AssemblyScript)
├── docs/                           # Architecture, Design System, Platform-Contracts.md, and Roadmap.md
└── secrets/                        # Local Ed25519 signing key (gitignored)
```

---

## 3. Domain Capabilities & Endpoints (`/v1/*`)

| Domain | Prefix | Key Capabilities | Background Workers & Event Consumers |
| :--- | :--- | :--- | :--- |
| **Identity** | `/v1/identity` | Authentik PKCE auth URL & code exchange, JWT + refresh token rotation, user profile, soft-delete & reactivation, HMAC webhook receiver. | `cg-identity-provisioning`, `cg-identity-graph-user` |
| **Finance** | `/v1/finance` | Wallet balance & ledger transactions, P2P transfers, QR payment intents (create, inspect, capture, cancel), on-chain deposits & withdrawals, KYC velocity limits. | `cg-finance-provisioner`, `EXPIRE_PAYMENT_INTENT` (every 5m), `RECONCILE_LEDGER` (hourly Blnk ↔ Besu check) |
| **Commerce** | `/v1/commerce` | Seller onboarding (isolated Vendure Channels), product catalog with Valkey cache, seller-grouped unified multi-vendor cart, Finance escrow checkout (`checkoutGroupId`), returns/disputes, fulfilment. | `PROVISION_SELLER_CHANNEL`, `RELEASE_SELLER_PAYOUT` (D+1 release every 15m) |
| **Social** | `/v1/social` | Profiles, follow/unfollow/block, Home/Explore/User/Hashtag feeds, threads, likes/reposts/bookmarks, shoppable posts (`taggedProduct`), FalkorDB friend-of-friend suggestions, Valkey trending tags. | `cg-social-provisioner`, `cg-social-graph-follows`, `cg-social-graph-posts` |

| **Communications** | `/v1/comm` | XMPP WebSocket credentials (`@xmpp/client`), 1:1 DMs, group rooms, order-linked buyer/seller threads, LiveKit audio/video call tokens, LiveKit Data Rooms (`/v1/comm/data-rooms/*`) with `p2p` & `authoritative` modes and `app.comm.v1.DataPacket` binary Protobuf streaming. | `cg-comm-provisioner`, `cg-comm-finance-receipts`, `cg-comm-order-placed`, `cg-comm-order-shipped`, `cg-comm-dispute-opened`, `cg-comm-miniapp-receipts` |
| **Mini Apps** | `/v1/miniapps` | App store catalog, granular user consent grants, Ed25519-signed bundle launches, short-lived `aud: "miniapp"` sandbox JWTs, developer portal version submission, full-stack `manifestVersion: "1.0.0"` server-side AssemblyScript/Wasm hooks. | `VALIDATE_BUNDLE` (`fflate` zip inspection + static JS/HTML & `.wasm` validation + Ed25519 signing), `WasmHookRunnerService` (`worker_threads` Wasm sandbox + NATS JetStream event router) |

## 4. Expo Mobile Client Architecture (`mobile/`)

The client application (`mobile/`) is built with **Expo SDK 56**, **Expo Router**, **NativeWind (Tailwind CSS)**, and **TanStack Query**, targeting iOS, Android, and Web from a single codebase.

### Client Layering & Key Subsystems
*   **Strict Route Separation (`mobile/src/app/` vs. `components/` & `lib/`):** Only navigable screens and `_layout.tsx` files live inside `mobile/src/app/`. Reusable UI primitives, domain widgets, XMPP session state, and bundle verifiers live in `mobile/src/components/` and `mobile/src/lib/`.
*   **Auth & Provisioning Gate (`AuthContext` + `login.tsx` + `provisioning.tsx`):** Manages OIDC + PKCE sign-in via `expo-auth-session`, persists rotated tokens in `expo-secure-store`, and gates the main 4-tab shell (`Home`, `Chats`, `Services`, `Profile`) until backend subsystem provisioning completes.
*   **Real-Time Messaging & LiveKit Media (`AppXmppSession` + `GiftedChat` + `@livekit/react-native`):** Connects directly to ejabberd over WebSocket for 1:1 DMs, MUC group/order rooms, stickers, and structured cross-domain receipt cards (`payment_receipt`, `order_placed`, `order_shipped`, `dispute_opened`), while launching encrypted audio/video calls via LiveKit.
*   **Biometric-Protected Financial & Escrow Flows (`expo-local-authentication`):** P2P transfers, QR intent captures, on-chain EVM withdrawals, and multi-vendor escrow checkouts compute exact minor-unit amounts via `BigInt` and require local biometric/passcode verification before submitting with an `Idempotency-Key`.
*   **Hardened Mini App Sandbox (`prepareMiniAppBundle` + `MiniAppWebViewHost`):** Downloads `.zip` Mini App bundles to an isolated `expo-file-system` directory, verifies SHA-256 digests and Ed25519 manifest signatures offline, enforces granular user permission grants (`MiniAppConsentSheet`), and bridges `window.MiniAppBridge` RPCs to native payment sheets (`MiniAppPaymentSheet`) backed by short-lived `aud: "miniapp"` JWTs.

---

## 5. Using `@project/platform-sdk`

`@project/platform-sdk` is framework-free (zero Node.js or NestJS dependencies) and runs cleanly in **React Native (Hermes)**, **Expo**, and **Web**.

### Initialization (Expo / React Native Example)

```typescript
import * as SecureStore from 'expo-secure-store';
import { createPlatformClient, AuthTokens } from '@project/platform-sdk';

const TOKEN_KEY = 'app.auth.tokens';

export const platform = createPlatformClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000',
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
const me = await platform.identity.session();
if (me.profile.status === 'provisioning') {
  const status = await platform.identity.provisioningStatus();
  // Poll until status.status === 'active'
}
```

#### Finance (Wallet, QR Intent & P2P Transfer)
```typescript
const wallet = await platform.finance.getWallet(); // { ownerId, status, balances: [{ available: "25000000", currency: "USDC", ... }] }

// Send 5.00 USDC P2P with Idempotency-Key
const transfer = await platform.finance.transferP2P({
  recipient: recipientId,
  currency: 'USDC',
  amount: '5000000',
  memo: 'Coffee split',
  idempotencyKey: `p2p-${Date.now()}`,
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
  idempotencyKey: `chk-${Date.now()}`,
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

#### Communications (`@xmpp/client` + LiveKit Calls & Data Rooms)

```typescript
// Fetch XMPP credentials for @xmpp/client WebSocket connection
const creds = await platform.comm.getCredentials();
// Connect @xmpp/client to creds.websocketUrl using creds.jid & creds.password

// Start an audio or video call inside any room
const call = await platform.comm.startCall({ roomId, kind: 'video' });
// Pass call.serverUrl and call.token to @livekit/react-native

// Create a real-time LiveKit Data Room for binary Protobuf streaming
const dataSession = await platform.comm.createDataRoom({
  title: 'Live Lobby',
  mode: 'p2p',
  visibility: 'public',
});
```

#### Mini Apps (Consent, Launch & Ed25519 Verification)

```typescript
await platform.miniapps.grantConsent(appId, {
  scopes: ['profile:read', 'finance:pay'],
});

const bundle = await platform.miniapps.launchMiniApp(appId);
// 1. Download zip from bundle.bundleDownloadUrl
// 2. Verify SHA-256 === bundle.bundleSha256 and Ed25519 signature using bundle.signingPublicKey
// 3. Mount in sandboxed WebView passing bundle.scopedAccessToken
```

---

## 6. Quick Start

See `NOTES.md`

```sh
# 1. Build all SDK packages
npx nx build platform-sdk

# 2. Build wasm packages
npx nx build wasm

# 3. Start the NestJS platform API + NATS/BullMQ workers
npx nx serve server

# 4. Start the web version of the Expo client
npx nx start mobile --web
```

## 7. Deployment & GitOps Architecture

Berry uses a declarative, GitOps-driven Kubernetes deployment model powered by **ArgoCD**, **Helm**, and **CloudNativePG (CNPG)**. Rather than bundling the entire platform into a monolithic umbrella Helm chart—which couples upgrade lifecycles and widens rollback blast radii—each infrastructure component and domain engine is deployed as an independent, atomic ArgoCD `Application` ordered via sync waves.

### Repository Layout (`charts/` & `infra/`)

```text
├── server/Dockerfile               # Multi-stage Nx production build for @project/server
├── charts/
│   ├── berry-bff/                  # First-party Helm chart for the NestJS BFF (API, HPA, probes, Ed25519 key mount)
│   └── berry-workload/             # Reusable atomic workload chart for internal engines & sidecars
└── infra/
    ├── cnpg/                       # CloudNativePG Cluster, PgBouncer Pooler & declarative Database CRDs
    │   ├── base/                   # Bootstraps dev_db + 6 engine DBs and aliases primary RW to supabase-db:5432
    │   └── overlays/{local,prod}/  # 1-node minimal laptop profile vs. 3-node HA + PgBouncer Pooler profile
    ├── values/
    │   ├── base/                   # Engine-specific deployments, ports, ConfigMaps & Pleroma zero-federation NetworkPolicy
    │   └── {local,prod}/           # Environment overrides (LoadBalancer/low-CPU local vs. ClusterIP/TLS Ingress prod)
    └── argocd/
        ├── bootstrap-{local,prod}.yaml  # Root App-of-Apps entrypoints
        └── apps-{local,prod}/           # Atomic ArgoCD Applications ordered via sync waves (-2 to +2)
```

### Startup Ordering & Sync Waves

ArgoCD enforces strict startup dependencies using `argocd.argoproj.io/sync-wave` annotations:

| Sync Wave | Components | Purpose |
| :--- | :--- | :--- |
| **`-2`** | `cnpg-operator` | Installs the CloudNativePG operator and CRDs (`Cluster`, `Pooler`, `Database`). |
| **`-1`** | `cnpg-cluster` | Provisions PostgreSQL (`berry-pg`), declaratively creates all 7 databases (`dev_db`, `authentik_db`, `vendure_db`, `firefly_db`, `blnk_db`, `pleroma_db`, `ejabberd_db`), enables `hstore`, and exposes `supabase-db:5432`. |
| **`0`** | `storage`, `redis`, `graph`, `broker-service` | Starts the core shared substrate (MinIO `:9000`, Valkey `:6379`, FalkorDB `:6380`, NATS JetStream `:4222`). |
| **`1`** | `identity`, `finance`, `commerce`, `social`, `communications` | Boots Authentik, Besu + FireFly + Blnk (`blnk start` + `blnk workers` sidecar), Vendure (API + Worker), Pleroma (with egress `NetworkPolicy` blocking federation), ejabberd, and LiveKit. |
| **`2`** | `berry-bff` | Deploys the NestJS BFF once all downstream databases, brokers, and engines are healthy. |

### Dual-Plane Networking (Local Minikube vs. Production)

* **Internal Control Plane:** All backend-to-backend communication routes over internal Kubernetes DNS (`supabase-db:5432`, `redis:6379`, `graph:6380`, `broker-service:4222`, `storage:9000`, `finance-ledger:5001`, `commerce-api:8001`, `social-api:8081`).
* **External Client Data Plane:** Because the mobile client connects directly to **ejabberd** (XMPP WebSocket) and **LiveKit** (WebRTC signaling & UDP media) using endpoints returned by the BFF (`EJABBERD_WS_URL`, `LIVEKIT_URL`), environment values separate internal cluster DNS from client-facing URLs:
  * **Local (`values-local.yaml`):** Exposes `LoadBalancer` services bound to `127.0.0.1` via `minikube tunnel` (BFF `:3000`, MinIO `:9000`, Authentik `:9002`, ejabberd `:5280`, LiveKit `:7880–7885`).
  * **Production (`values-prod.yaml`):** Locks internal engines to `ClusterIP`, routes BFF/Auth/XMPP/LiveKit signaling over TLS Ingresses (`https://` / `wss://`), and switches the BFF to the CNPG PgBouncer `Pooler` (`berry-pg-pooler-rw:5432`).

### Local Minikube Bootstrap

```bash
# 1. Verify all Helm templates render cleanly with zero errors
helm template berry-bff charts/berry-bff -f charts/berry-bff/values-local.yaml
helm template finance charts/berry-workload -f infra/values/base/finance.yaml -f infra/values/local/internal-substrate.yaml
helm template communications charts/berry-workload -f infra/values/base/communications.yaml -f infra/values/local/internal-substrate.yaml

# 2. Build the NestJS BFF image on host Docker, start fresh Minikube, and load the image
eval $(minikube docker-env -u)
docker build -f server/Dockerfile -t berry-bff:local .
minikube start --cpus=4 --memory=8192
minikube image load berry-bff:local
minikube image ls | grep berry

# 3. Install ArgoCD on Minikube
kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -n argocd --server-side --force-conflicts -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl wait --for=condition=available deployment/argocd-server -n argocd --timeout=180s

# 4. Push charts/ and infra/ to your GitHub `main` branch first, then bootstrap ArgoCD
kubectl apply -f infra/argocd/bootstrap-local.yaml

# 5. In a separate terminal window, expose all LoadBalancer services on 127.0.0.1
minikube tunnel
```

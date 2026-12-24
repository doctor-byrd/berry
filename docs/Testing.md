# Testing Architecture & Execution Strategy — DRAFT v 1.0

**Depends on:** `Platform-Architecture.md`, `Platform-Contracts.md`, `Identity.md`, `Finance.md`, `Commerce.md`, `Communications.md`, `Social.md`, `Mini-App.md`, `Ramp-Mini-App.md`

**Scope:** Automated verification strategy across the Nx monorepo (`server-e2e/`, `server/`, `libs/*`, and `mobile/`), running end-to-end integration suites directly against live Kubernetes backing services (Postgres, Valkey, NATS JetStream, FalkorDB, MinIO, Blnk, FireFly, Vendure, Pleroma, ejabberd, and LiveKit) alongside fast pure-logic unit tests.

**Core technologies:** **Jest (`ts-jest` / `jest-expo`)**, **`axios` + TypeORM + `@blnkfinance/blnk-typescript`**, **Nx workspace targets (`nx e2e server-e2e`, `nx test`)**, and **live Kubernetes services** configured via `server-e2e/.env`.

**Guiding constraint:** **True-to-life end-to-end verification** — in an orchestration-heavy super-app BFF, bugs occur at real protocol and transactional seams (TypeORM transactions, Valkey idempotency locks, Blnk double-entry postings, FireFly address derivation, Vendure GraphQL mutations, NATS JetStream outbox delivery, Passport/scope guards, and HMAC verification). ~75–80% of test effort targets live E2E integration specs in `server-e2e/` with **zero mocked services**; ~20–25% targets pure deterministic unit specs.

---

## 1. Testing Pyramid & Effort Allocation

| Layer | Nx Target | Ratio | What Is Tested | Backing Dependencies |
| :--- | :--- | :--- | :--- | :--- |
| **1. Live BFF E2E Suites (`server-e2e/src/server/`)** | `npx nx e2e server-e2e` | **75–80%** | Full NestJS HTTP & NATS microservice pipeline (`ValidationPipe`, `RequestIdMiddleware`, `JwtAuthGuard`, `MiniappScopesGuard`, `InternalServiceGuard`, `IdempotencyInterceptor`, domain services, TypeORM transactions, Outbox poller, BullMQ workers). | **100% Live Kubernetes Services** loaded from `server-e2e/.env` (Postgres, Valkey, NATS JetStream, FalkorDB, MinIO, Blnk, FireFly, Vendure, Pleroma, ejabberd, LiveKit). |
| **2. Pure Logic & Crypto Unit Specs (`libs/*`, `server/src/`)** | `npx nx test <project>` | **15–20%** | `BigInt` minor-unit conversions, commission basis-point splits, Ed25519 manifest signing/verification, `fflate` zip-slip & static security scanning, QR HMAC verification, XMPP stanza parsers, and Zod DTO edge cases. | None (in-memory, zero network/DB). |
| **3. Client Component & Bridge Specs (`mobile/`)** | `npx nx test mobile` | **~5%** | `handleMiniAppBridgeMessage` scope enforcement (`wallet:read`, `finance:pay`, `isOfficial` `payeeUserId` rules), `prepareMiniAppBundle` signature rejection, and critical Ant Design flow guards. | `jest-expo` + `@testing-library/react-native`. |

---

## 2. `server-e2e` Live Harness Architecture

### How `server-e2e` Boots & Connects to the BFF
1. **Environment Loading & Server Spawn (`server-e2e/src/support/global-setup.ts`):**
   * Loads `server-e2e/.env` via `dotenv/config` so all backing service URLs and secrets (`DATABASE_URL`, `REDIS_URL`, `GRAPH_URL`, `NATS_URL`, `STORAGE_*`, `BLNK_URL`, `FIREFLY_URL`, `VENDURE_*`, `PLEROMA_URL`, `EJABBERD_*`, `LIVEKIT_*`, `MINIAPP_SIGNING_PRIVATE_KEY_PATH`) are populated.
   * Spawns the compiled webpack bundle (`dist/server/main.js`) on `http://localhost:3000` (`waitForPortOpen(3000)`) and tears it down cleanly in `global-teardown.ts`.
   * Runs Jest sequentially (`maxWorkers: 1` in `server-e2e/jest.config.cts`) so single-replica dev pods (`finance-ledger`, `commerce-api`) process BullMQ jobs and ledger queues deterministically without contention.
2. **Real Ledger Seeding & Unique Test Identities (`server-e2e/src/support/test-harness.ts`):**
   * Connects directly to Postgres via TypeORM `DataSource` and Blnk via `@blnkfinance/blnk-typescript` (`BlnkInit`).
   * Every test user is created with a unique UUID/email (`e2e_${randomUUID()}`), provisions a real Blnk balance account, and seeds initial test balances via `POST /v1/finance/internal/ramp-settlement` (signed with real HMAC-SHA256 `InternalServiceGuard` headers), polling `GET /v1/finance/wallet` until Blnk's `blnk workers` sidecar commits the transaction.
   * Because live downstream engines (Blnk, Vendure, Pleroma, ejabberd) retain historical audit records, tests isolate state by unique per-test IDs/handles rather than destructive `TRUNCATE` statements.
3. **Authentication Helper:**
   * Signs real HS256 JWTs with `jsonwebtoken` using `JWT_SECRET` for SuperApp users (`scopes: ['*']`), third-party Mini Apps (`aud: 'miniapp'`), and official first-party Mini Apps, plus HMAC-SHA256 `x-service-*` headers for internal service endpoints.

---

## 3. E2E Suite Inventory & Coverage Status (8/8 Suites, 21/21 Tests Passing)

| Suite File | Domain | Key Scenarios Verified | Status |
| :--- | :--- | :--- | :--- |
| `server.spec.ts` | Core / Health | Root `/api` health check and global prefix routing | **Implemented & Passing (1 test)** |
| `security-guards.e2e-spec.ts` | Auth & Security | `JwtAuthGuard` (`401`), `MiniappScopesGuard` (`*` wildcard vs. scoped `aud: 'miniapp'`, `403 MINIAPP_INSUFFICIENT_SCOPES`), and `InternalServiceGuard` (HMAC verification, replay window rejection, Bearer token collision rejection) | **Implemented & Passing (5 tests)** |
| `finance-ledger-idempotency.e2e-spec.ts` | Finance & Ramp | P2P transfers, `IdempotencyInterceptor` (`400` missing key, `200` cached replay, `409` payload mismatch), `referenceId` persistence, dynamic QR intent lifecycle, and Ramp treasury float settlement (`credit_user` & `refund_user`) | **Implemented & Passing (4 tests)** |
| `firefly-stablecoin.e2e.spec.ts` | Finance & FireFly / Besu | Settlement token pool verification (`POST /v1/finance/internal/tokens/pool/ensure`), internal Ramp settlement + Blnk wallet crediting, idempotent on-chain stablecoin minting & burning (`tokens/mint`, `tokens/burn`), and compliance account freeze/unfreeze (`tokens/freeze`, `tokens/unfreeze`) | **Implemented & Passing (5 tests)** |
| `commerce-escrow-saga.e2e-spec.ts` | Commerce & Vendure | Seller onboarding (`BullMQ` + Vendure channel/zone/stock/payment/shipping provisioning), product/variant creation, cart operations, checkout settlement in Blnk, D+1 payout schedule, fulfilment (`shipped`), and return dispute payout freeze (`held_dispute`) | **Implemented & Passing (1 test)** |
| `miniapp-lifecycle-and-bridge.e2e.spec.ts` | Mini-App Platform & Data Rooms | Developer app registration, presigned MinIO `.zip` bundle upload, static security scanner rejection (`eval()`), Ed25519 manifest signing & auto-publish, consumer consent grant/revocation, scoped token minting, scoped `POST /v1/finance/transfers`, LiveKit Data Room creation/discovery/joining/teardown with `app.comm.v1.DataPacket` Protobuf round-trip framing, and full-stack `manifestVersion: "1.1.0"` `.wasm` bundle validation & `moduleSha256` tamper rejection | **Implemented & Passing (3 tests)** |
| `identity-provisioning-saga.e2e-spec.ts` | Identity & Saga | Authentik HMAC-SHA256 webhook ingestion (`X-Authentik-Signature`), duplicate `event_id` deduplication, `ProvisioningCoordinatorService` saga across live Blnk, FireFly, Vendure, Pleroma, FalkorDB, ejabberd, and LiveKit, plus `user_updated` KYC tier upgrades | **Implemented & Passing (1 test)** |
| `social-and-comm-saga.e2e-spec.ts` | Social & Comm | Pleroma post creation/likes/bookmarks/timeline feed, FalkorDB follow graph relationships, ejabberd XMPP credentials + DM & MUC group room creation, and LiveKit call token minting/join/end lifecycle | **Implemented & Passing (1 test)** |

---

## 4. Execution Commands & CI Gate

```bash
# 1. Ensure Kubernetes port-forwards / local backing services from server-e2e/.env are reachable
# (Postgres :5432, Valkey :6379, FalkorDB :6380, NATS :4222, Blnk :5001, FireFly :8000, Vendure :8001, Pleroma :8081, ejabberd :5280, LiveKit :7880, MinIO S3 API :9000)

# 2. Run all live BFF end-to-end integration suites (8 suites, 23 tests)
npx nx e2e server-e2e
```

### CI / Pre-Release Gate Criteria
1. **Zero TypeScript errors** across `libs/*`, `server/`, and `mobile/` (`tsc --noEmit`).
2. **100% pass rate** on all 8 `server-e2e` suites running against live backing services (`InternalServiceGuard`, `MiniappScopesGuard`, `IdempotencyInterceptor`, Blnk double-entry & Ramp float settlements, Commerce escrow splits, Mini-App bundle signing/install, full-stack user provisioning, and Social/Comm workflows).
3. **Zero untracked schema drift** between `libs/shared-types/src/lib/shared-database.ts` and `@project/*` Zod DTOs.

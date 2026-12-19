# Testing Architecture & Execution Strategy — DRAFT v 1.0

**Depends on:** `Platform-Architecture.md`, `Platform-Contracts.md`, `Identity.md`, `Finance.md`, `Commerce.md`, `Communications.md`, `Social.md`, `Mini-App.md`, `Ramp-Mini-App.md`

**Scope:** Automated verification strategy across the Nx monorepo (`server-e2e/`, `server/`, `libs/*`, and `mobile/`), running end-to-end integration suites directly against live Kubernetes backing services (Postgres, Valkey, NATS JetStream, FalkorDB, MinIO, Blnk, FireFly, Vendure, Pleroma, ejabberd, and LiveKit) alongside fast pure-logic unit tests.

**Core technologies:** **Jest (`ts-jest` / `jest-expo`)**, **`@nestjs/testing` + `axios`**, **Nx workspace targets (`nx e2e server-e2e`, `nx test`)**, and **live Kubernetes services** configured via root `.env`.

**Guiding constraint:** **True-to-life end-to-end verification** — in an orchestration-heavy super-app BFF, bugs occur at real protocol and transactional seams (TypeORM transactions, Valkey idempotency locks, Blnk double-entry postings, FireFly address derivation, Vendure GraphQL mutations, NATS JetStream outbox delivery, Passport/scope guards, and HMAC verification). ~75–80% of test effort targets live E2E integration specs in `server-e2e/` with **zero mocked services**; ~20–25% targets pure deterministic unit specs.

---

## 1. Testing Pyramid & Effort Allocation

| Layer | Nx Target | Ratio | What Is Tested | Backing Dependencies |
| :--- | :--- | :--- | :--- | :--- |
| **1. Live BFF E2E Suites (`server-e2e/`)** | `npx nx e2e server-e2e` | **75–80%** | Full NestJS HTTP & NATS microservice pipeline (`ValidationPipe`, `RequestIdMiddleware`, `JwtAuthGuard`, `MiniappScopesGuard`, `InternalServiceGuard`, `IdempotencyInterceptor`, domain services, TypeORM transactions, Outbox poller, BullMQ workers). | **100% Live Kubernetes Services** loaded from `.env` (Postgres, Valkey, NATS JetStream, FalkorDB, MinIO, Blnk, FireFly, Vendure, Pleroma, ejabberd, LiveKit). |
| **2. Pure Logic & Crypto Unit Specs (`libs/*`, `server/src/`)** | `npx nx test <project>` | **15–20%** | `BigInt` minor-unit conversions, commission basis-point splits, Ed25519 manifest signing/verification, `fflate` zip-slip & static security scanning, QR HMAC verification, XMPP stanza parsers, and Zod DTO edge cases. | None (in-memory, zero network/DB). |
| **3. Client Component & Bridge Specs (`mobile/`)** | `npx nx test mobile` | **~5%** | `handleMiniAppBridgeMessage` scope enforcement (`wallet:read`, `finance:pay`, `isOfficial` `payeeUserId` rules), `prepareMiniAppBundle` signature rejection, and critical Ant Design flow guards. | `jest-expo` + `@testing-library/react-native`. |

---

## 2. `server-e2e` Live Harness Architecture

### How `server-e2e` Boots the BFF
1. **Environment Loading (`global-setup.ts`):** Loads the workspace `.env` via `dotenv/config` so `environment.ts` connects to the exact same local/port-forwarded Kubernetes endpoints (`DATABASE_URL`, `REDIS_URL`, `GRAPH_URL`, `NATS_URL`, `STORAGE_*`, `BLNK_URL`, `FIREFLY_URL`, `VENDURE_*`, `PLEROMA_URL`, `EJABBERD_*`, `LIVEKIT_*`, `MINIAPP_SIGNING_PRIVATE_KEY_PATH`).
2. **In-Process NestJS App (`Test.createTestingModule({ imports: [AppModule] })`):**
   * Compiles the real `AppModule` with **zero provider overrides**, binds HTTP on an ephemeral port (`await app.listen(0)`), and connects the NATS microservice listener (`app.connectMicroservice({ transport: Transport.NATS, ... })`).
   * Mirrors `server/src/main.ts` edge configuration (`app.setGlobalPrefix('api', { exclude: ['v1/{*path}'] })` and global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`).
3. **Real Ledger Seeding & Unique Test Identities (`TestHarness`):**
   * Every test user is created with a unique UUID/email/handle (`e2e_${randomUUID()}`), provisions a real Blnk balance account via `BlnkClient.createWalletBalance`, and funds initial test balances via a real double-entry `@World` → `userWallet.blnkAccountId` Blnk transaction.
   * Because live downstream engines (Blnk, Vendure, Pleroma, ejabberd) retain historical audit records, tests isolate state by unique per-test IDs/handles rather than destructive `TRUNCATE` statements, keeping the shared dev environment clean and idempotent across repeated runs.
4. **Authentication Helper:**
   * Mints real Nest-signed JWTs via `JwtService` for SuperApp users (`scopes: ['*']`), third-party Mini Apps (`aud: 'miniapp'`), and official first-party Mini Apps (`isOfficial: true`), plus real HMAC-SHA256 service headers (`InternalServiceGuardDefaultOptions.DEFAULT_SERVICE_ID`) derived from `JWT_SECRET`.
## 5. Execution Commands & CI Gate

```bash
# 1. Ensure Kubernetes port-forwards / local backing services from .env are reachable
# (Postgres :5432, Valkey :6379, FalkorDB :6380, NATS :4222, Blnk :5001, FireFly :8000, Vendure :8001, Pleroma :8081, ejabberd :5280, LiveKit :7880, MinIO :9000)

# 2. Run fast pure-logic & SDK unit tests across workspace
npx nx run-many --target=test --all

# 3. Run live BFF end-to-end integration suites
npx nx e2e server-e2e

# 4. Run a single targeted E2E suite during development
npx nx e2e server-e2e --testFile=finance-ledger-idempotency.e2e-spec.ts
```

### CI / Pre-Release Gate Criteria
1. **Zero TypeScript errors** across `libs/*`, `server/`, and `mobile/` (`tsc --noEmit`).
2. **100% pass rate** on `server-e2e` suites running against live backing services (`InternalServiceGuard`, `MiniappScopesGuard`, `IdempotencyInterceptor`, Blnk double-entry & Ramp float settlements, Commerce escrow splits, and full-stack user provisioning).
3. **Zero untracked schema drift** between `libs/shared-types/src/lib/shared-database.ts` and `@project/*` Zod DTOs.

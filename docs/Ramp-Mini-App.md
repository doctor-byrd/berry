# Official Fiat Ramp Mini App — Architecture & Implementation Plan - DRAFT v 1.0

**Depends on:** `Platform-Contracts.md`, `Identity.md`, `Finance.md`, `Mini-App.md`

**Scope:** Official first-party fiat on-ramp (bank/card → platform `DefaultSettlementAsset` wallet) and off-ramp (platform wallet → bank/card payout), packaged as a sandboxed Mini App (`@project/miniapp-sdk`) and orchestrated via Juspay Hyperswitch as the unified payment/payout switch.

**Core technologies:** Juspay Hyperswitch (Payments API, Payouts API, PCI Vault, HyperLoader Web SDK), Blnk (authoritative internal double-entry ledger), `react-native-webview` + `expo-file-system` (Mini App host sandbox), and `@project/miniapp-sdk` (typed `postMessage` bridge).

**Guiding constraint:** **Strict domain isolation** — `DomainFinanceModule` and the core NestJS BFF remain completely free of PSP connectors, card/ACH state machines, and PCI vaulting. All fiat orchestration lives behind the Official Ramp Mini App and its dedicated Ramp Backend service, bridging into Blnk exclusively through audited internal treasury float accounts and standard Mini App bridge primitives.

---

## 1. Responsibilities & Boundaries

### Official Ramp Mini App (`apps/ramp-web` + `apps/ramp-server`)
1. **Fiat Pay-In & Payout Orchestration** — manages Hyperswitch `customer_id` mappings, payment sessions (`POST /payments`), payout requests (`POST /payouts`), and bank/card payment method vaulting.
2. **Checkout & Bank-Link UI** — renders unified card, Apple/Google Pay, ACH, and Open Banking flows inside the sandboxed WebView via Hyperswitch's HyperLoader Web SDK.
3. **Webhook & Compensation State Machine** — ingests signed Hyperswitch webhooks (`payment_succeeded`, `payout_succeeded`, `payout_failed`, `payment_disputed`), triggers internal Blnk float settlements on confirmed pay-ins, and executes automatic Blnk refunds on failed payouts.

### Core Berry BFF (`DomainFinanceModule` & `DomainMiniappsModule`)
1. **Authoritative Internal Ledger (Blnk)** — remains the sole source of truth for user `DefaultSettlementAsset` (`USDC`, 6 decimals) balances, enforcing `Idempotency-Key` guarantees and KYC tier velocity limits.
2. **Treasury Float Accounting** — maintains dedicated system ledger accounts (`ramp_treasury_float`, `ramp_merchant`, `ramp_fee_revenue`) and exposes a strictly service-authenticated settlement endpoint (`POST /v1/finance/internal/ramp-settlement`).
3. **Native Security Gate** — enforces Mini App bundle Ed25519 signature verification (`MiniappSignerService` + `prepareMiniAppBundle`), WebView CSP (`allowedDomains`), and mandatory native biometric/PIN confirmation (`MiniAppPaymentSheet`) on every off-ramp debit.

---

## 2. System Topology

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Expo Mobile Host (`mobile/`)                                                 │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ Official Ramp Mini App (`isOfficial: true`, signed `.zip` bundle)        │ │
│ │ • Calls Host via `window.MiniAppBridge` (`superapp:getContext`,          │ │
│ │   `superapp:getWallet`, `superapp:requestPayment`)                       │ │
│ │ • Loads Hyperswitch `HyperLoader` & talks to Ramp Backend origin         │ │
│ └───────────────┬────────────────────────────────────────┬─────────────────┘ │
└─────────────────┼────────────────────────────────────────┼───────────────────┘
                  │ JSON-RPC `postMessage`                 │ HTTPS (Ramp JWT)
                  ▼                                        ▼
┌────────────────────────────────────┐   ┌─────────────────────────────────────┐
│ Core Berry BFF (`/v1`)             │   │ Standalone Ramp Backend             │
│ • `DomainMiniappsModule`           │◄─►│ • `ramp_orders` & `ramp_customers`  │
│ • `DomainFinanceModule` (Blnk)     │   │ • Hyperswitch REST Client           │
│ • NATS JetStream Outbox            │   │ • Signed Webhook Processor          │
└────────────────────────────────────┘   └──────────────────┬──────────────────┘
                                                            │ REST + HMAC Webhooks
                                                            ▼
                                         ┌────────────────────────────────────┐
                                         │ Juspay Hyperswitch                  │
                                         │ • Smart PSP Routing & Retries       │
                                         │ • PCI Card & Bank Token Vault       │
                                         │ • Payments (In) & Payouts (Out)     │
                                         └────────┬──────────┬──────────┬──────┘
                                                  ▼          ▼          ▼
                                               Stripe      Plaid    Bank / ACH
                                               / Adyen  (OpenBank)   Payouts
```

### Core Architectural Invariants
1. **Hyperswitch Confined to Fiat Rails:** Internal P2P transfers, QR merchant payments, and Commerce checkouts stay 100% inside Blnk. Hyperswitch is never invoked for internal wallet volume.
2. **Zero Unsettled Credits:** Blnk balances are credited only upon terminal `payment_succeeded` confirmation from Hyperswitch—never on `payment_processing` (protecting against slow ACH/SEPA clearing failures).
3. **1:1 Treasury Float Backing:** Every minor unit of `DefaultSettlementAsset` credited to a user wallet via on-ramp is backed by an equal debit against a pre-funded `ramp_treasury_float` system account in Blnk (reconciled periodically against corporate bank/stablecoin reserves).

## 3. Blnk Treasury Float Accounting Model

To bridge fiat bank/card settlement with Berry's internal minor-unit ledger (`DefaultSettlementAsset`, 6 decimals, e.g., `"10000000"` = `10.000000 USDC`) without touching on-chain gas on every deposit/withdrawal, `DomainFinanceModule` provisions three system Blnk accounts:

| Blnk Account | Owner Type | Purpose |
| :--- | :--- | :--- |
| `ramp_treasury_float` | `treasury` | Pre-funded liquidity pool backing fiat on-ramps. Debited when users deposit fiat; replenished via corporate treasury sweeps. |
| `ramp_merchant` | `merchant` | Escrow/clearing account receiving user funds during off-ramp withdrawals. Credited by user `superapp:requestPayment`; debited on payout refunds or treasury sweeps. |
| `ramp_fee_revenue` | `treasury` | Optional platform spread/processing fee account capturing explicit ramp fees in minor units. |

### Double-Entry Posting Rules

1. **On-Ramp Settlement (`payment_succeeded`):**
   * **Debit:** `ramp_treasury_float` (`netAmountMinor`)
   * **Credit:** `user_wallet:{userId}` (`netAmountMinor`)
   * *(If fee applies)* **Debit:** `ramp_treasury_float` (`feeMinor`) → **Credit:** `ramp_fee_revenue` (`feeMinor`)
   * **Idempotency Key:** `ramp:deposit:{hyperswitchPaymentId}`

2. **Off-Ramp Initiation (User Confirms `MiniAppPaymentSheet`):**
   * Executed via `superapp:requestPayment` → `platform.finance.transferP2P` (`POST /v1/finance/transfers`) with `referenceId = rampOrderId`:
   * **Debit:** `user_wallet:{userId}` (`grossAmountMinor`)
   * **Credit:** `ramp_merchant` (`netPayoutMinor`) + `ramp_fee_revenue` (`feeMinor`)
   * **Idempotency Key:** `ramp:withdraw:debit:{rampOrderId}`

3. **Off-Ramp Compensation (`payout_failed` / `payout_reversed`):**
   * **Debit:** `ramp_merchant` (`netPayoutMinor`) + `ramp_fee_revenue` (`feeMinor`)
   * **Credit:** `user_wallet:{userId}` (`grossAmountMinor`)
   * **Idempotency Key:** `ramp:withdraw:refund:{rampOrderId}`

---

## 4. End-to-End Flows

### A. On-Ramp Flow (Fiat Card / Bank → Blnk Wallet)

```text
Ramp Mini App (WebView)      Ramp Backend              Hyperswitch         Core Berry BFF (Blnk)
         │                        │                         │                        │
         ├─1. bridge.getWallet()─►│ (via Expo Host)         │                        │
         ├─2. POST /ramp/deposits►│                         │                        │
         │ { amountMinor, method }├─3. POST /payments──────►│                        │
         │                        │◄── { payment_id,        │                        │
         │                        │      client_secret } ───┤                        │
         │◄── { rampOrderId,      │                         │                        │
         │      client_secret } ──┤                         │                        │
         ├─4. HyperLoader SDK (Card / Apple Pay / OpenBanking)►│                     │
         │                        │                         ├─5. payment_succeeded──►│
         │                        │◄── Signed Webhook ──────┤ (delivered to Ramp)    │
         │                        ├─6. POST /v1/finance/internal/ramp-settlement────►│
         │                        │    (Idempotency-Key: ramp:deposit:{payment_id})  │
         │                        │◄── 200 OK { ledgerRef } ─────────────────────────┤
         │◄── Poll / Socket: Credited                       │                        │
```

1. **Context & Wallet Check:** Ramp Mini App invokes `superapp:getContext` and `superapp:getWallet` (`wallet:read`) to display current `availableMinor` balance and verify the user's `kycTier` allows the deposit amount.
2. **Session Creation:** Ramp Mini App calls `POST /ramp/deposits` on the Ramp Backend, which creates a `ramp_orders` row (`status = 'pending'`) and calls Hyperswitch `POST /payments` with `metadata.rampOrderId` and `metadata.userId`.
3. **Client Checkout:** Ramp Mini App mounts Hyperswitch's `HyperLoader` element using `client_secret` to collect card details, Apple/Google Pay, or bank redirect authorization.
4. **Webhook Settlement:** Hyperswitch sends a `payment_succeeded` webhook to `POST /ramp/webhooks/hyperswitch`. The Ramp Backend verifies the HMAC signature, deduplicates on `event_id`, transitions `ramp_orders.status` to `settling`, and calls `POST /v1/finance/internal/ramp-settlement` on the Core BFF.
5. **User Notification:** Blnk credits the user's wallet and emits `finance.transfer.completed` / `finance.deposit.credited`, triggering push notification and XMPP receipt card delivery via `NotificationsModule` and `DomainCommunicationsModule`.

### B. Off-Ramp Flow (Blnk Wallet → Fiat Bank / Card Payout)

```text
Ramp Mini App (WebView)   Expo Host (Native)   Core Berry BFF (Blnk)   Ramp Backend       Hyperswitch
         │                        │                      │                   │                 │
         ├─1. POST /ramp/withdrawals─────────────────────┼──────────────────►│                 │
         │◄── { rampOrderId, rampMerchantUserId, netFiatMinor }──────────────┤                 │
         ├─2. bridge.requestPayment►│                    │                   │                 │
         │ { payeeUserId: rampMerchantUserId,            │                   │                 │
         │   amountMinor, referenceId: rampOrderId }     │                   │                 │
         │ [Native PaymentSheet + Biometric/PIN]         │                   │                 │
         │                        ├─3. POST /v1/finance/transfers►│          │                 │
         │                        │ (Debit user → Credit ramp_merchant)      │                 │
         │                        │                      ├─4. finance.transfer.completed►│     │
         │                        │                      │                   ├─5. POST /payouts►
         │                        │                      │                   │◄── payout_id ───┤
         │                        │                      │                   │◄── payout_succeeded
```

1. **Payout Intent Preparation:** User selects a vaulted bank account or debit card (previously linked via Hyperswitch Vault) inside the Ramp Mini App and calls `POST /ramp/withdrawals`. Ramp Backend validates payout limits and returns `{ rampOrderId, rampMerchantUserId, grossAmountMinor, feeMinor }`.
2. **Native Biometric/PIN Debit:** Ramp Mini App invokes `window.MiniAppBridge.invoke('superapp:requestPayment', { payeeUserId: rampMerchantUserId, amountMinor: grossAmountMinor, currency: DefaultSettlementAsset.currency, referenceId: rampOrderId, memo: 'Withdraw to Bank ••••4829' })`. The Expo host displays `MiniAppPaymentSheet`, authenticates via `expo-local-authentication`, and calls `platform.finance.transferP2P(...)`.
3. **Payout Dispatch:** Ramp Backend receives confirmation via NATS `finance.transfer.completed` (matched on `payeeId === rampMerchantUserId` and `referenceId === rampOrderId`), transitions `ramp_orders.status` to `payout_processing`, and calls Hyperswitch `POST /payouts` with `idempotency_key = rampOrderId`.
4. **Terminal Webhook & Compensation:**
   * `payout_succeeded`: Ramp Backend marks `ramp_orders.status = 'completed'` and records the provider rail reference (ACH trace / FedNow ID / card payout ref).
   * `payout_failed` / `payout_reversed`: Ramp Backend transitions `ramp_orders.status = 'refunding'` and calls `POST /v1/finance/internal/ramp-settlement` with `direction = 'refund_user'` (`Idempotency-Key: ramp:withdraw:refund:{rampOrderId}`), returning the exact debited minor units from `ramp_merchant` back to `user_wallet:{userId}`.

## 5. Data Model (`ramp_*` Tables in Ramp Backend)

The Ramp Backend maintains its own isolated schema/tables (separate from Core BFF transactional tables) so PSP state never pollutes core domain schemas:

| Table | Key Columns & Purpose |
| :--- | :--- |
| `ramp_customers` | `user_id` (PK, Berry internal UUID), `hyperswitch_customer_id` (unique), `default_currency`, `created_at`. |
| `ramp_payment_methods` | `id` (UUID), `user_id`, `hyperswitch_payment_method_id` (unique), `kind` (`card \| bank_ach \| open_banking`), `institution_name`, `last4`, `payout_eligible` (boolean), `status`. |
| `ramp_orders` | `id` (UUID, `rampOrderId`), `user_id`, `direction` (`onramp \| offramp`), `fiat_amount_minor` (bigint), `fiat_currency`, `usdc_amount_minor` (bigint), `fee_minor` (bigint), `hyperswitch_id` (`payment_id` or `payout_id`), `blnk_ledger_ref`, `status` (`pending \| debit_confirmed \| payout_processing \| completed \| failed \| refunded`), `failure_reason`, `created_at`, `updated_at`. |
| `ramp_webhook_inbox` | `provider_event_id` (PK), `event_type`, `ramp_order_id`, `payload` (jsonb), `processed_at`. Ensures strict idempotency on Hyperswitch webhook retries. |

---

## 6. Core Berry BFF & SDK Touchpoints (Implemented)

Three minimal additions in the core platform support the Official Ramp Mini App:

### 1. Mini App SDK & Host Bridge (`@project/miniapp-sdk` + `@project/domain-finance` + `mobile/`)
* **`superapp:getWallet` Bridge Topic:** Added `'superapp:getWallet'` to `BridgeTopicSchema` (guarded by `wallet:read`). Calls `platform.finance.getWallet()` (`WalletSummary`) in `bridge-handler.ts` and maps the primary `CurrencyBalance` (`balances[0]`) to `{ ownerId, availableMinor, reservedMinor, currency, decimals, status }`.
* **`referenceId` & `payeeUserId` on `superapp:requestPayment`:** Extended `RequestPaymentPayloadSchema` (`@project/miniapp-sdk`) with optional `referenceId?: string` (`max(128)`) and `payeeUserId?: string` (permitted only when `app.isOfficial === true`), and extended `P2PInputSchema` / `TransferSchema` (`@project/domain-finance`) with `referenceId` so `rampOrderId` is persisted on the Blnk transfer and emitted on `finance.transfer.completed`.

### 2. Internal Treasury Settlement Endpoint (`FinanceInternalController`)
* **Route:** `POST /v1/finance/internal/ramp-settlement` (mounted on `FinanceInternalController` to stay isolated from `FinanceController`'s class-level `MiniappScopesGuard` / `JwtAuthGuard`).
* **Security:** Guarded by `InternalServiceGuard` (verifies `X-Service-Id: ramp-service`, `X-Service-Timestamp` within `InternalServiceGuardDefaultOptions.MAX_CLOCK_SKEW_SECONDS`, and `X-Service-Signature` HMAC-SHA256 derived from `environment.JWT_SECRET` via `internal-service:ramp-service`, plus `@Idempotent()` requiring `Idempotency-Key`). Explicitly rejects user and Mini App bearer JWTs.
* **Payload:**
```ts
export interface RampSettlementRequest {
  rampOrderId: string;
  userId: string;
  direction: 'credit_user' | 'refund_user';
  netAmountMinor: string; // integer minor units (e.g., "50000000")
  feeMinor?: string;      // integer minor units (e.g., "500000")
  currency?: string;      // DefaultSettlementAsset.currency (e.g., "USDC")
  providerRef: string;    // Hyperswitch payment_id or payout_id
}
```

### 3. Official Mini App Manifest & Registry (`DomainMiniappsModule`)
* Added `isOfficial: boolean` (default `false`) to `MiniApp` (`mini_apps`) and `MiniAppSummarySchema`. Official apps pin to the top of `listMiniApps`, auto-grant their declared `requestedScopes` on `launchMiniApp` (skipping `MiniAppConsentSheet`), and display a verified first-party badge in the Services Hub (`(tabs)/services.tsx`) and Mini App Store (`miniapps/index.tsx`).
* Configure the Ramp Mini App's `manifest.json` (aligned with `MiniAppManifestSchema`) with `allowedDomains` scoped strictly to the Ramp Backend and Hyperswitch SDK origins:
```json
{
  "appId": "berry-ramp",
  "name": "Deposit & Withdraw",
  "version": "1.0.0",
  "entryPoint": "index.html",
  "scopes": ["profile:read", "wallet:read", "finance:pay"],
  "allowedDomains": [
    "https://berry.app",
    "https://hyperswitch.io",
    "https://hyperswitch.io"
  ]
}
```

---

## 7. Security, Chargebacks & Reconciliation

1. **Chargeback & Dispute Freeze (`payment_disputed`):**
   * If Hyperswitch emits a `payment_disputed` webhook on a previously settled card/ACH on-ramp, the Ramp Backend marks the `ramp_orders` row `disputed` and calls an internal hold/alert hook on `DomainFinanceModule` to freeze disputed funds (or flag the user's KYC velocity tier) while compliance/ops reviews evidence.
2. **Three-Way Reconciliation Loop:**
   * **Leg 1 (Blnk Internal):** `ramp_treasury_float` + `ramp_merchant` + `ramp_fee_revenue` + sum of user wallets must sum to zero (`FinanceReconciliationRun`).
   * **Leg 2 (Hyperswitch ↔ Ramp DB):** Daily scheduled job compares settled `ramp_orders` totals against Hyperswitch's settlement reports.
   * **Leg 3 (Treasury Reserve):** Corporate fiat bank balance + treasury float equals total circulating Blnk liabilities.
3. **Deployment Alignment (Phase 1 → Phase 2):**
   * **Phase 1:** Run Hyperswitch via managed cloud (or lightweight Kubernetes deployment) alongside the standalone `ramp-server` pod and `berry-ramp` static bundle hosted in MinIO.
   * **Phase 2:** Self-host Hyperswitch on OpenStack Kubernetes via official Hyperswitch Helm charts backed by CloudNativePG and Valkey, and stream `ramp_orders` / Hyperswitch events into Apache Doris via Apache SeaTunnel.

# Data Domain — Architecture & Implementation Plan — DRAFT v 1.1 (SUBJECT TO CHANGE NOT FINAL)

* **Depends on:** `Sdk-Architecture.md`, `Identity.md`, `Finance.md`, `Commerce.md`, `Mini-App.md`, `Mango-Architecture.md`
* **Scope:** Berry's seventh core domain (`DomainDataModule`, `/v1/data/*`), providing platform-wide real-time analytics (HTAP), GraphRAG semantic/graph retrieval, neuro-symbolic AI copilot/agent capabilities, and formally guarded durable workflow actions to Berry users, merchants, Mini Apps, and internal domain modules.

## Core Technologies
* **Upstream Platform:** Mango (standalone neuro-symbolic HTAP, GraphRAG & Durable Workflow Automation platform backed by Apache Doris, FalkorDB, SGLang + Qwen, LangChain.js, `@pydantic/monty`, `z3-solver`, and Temporal)
* **Berry BFF Adapter:** NestJS (`server/src/domain/data/`), `@mango/sdk` (`createMangoClient`), `EventBusService` (NATS JetStream), Apache SeaTunnel (NATS/CNPG → Mango ingestion)
* **Client SDK & Mobile:** `@project/domain-data` (`DataContract`), `@project/platform-sdk` (`platform.data.*`), `@project/miniapp-sdk` (`data:*`, `ai:*`, `workflow:*` bridge topics)

> **Guiding Constraint:** **Service-behind-BFF encapsulation** — Mango lives in its own standalone monorepo and deployment, onboarded as a tenant (`tenantSlug: 'berry'`, Temporal namespace `mango-t-berry`). Berry's mobile app (`apps/mobile`), seller portal, and third-party Mini Apps never speak directly to Mango's BFF, Apache Doris, SGLang, Z3 workers, or Temporal gRPC/UI endpoints. Every request flows through Berry's NestJS BFF (`/v1/data/*`), which enforces Berry user authentication (`JwtAuthGuard`), role/KYC policies, Mini App scopes (`MiniappScopesGuard`), and per-user data isolation before delegating to Mango.

---

## 1. Responsibilities & Boundaries

The Data domain owns:

1. **Cross-Domain Analytics & BI Projections (Sense):** Exposing curated, user- and seller-scoped analytical queries (merchant conversion funnels, payout forecasts, Mini App telemetry, financial velocity summaries) backed by Mango's Apache Doris & FalkorDB engines.
2. **Event & CDC Ingestion Bridge (Berry → Mango):** Streaming Berry's 9 NATS JetStream domain streams (`identity.*`, `finance.*`, `commerce.*`, `social.*`, `communications.*`, `miniapp.*`) and CloudNativePG CDC feeds into Mango via Apache SeaTunnel and transactional event projectors.
3. **GraphRAG, Neuro-Symbolic & Formal Policy Intelligence (Reason):** Providing natural-language search, GraphRAG product/social recommendations, in-chat translation/summarization, and formally verified risk/anomaly scoring powered by Mango's SGLang (Qwen) + LangChain.js + `@pydantic/monty` + `z3-solver` pipeline.
4. **Formally Guarded Durable Workflow Triggers (Act):** Exposing curated, platform-approved durable workflows (e.g., merchant ERP/Slack notifications, automated dispute triage, Z3-verified escrow holds, compliance escalations) backed by Mango's Temporal Action Templates and Signal approval gates.
5. **Mini App AI & Data Sandbox Bridge:** Governing `data:read`, `ai:infer`, and `workflow:trigger` scopes so third-party and official Mini Apps can consume AI/analytics/workflow primitives safely without managing GPU infrastructure or API keys.

**It does NOT own:** authoritative financial balances (Finance/Blnk), order state machines (Commerce/Vendure), identity/KYC issuance (Identity/Authentik), or Mango's internal infrastructure (owned by the standalone Mango monorepo & Helm deployment).

### Nest-First & Tenant Isolation Rule

* **Single Berry Tenant in Mango:** Berry authenticates to Mango's BFF using a dedicated Authentik M2M service credential (or `mg_live_...` API key stored in Kubernetes Secrets) bound to `tenantId = "berry"` (with dedicated FalkorDB graph `mango_t_berry` and Temporal namespace `mango-t-berry`).
* **Mandatory Caller Scoping:** Because Mango isolates data at the Berry tenant level, Berry's `DomainDataModule` is strictly responsible for sub-tenant row/entity authorization—injecting the authenticated caller's `userId` or `sellerId` into every Mango query/agent/workflow parameter so a buyer cannot query another user's private metrics and a seller can only query their own `channelId` / `sellerId` storefront analytics.

---

## 2. System Topology (Berry ↔ Mango)

~~~text
┌────────────────────────────────────────────────────────────────────────────┐
│ Expo Mobile App (`apps/mobile`) & Sandboxed Mini Apps (`<WebView>`)         │
│ • Calls `platform.data.*` (`@project/domain-data`)                         │
│ • Mini Apps invoke `window.MiniAppBridge.invoke('superapp:aiAsk' | ...)    │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ HTTPS + User/MiniApp JWT (`/v1/data/*`)
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ Core Berry BFF (`server/src/domain/data/`)                                 │
│ • `JwtAuthGuard` + `MiniappScopesGuard` + Role/Seller ownership checks     │
│ • `MangoBridgeClient` (`@mango/sdk` over internal ClusterIP / mTLS)        │
│ • `DataIngestionProjector` (subscribes to Berry NATS JetStream subjects)   │
└──────────────┬──────────────────────────────────────────────▲──────────────┘
               │ @mango/sdk + SeaTunnel NATS/CDC Sink         │ InternalServiceGuard
               ▼                                              │ (HMAC-SHA256 callbacks)
┌─────────────────────────────────────────────────────────────┴──────────────┐
│ Standalone Mango Platform (`mango-server`, `tenantSlug: "berry"`)          │
│ • Sense: Apache SeaTunnel → Apache Doris (OLAP + Vector) & FalkorDB        │
│ • Reason: SGLang (Qwen CPU/GPU) + LangChain.js + `@pydantic/monty` + `z3`  │
│ • Act: Z3 Pre-Flight Invariant Gate → Curated Temporal Workflows           │
└────────────────────────────────────────────────────────────────────────────┘
~~~

---

## 3. Event & CDC Ingestion Pipeline (Berry → Mango)

Berry feeds Mango continuously without adding synchronous latency or read load to Berry's CloudNativePG transactional clusters:

1. **Streaming NATS JetStream Bridge (Apache SeaTunnel + Projector)**
   * **Primary High-Throughput Path (Apache SeaTunnel):** SeaTunnel runs a dedicated streaming job consuming durable consumer groups (`cg-mango-ingest`) across Berry's NATS JetStream streams (`IDENTITY`, `FINANCE`, `COMMERCE`, `SOCIAL`, `COMMUNICATIONS`, `MINIAPPS`), normalizing event envelopes (`eventId`, `eventType`, `occurredAt`, `actorUserId`, `entityId`, `payload`) and sinking batches directly into Mango's Apache Doris Stream Load endpoint (`berry_events_*` tables).
   * **Graph Projection Path (`DataIngestionProjector`):** For relationship-mutating events (`social.follow.changed`, `commerce.order.placed`, `finance.transfer.completed`, `miniapp.grant.created`), Berry's projector pushes typed node/edge upserts into Mango (`POST /v1/sense/events`) so Mango's FalkorDB graph (`mango_t_berry`) stays synchronized in near real time.

2. **CloudNativePG Read-Replica CDC (Phase 2B)**
   * For historical backfills and slow-changing dimension tables (e.g., `sellers`, `mini_apps`, `users` KYC tier metadata), Apache SeaTunnel reads from a CloudNativePG read replica logical replication slot rather than the primary transactional instance—guaranteeing zero impact on checkout or ledger write IOPS.

3. **Registered Berry Schemas in Mango (`sense_schemas`)**

| Berry Event / Stream | Mango Doris Table | FalkorDB Graph Projection |
| :--- | :--- | :--- |
| `finance.transfer.completed` / `deposit.credited` | `berry_finance_ledger_events` | `(User)-[:TRANSFERRED {amountMinor, currency, ts}]->(User)` |
| `commerce.order.placed` / `.fulfilled` / `.refunded` | `berry_commerce_order_events` | `(User)-[:PURCHASED {orderId, totalMinor}]->(Product)-[:SOLD_BY]->(Seller)` |
| `social.post.created` / `follow.changed` | `berry_social_engagement_events` | `(User)-[:FOLLOWS]->(User)`, `(Post)-[:TAGS_PRODUCT]->(Product)` |
| `miniapp.launched` / `bridge.invoked` | `berry_miniapp_telemetry` | `(User)-[:USES_APP]->(MiniApp)` |

---

## 4. Data Model (Berry CloudNativePG)

Because Mango stores analytical facts, vector embeddings, graph edges, and Temporal workflow histories in its own storage layer, Berry's `DomainDataModule` requires only two lightweight control-plane tables in Berry's core CloudNativePG cluster:

| Table | Purpose & Key Columns |
| :--- | :--- |
| `data_copilot_threads` | Persists conversational AI assistant history per Berry user/seller so mobile sessions resume seamlessly: `id` (UUID), `user_id`, `context_kind` (`personal \| seller \| chat_room \| miniapp`), `context_ref_id?`, `title`, `last_message_at`, `created_at`. |
| `data_workflow_bindings` | Maps seller or platform operational triggers (e.g., "Notify my Slack channel when an order is placed") to curated Mango Temporal ActionTemplate slugs: `id`, `owner_type` (`platform \| seller`), `owner_id`, `trigger_event` (e.g., `'commerce.order.placed'`), `mango_template_slug`, `config_enc` (AES-256-GCM encrypted webhook/channel config), `enabled` (`boolean`), `created_at`. |

---

## 5. Berry BFF Surface (`/v1/data/*`)

`DomainDataModule` exposes domain-shaped, authorization-checked REST endpoints under `/v1/data`:

### Analytics & Discovery (Sense)

| Method | Path | Auth / Role Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/v1/data/seller/analytics` | `JwtAuthGuard` + `role:seller` | Seller BI dashboard metrics (GMV, order funnel, top SKUs, repeat-buyer rate) scoped strictly to caller's `sellerId`. |
| `GET` | `/v1/data/miniapps/:appId/analytics` | `JwtAuthGuard` (App Developer) | Mini App developer telemetry (DAU/MAU, launches, bridge error rates, payment conversion) verified against `app.developerUserId === userId`. |
| `POST` | `/v1/data/search/semantic` | `JwtAuthGuard` (`data:read`) | Hybrid semantic + GraphRAG search across Commerce products, Social posts, and Mini Apps. |
| `GET` | `/v1/data/recommendations` | `JwtAuthGuard` (`data:read`) | Personalized GraphRAG product, creator, and Mini App recommendations for the caller. |

### AI Copilot & Risk Intelligence (Reason)

| Method | Path | Auth / Role Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/v1/data/copilot/ask` | `JwtAuthGuard` (`ai:infer`) | Contextual AI assistant (personal finance summary, seller storefront advisor, or chat thread summarizer/translator) backed by Mango `GraphRagService`, `MontyWorkerRunner`, and `Z3WorkerRunner`. |
| `GET` | `/v1/data/copilot/threads` | `JwtAuthGuard` | Lists user's saved copilot conversation threads. |
| `POST` | `/v1/data/internal/risk-score` | `InternalServiceGuard` | Synchronous pre-flight fraud/AML risk & Z3 invariant evaluation called internally by `FinanceService` (high-value withdrawals) or Ramp webhooks. |

### Governed Durable Workflow Actions (Act)

| Method | Path | Auth / Role Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/v1/data/workflows/templates` | `JwtAuthGuard` (`role:seller` or `admin`) | Lists curated Temporal automation templates available to the caller's role. |
| `POST` | `/v1/data/workflows/bindings` | `JwtAuthGuard` (`role:seller` or `admin`) | Binds a Berry domain event (e.g., `commerce.order.placed`) to a curated Mango Temporal `ActionTemplate`. |
| `POST` | `/v1/data/workflows/trigger` | `JwtAuthGuard` (`workflow:trigger`) + `@Idempotent()` | Manually triggers a curated Mango Temporal `ActionTemplate` (evaluated by Mango's Z3 pre-flight invariant gate before workflow start). |
| `POST` | `/v1/data/workflows/executions/:id/approve` | `JwtAuthGuard` (`role:seller` or `admin`) | Approves a paused workflow execution (`awaiting_approval`) by sending a Temporal `approveAction` Signal via Mango `ActContract.approveExecution`. |

---

## 6. Mini App Sandbox Integration (`@project/miniapp-sdk`)

To let third-party and official Mini Apps build AI-powered experiences without managing their own LLM servers or exposing API keys, `MiniAppScopeSchema` adds three granular scopes:

| Scope | Description | Native Consent Prompt |
| :--- | :--- | :--- |
| `data:read` | Query anonymized/aggregated public catalog trends or app-scoped telemetry | Standard consent sheet |
| `ai:infer` | Invoke Berry's hosted Qwen LLM / GraphRAG completion bridge (`superapp:aiAsk`) | Standard consent sheet + rate quota |
| `workflow:trigger` | Trigger pre-approved, app-declared durable Temporal workflow templates (`superapp:triggerWorkflow`) | Explicit consent sheet listing allowed templates |

### New Bridge Topics (`window.MiniAppBridge`)

* **`superapp:aiAsk` (`{ prompt, systemContext?, structuredSchema? } → { text, structuredOutput?, usageTokens }`):**
  * Expo host forwards the request to `POST /v1/data/miniapp/infer` using `launchBundle.scopedAccessToken`.
  * Berry BFF enforces per-app and per-user Valkey token-bucket rate limits, wraps the prompt with safety guardrails, and invokes Mango's `ReasonContract` (`fast_cpu` or `balanced` profile).
* **`superapp:aiSearchGraph` (`{ query, domain: 'commerce' | 'social' | 'miniapps', limit? } → Paged<SearchHit>`):**
  * Enables Mini Apps (such as shopping assistants or discovery widgets) to perform GraphRAG semantic search over public Berry entities.
* **`superapp:triggerWorkflow` (`{ templateSlug, input, idempotencyKey } → ActionExecution`):**
  * Restricted strictly to `templateSlug` values explicitly allowlisted on the `MiniApp` record during store review, and subject to Mango's Z3 pre-flight invariant checks.

---

## 7. Cross-Domain Integration Hooks (Internal Berry Consumers)

Other Berry NestJS modules consume `DataService` in-process (or via NATS events) without exposing Mango details:

1. **Finance (`DomainFinanceModule`):**
   * Calls `DataService.evaluateTransactionRisk({ userId, amountMinor, destinationAddress, kind })` before executing external EVM withdrawals above the user's baseline threshold. Mango runs a sub-150ms GraphRAG + Doris velocity check (with `@pydantic/monty` rule evaluation and `z3-solver` policy invariant verification) and returns `{ riskScore: 0..100, decision: 'allow' | 'step_up_kyc' | 'hold', reasons }`.
2. **Commerce (`DomainCommerceModule`):**
   * Seller Dashboard (`app/commerce/seller/index.tsx`) fetches `platform.data.getSellerAnalytics({ range: '30d' })` for real-time revenue charts, conversion rates, and AI-generated restock/pricing insights.
3. **Social & Communications (`DomainSocialModule` & `DomainCommunicationsModule`):**
   * Social consumes `platform.data.getRecommendations({ kind: 'creators_and_products' })` to enrich the Explore feed.
   * Communications exposes an inline "Summarize Thread" / "Translate" action inside `app/chats/[roomId].tsx` backed by `platform.data.askCopilot(...)`.
4. **Mango Temporal Workers → Berry Automated Actions (`InternalServiceGuard`):**
   * When a curated, Z3-verified Temporal workflow in Mango needs to act inside Berry (e.g., holding disputed escrow funds on a Hyperswitch chargeback with saga compensation or posting an ops alert card into a support `CommRoom`), Mango's Temporal Activity worker (`mango-temporal-worker`) calls Berry's existing `InternalServiceGuard` endpoints (`/v1/finance/internal/*`, `/v1/comm/internal/*`) signed with `X-Service-Id: mango-act-service` + HMAC-SHA256.

---

## 8. NestJS Module Structure (`server/src/domain/data/`)

~~~text
server/src/domain/data/
├── data.module.ts                  # Wires MangoBridgeClient, TypeORM entities, BullMQ, NATS listeners
├── data.controller.ts              # /v1/data/* implementing DataContract (JwtAuthGuard + MiniappScopesGuard)
├── data.service.ts                 # Caller scoping, rate limiting, copilot thread persistence
├── client/
│   └── mango-bridge.client.ts      # Typed wrapper around @mango/sdk (`tenantSlug: 'berry'`, Valkey caching)
├── ingestion/
│   ├── data-ingestion.projector.ts # Subscribes to Berry NATS JetStream subjects → Mango Sense
│   └── workflow-trigger.listener.ts# Matches NATS events against `data_workflow_bindings` → Mango Act
└── dto/                            # Zod schemas re-exported from @project/domain-data
~~~

---

## 9. SDK Contract (`@project/domain-data`)

Framework-free TypeScript package composed into `@project/platform-sdk` (`platform.data`):

~~~ts
export interface DataContract {
  // Analytics & Discovery (Sense)
  getSellerAnalytics(q: SellerAnalyticsQuery): Promise<SellerAnalyticsSummary>;
  getMiniAppAnalytics(appId: string, q: AnalyticsRangeQuery): Promise<MiniAppAnalyticsSummary>;
  semanticSearch(input: SemanticSearchInput): Promise<Paged<SemanticSearchHit>>;
  getRecommendations(q?: RecommendationQuery): Promise<RecommendationBundle>;

  // AI Copilot (Reason)
  askCopilot(input: CopilotAskInput): Promise<CopilotResponse>;
  listCopilotThreads(q?: PageOpts): Promise<Paged<CopilotThreadSummary>>;
  getCopilotThread(threadId: string): Promise<CopilotThreadDetail>;

  // Governed Durable Workflows (Act — Temporal + Z3 Pre-Flight Gate)
  listWorkflowTemplates(q?: PageOpts): Promise<Paged<WorkflowTemplateSummary>>;
  listWorkflowBindings(): Promise<WorkflowBinding[]>;
  createWorkflowBinding(input: CreateWorkflowBindingInput): Promise<WorkflowBinding>;
  deleteWorkflowBinding(bindingId: string): Promise<void>;
  triggerWorkflow(
    input: TriggerWorkflowInput & { idempotencyKey: string },
  ): Promise<WorkflowExecutionStatus>;
  approveWorkflowExecution(executionId: string): Promise<WorkflowExecutionStatus>;
}
~~~

---

## 10. Implementation Roadmap

* **Phase D0 (Mango Tenant Onboarding & Ingestion Bridge):**
  * Provision `tenantSlug: 'berry'` in standalone Mango (Authentik M2M credentials + Doris tables + `mango_t_berry` FalkorDB graph + `mango-t-berry` Temporal Namespace).
  * Deploy Apache SeaTunnel NATS JetStream → Mango Doris pipelines and `DataIngestionProjector` in Berry.
* **Phase D1 (`@project/domain-data` & Seller / Mini App BI):**
  * Scaffold `libs/domain-data` (`DataContract`) and `server/src/domain/data/` (`DomainDataModule`).
  * Wire real-time Doris analytics into Berry's Seller Dashboard (`app/commerce/seller/index.tsx`) and Mini App Developer Portal (`app/miniapps/developer.tsx`).
* **Phase D2 (GraphRAG Discovery, Copilot & Z3-Verified Risk Scoring):**
  * Enable hybrid semantic search (`POST /v1/data/search/semantic`), personalized Explore recommendations, in-chat AI translation/summarization, and `DataService.evaluateTransactionRisk` (with `@pydantic/monty` + `z3-solver` policy verification) on high-value Finance withdrawals.
* **Phase D3 (Mini App AI Bridge & Durable Temporal Workflow Automation):**
  * Ship `data:read`, `ai:infer`, and `workflow:trigger` Mini App scopes (`superapp:aiAsk`, `superapp:aiSearchGraph`, `superapp:triggerWorkflow`), seller workflow bindings (`data_workflow_bindings`), and Signal-based approval endpoints backed by Mango's curated Temporal workflows.


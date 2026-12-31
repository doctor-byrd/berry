# Data Domain (`@project/domain-data`) — Phase 2 Architecture & Specification

**Status:** Phase 2 Blueprint  
**Target Package:** `@project/domain-data` (`libs/domain/data`) & `DomainDataModule` (`server/src/domain/data`)  
**Core Stack:** OpenStack (Kolla Ansible), Kubernetes, Apache SeaTunnel, Apache Doris, Clustered Valkey, Temporal, LangChain JS, SGLang, Qwen

---

## 1. Executive Summary & Architectural Intent

In Phase 1, Berry established a transactional, event-driven super-app core across **Identity**, **Finance**, **Commerce**, **Social**, **Communications**, and **Mini Apps**, backed by CloudNativePG, Blnk, Hyperledger FireFly, Vendure, ejabberd, Pleroma, LiveKit, FalkorDB, and a cross-runtime WebAssembly toolkit (`@project/wasm`).

In **Phase 2**, Berry introduces the **Data Domain (`@project/domain-data`)** to transform operational events and cross-domain state into **real-time analytics, self-hosted AI intelligence, and durable multi-step automation**—without compromising data sovereignty or degrading transactional OLTP performance.

### Core Design Principles
1. **Zero OLTP Interference:** Analytical aggregations, cohort queries, and AI context retrieval execute exclusively against **Apache Doris (MPP OLAP)**—never against transactional CloudNativePG or Blnk ledger databases.
2. **100% Sovereign AI & Data Gravity:** All LLM inference (**SGLang + Qwen**), embedding generation, workflow orchestration (**Temporal**), and analytical storage run on dedicated **OpenStack** infrastructure deployed via **Kolla Ansible**. Zero user, merchant, or ledger data leaves the platform.
3. **Dual-Consumer Design (Internal Core + Third-Party Mini Apps):** Every capability in `@project/domain-data` is built behind strict tenant-scoped contracts (`userId`, `sellerId`, `appId`) so it powers both **Berry’s internal services** (merchant insights, dispute triage, social discovery, fraud heuristics) and **sandboxed Mini Apps** via `window.MiniAppBridge.data.*`.
4. **Deterministic + Probabilistic Hybrid Execution:** Exact financial math, hashing, and shuffles remain deterministic inside `@project/wasm` and `BigInt` services, while **LangChain JS + Qwen** handle unstructured reasoning, summarization, and recommendations inside fault-tolerant **Temporal** workflows.

---

## 2. Phase 2 Infrastructure Topology (OpenStack + Kubernetes)

```text
┌──────────────────────────────────────────────────────────────────────────────────┐
│                     BARE-METAL INFRASTRUCTURE (Kolla Ansible)                    │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐  │
│  │ OpenStack Nova │  │OpenStack Cinder│  │OpenStack Neutron│ │ GPU Passthrough│  │
│  │  (Compute VMs) │  │(Block Storage) │  │ (Overlay SDN)  │  │ (SGLang Nodes) │  │
│  └───────┬────────┘  └───────┬────────┘  └───────┬────────┘  └───────┬────────┘  │
└──────────┼───────────────────┼───────────────────┼───────────────────┼───────────┘
           └───────────────────┴───────────────────┴───────────────────┘
                                           │
┌──────────────────────────────────────────▼───────────────────────────────────────┐
│                         KUBERNETES WORKLOAD LAYER                                │
│                                                                                  │
│  ┌──────────────────────┐   CDC / Events    ┌─────────────────────────────────┐  │
│  │  Phase 1 OLTP Tier   │ ────────────────▶ │        Apache SeaTunnel         │  │
│  │ • CloudNativePG      │                   │ • Postgres CDC Source           │  │
│  │ • NATS JetStream     │                   │ • NATS JetStream Source         │  │
│  │ • Blnk / Vendure     │                   │ • Schema & PII Masking Engine   │  │
│  └──────────────────────┘                   └────────────────┬────────────────┘  │
│                                                              │ Stream Load       │
│  ┌──────────────────────┐                                    ▼                   │
│  │  Clustered Valkey    │                   ┌─────────────────────────────────┐  │
│  │ • Rate-Limit Quotas  │                   │          Apache Doris           │  │
│  │ • Query Result Cache │                   │ • FE (Frontend Coordinators)    │  │
│  │ • BullMQ / Socket.IO │                   │ • BE (Columnar + Vector Storage)│  │
│  └──────────┬───────────┘                   └────────────────┬────────────────┘  │
│             │                                                │ MySQL / Arrow     │
│             ▼                                                ▼                   │
│  ┌────────────────────────────────────────────────────────────────────────────┐  │
│  │                   NestJS BFF — DomainDataModule (`server`)                 │  │
│  │  • AnalyticsQueryService   • AiGatewayService   • DataWorkflowService      │  │
│  └──────────────────┬───────────────────────────────────┬─────────────────────┘  │
│                     │ gRPC                              │ OpenAI-Compat HTTP     │
│                     ▼                                   ▼                        │
│  ┌──────────────────────────────────┐  ┌──────────────────────────────────────┐  │
│  │        Temporal Cluster          │  │       SGLang Inference Runtime       │  │
│  │ • Temporal Server + Postgres     │  │ • Qwen-2.5 / Qwen-3 Instruct Models  │  │
│  │ • Berry Core Worker Task Queue   │  │ • Qwen Embedding & Reranker Models   │  │
│  │ • MiniApp Isolated Task Queue    │  │ • RadixAttention KV Cache + JSON Mode│  │
│  └──────────────────────────────────┘  └──────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────────┘
```

### Infrastructure Sizing & Node Placement Guidelines
* **Control & OLTP Nodes:** Run Kubernetes control plane, CloudNativePG, NATS JetStream, Temporal Server, and Doris Frontend (`FE`) nodes on NVMe-backed Nova VMs.
* **OLAP Storage Nodes (`Doris BE`):** Provision high-IOPS Cinder volumes attached to dedicated `Doris BE` worker pods for columnar compression, inverted indexes, and vector similarity search.
* **AI Inference Nodes (`SGLang`):** Dedicate PCIe-passthrough GPU Nova instances labeled `accelerator=nvidia` with Kubernetes device plugins for SGLang model serving.
* **Clustered Valkey:** Migrate from Phase 1 single-node Valkey to a **Valkey Sentinel (HA Primary/Replica)** or **Valkey Cluster (3 primaries + 3 replicas)** operator deployment, using `{hashtag}` key prefixes for BullMQ and Socket.IO adapter compatibility.

---

## 3. Data Ingestion & Analytical Warehouse (Apache SeaTunnel + Apache Doris)

### 3.1 Ingestion Pipelines (`Apache SeaTunnel`)
SeaTunnel acts as the unified data-integration fabric bridging Phase 1 operational stores with Apache Doris:

1. **Streaming Event Ingestion (NATS JetStream -> Doris Stream Load):**
   * Subscribes to `APP_STREAM` subjects (`identity.>`, `finance.>`, `commerce.>`, `social.>`, `comm.>`, `miniapp.>`) plus custom Mini App telemetry (`miniapp.telemetry.>`).
   * Applies field normalization, converts minor-unit string amounts (`DECIMAL(38, 0)`) for exact SQL aggregation without `DOUBLE` precision loss, and strips encrypted PII blobs before writing to Doris.
2. **Change Data Capture (CloudNativePG CDC -> Doris Unique Key Tables):**
   * Uses SeaTunnel’s Postgres CDC connector (logical replication slots) to mirror mutable dimension tables (`sellers`, `commerce_orders`, `commerce_payouts`, `mini_apps`, `mini_app_versions`) into Doris `UNIQUE KEY` tables with `MERGE-ON-WRITE` enabled for up-to-date joins.

### 3.2 Apache Doris Schema Architecture
All analytical tables reside in the `berry_dw` database and enforce mandatory tenant columns (`seller_id`, `user_id`, or `app_id`) for row-level isolation:

| Table Name | Doris Model | Partition / Distribution | Purpose |
| :--- | :--- | :--- | :--- |
| `fact_finance_transfers` | `DUPLICATE KEY` | Daily range on `created_at`, Hash on `payer_id` | Ledger volume, fee revenue, P2P & QR payment velocity (`DECIMAL(38,0)` minor units) |
| `fact_commerce_orders` | `UNIQUE KEY` | Daily range on `created_at`, Hash on `seller_id` | GMV, net seller payouts, dispute rates, fulfillment SLA metrics |
| `fact_social_engagement` | `DUPLICATE KEY` | Daily range on `created_at`, Hash on `author_user_id` | Post impressions, hashtag velocity, shoppable product tag click-throughs |
| `fact_miniapp_telemetry` | `DUPLICATE KEY` | Daily range on `event_time`, Hash on `app_id` | Mini App launches, bridge RPC latency, custom developer analytics events |
| `dim_sellers` | `UNIQUE KEY` | Hash on `seller_id` | Current merchant profile, status, commission tier, and storefront metadata |
| `kb_embeddings` | `DUPLICATE KEY` + Vector Index | Hash on `tenant_id` | Chunked product catalogs, help docs, and Mini App knowledge bases for RAG |

> **Financial Precision Rule in Doris:** Because Berry represents minor units up to 18+ decimals (`10^25` wei or 6-decimal USDC), all monetary columns in Doris **must** use `DECIMAL(38, 0)` (128-bit exact fixed-point) rather than `FLOAT` or `DOUBLE`.
## 4. Self-Hosted AI Runtime (`SGLang` + `Qwen` + `LangChain JS`)

Berry runs all inference locally on OpenStack GPU nodes using **SGLang** as the high-throughput serving engine and **Qwen** open-weight models for reasoning, structured extraction, and vector embeddings.

### 4.1 Model Tiering Strategy (SGLang Endpoints)
Deploying specialized Qwen model tiers via SGLang’s OpenAI-compatible `/v1` API allows routing each request by latency, cost, and reasoning depth:

| Model Tier | Recommended Model | SGLang Features Used | Primary Berry & Mini App Workloads |
| :--- | :--- | :--- | :--- |
| **Fast / Edge Tier** | `Qwen2.5-7B-Instruct` (or `Qwen3-8B`) | RadixAttention prefix caching, FSM-constrained JSON decoding | Real-time chat smart replies, receipt categorization, product tag suggestions, Mini App quick completions |
| **Reasoning / Agent Tier** | `Qwen2.5-32B-Instruct` (or `Qwen3-32B`) | Continuous batching, structured tool calling (`function_call`) | Multi-step merchant co-pilot analysis, dispute evidence summarization, SQL/metric synthesis |
| **Embedding & Rerank Tier** | `Qwen3-Embedding-0.6B` / `Qwen3-Reranker` | High-throughput batch `/v1/embeddings` | Semantic product catalog search, Social discovery, and Mini App RAG knowledge bases (`kb_embeddings` in Doris) |

### 4.2 `AiGatewayService` (`LangChain JS` Orchestration)
Inside `server/src/domain/data/`, `AiGatewayService` wraps `@langchain/openai` (`ChatOpenAI` pointed at the internal SGLang ClusterIP service) and `@langchain/core` runnables with platform-wide guardrails:

* **Deterministic Structured Outputs:** Uses SGLang’s native JSON-schema constrained decoding paired with **Zod** schemas (`withStructuredOutput(...)`) so model responses never break downstream TypeScript parsers.
* **Prompt Prefix Caching:** Structures system prompts with static platform/merchant context first and dynamic user queries last so SGLang’s **RadixAttention** reuses KV cache blocks across consecutive turns.
* **Context Hydration from Doris:** Before invoking Qwen, LangChain retrieval chains query scoped metrics from `AnalyticsQueryService` (Doris) and format all currency amounts using `@project/wasm` (`formatMinorUnits`) so the LLM never hallucinates decimal math.

---

## 5. Durable Automation & Agent Workflows (`Temporal`)

While **BullMQ** (Phase 1) continues handling fast, short-lived background jobs (e.g., sending push notifications, single-step provisioning retries), **Temporal** powers **long-running, stateful, multi-step AI and data workflows** in Phase 2.

### 5.1 Why Temporal for Berry’s Data Domain
* **Crash-Proof State & Timers:** Workflows can sleep for days (e.g., waiting for D+1 payout windows, multi-day seller restock alerts, or scheduled weekly Mini App digests) and resume seamlessly across pod restarts.
* **Built-In Retries & Compensation:** If an SGLang GPU node is temporarily saturated or a downstream service times out, Temporal retries individual LLM or Doris activities with exponential backoff without re-running completed steps.
* **Human-in-the-Loop Signals:** Workflows pause cleanly for user or merchant approval via Temporal Signals (e.g., a merchant reviewing an AI-drafted bulk price adjustment or dispute resolution before `CommerceService` executes it).

### 5.2 Core Internal Temporal Workflows (`berry-data-core` Task Queue)

| Workflow Name | Trigger | Steps & Activities |
| :--- | :--- | :--- |
| **`MerchantWeeklyDigestWorkflow`** | Cron schedule (Mondays 08:00 local) | 1. Query seller GMV, top SKUs & refund rates from **Apache Doris**.<br>2. Format minor-unit totals via **`@project/wasm`**.<br>3. Generate actionable growth summary via **Qwen (SGLang)**.<br>4. Deliver interactive digest card via **Communications (`ReceiptCardPayload`)**. |
| **`DisputeTriageAgentWorkflow`** | `commerce.dispute.opened` (NATS) | 1. Fetch order snapshot, tracking events & XMPP order room history.<br>2. Summarize evidence & policy alignment via **Qwen Reasoning Tier**.<br>3. Attach structured recommendation for support/admin review (never auto-releasing funds without human/rule sign-off). |
| **`SocialTrendIndexerWorkflow`** | Hourly schedule | 1. Aggregate hashtag & shoppable product velocity in **Apache Doris**.<br>2. Generate topic clusters via **Qwen Embeddings**.<br>3. Update Valkey discovery caches for `SocialService.getTrendingTags`. |
| **`MiniAppScheduledTaskWorkflow`** | Developer-registered cron / event | Runs on the isolated **`berry-data-miniapp`** worker queue with strict memory/time caps; executes a Mini App’s `hooks.wasm` or AI prompt and delivers output via `WasmHostAction`. |

---

## 6. `@project/domain-data` Contracts & DTOs

All DTOs and Zod schemas live in `libs/domain/data/src/` and are re-exported through `@project/platform-sdk` (`platform.data`):

```ts
import { z } from 'zod';
import { PageOpts, Paged } from '@project/sdk-core';

// ============================================================================
// 6.1 CURATED ANALYTICS QUERIES (APACHE DORIS)
// ============================================================================

export const AnalyticsMetricIdSchema = z.enum([
  'seller_gmv_daily',
  'seller_top_products',
  'seller_payout_summary',
  'user_spending_breakdown',
  'social_post_performance',
  'miniapp_usage_daily',
  'miniapp_custom_event_agg',
]);
export type AnalyticsMetricId = z.infer<typeof AnalyticsMetricIdSchema>;

export const RunAnalyticsQueryInputSchema = z.object({
  metricId: AnalyticsMetricIdSchema,
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}\$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}\$/),
  granularity: z.enum(['hour', 'day', 'week', 'month']).default('day'),
  /** Optional filter params validated per metricId (tenant IDs are injected server-side) */
  filters: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  limit: z.number().int().min(1).max(500).default(100),
});
export type RunAnalyticsQueryInput = z.infer<typeof RunAnalyticsQueryInputSchema>;

export interface AnalyticsQueryResult {
  metricId: AnalyticsMetricId;
  rows: Array<Record<string, string | number | boolean | null>>;
  generatedAt: string;
  cached: boolean;
}

// ============================================================================
// 6.2 AI INFERENCE & EMBEDDINGS (SGLANG + QWEN + LANGCHAIN JS)
// ============================================================================

export const AiModelTierSchema = z.enum(['fast', 'reasoning']);
export type AiModelTier = z.infer<typeof AiModelTierSchema>;

export const AiChatMessageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant']),
  content: z.string().min(1).max(16_384),
});
export type AiChatMessage = z.infer<typeof AiChatMessageSchema>;

export const AiCompleteInputSchema = z.object({
  tier: AiModelTierSchema.default('fast'),
  messages: z.array(AiChatMessageSchema).min(1).max(20),
  /** Optional JSON Schema for SGLang FSM-constrained structured output */
  jsonSchema: z.record(z.string(), z.unknown()).optional(),
  maxTokens: z.number().int().min(1).max(2048).default(512),
  temperature: z.number().min(0).max(1).default(0.2),
});
export type AiCompleteInput = z.infer<typeof AiCompleteInputSchema>;

export interface AiCompleteResponse {
  content: string;
  structured?: unknown;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
  };
}

export const AiEmbedInputSchema = z.object({
  texts: z.array(z.string().min(1).max(4096)).min(1).max(32),
});
export type AiEmbedInput = z.infer<typeof AiEmbedInputSchema>;

export interface AiEmbedResponse {
  embeddings: number[][];
  model: string;
  dimensions: number;
}

// ============================================================================
// 6.3 DURABLE WORKFLOWS (TEMPORAL)
// ============================================================================

export const StartDataWorkflowInputSchema = z.object({
  workflowType: z.enum([
    'merchant_weekly_digest',
    'social_trend_summary',
    'miniapp_scheduled_job',
  ]),
  idempotencyKey: z.string().min(4).max(128),
  input: z.record(z.string(), z.unknown()).default({}),
});
export type StartDataWorkflowInput = z.infer<typeof StartDataWorkflowInputSchema>;

export interface DataWorkflowExecution {
  workflowId: string;
  runId: string;
  workflowType: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled' | 'timed_out';
  startedAt: string;
  completedAt: string | null;
  result?: unknown;
}

// ============================================================================
// 6.4 PLATFORM SDK CONTRACT (`platform.data`)
// ============================================================================

export interface DataContract {
  queryAnalytics(input: RunAnalyticsQueryInput): Promise<AnalyticsQueryResult>;
  completeAi(input: AiCompleteInput): Promise<AiCompleteResponse>;
  embedTexts(input: AiEmbedInput): Promise<AiEmbedResponse>;
  trackEvent(input: {
    eventName: string;
    properties?: Record<string, string | number | boolean>;
  }): Promise<void>;
  startWorkflow(input: StartDataWorkflowInput): Promise<DataWorkflowExecution>;
  getWorkflow(workflowId: string): Promise<DataWorkflowExecution>;
}
```
## 7. Exposing `@project/domain-data` to Mini Apps (`MiniAppBridge`)

To enable third-party developers to build AI co-pilots, merchant analytics dashboards, and automated workflows without hosting their own GPU or OLAP infrastructure, Berry exposes scoped `Data` capabilities through `@project/miniapp-sdk` and `window.MiniAppBridge`.

### 7.1 New Mini App Permission Scopes (`MiniAppScopeSchema`)
Extend `MiniAppScopeSchema` in `libs/miniapp-sdk/src/types/miniapp.dto.ts` with three explicit, consent-gated scopes:

| Scope | User Consent Prompt | Permitted Bridge Capabilities |
| :--- | :--- | :--- |
| **`data:ai`** | *"Run AI text generation and semantic search on your behalf"* | `superapp:data:complete`, `superapp:data:embed` |
| **`data:analytics`** | *"Read scoped analytics and emit Mini App usage telemetry"* | `superapp:data:queryAnalytics`, `superapp:data:trackEvent` |
| **`data:workflows`** | *"Schedule and run background automation workflows"* | `superapp:data:startWorkflow`, `superapp:data:getWorkflow` |

### 7.2 Bridge Topics & Guest WebView SDK (`window.MiniAppBridge.data`)

#### New `BridgeTopic` Entries
* `superapp:data:queryAnalytics`
* `superapp:data:complete`
* `superapp:data:embed`
* `superapp:data:trackEvent`
* `superapp:data:startWorkflow`
* `superapp:data:getWorkflow`

#### Ergonomic Guest API (`bridge-script.ts`)
```js
// Injected into window.MiniAppBridge.data:
data: Object.freeze({
  queryAnalytics: function (input) {
    return invoke('superapp:data:queryAnalytics', input);
  },
  complete: function (input) {
    return invoke('superapp:data:complete', input);
  },
  embed: function (input) {
    return invoke('superapp:data:embed', input);
  },
  trackEvent: function (eventName, properties) {
    return invoke('superapp:data:trackEvent', {
      eventName: eventName,
      properties: properties || {},
    });
  },
  startWorkflow: function (input) {
    return invoke('superapp:data:startWorkflow', input);
  },
  getWorkflow: function (workflowId) {
    return invoke('superapp:data:getWorkflow', { workflowId: workflowId });
  },
}),
```

#### Host Execution Flow (`bridge-handler.ts` -> NestJS BFF)
Unlike `superapp:wasm` (which executes locally on the device), `superapp:data:*` topics forward the request from `MiniAppWebViewHost` to the NestJS BFF authenticated with the Mini App’s short-lived **`scopedAccessToken`** (`aud: 'miniapp'`, containing `sub: userId`, `appId`, and `grantedScopes`).

### 7.3 Server-Side Wasm Hook Imports (`WasmHookRunnerService`)
For Mini Apps that also register `serverHooks` (`hooks.wasm` in `worker_threads`), `WasmHookRunnerService` exposes selected primitives from both `@project/wasm` and `@project/domain-data` via host bindings:
* **Synchronous Host Imports (`berry` namespace):** `addMinorUnits`, `subMinorUnits`, `formatMinorUnits`, `splitMinorEqual`, `sha256Hex`, `crc32Hex`, `seededIntRange`, `normalizeSlug`.
* **Asynchronous `MessagePort` Host Actions (`WasmHostAction`):** `ai_complete_fast` (capped at 256 tokens), `analytics_track_event`, and `start_miniapp_workflow`.

---

## 8. Multi-Tenant Security, Isolation & Clustered Valkey Quotas

Exposing SGLang GPUs, Apache Doris, and Temporal workers to untrusted Mini Apps requires strict multi-tenant enforcement at the NestJS BFF boundary:

### 8.1 Mandatory Tenant Row-Level Isolation (Apache Doris)
* **Zero Raw SQL:** Third-party Mini Apps never submit raw SQL strings. `AnalyticsQueryService` maps each `metricId` to a pre-audited parameterized SQL template and **unconditionally injects tenant predicates** derived from the verified JWT:
  * Merchant metrics (`seller_gmv_daily`, `seller_top_products`): `WHERE seller_id = :resolvedSellerId` (verified via `Seller` ownership for `userId`).
  * Mini App metrics (`miniapp_usage_daily`, `miniapp_custom_event_agg`): `WHERE app_id = :jwtAppId`.
  * Personal user metrics (`user_spending_breakdown`): `WHERE user_id = :jwtUserId`.

### 8.2 Clustered Valkey Rate Limiting & Token Budgets
Using the Phase 2 clustered Valkey tier, `DomainDataModule` enforces sliding-window quotas keyed by `{data:quota:<appId>}` (hash-tagged for single-slot Lua atomicity):

| Resource | Default Free Tier Quota (Per Mini App / Hour) | Burst Ceiling | Exceeded Behavior |
| :--- | :--- | :--- | :--- |
| **`SGLang Fast Tier` (`Qwen-7B/8B`)** | 100,000 tokens / hour per app (`10,000` / user) | 10 req / sec | HTTP `429 DATA_QUOTA_EXCEEDED` (optional micro-billing via `finance:pay`) |
| **`SGLang Reasoning Tier` (`Qwen-32B`)** | 25,000 tokens / hour per app (`2,500` / user) | 2 req / sec | HTTP `429 DATA_QUOTA_EXCEEDED` |
| **`Doris Analytics Queries`** | 300 queries / hour per app (cached 60s in Valkey) | 5 req / sec | Serves cached snapshot or `429` |
| **`Temporal Mini App Workflows`** | 50 active/hourly runs per app (`maxExecutionMs: 30s` per activity) | 5 concurrent | Rejects new workflow start with `429` |

### 8.3 Prompt & Payload Guardrails
* **System Prompt Framing:** Mini App `AiCompleteInput` calls cannot override Berry’s root system safety framing; user-supplied `system` messages are wrapped as developer context instructions beneath the platform boundary.
* **Output Sanitization:** Structured JSON responses from SGLang are validated against the caller’s `jsonSchema` before returning to the WebView.

---

## 9. Clustered Valkey Migration Strategy (CloudNativePG Parity)

To eliminate the single-instance Valkey bottleneck from Phase 1 while preserving compatibility with **BullMQ**, **`@nestjs/cache-manager`**, and **`@socket.io/redis-adapter`**:

1. **Operator Selection:** Deploy the **Valkey Operator (`valkey-io/valkey-operator`)** on Kubernetes (mirroring CloudNativePG’s declarative CRD workflow) with 3 primary shards + 3 read/failover replicas backed by OpenStack Cinder PVCs.
2. **Hash-Tag Key Prefixing (Critical for Cluster Mode):**
   * Configure **BullMQ** queues with a hash-tagged prefix (`prefix: '{berry:bull}'`) so multi-key Lua scripts (`EVALSHA`) hash to a single cluster slot and never throw `CROSSSLOT Keys in request don't hash to the same slot`.
   * Configure **`@socket.io/redis-adapter`** and rate-limiter Lua keys with `{berry:ws}` and `{data:quota:<appId>}` hash tags.
3. **Zero-Downtime Cutover:**
   * Step 1: Provision the Valkey Cluster alongside the Phase 1 standalone Valkey pod.
   * Step 2: Drain BullMQ active jobs during a brief maintenance window, switch `REDIS_URL` / cluster seed nodes in `ConfigMap`, and restart `server` pods.
   * Step 3: Warm read-through caches (`commerce:products:*`, `analytics:*`) automatically on traffic resumption.

---

## 10. Phase 2 Implementation Roadmap

| Milestone | Scope | Key Deliverables |
| :--- | :--- | :--- |
| **M1: OpenStack & Clustered Valkey** | Infrastructure & HA Caching | Deploy OpenStack via Kolla Ansible (Nova, Cinder, Neutron + GPU passthrough); migrate Kubernetes workloads from Minikube; cut over single Valkey to Valkey Cluster with `{hashtag}` prefixes. |
| **M2: SeaTunnel & Apache Doris** | Streaming Ingestion & OLAP | Deploy Doris (`FE` + `BE` on Cinder) and SeaTunnel pipelines ingesting NATS `APP_STREAM` + CloudNativePG CDC into `berry_dw` (`DECIMAL(38,0)` minor units). |
| **M3: SGLang + Qwen & Temporal** | AI Serving & Workflow Engine | Deploy SGLang GPU pods (Qwen Instruct + Embedding tiers) and Temporal Server + `berry-data-core` / `berry-data-miniapp` workers. |
| **M4: `@project/domain-data` & BFF** | Contracts & Core Services | Implement `libs/domain/data`, `DomainDataModule` (`AnalyticsQueryService`, `AiGatewayService`, `DataWorkflowService`), and wire internal merchant digests + dispute triage. |
| **M5: Mini App Bridge Exposure** | Ecosystem PaaS | Add `data:ai`, `data:analytics`, `data:workflows` scopes to `@project/miniapp-sdk`, expose `window.MiniAppBridge.data.*`, and enable Valkey token quotas. |

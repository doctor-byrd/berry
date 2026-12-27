# Mango (Artificial Intelligence Platform) — Architecture & Implementation Plan — DRAFT v 1.1 (SUBJECT TO CHANGE NOT FINAL)

* **Scope:** Standalone, self-hosted, multi-tenant **neuro-symbolic** AI-native Hybrid Transactional/Analytical Processing (HTAP), GraphRAG, Formal Verification, and Durable Workflow Automation platform built in its own independent Nx monorepo (`@mango/*`). Designed around strict separation of concerns, Mango decouples high-throughput analytical ingestion, transactional state, graph topology, neural inference, deterministic programmatic execution, formal SMT constraint solving, and durable external automation into specialized layers behind a single NestJS BFF and framework-free TypeScript SDK (`@mango/sdk`).

## Core Technologies
* **Control Plane & SDK:** NestJS (`apps/mango-server`), TypeORM, Zod, `@mango/sdk` (`@mango/sdk-core`, `@mango/domain-sense`, `@mango/domain-reason`, `@mango/domain-act`)
* **Transactional & Event Spine:** CloudNativePG (PostgreSQL), Valkey (caching, BullMQ job queues, rate limits, idempotency), NATS JetStream (transactional outbox & event streaming), MinIO (S3-compatible artifact & document storage)
* **Sense (HTAP & Graph):** Apache SeaTunnel (streaming/CDC ingestion), Apache Doris (real-time OLAP + vector/hybrid search), FalkorDB (low-latency multi-hop property graph)
* **Reason (Neuro-Symbolic AI — Neural + Programmatic + Formal SMT):** SGLang (CPU/GPU LLM & embedding inference running quantized Qwen models for local dev & OpenStack production), LangChain.js (`@langchain/core`, `@langchain/openai`, `@langchain/langgraph`), `@pydantic/monty` (sub-millisecond sandboxed Python code execution inside Node.js `worker_threads`), `z3-solver` (Microsoft Z3 SMT theorem prover compiled to WebAssembly/TypeScript running inside isolated `worker_threads` for formal constraint solving, CEGIS self-refinement loops, and invariant verification)
* **Act (Governed Durable Automation):** Temporal (`@temporalio/client`, `@temporalio/worker`, `@temporalio/workflow`, `@temporalio/activity`) — internal durable workflow orchestration engine managed by platform operators and exposed via curated, schema-validated Action Templates gated by Z3 policy invariants and native Temporal Signal approval workflows
* **Identity & Substrate:** Authentik (OIDC PKCE for human users + M2M client credentials / tenant API keys), Helm on OpenStack Kubernetes

> **Guiding Constraint:** **BFF-first encapsulation & local-dev ergonomics** — external clients (web consoles, partner platforms, microservices, and enterprise API consumers) interact exclusively with Mango's NestJS BFF (`/v1/*`) via `@mango/sdk`. Raw Doris SQL, Cypher queries, SGLang endpoints, Monty sandboxes, Z3 SMT workers, and Temporal gRPC endpoints/Web UI are never exposed directly to callers. The entire stack runs locally on a developer laptop using consumer CPU-quantized Qwen models, Wasm-based Z3, and Temporal Server, and scales horizontally onto OpenStack Kubernetes via Helm.

---

## 1. Responsibilities & Boundaries

Mango is organized around a closed-loop **Sense → Reason (Neural + Symbolic) → Act** pipeline governed by a multi-tenant control plane:

1. **Control Plane (`CoreModule` + `IdentityModule`):**
   * Owns tenant provisioning (`tenants`), Authentik OIDC/M2M token verification, tenant-scoped API keys (`mg_live_...`), RBAC (`owner | admin | developer | service`), usage quotas, idempotency enforcement, and the Postgres Transactional Outbox.
2. **Sense Layer (`SenseModule` — HTAP & GraphRAG):**
   * **Ingestion:** Accepts high-throughput structured events (`POST /v1/sense/events`), NATS JetStream streams, and PostgreSQL CDC pipelines via Apache SeaTunnel.
   * **Analytical Store (Apache Doris):** Stores append-only event facts, time-series metrics, and dense vector embeddings (`ARRAY<FLOAT>`) for sub-second aggregations and hybrid semantic search.
   * **Graph Store (FalkorDB):** Maintains tenant-isolated property graphs (`mango_t_{tenantId}`) for multi-hop relationship traversal, entity resolution, and GraphRAG context assembly.
3. **Reason Layer (`ReasonModule` — Neuro-Symbolic Inference, Sandboxed Code & SMT Verification):**
   * **Neural Inference (SGLang):** Serves OpenAI-compatible chat/tool-calling completions and embeddings backed by lightweight Qwen models (e.g., `Qwen2.5-3B/7B-Instruct-AWQ/GGUF` on CPU/GPU + `Qwen3-Embedding-0.6B`), leveraging SGLang's RadixAttention prefix caching for repeated graph/schema system prompts.
   * **Orchestration & CEGIS Loops (LangChain.js / LangGraph):** Executes stateful multi-step retrieval, autoformalization (translating natural language + GraphRAG context into structured constraint schemas), and Counterexample-Guided Inductive Synthesis (CEGIS) repair loops when Z3 detects logical contradictions (`unsat`).
   * **Sandboxed Deterministic Compute (`@pydantic/monty`):** Runs LLM-generated pure Python logic inside an isolated `node:worker_threads` worker using `@pydantic/monty`—providing microsecond startup, strict memory/instruction/time limits, and zero access to the host filesystem, environment variables, or network sockets.
   * **Formal Symbolic Verification (`z3-solver`):** Executes Microsoft's Z3 SMT solver inside an isolated `node:worker_threads` pool (`Z3WorkerRunner`) to prove satisfiability (`sat | unsat | unknown`), solve multi-variable optimization/scheduling constraints, extract minimal `unsat` conflict cores, and enforce formal mathematical invariants over GraphRAG state and candidate actions.
4. **Act Layer (`ActModule` — Formally Guarded Durable Execution via Temporal):**
   * **Curated Action Registry:** Manages platform-approved Temporal Workflow definitions (`ActionTemplate`) with strict Zod input/output schemas, declarative Z3 pre-flight invariant rules (`z3InvariantRule`), per-tenant credential/secret bindings, native Temporal Signal approval gates, and deterministic replay audit trails.
   * **Durable Activity Bridges:** Executes resilient, retry-bounded Activities for outbound SaaS connectors (Slack, Linear, QuickBooks, Stripe, webhooks) as well as HMAC-signed internal service calls into consuming enterprise systems.

**It does NOT own:** upstream consumer transactional systems of record (such as core banking ledgers, e-commerce checkouts, ERP databases, or real-time media transport), which remain owned by the external applications integrating with Mango.

### BFF-First & Tenant Isolation Rule

* **Zero Direct Engine Exposure:** Callers never connect to Doris (`:9030/:8030`), FalkorDB (`:6379`), SGLang (`:30000`), or Temporal Frontend gRPC (`:7233`) / Temporal Web UI (`:8080`). Kubernetes `NetworkPolicy` restricts ingress on all data/compute pods strictly to `mango-server`, `mango-worker`, and `mango-temporal-worker` pods.
* **Hard Multi-Tenancy:** Every query, graph traversal, vector search, Monty execution, Z3 solver context, and Temporal workflow dispatch is scoped by `tenantId` resolved from the caller's verified JWT or API key:
  * **CloudNativePG:** Row-level tenant scoping (`tenant_id` composite indexes) on all operational tables.
  * **Apache Doris:** Partitioned/clustered by `tenant_id` with mandatory parameterized `WHERE tenant_id = ?` predicate injection in `DorisQueryBuilder`.
  * **FalkorDB:** Dedicated graph namespace per tenant (`GRAPH.QUERY mango_t_{tenantId} ...`).
  * **Monty & Z3 Worker Pools:** Ephemeral per-invocation solver contexts (`new Context()`) destroyed immediately after evaluation, with host fact bindings strictly filtered by `tenantId`.
  * **Temporal:** Dedicated Temporal Namespace per Mango tenant (`mango-t-{tenantSlug}`, with configurable retention period), provisioned automatically during tenant onboarding.

---

## 2. Monorepo Layout (`mango/`)

~~~text
mango/
├── apps/
│   ├── mango-server/                 # NestJS BFF & BullMQ worker runtime
│   │   └── src/
│   │       ├── core/                 # CNPG TypeORM, OutboxPoller, NATS, Valkey, MinIO, Idempotency
│   │       ├── identity/             # Authentik OIDC/M2M, API keys, Tenant provisioning saga
│   │       ├── sense/                # Event ingestion, SeaTunnel pipelines, Doris & FalkorDB clients
│   │       ├── reason/               # SGLang client, LangGraph CEGIS pipelines, Monty & Z3 worker runners
│   │       └── act/                  # Curated ActionTemplates, Z3 pre-flight gate, Temporal client & callbacks
│   ├── mango-temporal-worker/        # Dedicated Temporal Workflow & Activity worker fleet
│   │   └── src/
│   │       ├── workflows/            # Deterministic TypeScript Temporal workflows (signals, timers, sagas)
│   │       └── activities/           # Side-effect activities (SaaS connectors, HMAC webhooks, BFF callbacks)
│   ├── mango-console/                # Operator & tenant self-service admin UI (Next.js / React)
│   └── mango-server-e2e/             # Live integration test suite against K8s / Docker Compose
├── libs/
│   ├── sdk-core/                     # Framework-free HttpClient, 401 refresh queue, SdkError, PageOpts
│   ├── domain-sense/                 # SenseContract, event/query/graph DTOs & Zod schemas
│   ├── domain-reason/                # ReasonContract, GraphRAG, agent, Monty & Z3 constraint DSL schemas
│   ├── domain-act/                   # ActContract, ActionTemplate & execution run DTOs
│   ├── sdk/                          # Unified @mango/sdk entrypoint (createMangoClient)
│   └── shared-types/                 # Server-only TypeORM entities, BullMQ job enums, NATS subjects
├── deploy/
│   └── helm/
│       └── mango/                    # Umbrella Helm chart (BFF, workers, Temporal, CNPG, Doris, FalkorDB, SGLang)
└── docker-compose.dev.yml            # Single-command local dev stack (CPU SGLang + Qwen + Temporal)
~~~

---

## 3. Data Model (CloudNativePG — PostgreSQL)

Mango uses CloudNativePG (`mango-pg` cluster) for transactional control-plane state, Temporal persistence/visibility stores (isolated databases `temporal` and `temporal_visibility`), outbox events, and audit logs. Analytical facts and vector embeddings live in Apache Doris, while multi-hop relationships live in FalkorDB.

| Table | Purpose & Key Columns |
| :--- | :--- |
| `tenants` | `id` (UUID), `slug` (unique, e.g., `'acme-corp'`), `name`, `plan` (`starter \| pro \| enterprise`), `temporal_namespace` (e.g., `'mango-t-acme-corp'`), `falkordb_graph_name`, `status` (`provisioning \| active \| suspended`), `created_at`. |
| `tenant_api_keys` | Machine-to-machine credentials for external service callers: `id`, `tenant_id`, `name`, `key_prefix` (`mg_live_`), `key_hash` (SHA-256), `scopes` (`jsonb`), `expires_at`, `revoked_at`. |
| `sense_schemas` | Registered event & entity schemas per tenant: `id`, `tenant_id`, `event_type`, `version`, `json_schema` (`jsonb`), `doris_table`, `graph_projection_rule` (`jsonb`), `status`. |
| `sense_documents` | Knowledge base & unstructured document metadata (raw files in MinIO, chunks/embeddings in Doris, entity links in FalkorDB): `id`, `tenant_id`, `source_uri`, `minio_object_key`, `chunk_count`, `embedding_status`, `created_at`. |
| `reason_agents` | Configured Neuro-Symbolic / GraphRAG / LangGraph pipelines per tenant: `id`, `tenant_id`, `slug`, `name`, `system_prompt`, `model_profile` (`fast_cpu \| balanced \| deep`), `tools_enabled` (`jsonb`), `monty_policy` (`jsonb`), `z3_policy` (`jsonb` — max variables, solver timeout ms, max CEGIS repair rounds, invariant rules), `version`. |
| `reason_runs` | Audit & trace log for LLM/GraphRAG/Monty/Z3 executions: `id`, `tenant_id`, `agent_id?`, `caller_user_id?`, `status`, `prompt_tokens`, `completion_tokens`, `monty_executions`, `z3_checks`, `z3_status` (`sat \| unsat \| unknown \| skipped`), `cegis_iterations`, `latency_ms`, `trace_id`, `created_at`. |
| `act_templates` | Platform-curated Temporal workflow definitions (managed by Mango platform operators): `id`, `slug` (unique, e.g., `'slack.send_alert'`, `'finance.hold_escrow'`), `name`, `description`, `category`, `input_schema` (`jsonb`), `output_schema` (`jsonb`), `z3_invariant_spec` (`jsonb \| null` — formal SMT guardrails evaluated against live Sense state + action input), `temporal_workflow_type` (e.g., `'holdEscrowWorkflow'`), `temporal_task_queue` (e.g., `'mango-act-default'`), `execution_timeout_seconds`, `requires_approval` (`boolean`), `allowed_tenants` (`jsonb \| null`), `status`. |
| `act_executions` | Idempotent execution log for every triggered action: `id`, `tenant_id`, `template_id`, `idempotency_key`, `caller_user_id?`, `input_payload` (`jsonb`), `output_payload` (`jsonb`), `z3_proof_status` (`verified \| violated \| skipped`), `z3_unsat_core` (`jsonb \| null`), `status` (`queued \| awaiting_approval \| rejected_by_policy \| running \| succeeded \| failed \| timed_out`), `temporal_workflow_id` (e.g., `'act-{tenantId}-{idempotencyKey}'`), `temporal_run_id`, `error_message`, `created_at`. |
| `event_outbox` | Transactional Outbox table (drained via `SELECT ... FOR UPDATE SKIP LOCKED` to NATS JetStream). |

---

## 4. Event Surface (NATS JetStream)

Stream: `MANGO` (`mango.*`). Written atomically inside CloudNativePG transactions and drained by `OutboxPollerService` using `FOR UPDATE SKIP LOCKED`.

| Event Subject | Payload (Key Fields) | Consumers |
| :--- | :--- | :--- |
| `mango.tenant.created` | `tenant_id`, `slug`, `plan` | Tenant provisioning saga (FalkorDB graph init, Doris tenant partition check, Temporal Namespace registration via `WorkflowService.registerNamespace`) |
| `mango.sense.batch_ingested` | `tenant_id`, `event_type`, `count`, `batch_id` | FalkorDB graph projector, real-time anomaly detector |
| `mango.sense.document_indexed` | `tenant_id`, `document_id`, `chunk_count` | GraphRAG entity extractor (LangChain.js + SGLang) |
| `mango.reason.completed` | `tenant_id`, `run_id`, `agent_slug`, `tokens_used`, `z3_status` | Usage metering, upstream webhook notifier |
| `mango.act.requested` | `tenant_id`, `execution_id`, `template_slug`, `z3_proof_status` | `ActDispatcherProcessor` (BullMQ worker starting Temporal Workflow execution) |
| `mango.act.approval_granted` | `tenant_id`, `execution_id`, `approved_by`, `temporal_workflow_id` | `ActApprovalSignaler` (sends Temporal `approveAction` Signal to awaiting workflow) |
| `mango.act.rejected_by_policy` | `tenant_id`, `execution_id`, `template_slug`, `z3_unsat_core` | Security/compliance audit alert, agent feedback loop |
| `mango.act.completed` / `.failed` | `tenant_id`, `execution_id`, `template_slug`, `temporal_run_id`, `status` | Upstream platform callbacks (webhook / event bridge), audit log |

---

## 5. Deep-Dive: Sense Layer (HTAP + GraphRAG)

1. **Streaming & Batch Ingestion (SeaTunnel + BFF)**
   * **HTTP Event Ingestion (`POST /v1/sense/events`):** Accepts single or batched domain events (`Idempotency-Key` supported), validates payloads against `sense_schemas` (Zod/JSON Schema), and writes to a high-throughput Apache Doris Stream Load buffer (batched in Valkey / micro-flushed every 250ms or 1,000 rows to prevent Doris tablet compaction storms).
   * **CDC & Broker Connectors (Apache SeaTunnel):** For high-volume upstream sources (such as NATS JetStream / Kafka topics and PostgreSQL logical replication slots), Apache SeaTunnel runs declarative pipelines that transform and sink records directly into Doris tables and emit graph edge mutations to FalkorDB.

2. **Hybrid Analytical & Vector Storage (Apache Doris)**
   * **OLAP Aggregations:** Duplicate/Aggregate key tables partitioned by `(tenant_id, DATE(event_time))` deliver sub-second rollups (e.g., conversion funnels, fraud velocity windows, operational telemetry).
   * **Dense Vector & Full-Text Search:** Doris `ARRAY<FLOAT>` columns with HNSW vector indexes paired with inverted full-text indexes store document and catalog embeddings generated by SGLang (`Qwen3-Embedding`), enabling single-query hybrid retrieval (BM25 + Cosine Similarity) filtered strictly by `tenant_id`.

3. **Multi-Hop Graph Engine (FalkorDB)**
   * **Tenant-Isolated Property Graphs:** Each tenant gets a dedicated graph key (`mango_t_{tenantId}`), eliminating cross-tenant Cypher traversal leakage.
   * **GraphRAG Context Assembly:** `GraphRagService` combines:
     1. Vector/Keyword Entry Points from Apache Doris (finding top-*k* semantically relevant entities or documents).
     2. 2-to-3 Hop Neighborhood Expansion in FalkorDB (retrieving connected users, transactions, orders, assets, or historical incidents).
     3. Structured Context Serialization fed into SGLang with RadixAttention prefix caching and optionally projected into immutable Z3 axioms for downstream reasoning.

---

## 6. Deep-Dive: Reason Layer (SGLang + LangChain.js + `@pydantic/monty` + `z3-solver`)

Mango's Reason layer separates **probabilistic perception/synthesis** (neural) from **imperative calculation** (Monty) and **declarative formal logic** (Z3):

1. **Developer-Friendly LLM Inference (SGLang + Qwen)**
   To ensure Mango runs smoothly on a developer laptop (CPU-only) as well as OpenStack CPU/GPU nodes without code changes:
   * **OpenAI-Compatible Gateway:** `SglangClient` speaks standard OpenAI `/v1/chat/completions` and `/v1/embeddings` APIs via `@langchain/openai`.
   * **Model Profiles (Config-Driven):**
     * **Local / CPU Dev Profile:** `Qwen/Qwen2.5-3B-Instruct-GGUF` (`Q4_K_M`) or `Qwen/Qwen3-4B` running via SGLang CPU backend (`--device cpu`) alongside `Qwen/Qwen3-Embedding-0.6B`—requiring < 6 GB RAM and zero GPU hardware.
     * **OpenStack Production Profile:** `Qwen/Qwen2.5-14B-Instruct-AWQ` or `Qwen/Qwen3-32B` on OpenStack GPU nodes (e.g., L40S/A100) with RadixAttention enabled so shared GraphRAG schema prefixes are cached in KV memory across requests.
   * **Structured Outputs & Autoformalization:** Uses SGLang's constrained JSON decoding (`response_format: { type: 'json_schema' }`) paired with LangChain.js `.withStructuredOutput(zodSchema)` so LLM responses never fail JSON parsing when emitting either Monty scripts or Z3 constraint ASTs.

2. **Sandboxed Programmatic Reasoning (`@pydantic/monty`)**
   When an agent needs to perform deterministic data transformations, parse tabular Doris query results, or run procedural feature engineering, LangChain.js delegates code execution to `@pydantic/monty`:
   * **Why `@pydantic/monty`?** Unlike Docker containers or full Pyodide runtimes that take hundreds of milliseconds to boot, Pydantic Monty is a minimal, Rust-compiled Python interpreter with native Node.js bindings (`@pydantic/monty`) that starts in microseconds and executes pure Python logic safely.
   * **Worker-Thread Isolation (`MontyWorkerRunner`):**
     * Every Monty invocation runs inside a pooled `node:worker_threads` thread with strict `ResourceLimits`:
       * `maxDurationMs`: 500ms default (2,000ms hard ceiling, enforced by parent-thread `worker.terminate()` watchdog).
       * `maxMemoryBytes`: 32 MB ceiling.
       * `maxRecursionDepth`: 100 frames.
     * **Zero Ambient Capabilities:** Monty has no access to `os`, `sys`, `subprocess`, `fs`, `socket`, `http`, or environment variables.
     * **Explicit Host Function Injection:** `MontyWorkerRunner` exposes only typed, read-only, tenant-scoped host functions into the Monty sandbox (e.g., `query_metric(metric_name, params)`, `get_graph_neighbors(node_id, depth)`), which validate inputs via Zod before touching Doris or FalkorDB.

3. **Formal SMT Constraint Solving & Verification (`z3-solver`)**
   When an agent must solve combinatorial scheduling/allocation problems, verify policy compliance, or prove that a proposed action cannot violate business invariants, LangGraph invokes `Z3WorkerRunner`:
   * **Why `z3-solver`?** While `@pydantic/monty` computes *forward* expressions from known inputs, Z3 searches *backwards* across symbolic variables (`Int`, `Real`, `Bool`, `BitVec`, `String`, arrays, and quantifiers) to find a mathematically valid assignment (`sat` + witness model) or prove no valid assignment exists (`unsat` + minimal conflict core).
   * **Restricted Constraint DSL Compiler (`ConstraintDslCompiler`):**
     * Small local models (`Qwen2.5-3B`) are not asked to generate raw Z3 code. Instead, SGLang constrained decoding forces Qwen to emit a typed JSON Constraint AST (`variables`, `axioms`, `assertions`, `objectives`) validated by `@mango/domain-reason` Zod schemas.
     * `ConstraintDslCompiler` deterministically compiles the validated JSON AST into native `z3-solver` API calls inside an ephemeral `Z3.Context()`, binding live Doris metrics and FalkorDB graph properties as immutable ground axioms.
   * **CEGIS Self-Refinement Loop (LangGraph):**
     * If Z3 returns `unsat` (e.g., a proposed payout routing or resource schedule violates a tenant rate limit or graph dependency), `Z3WorkerRunner` extracts the named conflicting assertions (`unsatCore`) and passes them back to Qwen in a bounded LangGraph repair loop (`maxCegisIterations`, default 3) until Z3 proves `sat` or cleanly aborts with a formal explanation.
   * **Worker-Thread & Solver Watchdog Isolation (`Z3WorkerRunner`):**
     * Runs `z3-solver` (WebAssembly build) inside a dedicated `node:worker_threads` pool on `mango-worker` pods so heavy SMT searches never block the NestJS event loop.
     * Enforces dual timeouts: Z3's internal `solver.set('timeout', 500)` parameter (returning `unknown` cleanly on hard formulas) plus a parent-thread `worker.terminate()` watchdog (2,000ms hard ceiling) and V8/Wasm heap ceiling.

---

## 7. Deep-Dive: Act Layer (Formally Guarded Temporal Workflows)

1. **Operator-Managed Durable Execution Engine & Z3 Pre-Flight Gate**
   * **Strict Encapsulation:** Temporal Server (`temporal-frontend`, `temporal-history`, `temporal-matching`, `temporal-worker` backed by CloudNativePG) is deployed as an internal stateful service managed exclusively by Mango platform operators. End-users and external SDK consumers never access Temporal gRPC endpoints or the Temporal Web UI directly.
   * **Curated Action Templates (`act_templates`):** Platform engineers author, test, and version-control deterministic TypeScript Temporal Workflows (`apps/mango-temporal-worker/src/workflows/`) and idempotent Activities (`apps/mango-temporal-worker/src/activities/`), then register them in Mango's `act_templates` table with:
     * A semantic slug (e.g., `slack.send_alert`, `shopify.sync_order`, `finance.hold_escrow`, `webhook.dispatch`).
     * Strict Zod Input & Output Schemas (`inputSchema`, `outputSchema`).
     * **Declarative Z3 Invariant Spec (`z3InvariantSpec`):** Optional formal SMT rules evaluated before workflow dispatch (e.g., asserting `proposed_hold_amount <= verified_escrow_balance && risk_score < threshold && !is_sanctioned_node` using live facts hydrated from Doris and FalkorDB). If Z3 proves `unsat`, `ActService` immediately blocks execution with status `rejected_by_policy` and records the `z3_unsat_core`.
     * **Native Temporal Signal Approval Gate (`requiresApproval: true`):** When enabled, the Temporal Workflow enters a durable `workflow.condition(() => approved, approvalTimeout)` wait state (setting execution status to `awaiting_approval`) until a tenant admin or human operator approves via `POST /v1/act/executions/:id/approve`, which sends an `approveAction` Signal directly to the running workflow—surviving worker restarts, long approval windows, and compensation rollbacks cleanly.

2. **Execution & Durable Completion Flow**

        Caller (Consuming App / Agent / SDK)
          ↓ POST /v1/act/executions  { templateSlug, input, idempotencyKey }
        Mango BFF (ActService)
          ↓ validates tenant permission + Zod inputSchema + Idempotency-Key
          ↓ if template.z3InvariantSpec exists: hydrates Sense facts → runs Z3WorkerRunner pre-flight proof
          ↓ if unsat: persists act_executions ('rejected_by_policy') + emits mango.act.rejected_by_policy
          ↓ if sat/skipped: persists act_executions ('queued') + writes mango.act.requested to Outbox
        ActDispatcherProcessor (BullMQ Worker)
          ↓ resolves tenant's Temporal Namespace + template (temporal_workflow_type, temporal_task_queue)
          ↓ calls Temporal Client: workflow.start(workflowType, { workflowId: `act-${tenantId}-${idempotencyKey}`, ... })
        Temporal Server + Mango Temporal Worker (`apps/mango-temporal-worker`)
          ↓ executes deterministic workflow (optionally awaits `approveAction` Signal with durable timer)
          ↓ runs retry-policy-governed Activities (external SaaS APIs, HMAC webhooks, or saga compensations)
          ↓ final Activity reports validated output to Mango BFF internal completion endpoint (HMAC-SHA256 signed)
        Mango BFF
          ↓ validates output against template.outputSchema, updates act_executions ('succeeded')
          ↓ emits mango.act.completed

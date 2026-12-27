# Platform Scaling & Infrastructure Migration — DRAFT v 1.1 (SUBJECT TO CHANGE NOT FINAL)

* **Supersedes / Extends:** `Platform-Architecture.md` (Phase 2 Transition)
* **Depends on:** `Identity.md`, `Finance.md`, `Commerce.md`, `Communications.md`, `Social.md`, `Mini-App.md`, `Ramp-Mini-App.md`, `Data.md`
* **Scope:** Transitioning Berry's v1 Kubernetes deployment (raw YAML manifests + single shared self-hosted Supabase Postgres instance) into a production-hardened, horizontally scalable Phase 2 cloud substrate built on OpenStack, Helm, and CloudNativePG (CNPG) — while establishing clean network and operational boundaries with the standalone Mango (Data domain) cluster.

## Core Technologies
* **Cloud Substrate:** OpenStack (Nova compute flavors, Cinder CSI block storage, Octavia Load Balancers, Swift/MinIO S3 object storage, Neutron security groups)
* **Packaging & Release Management:** Helm v3 umbrella + domain subcharts (`deploy/helm/berry/`) with environment overlays (`values-dev.yaml`, `values-staging.yaml`, `values-prod.yaml`)
* **Database Layer:** CloudNativePG (CNPG) operator managing domain-isolated HA PostgreSQL clusters (`berry-core-pg`, `berry-ledger-pg`, `berry-commerce-pg`, `berry-social-pg`) with automated failover, read replicas, and continuous WAL PITR to MinIO/Swift
* **Stateful Messaging & Edge:** Clustered NATS JetStream (3-node R3 streams), Valkey Sentinel/Cluster, clustered ejabberd (WebSocket sticky routing), and horizontally scaled LiveKit SFU + dedicated `WasmHookRunner` worker pods

> **Guiding Constraint:** Zero-downtime, blast-radius-isolated evolution — eliminate single-database IOPS contention and manual YAML drift without rewriting application domain logic. Preserve Berry's contracts-first NestJS BFF and `@project/platform-sdk` boundaries while separating stateful workloads by failure domain and scaling profile.

---

## 1. Architectural Shift: v1 vs. Phase 2

| Layer | v1 (Pilot Architecture) | Phase 2 (`Scaling.md` Target) | Operational Benefit |
| :--- | :--- | :--- | :--- |
| **Cloud Substrate** | Generic single-cluster K8s dev/pilot nodes | OpenStack (dedicated CPU, Storage, and Edge node pools via Nova + Cinder + Octavia) | Predictable bare-metal/VM IOPS, automated L4/L7 load balancing, and full data sovereignty. |
| **Deployment Packaging** | Raw Kubernetes manifests (`infra/k8s/*.yaml`) | Helm v3 umbrella chart + modular subcharts (`deploy/helm/berry/`) | Atomic `helm upgrade --install`, deterministic rollbacks, SHA-pinned digests, and DRY values per env. |
| **PostgreSQL Topology** | Single shared Supabase Postgres instance across all domains | CloudNativePG (CNPG) domain-isolated HA clusters (Primary + Async Read Replicas) | Isolates Blnk financial ledger IOPS from Vendure catalog queries and Pleroma timelines; native K8s failover (< 15s RTO). |
| **Outbox & Worker Isolation** | Valkey distributed locks on outbox + in-process `WasmHookRunner` | Postgres `FOR UPDATE SKIP LOCKED` outbox + dedicated `berry-wasm-worker` deployment | Eliminates Valkey lock-expiry races and prevents 60 Hz multiplayer Wasm ticks from starving HTTP BFF latency. |
| **Real-Time Edge (ejabberd / LiveKit)** | Single-replica edge pods | Clustered ejabberd (Mnesia/CNPG backend + Octavia session affinity) + multi-node LiveKit SFU + COTURN | Supports tens of thousands of concurrent mobile WebSocket and cellular WebRTC connections. |
| **Analytics & AI (Data Domain)** | Deferred (SeaTunnel / Doris placeholders) | Connected to standalone Mango cluster (`tenantSlug: 'berry'`) over private Neutron network | Offloads OLAP, GraphRAG, Z3 verification, and SGLang inference onto Mango's specialized nodes. |
---

## 2. OpenStack Infrastructure Topology

Berry deploys onto an OpenStack-backed Kubernetes cluster (e.g., Cluster API OpenStack / Magnum / Kubespray) partitioned into four dedicated node pools using Kubernetes labels and taints:

### 2.1 Node Pool Allocation (Nova Flavors)

| Node Pool (`node-role`) | OpenStack Flavor Profile | Workloads Scheduled |
| :--- | :--- | :--- |
| `stateless-app` | High-clock vCPU, moderate RAM (e.g., `c2.4xlarge`) | `berry-bff` (HPA 3–20 pods), `berry-bullmq-worker`, `berry-outbox-poller`, `ramp-server`, `authentik`, `firefly`. |
| `wasm-realtime` | Dedicated CPU, strict cgroup isolation | `berry-wasm-worker` (`WasmHookRunnerService` running `node:worker_threads` for authoritative LiveKit Data Rooms). |
| `stateful-db` | High-IOPS NVMe/SSD local or Cinder QoS volume-attached (`i2.4xlarge`) | CloudNativePG primary & replica pods, NATS JetStream (3-node), Valkey, FalkorDB. |
| `media-edge` | High network bandwidth, public floating IP / Octavia binding | `ejabberd` cluster, LiveKit SFU (`hostNetwork: true` or dedicated UDP port range `50000-60000`), `coturn` (TURN/STUN for cellular NAT traversal). |

### 2.2 Storage, Networking & Secrets (Cinder, Octavia, Swift, Vault/ESO)
* **Block Storage (Cinder CSI):**
  * Define two Kubernetes `StorageClass` tiers: `cinder-nvme-fast` (retain policy, `volumeBindingMode: WaitForFirstConsumer`) for CloudNativePG WAL/data volumes and NATS JetStream, and `cinder-standard` for general stateful caches.
* **Object Storage (MinIO / OpenStack Swift):**
  * Retain S3-compatible MinIO (distributed erasure-coded mode across 4+ Cinder volumes, or backed by OpenStack Swift S3 gateway) for Mini App `.zip` bundles, Commerce/Social media, LiveKit recordings, and CloudNativePG Barman WAL archives.
* **Load Balancing & Ingress (OpenStack Octavia):**
  * **HTTP/REST & WebSocket Ingress (`envoy-gateway` / `ingress-nginx`):** Provisioned as an Octavia L7/L4 LoadBalancer with TLS termination (`cert-manager`), routing `/v1/*` to `berry-bff` and `/ws` (XMPP WebSocket) with `SOURCE_IP` / cookie session affinity to `ejabberd`.
  * **WebRTC Media (LiveKit + COTURN):** Exposed via Octavia UDP/TCP load balancers (or direct floating IPs on `media-edge` nodes) with `coturn` on TCP 443 / UDP 3478 so mobile clients on restrictive cellular carriers connect reliably.
* **Secrets Management:**
  * External Secrets Operator (ESO) syncing from OpenStack Barbican (or HashiCorp Vault) into Kubernetes Secrets—removing plaintext secrets from Helm `values.yaml` files.
---

## 3. CloudNativePG (CNPG) Database Architecture & Migration

### 3.1 Domain-Isolated CNPG Clusters
Rather than running one monolithic Postgres instance, Phase 2 splits Berry's persistence into four isolated CloudNativePG `Cluster` CRDs so heavy queries or vacuum cycles in one domain can never degrade financial ledger latency:

| CNPG Cluster Name | Instances | Databases Hosted | Backup & Pooling Policy |
| :--- | :--- | :--- | :--- |
| `berry-core-pg` | 3 (1 Primary + 2 Sync/Async Replicas) | `berry_bff` (Identity, MiniApps, Comm metadata, Data bindings, Outbox), `authentik` | Built-in CNPG PgBouncer Pooler (transaction mode, `default_pool_size: 40`); continuous WAL archiving + daily base backups to MinIO (`s3://cnpg-backups/core`). |
| `berry-ledger-pg` | 3 (1 Primary + 1 Quorum Sync Replica + 1 Async Replica) | `blnk`, `firefly`, `ramp` | `synchronous_commit = on` (`minSyncReplicas: 1`) for zero-RPO financial durability; read replica dedicated to hourly reconciliation & Mango SeaTunnel CDC. |
| `berry-commerce-pg` | 2 (1 Primary + 1 Read Replica) | `vendure` | Read replica serves high-volume catalog browse & seller payout projections; primary handles checkout mutations. |
| `berry-social-pg` | 2 (1 Primary + 1 Read Replica) | `pleroma` | Isolated from core/ledger IOPS; WAL PITR to MinIO (`s3://cnpg-backups/social`). |

### 3.2 Zero-Downtime Migration Strategy (Supabase Postgres → CNPG)
Migrating from the v1 shared Supabase Postgres database to domain-isolated CNPG clusters executes in four controlled stages:

1. **Provision & Baseline (Parallel Run):**
   * Deploy the CNPG operator and instantiate `berry-core-pg`, `berry-ledger-pg`, `berry-commerce-pg`, and `berry-social-pg` via Helm.
   * Verify Barman S3 WAL archiving to MinIO and test point-in-time restore on staging before moving production data.
2. **Logical Replication Seeding (`pg_dump` + Logical Subscriptions):**
   * Configure PostgreSQL logical replication (`CREATE PUBLICATION` on v1 Supabase Postgres → `CREATE SUBSCRIPTION` on each target CNPG cluster, scoped to each domain's tables/database) so CNPG clusters catch up continuously with zero write downtime.
   * Verify row counts, sequence values (`setval`), and Blnk double-entry trial balances (`sum(debits) === sum(credits)`) across both databases.
3. **Maintenance Window Cutover (< 5 Minutes):**
   * Enable Berry's maintenance/read-only gate on `berry-bff` and pause BullMQ workers + `OutboxPollerService`.
   * Wait for logical replication lag (`pg_stat_subscription.latest_end_lsn`) to reach 0 bytes, advance all Postgres sequences (+1000 safety buffer), and drop the replication subscriptions.
   * Run `helm upgrade berry` pointing `DATABASE_URL`, `BLNK_DB_URL`, `VENDURE_DB_URL`, and `PLEROMA_DB_URL` to the new CNPG `-rw` (read-write) and `-ro` (read-only) service endpoints.
4. **Post-Cutover Verification & Decommission:**
   * Resume workers, run a smoke transaction + reconciliation check (`RECONCILE_LEDGER`), keep v1 Supabase Postgres in read-only standby for 7 days, then decommission.

### 3.3 TypeORM + CNPG PgBouncer Compatibility Rule
* All NestJS pods connect to `berry-core-pg-pooler-rw` running in transaction pooling mode.
* TypeORM datasource configuration must set `extra: { prepare: false }` (disabling named server-side prepared statements) and execute `OutboxPollerService` batch claims via `SELECT * FROM event_outbox WHERE status = 'pending' ORDER BY created_at ASC LIMIT 100 FOR UPDATE SKIP LOCKED` inside an explicit transaction.

---

## 4. Helm Chart Architecture (`deploy/helm/berry/`)

Berry's Kubernetes manifests are consolidated into a versioned umbrella Helm chart with independent subcharts so teams can upgrade the NestJS BFF without touching stateful database or media charts:

~~~text
deploy/helm/berry/
├── Chart.yaml                      # Umbrella chart declaring subchart dependencies
├── values.yaml                     # Safe defaults, resource requests/limits, image digests
├── values-dev.yaml                 # Single-replica dev/CI overrides
├── values-staging.yaml             # Multi-pod staging on OpenStack
├── values-prod.yaml                # Full HA replicas, HPA autoscaling, PodDisruptionBudgets
└── charts/
    ├── berry-bff/                  # NestJS API deployment, HPA, Service, Ingress, NetworkPolicy
    ├── berry-workers/              # Split deployments: `bullmq-worker`, `outbox-poller`, `wasm-worker`
    ├── berry-cnpg/                 # CloudNativePG Cluster, Pooler, and ScheduledBackup CRDs
    ├── berry-messaging/            # Clustered NATS JetStream + Valkey Sentinel
    ├── berry-fintech/              # Blnk (+ `blnk workers` sidecar), FireFly III, Besu/EVM connector, Ramp
    ├── berry-commerce/             # Vendure API + Vendure Worker
    ├── berry-social/               # Pleroma (with CI-enforced `federating: false` ConfigMap) + FalkorDB
    └── berry-realtime/             # Clustered ejabberd (`mod_http_api` enabled) + LiveKit SFU + COTURN
~~~

### Helm Operational Guardrails
* **Immutable Image Digests:** Production `values-prod.yaml` pins every third-party container (`pleroma`, `blnk`, `firefly`, `vendure`, `ejabberd`, `livekit`, `nats`, `valkey`) by `tag@sha256:...`.
* **PodDisruptionBudgets (PDBs) & Anti-Affinity:** All stateful pods (CNPG, NATS, Valkey, ejabberd) enforce `podAntiAffinity` across OpenStack availability zones/hosts and `minAvailable: 1` PDBs so voluntary node drains never cause downtime.
* **Automated Migrations Hook:** `berry-bff` runs TypeORM migrations via a Helm pre-upgrade `Job` (`helm.sh/hook: pre-upgrade`) with an advisory lock before rolling out new BFF pods.
---

## 5. Component Scaling & Resilience Hardening

### 5.1 Outbox & Worker Pod Separation (`berry-workers`)
Splitting background execution out of the HTTP API pods prevents CPU-heavy jobs from degrading mobile API p99 latency:

* **`berry-bff` (HTTP/WS Gateway):** Stateless pods scaled via HPA (CPU > 65% or HTTP p95 > 150ms), handling REST, OIDC, and Socket.IO (backed by `@socket.io/redis-adapter` on Valkey).
* **`berry-outbox-poller`:** Dedicated deployment using Postgres `FOR UPDATE SKIP LOCKED` to relay `event_outbox` rows to NATS JetStream (R=3 replicated streams)—replacing v1's Valkey lock pattern.
* **`berry-bullmq-worker`:** Processes async sagas (`ProvisioningCoordinatorService`, `BundleValidatorProcessor`, `SellerOnboardingProcessor`, D+1 payouts, hourly `RECONCILE_LEDGER`).
* **`berry-wasm-worker`:** Isolated on the `wasm-realtime` node pool; hosts `WasmHookRunnerService` (`node:worker_threads`) for authoritative LiveKit Data Rooms (20–60 Hz game/state loops) so rogue or compute-dense Mini App `.wasm` modules cannot impact API pods.

### 5.2 Real-Time Edge Scaling (ejabberd + LiveKit)
* **ejabberd Clustering:** Multiple ejabberd nodes join a single Erlang cluster (`ejabberdctl join_cluster`) sharing `berry-core-pg` (for MAM archive persistence) and Valkey (for session routing), fronted by an Octavia LoadBalancer with `SOURCE_IP` persistence for long-lived WebSocket connections.
* **LiveKit SFU Scaling:** Multi-node LiveKit deployment using shared Valkey for distributed room state and COTURN for UDP/TCP media relay across mobile NATs.
* **Non-Blocking Onboarding Gate:** Update `ProvisioningCoordinatorService` and mobile `app/provisioning.tsx` so users enter the 4-tab app shell as soon as core services (`BLNK`, `EJABBERD`) reach `ready`, while Social (Pleroma/FalkorDB) and Commerce (Vendure) degrade gracefully to "provisioning" banners if an upstream pod is temporarily saturated.

### 5.3 Berry ↔ Mango (Data Domain) Private Networking
* Berry and Mango deploy as separate Helm releases on OpenStack Kubernetes (either in adjacent namespaces `berry-prod` / `mango-prod` or separate clusters peered over an OpenStack Neutron private network).
* Kubernetes `NetworkPolicy` allows egress from `berry-bff` and `berry-seatunnel` strictly to Mango's BFF (`mango-server:3000`) and Doris Stream Load (`doris-fe:8030`), and allows ingress from Mango's durable Temporal Activity workers (`mango-temporal-worker`) strictly to Berry's HMAC-verified `InternalServiceGuard` endpoints (`/v1/finance/internal/*`, `/v1/comm/internal/*`).

---

## 6. Observability, SRE Guardrails & Disaster Recovery

1. **Unified Telemetry Stack (`kube-prometheus-stack` + Loki + Tempo):**
   * **Metrics:** Prometheus scrapes NestJS (`prom-client`), CNPG (`postgres_exporter` built-in), NATS JetStream (`prometheus-nats-exporter`), Valkey, Blnk, ejabberd, and LiveKit.
   * **Distributed Tracing:** OpenTelemetry (`@opentelemetry/sdk-node`) propagates `x-request-id` and W3C `traceparent` headers across Berry BFF → NATS JetStream → BullMQ → Mango BFF → Mango Temporal Workflows.
2. **Critical Pager Alerts (Pilot & Production Gate):**
   * **Financial Integrity:** Any non-zero diff in `finance_reconciliation_runs` (automatically trips treasury sweep circuit breaker + pages on-call).
   * **Event & Saga Health:** Messages landing in `dlq.*` NATS subjects, `event_outbox` lag > 30s, or `user_provisionings` stuck in `blocked` state.
   * **Database & Edge Health:** CNPG replication lag > 5s, PgBouncer waiting client queue > 10, or COTURN allocation failures.
3. **Backup & DR Objectives:**
   * **Ledger Cluster (`berry-ledger-pg`):** RPO = 0 (synchronous replica + continuous WAL to MinIO/Swift), RTO < 15s (automated CNPG failover).
   * **Core, Commerce & Social Clusters:** RPO < 1 minute (continuous WAL archiving to MinIO/Swift), RTO < 30s.

---

## 7. Phase 2 Migration & Scaling Roadmap

* **Stage S0 (OpenStack & Helm Foundation):**
  * Provision OpenStack Kubernetes node pools (`stateless-app`, `wasm-realtime`, `stateful-db`, `media-edge`), Cinder CSI StorageClasses, Octavia LoadBalancers, and External Secrets Operator.
  * Convert all v1 manifests into `deploy/helm/berry/` subcharts and validate full `server-e2e` (23/23 tests) on a fresh Helm-deployed staging cluster.
* **Stage S1 (CloudNativePG Cutover & Worker Split):**
  * Deploy the 4 domain-isolated CNPG clusters with MinIO/Swift WAL PITR, migrate v1 Supabase Postgres via zero-downtime logical replication, and switch `OutboxPollerService` to `FOR UPDATE SKIP LOCKED`.
  * Split `berry-wasm-worker` and `berry-bullmq-worker` into independent Helm deployments.
* **Stage S2 (Real-Time Edge Clustering & Onboarding Resilience):**
  * Scale ejabberd (multi-node cluster) and LiveKit + COTURN behind Octavia, verify cellular WebRTC/XMPP performance, and enable non-blocking feature-level onboarding gates.
* **Stage S3 (Mango Data Domain Peering & Production Autoscaling):**
  * Peer `berry-prod` with `mango-prod` (`Data.md`), activate SeaTunnel NATS/CNPG-replica ingestion into Mango Doris, authorize `mango-temporal-worker` ingress for Z3-verified Act callbacks, enable HPA policies across `berry-bff` and workers, and complete full chaos/failover game days (CNPG primary kill, NATS node drain).

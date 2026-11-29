# Social Domain — Architecture & Implementation Plan - DRAFT v 1.0 (SUBJECT TO CHANGE NOT FINAL)

Depends on: `Sdk-Architecture.md`

Core technology: GoToSocial (ActivityPub server)
Composed by: Top-level SDK (@superapp/sdk) → SocialContract
Depends on: Identity (provisioning saga, identity mapping), Communications (media reuse), Infra (NATS, Postgres, Valkey, FalkorDB, MinIO)

---

## 1. Purpose & Scope

Social brings ActivityPub-powered social features (profiles, posts, timelines, follows, notifications) into the super app. Critical constraint: we will not federate with other services. GoToSocial is used purely as a robust, well-supported open-source social engine — its data model (actors, notes, follows, outbox/inbox) and API surface — running as a private node within our k8s cluster.
In scope for v1:

    Private social graph per user (post, like, boost, reply, follow, block, notify)
    Timelines: home, local (all in-network posts), hashtag
    Media attachments via existing MinIO storage path
    Merchant/creator profiles surfaced from Commerce sellers (seller storefronts get a social presence)

Out of scope for v1 (explicitly deferred):

    Federation to external instances (disabled; see §2)
    Full-text search across posts (use GTS built-in only if sufficient; otherwise P2)

---

## 2. Federation Policy (Non-Negotiable for v1)

GoToSocial speaks ActivityPub natively; "not federating" is a configuration + network posture, not a code change:

- Config: GTS_FEDERATION_ALLOWED_DOMAINS left empty; instance configured as private; sign-up closed (accounts created only via Nest provisioning).
- Network: egress from the GTS pod restricted at the k8s NetworkPolicy level so it cannot deliver to external domains; inbound federation endpoints blocked at the ingress (only /api/v2/* internal paths exposed to Nest).
- Rationale: this preserves the option to enable federation later (flip config + policy) without schema changes, while guaranteeing zero leakage today. Documented as an operational invariant, tested by CI check against deployed config.

---

## 3. Identity Bridging

Reuses the established pattern:

- Provisioning saga step (from Identity domain): create GTS account per user via admin API, store mapping in `social_identities(internal_user_id, gts_actor_id, gts_username, status)`
- Username derivation: `{handle}@internal` where handle comes from Identity profile (collision handling: append numeric suffix, stored once, never regenerated).
- Soft-delete cascade: Identity's deletion saga calls Social's `deactivate(user)` → GTS account disabled via admin API, content tombstoned locally; purge after grace period mirrors Finance/Commerce.

Nest holds the GTS admin token (single system credential, per shared decision). Clients authenticate only to Nest with their session; Nest proxies with the admin token and enforces per-user authorization by checking that actions target the caller's mapped actor.

---

## 4. Event Model

Streams (NATS, consumer groups, outbox-published):

Buyer-facing (read path is Valkey-cached, short TTL):

| Event | Emitted when | Consumers |
| :--- | :--- | :--- |
| `social.account.provisioned` | saga step completes | Identity coordinator |
| `social.post.created` | post published | Analytics hook (P2), Commerce seller-feed projector |
| `social.follow.changed` | follow/unfollow | Notification router, FalkorDB graph projector |
| `social.user.deactivated` | deletion saga | Coordinator ack, FalkorDB graph cleanup |

No webhooks exist from GTS to us; Nest learns state changes only through its own proxied commands (command-driven projection). This is acceptable because all writes flow through Nest anyway.

---

## 5. BFF Surface (Nest modules)

- SocialModule — proxy endpoints (REST, validated DTOs) over GTS REST API v2:
    - `GET /v1/social/profile/:handle`
    - `POST /v1/social/posts`
    - `GET /v1/social/timelines/home|local|hashtag/:tag`
    - `POST /v1/social/posts/:id/like|boost|reply`
    - `POST/DELETE /v1/social/follows/:handle` 
    - `GET /v1/social/notifications`
    - `POST /v1/social/media (multipart → MinIO → attach)`
- SocialProvisioningModule — saga steps, reusing ProvisionerService machinery
- Mapping table + SocialIdentityService
- Rate limiting per user on write endpoints (GTS has internal limits; ours protect the shared admin token quota and give consistent 429 semantics to clients)

---

## 6. Data Ownership

- Post content lives in GTS's DB (source of truth); Nest stores no copies except projections needed for cross-domain features (e.g., seller-post ↔ product link table `commerce_social_links`).
- Follow graph: GTS is the primary source of truth, with relationship edges projected asynchronously into **FalkorDB** via `social.follow.changed` events for multi-hop graph traversals (mutual connections, creator/seller discovery, and feed affinity).
- Home timeline fan-out strategy: pull-based reads in v1 (query GTS directly, cache hot timelines in **Valkey** with short TTL) rather than building a custom fan-out store — revisit if timeline latency becomes an issue.

---

## 7. SDK Contract (@superapp/domain-social)

```ts
interface SocialContract {
  getProfile(handle: string): Promise<Profile>
  listTimelines(kind: 'home' | 'local', opts?: PageOpts): Promise<Paged<Post>>
  searchHashtag(tag: string, opts?: PageOpts): Promise<Paged<Post>>
  createPost(input: CreatePostInput): Promise<Post>
  like(postId: string): Promise<void>
  boost(postId: string): Promise<void>
  follow(handle: string): Promise<void>
  unfollow(handle: string): Promise<void>
  notifications(opts?: PageOpts): Promise<Paged<SocialNotification>>
  uploadMedia(blob: Blob): Promise<MediaRef>
}
```

Types are rail-agnostic (no ActivityPub JSON in client types); pagination normalized to our shared cursor convention.

---

## 8. Security & Privacy

- Private-by-default: users' posts visible only within the network (which is everyone in-app); blocks enforced at GTS level.
- Admin-token proxy means Nest must verify actor ownership on every mutating call — implemented as a guard that resolves caller→actor mapping and rejects mismatches (403).
- Media: served through MinIO signed URLs (existing pattern), no public bucket.

---


## 9. Roadmap

- P0: provisioning saga step + mapping table; profile read/write vertical slice (getProfile, createPost, home timeline) behind SDK contract.
- P1: follows, notifications, media uploads, hashtag/local timelines; rate limiting; CI contract test against staging GTS.
- P2: seller↔social integration (Commerce deep links in posts), timeline caching layer, projection tables for trending/analytics; revisit federation posture only if product direction changes.

## Addendum: Resolved Architectural Decisions (v1)

The following decisions resolve the initial open questions for the Social domain, ensuring **GoToSocial** remains an isolated, reliable internal social engine while leveraging the shared platform substrate for discovery and analytics:

1. **GoToSocial Version Pinning & Upgrade Cadence**
   - **Decision:** Pin GoToSocial in Kubernetes manifests using **exact semantic tags + SHA256 image digests** (never `:latest` or floating tags). All version bumps must pass an automated CI gatekeeper suite that spins up an ephemeral GoToSocial instance and validates full conformance against `SocialContract` (`getProfile`, `createPost`, `listTimelines`, `follow`, `uploadMedia`).
   - **Rationale:** Because the Nest BFF proxies user operations through GoToSocial's internal REST API using a single system admin token, strict contract verification prevents upstream pagination, header, or payload changes from breaking mobile clients.

2. **Read-Heavy Features (Trending, Discovery) & Platform Analytics**
   - **Decision:** Never execute ad-hoc analytical or trending queries directly against GoToSocial's API or database. For lightweight v1/P1 in-app discovery, use **FalkorDB** (via `social.follow.changed` and `commerce.order.placed` projections) for creator/seller recommendations and **Valkey sorted sets** (time-decayed counters updated by NATS events) for real-time trending hashtags. Full-text post search is deferred beyond v1. All historical engagement analytics and creator performance dashboards will be handled centrally by **Apache SeaTunnel and Apache Doris** (explicitly out of scope for the current v1 implementation).
   - **Rationale:** Protects GoToSocial and the shared Supabase Postgres instance from heavy read/aggregation contention while keeping the Social domain focused on core social interactions.

3. **ActivityPub Federation Posture**
   - **Decision:** Keep federation **strictly disabled** throughout v1 (`GTS_FEDERATION_ALLOWED_DOMAINS=""`, closed public registration, and Kubernetes `NetworkPolicy` rules blocking external ActivityPub ingress/egress), enforced via an automated CI configuration check.
   - **Rationale:** Prevents external Fediverse moderation liabilities, unauthenticated inbound traffic spikes, and remote media storage bloat on MinIO while preserving the architectural option to enable allowlisted partner federation in the future without schema changes.
   - **Revisit Trigger:** Domestic network maturity paired with automated content moderation pipelines and an explicit product strategy for allowlisted ecosystem interoperability.

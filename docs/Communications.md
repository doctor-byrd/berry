# Communications Domain — Architecture & Implementation Plan - DRAFT v 1.0 (SUBJECT TO CHANGE NOT FINAL)

Depends on: `Sdk-Architecture.md`, `Identity.md`

Scope: real-time messaging (1:1 and group chat), voice/video calls, and media sharing. 
Core technologies: **ejabberd** (XMPP messaging, MAM for history) and **LiveKit** (WebRTC media/real-time sessions). 

Guiding constraint: **v1 pragmatism** — reuse existing infra (Supabase Postgres, Valkey for BullMQ/caching, NATS JetStream, MinIO). The data plane (actual messages/media) flows directly between the mobile client and ejabberd/LiveKit, but the control plane (provisioning, token minting, metadata, moderation) is strictly governed by the Nest BFF.

---

## 1. Responsibilities & Boundaries

The Communications domain owns:

1. **Control plane & metadata** — managing chat room membership, message read receipts, and indexing metadata in Postgres.
2. **Token minting** — generating short-lived, scoped credentials for clients to connect directly to ejabberd (XMPP) and LiveKit (WebRTC).
3. **Event-to-message bridging** — translating platform events (e.g., `finance.transfer.completed`, `commerce.order.placed`) into automated system messages or notifications.
4. **Media egress orchestration** — triggering LiveKit to export recorded sessions or snapshots to the shared MinIO bucket.

It does NOT own: user identities (Identity), message payload encryption at rest (delegated to ejabberd/LiveKit configs), or the actual WebSocket/WebRTC data transport (handled by native mobile SDKs).

### Nest-first rule (Control Plane)

Clients **never** hold long-lived credentials for ejabberd or LiveKit. 
1. Client requests a short-lived token from the Nest BFF (`GET /v1/communications/messaging/token` or `GET /v1/communications/media/token?roomId=xyz`).
2. Nest validates the user's session, checks authorization (e.g., is the user a member of this room?), and mints a token using system credentials.
3. Client uses this token to connect directly to the downstream service. 
4. Token TTL is short (e.g., 5–15 minutes); refresh requires a new BFF call, ensuring immediate revocation capability.

---

## 2. Data Model (Postgres, shared Supabase instance)

Communications-owned tables (schema prefix `comm_`):

| Table | Purpose |
|---|---|
| `comm_user_mappings` | 1:1 mapping of `internal_user_id` to `ejabberd_jid` (e.g., `user123@chat.project.local`) and `livekit_identity`. Created during Identity provisioning. |
| `comm_rooms` | Metadata for group chats/calls: `id`, `name`, `type` (group, support, commerce_order), `created_by`, `livekit_room_name`, `status`. |
| `comm_room_memberships` | Join table: `room_id`, `user_id`, `role` (admin, member), `joined_at`, `left_at`. Enforces who can request a token for a given room. |
| `comm_message_metadata` | Lightweight index for search/unread counts: `room_id`, `last_message_id`, `last_read_message_id` per user. (Actual message bodies live in ejabberd MAM). |

**Idempotency rule:** Token minting and room creation endpoints accept idempotency keys (tracked in Valkey) to prevent duplicate room creation or token generation on network retries.

---

## 3. Event Surface (NATS JetStream)

Stream: `COMMUNICATIONS` (`communications.*`). Uses the same Outbox pattern as Identity and Finance.

**Events consumed:**
- `identity.user.created` → trigger Communications provisioning (create ejabberd account, generate JID, write to `comm_user_mappings`).
- `identity.user.deleted` → disable ejabberd account, remove from active LiveKit rooms (via Server API), mark `comm_user_mappings` as deleted.
- `finance.transfer.completed` → trigger automated "payment receipt" message to the relevant 1:1 or group chat.
- `commerce.order.placed` / `.fulfilled` → trigger automated order status messages to the buyer-seller chat room.
- `miniapp.receipt.card` → project structured Mini App reward/receipt cards (miniapp_card) into the target XMPP room via EjabberdAdminClient.sendReceiptCardToRoom.

**Events emitted:**
- `communications.room.created` / `.updated`
- `communications.user.joined` / `.left` (for audit/moderation purposes, not every single message, to avoid stream spam).
- `communications.dataroom.created`
- `communications.dataroom.closed`

---

## 4. Messaging Architecture (ejabberd)

- **Protocol**: XMPP over BOSH or WebSocket (preferred for mobile).
- **Account Management**: Nest uses the ejabberd HTTP API (with system admin credentials) to create, suspend, or delete accounts. 
- **History**: Relies on XEP-0313 (Message Archive Management - MAM). The mobile client fetches history directly from ejabberd using its short-lived token. Nest does not proxy message history to save bandwidth and complexity.
- **Security**: ejabberd is configured to require SASL or JWT authentication. Nest generates these tokens scoped strictly to the user's JID.

---

## 5. Media & Real-time Architecture (LiveKit)

- **Room Management**: Nest uses the LiveKit Server API (system credentials) to create rooms, set max participants, and configure egress (e.g., "record this call to MinIO bucket `comm-recordings`").
- **Access Control**: Nest mints LiveKit Access Tokens. The token payload includes:
  - `identity`: The user's internal UUID or JID.
  - `name`: Display name.
  - `room`: The specific `livekit_room_name`.
  - `permissions`: `canPublish`, `canSubscribe`, `canPublishData` (scoped based on `comm_room_memberships.role`).
- **Egress**: For compliance or premium features, Nest can trigger a LiveKit Egress API call to save a room recording to MinIO, storing the object path in a `comm_recordings` table (future v1.5/v2).

---

## 6. Provisioning & Deletion Saga Participation

**On `identity.user.created`:**
1. Generate unique, collision-resistant JID (e.g., `u-{uuid}@chat.project.local`).
2. Call ejabberd HTTP API to register the account (idempotent).
3. Write to `comm_user_mappings`.
4. Emit `communications.user.provisioned` to signal completion to the Identity saga coordinator.

**On `identity.user.deleted`:**
1. Update `comm_user_mappings` status to `deleted`.
2. Call ejabberd API to disable/delete the account.
3. (LiveKit requires no pre-provisioning; short-lived tokens simply cease to be minted, and existing tokens expire within minutes).

---

## 7. Nest Module Structure

```
server/src/communications/
  communications.module.ts
  messaging/
    ├── ejabberd.client.ts        # Typed HTTP wrapper for ejabberd Admin API
    └── messaging.controller.ts   # /v1/communications/messaging/token, /metadata
  media/
    ├── livekit.client.ts         # Typed wrapper for LiveKit Server API (create room, mint token)
    └── media.controller.ts       # /v1/communications/media/token, /v1/communications/media/egress
  rooms/
    ├── rooms.controller.ts       # CRUD for group rooms, membership management
    └── rooms.service.ts
  events/
    ├── communications.publisher.ts
    └── event.listeners.ts        # Consumes identity/finance/commerce events for auto-messaging
  dto/                            # zod schemas re-exported from @superapp/domain-communications
```

---

## 8. SDK Contract (`@superapp/domain-communications`)

*Note: The HTTP client in the SDK handles **control plane** operations (metadata, token minting). The actual data plane (sending messages, joining WebRTC) is handled by the mobile app's native XMPP/LiveKit SDKs using the tokens provided by this contract.*

```ts
export interface CommunicationsContract {
  // Control Plane: Messaging
  getMessagingToken(): Promise<{ token: string; jid: string; websocketUrl: string }>;
  getChatHistory(roomId: string, before?: string): Promise<MessagePage>; // Optional: if BFF needs to proxy/sanitize MAM
  markAsRead(roomId: string, messageId: string): Promise<void>;

  // Control Plane: Media / Rooms
  createRoom(input: CreateRoomInput): Promise<RoomDetail>;
  getMediaToken(roomId: string): Promise<{ token: string; wsUrl: string }>;
  getRoomMembers(roomId: string): Promise<RoomMember[]>;
  
  // Admin / Moderation (role-gated)
  kickUser(roomId: string, userId: string): Promise<void>;
  deleteRoom(roomId: string): Promise<void>;
}
```

Deliberately absent: Raw XMPP stanzas or WebRTC SDP handling. The SDK provides the *keys to the door*; the native mobile libraries handle the *room*.

---

## 9. Cross-Domain Integration

- **Finance**: When a P2P transfer completes, Finance emits `finance.transfer.completed`. Communications listens and injects a structured message into the 1:1 chat between payer and payee (e.g., "You sent $50.00 USDC").
- **Commerce**: When a buyer initiates a checkout with a seller, Commerce ensures a `comm_room` exists for `(buyer_id, seller_id)`. Order status events are injected into this room as system messages, providing a unified "chat + commerce" experience.

---

## 10. Roadmap

- **P0 (vertical slice)**: `comm_user_mappings` table, ejabberd provisioning on `identity.user.created`, `getMessagingToken` endpoint, basic 1:1 chat working in mobile app via native XMPP SDK. (Complete)
- **P1**: Group room creation, `getMediaToken` for LiveKit 1:1 voice/video calls, Commerce/Finance event-to-message bridging (automated receipts/updates). (Complete)
- **P2**: Message search indexing (syncing MAM metadata to Postgres/Meilisearch if needed), LiveKit egress to MinIO for call recordings, advanced moderation tools (message deletion, user muting).

---

## Addendum: Data Rooms & Binary Protobuf Streaming (LiveKit Data Channels)

To support low-latency, general-purpose real-time data synchronization across both first-party platform features (live presence, reactions, collaborative state) and third-party Mini Apps (e.g., multiplayer `@galacean/engine` games), the Communications domain extends **LiveKit** with dedicated **Data Rooms** over WebRTC SCTP data channels.

### 1. Control Plane vs. Data Plane Separation

- **Control Plane (Nest BFF & `@project/domain-communications`):** Governs Data Room creation, participant authorization, role scoping (`host`, `player`, `spectator`, `system`), TTL/idle eviction, and explicit room teardown.
- **Data Plane (LiveKit WebRTC Data Channels + `@bufbuild/protobuf`):** Clients connect directly to the LiveKit SFU using short-lived, data-scoped access tokens (`canPublish: false`, `canSubscribe: true`, `canPublishData: role !== 'spectator'`). Payloads are serialized as binary **Protocol Buffer** frames (`Uint8Array`) rather than JSON to keep individual SCTP packets compact (under LiveKit's recommended **15 KiB** per-packet threshold) and minimize serialization overhead on Hermes and Web.

### 2. Standard Platform Protobuf Envelope (`app.comm.v1.DataPacket`)

All binary messages transmitted across LiveKit Data Channels are wrapped in a standardized outer Protobuf envelope so the native Expo host, LiveKit SFU, and server-side workers can inspect routing metadata without decoding third-party application payloads:

```protobuf
syntax = "proto3";
package app.comm.v1;

message DataPacket {
  string topic = 1;            // Routing topic (e.g., "game.state", "game.input", "app.presence")
  string schema_id = 2;        // Optional developer schema identifier (e.g., "chess.v1.Move")
  string sender_id = 3;        // Internal userId or "system:<appId>"
  bool is_authoritative = 4; // True ONLY when emitted by a trusted server participant
  uint64 sequence = 5;         // Monotonic per-sender counter for ordering/dropping stale frames
  bytes payload = 6;           // Domain- or MiniApp-specific serialized Protobuf bytes
}
```

**Security & Anti-Spoofing Invariants:**
- **Authoritative Flag Enforcement:** Any frame originating from a client `participantIdentity` has `is_authoritative` forced to `false` by the Expo host and server bridge; only server-side `system:*` participants may emit `is_authoritative = true`.
- **Delivery Modes:** Senders specify `reliable: true` (ordered, guaranteed SCTP delivery for discrete actions/turns) or `reliable: false` (unordered, low-latency delivery for high-frequency 20–60 Hz state/physics ticks) per packet.

### 3. Execution Modes (Peer-to-Peer vs. Server-Authoritative)

| Mode | Topology | Use Case |
| :--- | :--- | :--- |
| **`p2p`** | Participants publish `DataPacket` frames directly to all peers (or targeted `destinationIdentities`) via the LiveKit SFU with zero BFF hop. | Live cursors, typing/presence indicators, co-browsing, casual peer-to-peer games. |
| **`authoritative`** | Clients publish input frames (`topic: "input.*"`) to `system-host`; `WasmHookRunnerService` joins the room via `@livekit/rtc-node` as `system:<appId>`, runs the Mini App's `mode: 'realtime'` Wasm hook, and broadcasts `is_authoritative = true` state snapshots (`topic: "state.*"`). | Competitive multiplayer games, live auctions, shared state machines, anti-cheat rule enforcement. |

### 4. Data Room Lifecycle & Cleanup

- **Creation (`createDataRoom`):** Persists a `CommRoom` row with `kind = 'data'`, optional `ownerAppId` (binding the room to a Mini App or `null` for first-party platform rooms), `mode` (`'p2p' | 'authoritative'`), `visibility` (`'public' | 'private'`), and `maxParticipants`. Provisions the backing LiveKit room via `LivekitClient` and schedules an idle-reap delayed job in BullMQ.
- **Discovery & Joining (`listDataRooms` / `joinDataRoom`):** Supports matchmaking for open rooms scoped by `appId` or direct join by `roomId` / invite code, minting a short-lived LiveKit token scoped to the caller's role.
- **Teardown (`closeDataRoom`):** Invokes `LivekitClient.deleteRoom(livekitRoomName)` to immediately disconnect all WebRTC peers and release SFU resources, marks `CommRoom.status = 'closed'`, and emits `communications.dataroom.closed` via NATS JetStream.

### 5. Mini App Sandbox Integration (`@project/miniapp-sdk`)

- **Scope Gating:** Requires the `comm:realtime` scope granted by the user during Mini App consent.
- **Zero Token Exposure:** Raw LiveKit access tokens never enter the Mini App `<WebView>`. The Expo host (`<MiniAppWebViewHost>` via `useMiniAppDataRooms`) manages the native `livekit-client` `Room` lifecycle and exposes high-level bridge operations on `window.MiniAppBridge`:
  - `superapp:createDataRoom` / `superapp:joinDataRoom` / `superapp:listDataRooms`
  - `superapp:sendData` (`{ roomId, topic, schemaId?, payloadBase64, reliable?, targetUserIds? }`)
  - `superapp:leaveDataRoom` (automatically invoked on `superapp:close` or WebView unmount)
- **Inbound Event Push:** Native `DataReceived` events from LiveKit are decoded by the host and pushed into the WebView via `window.__miniAppBridgeEvent('comm:dataReceived', packet)`.

---

## Addendum: Resolved Architectural Decisions (v1)

The following decisions resolve the initial open questions for the Communications domain, prioritizing **v1 pragmatism**, shared Postgres IOPS preservation, and seamless cross-domain event integration:

1. **Message History & Search (Client-Side MAM Only)**
   - **Decision:** Rely exclusively on **ejabberd MAM (XEP-0313)** fetched directly by the mobile client for message history in v1. Do not mirror message bodies into Postgres or deploy an external search engine (e.g., Meilisearch) in v1.
   - **Rationale:** Mirroring high-volume chat messages into the shared Supabase Postgres instance creates unnecessary write amplification and risks starving Finance and Commerce of IOPS. Lightweight room previews and unread counts are already covered by `comm_message_metadata`.
   - **Revisit Trigger:** Regulatory eDiscovery mandates or strong user demand for cross-room global keyword search (targeted for P2+).

2. **Push Notifications (Shared Platform `NotificationsModule`)**
   - **Decision:** Centralize FCM and APNs (including VoIP push) delivery in a **shared platform `NotificationsModule`** (in `server/src/notifications`) driven by NATS JetStream events, rather than coupling push infrastructure to the Communications domain.
   - **Rationale:** Finance (`finance.deposit.credited`, `finance.transfer.completed`), Commerce (`commerce.order.placed`), Social (`social.follow.changed`), and Communications (offline XMPP via `mod_push` and incoming LiveKit calls) all require push delivery. A single event-driven consumer avoids duplicating device token registries, retry queues, and provider credentials across domains.

3. **End-to-End Encryption (TLS + Server-Side Trust)**
   - **Decision:** Defer client-side E2EE (e.g., Signal Protocol / OMEMO) in v1. Rely on **TLS in transit** and **server-side trust** with strict BFF room-membership authorization.
   - **Rationale:** Full E2EE breaks core super-app workflows—specifically BFF-injected system messages (payment receipts, order status updates), commerce dispute auditing, and LiveKit server-side egress recordings—while introducing heavy multi-device key synchronization complexity on mobile.
   - **Revisit Trigger:** Product requirement for opt-in, 1:1 "Secret Chats" in a future release without altering standard commerce/group room behavior.

# Master Implementation Roadmap — DRAFT v 1.0 (SUBJECT TO CHANGE NOT FINAL)

Depends on: `Platform-Architecture.md`, `SDK-Architecture.md`, `Identity.md`, `Finance.md`, `Commerce.md`, `Communications.md`, `Social.md`, `Mini-App.md`

Scope: Dependency-ordered execution plan from the completed `CoreModule` substrate through all five core domains (`Identity`, `Finance`, `Commerce`, `Communications`, `Social`), the `Mini App` platform, and post-v1 lifecycle/analytics milestones.

Guiding constraint: **v1 pragmatism** — ship vertical slices end-to-end (BFF → SDK → Expo mobile app) using already-deployed Kubernetes services and verified Nx monorepo packages.

---

Complete Platform Inventory

Our backend BFF, all 8 framework-free TypeScript SDK libraries, all 22 Expo mobile/web screens, and all 8 live `server-e2e` integration test suites (`23/23` passing against Kubernetes) are now built, compiled, and verified—putting us at **100% backend/SDK/E2E completion** for v1, the final signed-in mobile UI smoke walkthrough has been completed. We are now ready for onboarding users for a small scale pilot.

Layer / Phase	Modules & Libraries	Status	What's Built & Running
1. Core Infrastructure & E2E	CoreModule, StorageModule, @project/shared-types, server-e2e	100% Done	Postgres (25+ entities), Outbox poller, 9 NATS JetStream streams, FalkorDB graph, Valkey cache, BullMQ, MinIO storage (auto-bucket init + S3 API :9000), multi-pod Socket.IO, `@bufbuild/protobuf` schemas (`app.comm.v1` / `app.miniapp.v1`), and 8 live `server-e2e` suites (`23/23` tests passing).

2. Shared SDK Suite	@project/sdk-core, @project/domain-identity, @project/domain-finance, @project/domain-commerce, @project/domain-social, @project/domain-communications, @project/miniapp-sdk, @project/platform-sdk	100% Done	Framework-free Zod DTOs, typed contracts, single-flight 401 refresh HttpClient, unified createPlatformClient(config) entrypoint.
3. Identity Domain	DomainIdentityModule (/v1/identity/*)	100% Done	Authentik PKCE + auto-provisioned HMAC webhooks, JWT + refresh token rotation, ProvisioningCoordinatorService, FalkorDB user node projector.
4. Finance Domain	DomainFinanceModule (/v1/finance/*)	100% Done	Blnk double-entry ledger + Hyperledger FireFly / Besu stablecoin custody, auto wallet/address provisioning, P2P transfers (with `referenceId` correlation), QR payment intents, KYC velocity limits, FireFly webhooks, internal Ramp treasury float settlement & stablecoin lifecycle controls (`POST /v1/finance/internal/ramp-settlement`, `tokens/pool/ensure`, `tokens/mint`, `tokens/burn`, `tokens/freeze`, `tokens/unfreeze` via `InternalServiceGuard`), hourly reconciliation & expiry workers.
5. Commerce Domain	DomainCommerceModule (/v1/commerce/*)	100% Done	@urql/core Vendure Admin/Shop clients, seller channel provisioning, multi-vendor seller-grouped cart, Finance escrow checkout (checkoutGroupId), D+1 payout release worker.
6. Social Domain	DomainSocialModule (/v1/social/*)	100% Done	Pleroma Mastodon client, auto account provisioning, shoppable posts, FalkorDB social graph + friend-of-friend suggestions, Valkey trending hashtags.
7. Communications Domain	DomainCommunicationsModule (/v1/comm/*)	100% Done	ejabberd HTTP API + LiveKit token/SFU service, auto XMPP/LiveKit provisioning, DMs & group rooms, LiveKit Data Rooms (`/v1/comm/data-rooms/*` supporting `p2p` & `authoritative` binary Protobuf `DataPacket` channels), NATS receipt projectors (`payment_receipt`, `order_placed`, `order_shipped`, `dispute_opened`, `miniapp_card`).
8. Mini App Platform	DomainMiniappsModule (/v1/miniapps/*)	100% Done	BFF: MinIO `.zip` bundle hosting, `fflate` static validator worker, Ed25519 manifest signing, `isOfficial` first-party app support, consent grants, `MiniappScopesGuard` + `@RequireScopes(...)` wired across all 5 domains. Mobile: `bundle-manager.ts`, `bridge-script.ts`, `bridge-handler.ts` (`getContext`, `getWallet`, `requestPayment`, `shareToFeed`, `close`), `MiniAppWebViewHost`, `MiniAppConsentSheet`, `MiniAppPaymentSheet`, Mini App Store (`miniapps/index.tsx`), Runtime (`miniapps/[appId].tsx`), and Developer Portal (`miniapps/developer.tsx`).
9. Mobile App (mobile/)	Expo SDK 56 + expo-router + NativeWind v4 + `@ant-design/react-native` + `@tanstack/react-query`	100% Done (Live & Bundling)	All 22 routes across Auth/Provisioning, 4-tab shell (`Home`, `Chats`, `Services`, `Profile`), XMPP + platform-split LiveKit Calls (`[callId].native.tsx` + `[callId].tsx`), Wallet (`Overview`, `Transfer`, `Receive`, `Scan`, `Deposit`, `Withdraw`), Commerce (`Catalog`, `Product Detail`, `Cart`, `Orders`, `Public Storefront`, `Seller Onboard`, `Seller Dashboard`), Social (`Timeline`, `Thread`, `Profile`, `Bookmarks`), and Mini Apps implemented with `@ant-design/react-native` verified live with user signup + full-stack provisioning.

---

## Phase 0: SDK Foundation & Multi-Pod BFF Guardrails

**Goal:** Establish contracts-first monorepo packages and ensure multi-pod Socket.IO and error-handling readiness before implementing domain business logic.

1. **Scaffold Nx SDK Libraries (`libs/`):**
   - `libs/sdk-core`: Implement framework-free `HttpClient` (`fetch`-based, Bearer injection via `getToken()`, **401 refresh request queueing**, `x-request-id` correlation header, `zod` runtime parsing, and normalized `SdkError`) plus `TokenStorage` adapter (`expo-secure-store` on native, memory/storage on web).
   - `libs/domain/identity`, `finance`, `commerce`, `social`, `communications`: Scaffold `types/` (Zod schemas), `contracts/` (`*Contract` interfaces), and `client/` (thin Promise-based HTTP clients aligned with `@tanstack/react-query`).
   - `libs/sdk`: Compose `createClient()` aggregating all five domain clients and a `socket.io-client` realtime channel wrapper.
2. **Multi-Pod Realtime & Push Notifications (`CoreModule` / `NotificationsModule`):**
   - Upgrade `NotificationGateway` with `@socket.io/redis-adapter` backed by Valkey (`REDIS_URL`) so `sendToUser(recipientId, ...)` routes reliably across horizontally scaled NestJS pods.
   - Implement shared `NotificationsModule` (`CoreJobActions.SEND_PUSH_NOTIFICATION` for FCM/APNs/VoIP) driven by NATS JetStream domain events.
3. **Global BFF Edge Guardrails (`server/src/main.ts`):**
   - Configure global `ValidationPipe` (`class-validator`), `SdkErrorExceptionFilter` (normalizing errors to `{ ok: false, error: { code, message, details, requestId } }`), and `x-request-id` correlation middleware.

---

## Phase 1: Identity Vertical Slice (Join-Key Backbone)

**Goal:** Transition from raw Authentik ID tokens to Nest-signed session JWTs, persist user provisioning state, and execute the multi-service provisioning saga.

1. **Database Entities (`shared-database.ts`):**
   - Extend `User` with `authentikSub`, `displayName`, and `status` (`provisioning | active | suspended | deleted_pending | deleted`).
   - Add `UserExternalAccount`, `UserProvisioning`, `AuthSession` (refresh token rotation + reuse detection), and `WebhookInbox`.
2. **OIDC PKCE & Nest-Signed JWT Flow (`server/src/domain/identity/`):**
   - Implement `OidcService` (`openid-client` + `@nestjs/jwt`): `GET /v1/identity/auth/url`, `POST /v1/identity/auth/token` (code exchange → upsert `User` → enqueue `identity.user.created` via `EventBusService.enqueue` → mint 15-min Nest JWT + 30-day refresh token), `POST /v1/identity/auth/refresh`, and `POST /v1/identity/auth/logout` (Valkey denylist).
   - Implement `WebhooksController` (`POST /v1/identity/webhooks/authentik` with HMAC verification + `WebhookInbox` idempotency).
   - Update `JwtStrategy` (`passport-jwt`) to validate Nest-signed JWTs and attach `{ userId, sid, role, kycTier }` to `req.user`.
3. **Provisioning Coordinator & First Provisioners (`ProvisioningCoordinatorService`):**
   - Subscribe to `identity.user.created` (`cg-identity-provisioning`) and fan out BullMQ jobs (`IdentityJobActions.PROVISION_USER_SERVICE`) for `vendure`, `blnk`, `firefly`, `pleroma`, `ejabberd`, `livekit`, and `falkordb`.
   - Ship the **FalkorDB** (`MERGE (u:User {id: $userId})`) and **Vendure** provisioners first to verify end-to-end saga tracking (`GET /v1/identity/me/provisioning`).
4. **Expo Mobile Vertical Slice (`apps/mobile/`):**
   - Wire `expo-auth-session` + `expo-secure-store` + `@superapp/sdk` (`client.identity.*`) + `@tanstack/react-query` login flow and provisioning status gate.

---

## Phase 2: Finance Domain (Custodial Stablecoin Ledger)

**Goal:** Provision Blnk wallets and FireFly deposit addresses on user signup, and deliver instant internal P2P and QR payments (single USD stablecoin, 100% custodial in v1).

1. **Database Entities & Idempotency Guard (`server/src/domain/finance/`):**
   - Create `FinanceWallet`, `FinanceLedgerRef`, `FinancePaymentIntent`, `FinanceTransfer`, `FinanceChainAccount`, `FinanceDeposit`, `FinanceWithdrawal`, and `FinanceReconciliationRun`.
   - Implement a reusable `@Idempotent()` interceptor backed by Valkey (`SET idemp:{userId}:{key} ... NX EX 86400`) on all mutating Finance routes.
2. **Downstream Adapters & Provisioner:**
   - Implement `BlnkClient` (`@blnkfinance/blnk-typescript`) using integer minor units for balances and double-entry postings.
   - Implement `FireflyClient` (`@hyperledger/firefly-sdk`) for deposit address derivation, deposit confirmation watching, and on-chain withdrawal execution (`FinanceJobActions.EXECUTE_WITHDRAWAL`).
   - Register Finance's `identity.user.created` provisioner (`cg-finance-provisioner`) to create the user's Blnk account and request a FireFly deposit address.
3. **Core BFF Endpoints (`/v1/finance`):**
   - Implement `GET /wallet`, `GET /transactions`, `POST /transfers` (enforcing Authentik-backed KYC tier guards + Valkey daily velocity limits + FalkorDB trust checks), `POST /intents` (Static & HMAC-signed Dynamic QR), `GET /intents/:id`, `POST /intents/:id/capture`, and `POST /intents/:id/cancel`.
   - Schedule `FinanceJobActions.EXPIRE_PAYMENT_INTENT` and `FinanceJobActions.RECONCILE_LEDGER` (detection + circuit breaker alerting, human resolution).
4. **Expo Mobile Vertical Slice:**
   - Wallet home screen (balances + `@shopify/flash-list` statement), QR code generator/scanner, and P2P transfer confirmation flow.

---

## Phase 3: Commerce Domain (Multi-Vendor Vendure Marketplace)

**Goal:** Enable seller onboarding (`Channel = Seller`), single-seller grouped cart checkouts, and Finance-backed escrow with automatic commission splits.

1. **Database Entities & Vendure Clients (`server/src/domain/commerce/`):**
   - Create `Seller` (`userId`, `channelId`, `channelToken`, `commissionRate`, `status`), `CommerceIdentity` (encrypted per-channel Vendure shop `authToken` + `cartToken`), and `CommerceDispute`.
   - Build typed `VendureAdminClient` and `VendureShopClient` (GraphQL over `axios`, never exposed to mobile).
2. **Seller Provisioning Saga:**
   - `POST /v1/commerce/sellers/onboard` → enqueues `CommerceJobActions.PROVISION_SELLER_CHANNEL` → creates Vendure Channel + root Collection → emits `commerce.seller.provisioned`.
3. **Buyer & Seller BFF Endpoints (`/v1/commerce`):**
   - **Buyer:** `GET /sellers`, `GET /products` (Valkey-cached, invalidated on `commerce.product.updated`), `POST /cart/*`, `POST /checkout` (with optional `checkout_group_id`; executes Finance `reserve` → Vendure order placement → `commerce.order.placed` → Finance `capture` with commission split), `GET /orders`, and `POST /orders/:id/return` (linked to buyer-seller `comm_room`).
   - **Seller (`role:seller` guard):** `POST/PATCH /seller/products`, `GET /seller/orders`, `POST /seller/orders/:id/fulfil` (schedules `CommerceJobActions.RELEASE_SELLER_PAYOUT` for D+1), and `GET /seller/payouts`.
4. **Expo Mobile Vertical Slice:**
   - Marketplace browse feed, seller storefront, seller-grouped cart screen, checkout flow, and order status tracker.

---

## Phase 4: Communications Domain (XMPP Messaging + LiveKit Calls)

**Goal:** Deliver direct-to-ejabberd messaging and LiveKit audio/video calls bootstrapped by BFF short-lived tokens and automated payment/order receipts.

1. **Database Entities & Provisioner (`server/src/domain/communications/`):**
   - Create `CommUserMapping` (`userId`, `ejabberdJid`, `livekitIdentity`), `CommRoom`, `CommRoomMembership`, and `CommMessageMetadata`.
   - Register ejabberd provisioner (`cg-comms-provisioner`) on `identity.user.created` via ejabberd Admin HTTP API.
2. **Control Plane & Token Minting (`/v1/communications`):**
   - Implement `GET /messaging/token` (mints 15-min scoped JWT/SASL credentials for ejabberd WebSocket).
   - Implement `POST /rooms` and `GET /media/token?roomId=...` (mints scoped `AccessToken` via `livekit-server-sdk`).
3. **Cross-Domain Event-to-Message Bridge:**
   - Subscribe to `finance.transfer.completed` and `commerce.order.placed` / `.fulfilled` → inject structured system receipt cards into the relevant 1:1 or buyer-seller `CommRoom` via ejabberd Admin API.
4. **Expo Mobile Vertical Slice:**
   - Chat inbox (`comm_message_metadata`), 1:1 and order chat screen (`strophe.js` over WebSocket + client-side MAM history), and audio/video call screen (`@livekit/react-native`).

---

## Phase 5: Social Domain (Private Pleroma + FalkorDB Discovery)

**Goal:** Launch a private, non-federated social network with timelines, MinIO media attachments, and FalkorDB graph recommendations.

1. **Database Entities & Provisioner (`server/src/domain/social/`):**
   - Create `SocialIdentity` (`userId`, `gtsActorId`, `gtsUsername`) and `CommerceSocialLink` (linking seller posts to Commerce products).
   - Register Pleroma provisioner (`cg-social-provisioner`) on `identity.user.created` alongside an automated CI check verifying `GTS_FEDERATION_ALLOWED_DOMAINS=""`.
2. **BFF Proxy & Graph Projection (`/v1/social`):**
   - Wrap Pleroma `/api/v2/*` (via `masto` / `axios` using system admin token + strict caller-actor ownership guard): `GET /profile/:handle`, `POST /posts`, `GET /timelines/home|local|hashtag/:tag` (Valkey-cached), `POST/DELETE /follows/:handle`, and `POST /media` (reusing `StorageModule` MinIO).
   - Project `social.follow.changed` into **FalkorDB** (`(u1)-[:FOLLOWS]->(u2)`) for creator/seller discovery and update Valkey sorted sets for real-time trending hashtags.
3. **Expo Mobile Vertical Slice:**
   - Social feed (`@shopify/flash-list`), post composer with MinIO image upload, profile screens, and "Who to Follow" discovery powered by FalkorDB.

---

## Phase 6: Mini App Platform

**Goal:** Enable third-party and official first-party web Mini Apps inside a hardened `react-native-webview` + `expo-file-system` sandbox with SHA-256/Ed25519 bundle verification, scoped JWTs, and mandatory native payment confirmation sheets.

1. **Database Entities & Bundle Pipeline (`server/src/domain/miniapps/` — Complete):**
   - Implemented `MiniApp` (`isOfficial` flag for first-party apps), `MiniAppVersion` (`bundleSha256`, `manifestSignature`), and `MiniAppGrant` entities wired in `DomainMiniappsModule`.
   - Implemented bundle upload (`MinIO` storage via `StorageService.generatePresignedDownloadUrlByKey`), static security validation (`BundleValidatorProcessor` with `fflate`), and platform Ed25519 manifest signing (`MiniappSignerService`).
2. **Scoped JWT, Scope Guards & Official Ramp Core Hooks (`server/src/domain/` — Complete):**
   - Mint short-lived (`15m`, `aud: 'miniapp'`) scoped JWTs (`app_id`, `sid`, `role`, `kycTier`, `scopes[]`) on launch (auto-granting requested scopes for `isOfficial: true` apps), revocable via `DELETE /v1/miniapps/:appId/grant` and Valkey session denylist checks (`JwtStrategy`).
   - Wired `MiniappScopesGuard` + `@RequireScopes(...)` across `IdentityController`, `FinanceController`, `CommerceController`, `SocialController`, and `CommunicationsController`.
   - Implemented `InternalServiceGuard` (domain-separated HMAC-SHA256 derived from `JWT_SECRET` + `InternalServiceGuardDefaultOptions`) and `FinanceInternalController` (`POST /v1/finance/internal/ramp-settlement`) backed by Blnk `@ramp_treasury_float`, `@ramp_merchant`, and `@ramp_fee_revenue` accounts for the upcoming Official Fiat Ramp Mini App (`Ramp-Mini-App.md`).
3. **SDK & Expo WebView Sandbox (`libs/miniapp-sdk` + `mobile/src/` — Complete):**
   - Built `@project/miniapp-sdk` (`MiniAppScopeSchema`, `MiniAppManifestSchema`, `GetWalletResponseSchema`, `RequestPaymentPayloadSchema` with `referenceId` & `payeeUserId`, `BridgeRequestMessage`, `BridgeResponseMessage`, and `MiniAppsClient`).
   - Built client sandbox business logic (`lib/bundle-manager.ts` with SHA-256 + Ed25519 verification and `expo-file-system` extraction, `lib/bridge-script.ts` exposing `window.MiniAppBridge`, and `lib/bridge-handler.ts`) and Ant Design components (`MiniAppWebViewHost`, `MiniAppConsentSheet`, and `MiniAppPaymentSheet` with `expo-local-authentication`).
   - Wired the Services Hub (`(tabs)/services.tsx`), Mini App Store (`miniapps/index.tsx`), sandboxed runtime (`miniapps/[appId].tsx`), and Developer Portal (`miniapps/developer.tsx`).

---

## Mobile Client Implementation (`mobile/`) — Completed

### Architecture & Shared Foundations
- [x] **Platform Contracts Reference (`docs/Platform-Contracts.md`):** Documented all 6 `@project/platform-sdk` contracts (`identity`, `finance`, `commerce`, `social`, `comm`, `miniapps`) and Zod DTO schemas.
- [x] **Clean Expo Router Structure & Ant Design UI (`mobile/src/`):**
  - All components and screens implemented with **`@ant-design/react-native` + NativeWind v4**.
  - `mobile/src/app/` strictly houses Expo Router routes and `_layout.tsx` files.
  - `mobile/src/components/` houses modular UI & domain components (`auth/`, `chat/`, `miniapps/`, `navigation/`, `social/`).
  - `mobile/src/lib/` houses SDK clients, XMPP session manager, bundle verifier, bridge scripts, and design tokens.
  - `mobile/src/stories/` and `mobile/src/tests/` isolated outside `app/` so Storybook stories and Jest specs do not register as URL routes.

### 1. Identity, Auth & Core Shell
- [x] **Root & Tab Navigation (`app/_layout.tsx`, `app/(tabs)/_layout.tsx`):** Wired `QueryClientProvider`, `AuthProvider`, `AntProvider`, `TopHeader`, and 4-tab `BottomTabBar` (`Home`, `Chats`, `Services`, `Profile`).
- [x] **Auth & Provisioning (`app/login.tsx`, `app/provisioning.tsx`):** OIDC + PKCE login flow, secure token persistence, and async feature provisioning status polling.
- [x] **Home & Profile (`app/(tabs)/index.tsx`, `app/(tabs)/profile.tsx`):** Live wallet balance card, 4-column squircle services & Mini App launcher grid, social feed highlights, unified Identity + Social profile summary, KYC badge, and account lifecycle actions.

### 2. Communications & Real-Time Calls
- [x] **Modular XMPP & GiftedChat Layer (`lib/xmpp-client.ts`, `components/chat/*`):** Implemented `AppXmppSession` (`@xmpp/client`), `ChatListRow`, `ReceiptBubbleCard`, `StickerBubble`, and `ChatMessageRenderers`.
- [x] **Inbox & Thread (`app/(tabs)/chats.tsx`, `app/chats/[roomId].tsx`):** Real-time conversation list with unread counts, New DM user search bottom-sheet `Modal`, MUC/DM messaging, quick stickers, in-chat payment/shop shortcuts, and audio/video call triggers.
- [x] **LiveKit Calls (`app/calls/[callId].native.tsx`, `app/calls/[callId].tsx`):** Integrated `@livekit/react-native` encrypted voice & video call stage (`registerGlobals()`, remote/PiP camera tracks, mic/camera controls, and `endCall`) on iOS/Android with a Web-safe fallback screen.

### 3. Finance & Wallet
- [x] **Wallet Overview (`app/wallet/index.tsx`):** Available & escrow-reserved balances, on-chain deposit address display, quick actions, and direction-filtered transaction statement.
- [x] **P2P Transfers (`app/wallet/transfer.tsx`):** Recipient `@handle`/UUID search, `BigInt` decimal-to-minor-unit conversion, biometric/passcode confirmation (`expo-local-authentication`), and `Idempotency-Key` protection.
- [x] **QR Receive & Scan/Pay (`app/wallet/receive.tsx`, `app/wallet/scan.tsx`):** Open-amount and fixed-amount payment intent generation (`createIntent` / `cancelIntent`) with scannable `QRCode`, native payload sharing, and two-step QR resolution & capture (`resolveIntent` → `captureIntent`).
- [x] **On-Chain Deposits & Withdrawals (`app/wallet/deposit.tsx`, `app/wallet/withdraw.tsx`):** QR deposit address viewer with auto-refreshing confirmation status, EVM `0x` address validation, `MAX` balance helper, biometric confirmation, and `requestWithdrawal`.

### 4. Commerce (Buyer & Seller)
- [x] **Marketplace Catalog & Product Detail (`app/commerce/index.tsx`, `app/commerce/products/[sellerId]/[productId].tsx`):** Search bar, Featured Storefronts carousel, seller filter pills, 2-column product grid, image gallery, variant selector, quantity stepper, direct seller chat trigger, and sticky `Add to Cart` / `Buy Now` bar.
- [x] **Multi-Vendor Cart & Buyer Orders (`app/commerce/cart.tsx`, `app/commerce/orders.tsx`):** Seller-grouped `UnifiedCart`, quantity controls, shipping address form, wallet escrow checkout, order status tracking, linked order chat (`commRoomId`), and return/dispute requests.
- [x] **Public Storefront & Seller Portal (`app/commerce/sellers/[sellerId].tsx`, `app/commerce/seller/onboard.tsx`, `app/commerce/seller/index.tsx`):** Public seller storefront, seller onboarding with auto-slugification, and 3-tab Seller Dashboard (`Orders` + shipment fulfilment modal, `Products` + listing creator & enable/disable toggle, `Payouts` ledger).

### 5. Social
- [x] **Modular Post Component (`components/social/PostCard.tsx`):** Timeline post row with tappable `#hashtags`, image attachments, shoppable `taggedProduct` cards, and optimistic Reply / Repost / Like / Bookmark actions.
- [x] **Timeline, Threads, Profiles & Bookmarks (`app/social/index.tsx`, `app/social/posts/[postId].tsx`, `app/social/[userIdOrHandle].tsx`, `app/social/bookmarks.tsx`):** `Following` / `Explore` / `#Hashtag` timeline, trending tags strip, suggested accounts carousel, post composer with seller product tagging, ancestor/reply conversation threads, public profiles with Follow & DM actions, and saved bookmarks.

### 6. Mini Apps (Store, Runtime & Developer Portal)
- [x] **Services Hub & Mini App Store (`app/(tabs)/services.tsx`, `app/miniapps/index.tsx`):** Core service shortcuts, category filters, featured spotlight cards, app detail sheet, and user consent inspection/revocation (`getUserGrant` / `revokeConsent`).
- [x] **Sandboxed Mini App Host (`app/miniapps/[appId].tsx`):** Permission consent gating (`MiniAppConsentSheet`), SHA-256 + Ed25519 bundle verification (`prepareMiniAppBundle`), isolated `MiniAppWebViewHost`, and native biometric payment sheet (`MiniAppPaymentSheet`) backed by `scopedAccessToken`.
- [x] **Developer Portal (`app/miniapps/developer.tsx`):** Mini App registration (`registerMiniApp`), permission scope selection, version history (`listAppVersions`), and bundle submission (`submitVersion`).

---

## Remaining Verification & Polish
- [x] Verify Metro Web & NativeWind v4 CSS compilation (`metro.config.js`, `tailwind.config.js`, `nativewind-env.d.ts`), environment-derived BFF CORS (`CorsOptions`), and `/login` startup rendering.
- [x] Verify live end-to-end user signup & multi-service provisioning saga across Postgres, NATS JetStream, FalkorDB, Blnk, FireFly, Vendure, ejabberd, LiveKit, and Pleroma.
- [x] Build comprehensive backend integration test suite (`server-e2e/`, 8 suites / 23 tests) covering provisioning sagas, ledger idempotency, Ramp treasury float settlements, FireFly + Besu stablecoin token pool/mint/burn/freeze lifecycles, Vendure checkout & escrow splits, LiveKit Data Rooms + Protobuf `DataPacket` framing, full-stack `.wasm` Mini App bundle validation/signing/scopes, Social/Comm workflows, and internal service guards (`docs/Testing.md`).
- [x] Execute signed-in mobile UI end-to-end feature smoke walkthrough across Kubernetes services (XMPP/LiveKit, Wallet P2P/QR, Commerce Escrow, Social, and Mini App bundle launch).

---

## Post-v1 Milestones (Deferred from Initial Implementation)

1. **GDPR Deletion Cascade (`IdentityJobActions.EXECUTE_USER_DELETION`):**
   - 30-day delayed grace-period job emitting `identity.user.deleted` → cascading soft-delete/anonymization across all seven downstream services and FalkorDB graph node removal.
2. **Centralized Platform Analytics (`Apache SeaTunnel` + `Apache Doris`):**
   - Connect **Apache SeaTunnel** to NATS JetStream subjects and Supabase Read Replica CDC streams to populate **Apache Doris** for unified cross-domain BI, seller conversion funnels, financial compliance reporting, and Mini App developer analytics (explicitly out of scope for v1).

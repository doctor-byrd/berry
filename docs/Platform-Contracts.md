# Berry Platform SDK — Contracts & DTOs Reference

**Package Entrypoint:** `@project/platform-sdk` (`createPlatformClient(config)`)  
**Core Primitives (`@project/sdk-core`):**
- `PageOpts`: `{ cursor?: string; limit?: number }`
- `Paged<T>`: `{ items: T[]; nextCursor: string | null; hasMore: boolean }`
- `MinorAmount`: `string` matching `/^\d+$/` (integer minor units, e.g. `"5000000"` = `5.000000 USDC`)

```ts
export interface PlatformClient {
  http: HttpClient;
  identity: IdentityContract;
  finance: FinanceContract;
  commerce: CommerceContract;
  social: SocialContract;
  comm: CommunicationsContract;
  miniapps: MiniAppsContract;
}
```

---

## 1. Identity (`platform.identity`)

### `IdentityContract`

| Method | Input | Return Type |
| :--- | :--- | :--- |
| `getAuthorizeUrl(params)` | `AuthorizeUrlParams` | `Promise<AuthorizeUrlResponse>` |
| `exchangeCode(body)` | `ExchangeCodeBody` | `Promise<SessionBundle>` |
| `refresh(refreshToken)` | `string` | `Promise<SessionBundle>` |
| `logout(refreshToken)` | `string` | `Promise<void>` |
| `session()` | — | `Promise<SessionSummary>` |
| `provisioningStatus()` | — | `Promise<ProvisioningState>` |
| `requestDeletion()` | — | `Promise<RequestDeletionResponse>` |
| `reactivate()` | — | `Promise<SessionBundle>` |

### Key DTOs (`@project/domain-identity`)
- **`UserStatus`:** `'provisioning' | 'active' | 'suspended' | 'deleted_pending' | 'deleted'`
- **`FeatureProvisionState`:** `'pending' | 'ready' | 'failed'`
- **`AuthorizeUrlParams`:** `{ redirectUri: string; codeChallenge: string; prompt?: 'login' | 'consent'; screenHint?: 'login' | 'signup' }`
- **`AuthorizeUrlResponse`:** `{ authorizeUrl: string; state: string }`
- **`ExchangeCodeBody`:** `{ code: string; codeVerifier: string; redirectUri: string }`
- **`UserProfile`:** `{ id: string; email: string; displayName: string | null; role: string; kycTier: number; status: UserStatus; createdAt: string }`
- **`SessionBundle`:** `{ accessToken: string; refreshToken: string; expiresIn: number; profile: UserProfile }`
- **`SessionSummary`:** `{ sessionId: string; scopes: string[]; profile: UserProfile }`
- **`ProvisioningState`:** `{ status: UserStatus; features: { finance: FeatureProvisionState; commerce: FeatureProvisionState; social: FeatureProvisionState; communications: FeatureProvisionState } }`
- **`RequestDeletionResponse`:** `{ graceEndsAt: string }`

---

## 2. Finance (`platform.finance`)

### `FinanceContract`

| Method | Input | Return Type |
| :--- | :--- | :--- |
| `getWallet()` | — | `Promise<WalletSummary>` |
| `listTransactions(q?)` | `StatementQuery` | `Promise<Paged<Transaction>>` |
| `createIntent(input)` | `CreateIntentInput` | `Promise<PaymentIntent>` |
| `resolveIntent(ref)` | `string` | `Promise<ResolvedIntent>` |
| `captureIntent(intentId, opts)` | `string`, `{ idempotencyKey: string; amount?: string }` | `Promise<Transfer>` |
| `cancelIntent(intentId)` | `string` | `Promise<PaymentIntent>` |
| `transferP2P(input)` | `P2PInput & { idempotencyKey: string }` | `Promise<Transfer>` |
| `requestWithdrawal(input)` | `WithdrawalInput & { idempotencyKey: string }` | `Promise<Withdrawal>` |
| `depositStatus(address)` | `string` | `Promise<DepositStatus>` |

### Key DTOs (`@project/domain-finance`)
- **`WalletStatus`:** `'provisioning' | 'active' | 'frozen' | 'closed'`
- **`IntentKind`:** `'p2p' | 'merchant_qr' | 'commerce_order' | 'miniapp'`
- **`IntentStatus`:** `'pending' | 'reserved' | 'captured' | 'cancelled' | 'expired'`
- **`TransferStatus`:** `'pending' | 'completed' | 'failed' | 'reversed'`
- **`OnChainStatus`:** `'detected' | 'confirming' | 'credited' | 'submitted' | 'confirmed' | 'failed'`
- **`CurrencyBalance`:** `{ currency: string; decimals: number; available: string; reserved: string; total: string; status: WalletStatus; depositAddress: string | null }`
- **`WalletSummary`:** `{ ownerId: string; status: WalletStatus; balances: CurrencyBalance[] }`
- **`StatementQuery`:** `PageOpts & { currency?: string; direction?: 'credit' | 'debit' }`
- **`Transaction`:** `{ id: string; reference: string; direction: 'credit' | 'debit'; kind: 'p2p_transfer' | 'qr_payment' | 'commerce_checkout' | 'commerce_payout' | 'deposit' | 'withdrawal' | 'refund' | 'fee'; currency: string; amount: string; fee: string; status: TransferStatus; counterpartyId: string | null; counterpartyLabel: string | null; memo: string | null; createdAt: string }`
- **`P2PInput`:** `{ recipient: string; currency?: string; amount: string; memo?: string; referenceId?: string }`
- **`Transfer`:** `{ id: string; reference: string; referenceId?: string | null; payerId: string; payeeId: string; currency: string; amount: string; fee: string; netAmount: string; status: TransferStatus; memo: string | null; createdAt: string }`
- **`CreateIntentInput`:** `{ kind?: IntentKind; currency?: string; amount?: string; orderId?: string; memo?: string; expiresInSeconds?: number }`
- **`PaymentIntent`:** `{ id: string; payeeId: string; kind: IntentKind; currency: string; amount: string | null; status: IntentStatus; qrPayload: string; memo: string | null; expiresAt: string | null; createdAt: string }`
- **`ResolvedIntent`:** `{ id: string; payeeId: string; payeeDisplayName: string | null; kind: IntentKind; currency: string; amount: string | null; isOpenAmount: boolean; status: IntentStatus; memo: string | null; expiresAt: string | null }`
- **`DepositStatus`:** `{ address: string; currency: string; pendingDeposits: Array<{ id: string; amount: string; txHash: string; confirmations: number; requiredConfirmations: number; status: OnChainStatus; detectedAt: string }> }`
- **`WithdrawalInput`:** `{ currency?: string; amount: string; destinationAddress: string }`
- **`Withdrawal`:** `{ id: string; currency: string; amount: string; fee: string; destinationAddress: string; status: OnChainStatus; txHash: string | null; createdAt: string }`
- **`RampSettlementDirection`:** `'credit_user' | 'refund_user'`
- **`RampSettlementRequest`:** `{ rampOrderId: string; userId: string; direction: RampSettlementDirection; netAmountMinor: string; feeMinor?: string; currency?: string; providerRef: string }` *(internal service-authenticated endpoint `POST /v1/finance/internal/ramp-settlement` only)*
- **`RampSettlementResult`:** `{ rampOrderId: string; userId: string; direction: RampSettlementDirection; netAmountMinor: string; feeMinor: string; currency: string; ledgerRef: string; settledAt: string }`
- **`SettlementAssetConfig`:** `{ currency: string; name: string; decimals: number; precision: number; ledgerName: string; chain: string; chainId?: number; tokenContractAddress: string | null; fireflyNamespace: string; fireflyTokenPool: string; requiredConfirmations: number; isPlatformManaged: boolean }`
- **`DefaultSettlementAsset`:** Default settlement asset configuration constant (`currency: 'USDC'`, `name: 'USD Coin'`, `decimals: 6`, `precision: 1_000_000`, `chain: 'besu'`, `chainId: 3151908`, `fireflyNamespace: 'default'`, `fireflyTokenPool: 'usdc'`, `isPlatformManaged: true`), exported directly from `@project/domain-finance` and `@project/platform-sdk` so client bundles never import server-only `@project/shared-types`.
- **Platform Stablecoin Contract Constants (`@project/domain-finance`):** `PlatformStablecoinInterfaceName` (`'app-stablecoin'`), `PlatformStablecoinInterfaceVersion` (`'1.0.0'`), and `StablecoinArtifact` (compiled `Stablecoin.sol` ABI + bytecode with `mint`, `burn(address,uint256)`, `freeze(address)`, `unfreeze(address)`, and `isFrozen(address)`).

---

## 3. Commerce (`platform.commerce`)

### `CommerceContract`

| Method | Input | Return Type |
| :--- | :--- | :--- |
| `listSellers(q?)` | `PageOpts` | `Promise<Paged<SellerProfile>>` |
| `getSeller(sellerId)` | `string` | `Promise<SellerProfile>` |
| `listProducts(q?)` | `ProductQuery` | `Promise<Paged<Product>>` |
| `getProduct(sellerId, productId)` | `string`, `string` | `Promise<Product>` |
| `getCart()` | — | `Promise<UnifiedCart>` |
| `addCartItem(input)` | `AddCartItemInput` | `Promise<UnifiedCart>` |
| `updateCartItem(input)` | `UpdateCartItemInput` | `Promise<UnifiedCart>` |
| `removeCartItem(sellerId, lineId)` | `string`, `string` | `Promise<UnifiedCart>` |
| `checkout(input)` | `CheckoutInput & { idempotencyKey: string }` | `Promise<CheckoutResult>` |
| `listBuyerOrders(q?)` | `PageOpts` | `Promise<Paged<Order>>` |
| `getBuyerOrder(orderId)` | `string` | `Promise<Order>` |
| `requestReturn(orderId, input)` | `string`, `RequestReturnInput` | `Promise<OrderDispute>` |
| `onboardSeller(input)` | `OnboardSellerInput` | `Promise<SellerProfile>` |
| `getMySellerProfile()` | — | `Promise<SellerProfile>` |
| `createProduct(input)` | `CreateSellerProductInput` | `Promise<Product>` |
| `updateProduct(productId, input)` | `string`, `UpdateSellerProductInput` | `Promise<Product>` |
| `listSellerOrders(q?)` | `PageOpts` | `Promise<Paged<Order>>` |
| `fulfilOrder(orderId, input)` | `string`, `FulfilOrderInput` | `Promise<Order>` |
| `listSellerPayouts(q?)` | `PageOpts` | `Promise<Paged<SellerPayout>>` |

### Key DTOs (`@project/domain-commerce`)
- **`OrderStatus`:** `'payment_pending' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'return_requested' | 'refunded'`
- **`SellerProfile`:** `{ id: string; userId: string; storeName: string; slug: string; description: string | null; logoUrl: string | null; status: 'provisioning' | 'active' | 'suspended' | 'deleted'; commissionBps: number; createdAt: string }`
- **`ProductVariant`:** `{ id: string; sku: string; name: string; currency: string; priceMinor: string; stockOnHand: number; inStock: boolean }`
- **`Product`:** `{ id: string; sellerId: string; sellerName: string; name: string; slug: string; description: string; featuredAssetUrl: string | null; assetUrls: string[]; variants: ProductVariant[]; enabled: boolean }`
- **`ProductQuery`:** `PageOpts & { sellerId?: string; search?: string }`
- **`AddCartItemInput`:** `{ sellerId: string; productVariantId: string; quantity: number }`
- **`UpdateCartItemInput`:** `{ sellerId: string; lineId: string; quantity: number }`
- **`CartLine`:** `{ lineId: string; productId: string; productVariantId: string; productName: string; variantName: string; thumbnailUrl: string | null; unitPriceMinor: string; quantity: number; lineTotalMinor: string }`
- **`SellerCartGroup`:** `{ sellerId: string; sellerName: string; currency: string; lines: CartLine[]; subtotalMinor: string; shippingMinor: string; totalMinor: string }`
- **`UnifiedCart`:** `{ currency: string; totalItemCount: number; grandTotalMinor: string; groups: SellerCartGroup[] }`
- **`ShippingAddressInput`:** `{ fullName: string; streetLine1: string; streetLine2?: string; city: string; province?: string; postalCode: string; countryCode: string; phoneNumber?: string }`
- **`CheckoutInput`:** `{ sellerIds?: string[]; shippingAddress: ShippingAddressInput; memo?: string }`
- **`Order`:** `{ id: string; code: string; checkoutGroupId: string | null; sellerId: string; sellerName: string; buyerId: string; status: OrderStatus; currency: string; totalMinor: string; feeMinor: string; netSellerMinor: string; commRoomId: string | null; trackingCode: string | null; lines: OrderLine[]; createdAt: string }`
- **`CheckoutResult`:** `{ checkoutGroupId: string; currency: string; grandTotalMinor: string; orders: Order[] }`
- **`OrderDispute`:** `{ id: string; orderId: string; buyerId: string; sellerId: string; reason: string; status: 'open' | 'under_review' | 'resolved_refund' | 'resolved_released' | 'closed'; commRoomId: string | null; createdAt: string }`

---

## 4. Social (`platform.social`)

### `SocialContract`

| Method | Input | Return Type |
| :--- | :--- | :--- |
| `getMyProfile()` | — | `Promise<SocialProfile>` |
| `updateMyProfile(input)` | `UpdateSocialProfileInput` | `Promise<SocialProfile>` |
| `getProfile(userIdOrHandle)` | `string` | `Promise<SocialProfile>` |
| `followUser(targetUserId)` | `string` | `Promise<FollowResult>` |
| `unfollowUser(targetUserId)` | `string` | `Promise<FollowResult>` |
| `blockUser(targetUserId)` | `string` | `Promise<void>` |
| `unblockUser(targetUserId)` | `string` | `Promise<void>` |
| `listFollowers(userId, q?)` | `string`, `PageOpts` | `Promise<Paged<SocialProfile>>` |
| `listFollowing(userId, q?)` | `string`, `PageOpts` | `Promise<Paged<SocialProfile>>` |
| `getSuggestedUsers(limit?)` | `number` | `Promise<Paged<SocialProfile>>` |
| `getFeed(q?)` | `FeedQuery` | `Promise<Paged<Post>>` |
| `createPost(input)` | `CreatePostInput` | `Promise<Post>` |
| `getPostThread(postId)` | `string` | `Promise<PostThread>` |
| `deletePost(postId)` | `string` | `Promise<void>` |
| `likePost(postId)` | `string` | `Promise<Post>` |
| `unlikePost(postId)` | `string` | `Promise<Post>` |
| `repost(postId)` | `string` | `Promise<Post>` |
| `unrepost(postId)` | `string` | `Promise<Post>` |
| `bookmarkPost(postId)` | `string` | `Promise<Post>` |
| `unbookmarkPost(postId)` | `string` | `Promise<Post>` |
| `listBookmarks(q?)` | `PageOpts` | `Promise<Paged<Post>>` |
| `getTrendingTags(limit?)` | `number` | `Promise<TrendingTagsResponse>` |
| `searchProfiles(query, q?)` | `string`, `PageOpts` | `Promise<Paged<SocialProfile>>` |

### Key DTOs (`@project/domain-social`)
- **`SocialProfile`:** `{ userId: string; handle: string; displayName: string; bio: string | null; avatarUrl: string | null; headerUrl: string | null; followersCount: number; followingCount: number; postsCount: number; isFollowing: boolean; isFollowedBy: boolean; isBlocked: boolean; isSeller: boolean; sellerId: string | null }`
- **`TaggedProductSummary`:** `{ sellerId: string; productId: string; productName: string; priceMinor: string; currency: string; thumbnailUrl: string | null }`
- **`Post`:** `{ id: string; author: { userId: string; handle: string; displayName: string; avatarUrl: string | null; isSeller: boolean }; content: string; visibility: 'public' | 'followers' | 'direct'; inReplyToId: string | null; media: MediaAttachment[]; taggedProduct: TaggedProductSummary | null; hashtags: string[]; likesCount: number; repostsCount: number; repliesCount: number; isLiked: boolean; isReposted: boolean; isBookmarked: boolean; createdAt: string }`
- **`FeedQuery`:** `PageOpts & { feed?: 'home' | 'explore' | 'user' | 'hashtag'; userId?: string; hashtag?: string }`
- **`CreatePostInput`:** `{ content: string; visibility?: 'public' | 'followers' | 'direct'; inReplyToId?: string; mediaAssetIds?: string[]; taggedProduct?: { sellerId: string; productId: string } }`
- **`PostThread`:** `{ post: Post; ancestors: Post[]; replies: Post[] }`
- **`TrendingTagsResponse`:** `{ tags: Array<{ tag: string; postCount: number }> }`

## 5. Communications (`platform.comm`)

### `CommunicationsContract`

| Method | Input | Return Type |
| :--- | :--- | :--- |
| `getCredentials()` | — | `Promise<CommCredentials>` |
| `listRooms(q?)` | `PageOpts` | `Promise<Paged<Room>>` |
| `getRoom(roomId)` | `string` | `Promise<Room>` |
| `createOrGetDm(input)` | `CreateDmInput` | `Promise<Room>` |
| `createGroupRoom(input)` | `CreateGroupRoomInput` | `Promise<Room>` |
| `addRoomMembers(roomId, input)` | `string`, `AddRoomMembersInput` | `Promise<Room>` |
| `leaveRoom(roomId)` | `string` | `Promise<void>` |
| `startCall(input)` | `StartCallInput` | `Promise<CallTokenResponse>` |
| `joinCall(callId)` | `string` | `Promise<CallTokenResponse>` |
| `endCall(callId)` | `string` | `Promise<CallSession>` |
| `createDataRoom(input)` | `CreateDataRoomInput` | `Promise<DataRoomSession>` |
| `listDataRooms(q?)` | `DataRoomQuery` | `Promise<Paged<Room>>` |
| `joinDataRoom(roomId)` | `string` | `Promise<DataRoomSession>` |
| `closeDataRoom(roomId)` | `string` | `Promise<void>` |


### Key DTOs (`@project/domain-communications`)
- **`CommCredentials`:** `{ userId: string; jid: string; password: string; websocketUrl: string; conferenceDomain: string }`
- **`RoomMember`:** `{ userId: string; jid: string; displayName: string; avatarUrl: string | null; role: 'owner' | 'admin' | 'member' | 'spectator'; joinedAt: string }`
- **`Room`:** `{ id: string; roomJid: string; kind: RoomKind; title: string | null; linkedOrderId: string | null; members: RoomMember[]; lastActivityAt: string; createdAt: string }`
- **`ReceiptCardPayload`:** `{ cardType: 'payment_receipt' | 'order_placed' | 'order_shipped' | 'dispute_opened' | 'miniapp_card'; referenceId: string; title: string; subtitle: string | null; amountMinor: string | null; currency: string | null; deepLink: string; timestamp: string }`
- **`StickerStanzaPayload`:** `{ packId: string; stickerId: string; assetUrl: string; isAnimated: boolean; altText: string }`
- **`StartCallInput`:** `{ roomId: string; kind?: 'audio' | 'video' }`
- **`CallSession`:** `{ id: string; roomId: string; livekitRoomName: string; kind: 'audio' | 'video'; status: 'ringing' | 'active' | 'ended'; initiatedBy: string; startedAt: string; endedAt: string | null }`
- **`CallTokenResponse`:** `{ session: CallSession; serverUrl: string; token: string }`
- **`RoomKind`:** `'dm' | 'group' | 'order' | 'support' | 'data'`
- **`DataRoomMode`:** `'p2p' | 'authoritative'`
- **`DataRoomRole`:** `'host' | 'player' | 'spectator' | 'system'`
- **`CreateDataRoomInput`:** `{ title?: string; mode: DataRoomMode; visibility?: 'public' | 'private'; ownerAppId?: string; maxParticipants?: number; idleTtlSeconds?: number }`
- **`DataRoomQuery`:** `PageOpts & { ownerAppId?: string; mode?: DataRoomMode }`
- **`DataRoomSession`:** `{ room: Room; serverUrl: string; token: string; participantIdentity: string; role: DataRoomRole }`
- **`DataPacketEnvelope`:** `{ topic: string; schemaId?: string; senderId: string; isAuthoritative: boolean; sequence: string; payloadBase64: string }` *(wire-encoded as `app.comm.v1.DataPacket` Protobuf `Uint8Array` over LiveKit SCTP)*
- **Protobuf Schemas & Wire Codecs (`@project/domain-communications`):** `DataPacketSchema` (`app.comm.v1.DataPacket`), `HookRequestSchema`, `HookResponseSchema`, `HostCallRequestSchema`, `HostCallResponseSchema` (`app.miniapp.v1.*`), `DataPacketInit`, `DataPacketMessage`, `encodeDataPacket(input: DataPacketInit): Uint8Array`, and `decodeDataPacket(bytes: Uint8Array): DataPacketMessage` — exported directly from `@project/domain-communications` (`src/proto/proto-schema.ts`) so client bundles never import server-only `@project/shared-types`.

---

## 6. Mini Apps (`platform.miniapps`)

### `MiniAppsContract`

| Method | Input | Return Type |
| :--- | :--- | :--- |
| `listMiniApps(q?)` | `MiniAppQuery` | `Promise<Paged<MiniAppSummary>>` |
| `getMiniApp(appIdOrSlug)` | `string` | `Promise<MiniAppSummary>` |
| `getUserGrant(appId)` | `string` | `Promise<MiniAppGrant \| null>` |
| `grantConsent(appId, input)` | `string`, `GrantConsentInput` | `Promise<MiniAppGrant>` |
| `revokeConsent(appId)` | `string` | `Promise<void>` |
| `launchMiniApp(appId)` | `string` | `Promise<MiniAppLaunchBundle>` |
| `listMyDeveloperApps()` | — | `Promise<MiniAppSummary[]>` |
| `registerMiniApp(input)` | `RegisterMiniAppInput` | `Promise<MiniAppSummary>` |
| `submitVersion(appId, input)` | `string`, `SubmitMiniAppVersionInput` | `Promise<MiniAppVersionDto>` |
| `listAppVersions(appId)` | `string` | `Promise<MiniAppVersionDto[]>` |

### Key DTOs (`@project/miniapp-sdk`)
- **`MiniAppScope`:** `'profile:read' | 'wallet:read' | 'finance:pay' | 'commerce:read' | 'social:share' | 'comm:notify' | 'comm:realtime'`
- **`MiniAppSummary`:** `{ id: string; slug: string; developerUserId: string; name: string; tagline: string | null; description: string | null; iconUrl: string | null; category: string; status: 'draft' | 'active' | 'suspended' | 'archived'; isOfficial: boolean; latestVersion: string | null; requestedScopes: MiniAppScope[]; createdAt: string }`
- **`MiniAppQuery`:** `PageOpts & { category?: string; search?: string }`
- **`MiniAppGrant`:** `{ appId: string; grantedScopes: MiniAppScope[]; grantedAt: string }`
- **`GrantConsentInput`:** `{ scopes: MiniAppScope[] }`
- **`MiniAppLaunchBundle`:** `{ app: MiniAppSummary; version: string; bundleDownloadUrl: string; bundleSha256: string; manifestSignature: string; signingPublicKey: string; grantedScopes: MiniAppScope[]; scopedAccessToken: string; expiresAt: string }`
- **`BridgeTopic`:** `'superapp:getContext' | 'superapp:getWallet' | 'superapp:requestPayment' | 'superapp:shareToFeed' | 'superapp:createDataRoom' | 'superapp:joinDataRoom' | 'superapp:listDataRooms' | 'superapp:sendData' | 'superapp:leaveDataRoom' | 'superapp:wasm' | 'superapp:close'`
- **`GetWalletResponse`:** `{ ownerId: string; availableMinor: string; reservedMinor: string; currency: string; decimals: number; status: 'active' | 'frozen' | 'provisioning' }`
- **`RequestPaymentPayload`:** `{ amountMinor: string; currency?: string; memo?: string; orderId?: string; referenceId?: string; payeeUserId?: string }` *(note: `payeeUserId` override is permitted only when `app.isOfficial === true`)*
- **`SendDataBridgePayload`:** `{ roomId: string; topic: string; schemaId?: string; payloadBase64: string; reliable?: boolean; targetUserIds?: string[] }`
- **`WasmBridgePayload`:** Discriminated union on `fn` executed natively on the host via `@project/wasm` (unprivileged; no extra `MiniAppScope` required; strings capped at 64 KB and arrays at 1,000 items):
  - **Ledger:** `{ fn: 'addMinorUnits' | 'subMinorUnits' | 'compareMinorUnits', a: string, b: string }` | `{ fn: 'formatMinorUnits', minorStr: string, decimals: number, symbol?: string }` | `{ fn: 'parseMajorToMinor', majorStr: string, decimals: number }` | `{ fn: 'splitMinorEqual', totalMinor: string, count: number }`
  - **Codec:** `{ fn: 'sha256Hex' | 'crc32Hex' | 'fnv1a64Hex', data: string, encoding?: 'utf8' | 'base64' }`
  - **PRNG:** `{ fn: 'seededIntRange', seed: string, index: number, min: number, max: number }` | `{ fn: 'deterministicShuffleIndices', seed: string, length: number }`
  - **Text:** `{ fn: 'countCodePoints' | 'extractHashtags', text: string }` | `{ fn: 'normalizeSlug', input: string, maxLen?: number }`
- **`ServerHookSubscription`:** `{ event: string; handler: string; requiredScopes: MiniAppScope[]; mode: 'async' | 'realtime' }`
- **`ServerHooksManifest`:** `{ runtime: 'wasm-worker-v1'; module: string; moduleSha256: string; limits: { maxMemoryMb: number; maxExecutionMs: number }; subscriptions: ServerHookSubscription[] }`
- **`WasmHostAction`:** `'send_receipt_card' | 'broadcast_data_packet' | 'kv_get' | 'kv_set' | 'log'` *(in-process `worker_threads` `MessagePort` host bindings executed inside `DomainMiniappsModule`)*

---

## 7. Shared WebAssembly Runtime (`@project/wasm`)

**Package Entrypoint:** `@project/wasm` (`libs/wasm/src/index.ts`, compiled from `libs/wasm/assembly/*.ts` with `--bindings raw --optimize`)

### Lifecycle & Universal Loader
- **`initWasm()`:** `() => Promise<WasmExports>` — Lazily loads, compiles, and caches the `release.wasm` singleton across **Metro (Expo Web & Native)**, **Vite (Storybook)**, and **Node.js (NestJS / Jest)** without top-level `await`.
- **`getWasm()`:** `() => WasmExports` — Synchronous accessor for pre-initialized runtimes (throws if `initWasm()` has not resolved yet).
- **Async Convenience Wrappers:** Every exported AssemblyScript function is also re-exported as an auto-initializing `async` wrapper from `@project/wasm`.

### Exported Sub-Modules (`libs/wasm/assembly/*`)
- **`ledger.ts` (Arbitrary-Precision Minor-Unit Math):** `addMinorUnits(a, b)`, `subMinorUnits(a, b)`, `compareMinorUnits(a, b)`, `formatMinorUnits(minorStr, decimals, symbol?)`, `parseMajorToMinor(majorStr, decimals)`, `splitMinorEqual(totalMinor, count)`
- **`codec.ts` (Hashing, Checksums & Binary Compression):** `crc32(data)`, `crc32Hex(data)`, `fnv1a64Hex(data)`, `sha256Hex(data)`, `rleCompress(data)`, `rleDecompress(encoded)`
- **`prng.ts` (Seeded Xoshiro128\*\* PRNG & Shuffling):** `seededFloatSequence(seedStr, count)`, `seededIntRange(seedStr, index, min, max)`, `deterministicShuffleIndices(seedStr, length)`
- **`text.ts` (Unicode Scanner & Slug Normalizer):** `countCodePoints(text)`, `extractHashtagsJson(text)`, `normalizeSlug(input, maxLen?)`

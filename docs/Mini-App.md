# Mini App Domain — Architecture & Implementation Plan - DRAFT v 1.0 (SUBJECT TO CHANGE NOT FINAL)

Depends on: `Sdk-Architecture.md`, `Identity.md`, `Finance.md`

Scope: third-party web applications (Mini Apps) running inside the Expo mobile app (`apps/mobile`) via a hardened **`react-native-webview` + `expo-file-system`** local bundle sandbox, with scoped access to platform services (`Identity`, `Finance`, `Commerce`, `Social`, `Communications`) governed by user-granted permissions and a typed JSON-RPC `postMessage` bridge.

Core technologies: **`react-native-webview`** (isolated WebView container), **`expo-file-system`** (per-app sandboxed directory storage), **`expo-crypto` + `@noble/ed25519`** (client-side SHA-256 & Ed25519 signature verification), **`fflate`** (server & client ZIP extraction), **`@project/miniapp-sdk`** (host-side discovery/consent/launch SDK + guest WebView bridge protocol).

Guiding constraint: **v1 pragmatism** — Mini Apps run as isolated local web views loaded from verified, extracted `.zip` bundles on device storage. Mini Apps have zero direct access to native device APIs, platform databases, or user session tokens; all platform service access flows through a typed, scope-enforced JSON-RPC `postMessage` bridge to the Expo host and Nest BFF.

---

## 1. Responsibilities & Boundaries

The Mini App domain owns:

1. **App lifecycle management** — registration, static security validation, cryptographic signing, versioning, and catalog discovery of third-party Mini Apps (`DomainMiniappsModule`).
2. **Bundle storage & integrity** — storing validated `.zip` web app bundles in MinIO via `StorageModule`, computing SHA-256 digests, and signing manifests with Ed25519 so the mobile host can verify bundle authenticity offline before extraction.
3. **Permission & scope enforcement** — managing requested scopes per Mini App, persisting user consent grants (`MiniAppGrant`), minting short-lived (`15m`) `aud: 'miniapp'` scoped JWTs, and enforcing `@RequireScopes(...)` on BFF endpoints.
4. **Host ↔ Guest WebView bridge** — providing a typed `postMessage` RPC protocol (`BridgeRequestMessage` / `BridgeResponseMessage`) between the Expo host (`<WebView>`) and the guest web bundle, including mandatory native biometric/PIN confirmation sheets for financial actions.
5. **Sandboxing & isolation** — ensuring each Mini App executes inside its own dedicated `expo-file-system` directory (`allowingReadAccessToURL` locked to that single version folder), with restricted origins and strict Content Security Policy (CSP) headers.

It does NOT own: the underlying business logic of `Identity`, `Finance`, `Commerce`, `Social`, or `Communications`. Mini Apps consume platform capabilities exclusively through the host bridge and scope-guarded `/v1/*` BFF endpoints.

### Execution Model (Core Decision)

Mini Apps are standard **single-page web applications** (React, Vue, vanilla HTML/JS/CSS, Canvas/WebGL) bundled into a `.zip` archive (max **25 MB** uncompressed) with a root `manifest.json`, and executed inside a locked-down **`react-native-webview`** instance on the Expo mobile client.

```text
Third-party developer
  ↓ builds web app (HTML/JS/CSS) + root manifest.json
  ↓ uploads .zip via StorageController → submits version to /v1/miniapps/developer/apps/:appId/versions
Nest BFF (BundleValidatorProcessor via BullMQ)
  ↓ unzips with fflate, checks path traversal & 25 MB cap, validates manifest.json
  ↓ runs static security scan (blocks eval, new Function, external <script src="http...">)
  ↓ computes SHA-256 + signs "\${appId}:version:{bundleSha256}" with Ed25519
  ↓ marks version PUBLISHED in Postgres
Mobile Host (apps/mobile via @project/miniapp-sdk)
  ↓ calls POST /v1/miniapps/:appId/launch → receives MiniAppLaunchBundle
  ↓ downloads .zip to FileSystem.cacheDirectory via expo-file-system
  ↓ verifies SHA-256 (expo-crypto) & Ed25519 manifestSignature (@noble/ed25519)
  ↓ extracts into FileSystem.documentDirectory/miniapps/{appId}/{version}/ via fflate
  ↓ mounts <WebView> with injectedJavaScriptBeforeContentLoaded bridge + strict CSP
Guest Web App
  ↓ calls window.MiniAppBridge.invoke(topic, payload)
  ↓ WebView.postMessage(BridgeRequestMessage) → Expo Host Bridge Handler
  ↓ Host validates grantedScopes, prompts native OS confirmation if needed, calls Nest BFF
  ↓ Host posts BridgeResponseMessage back to WebView → resolves Promise
```

**Why `react-native-webview` + `expo-file-system`?**
- **First-class Expo & RN New Architecture support:** Compatible with Expo SDK ~56 and React Native 0.85+ (`newArchEnabled: true`) without deprecated third-party native container dependencies.
- **Cryptographic supply-chain verification:** Bundles are downloaded as single `.zip` archives, verified against the BFF's Ed25519 public key before a single byte is extracted, and cached locally for instant subsequent boots.
- **Zero `file://` CORS friction:** Because guest web apps communicate with the host via `window.ReactNativeWebView.postMessage` rather than making direct `fetch()` calls from a `file://` origin (`Origin: null`), there are zero cross-origin preflight failures and the WebView requires no direct network access to the BFF.
- **Directory-level filesystem isolation:** `allowingReadAccessToURL` on iOS and `allowFileAccess` scoped to `miniapps/{appId}/{version}/` prevent a Mini App from reading files belonging to the host app or other Mini Apps.

## 2. Mini App Lifecycle

### Registration & Submission

1. Developer registers a Mini App via `POST /v1/miniapps/developer/apps`:
   - `slug` (unique lowercase alphanumeric + hyphens, 3–60 chars), `name`, `tagline`, `description`, `category`, and `requestedScopes`.
   - App is created in `draft` status.
2. Developer builds the web bundle containing a root `manifest.json` matching `MiniAppManifestSchema`:
   ```json
   {
     "appId": "acme-store",
     "name": "Acme Store",
     "version": "1.0.0",
     "entryPoint": "index.html",
     "scopes": ["profile:read", "finance:pay"],
     "allowedDomains":
   }
   ```
3. Developer uploads the `.zip` archive via `StorageModule` (`assetId`) and submits the version via `POST /v1/miniapps/developer/apps/:appId/versions` (`version`, `bundleAssetId`, `releaseNotes`).
4. `MiniappsService.submitVersion` creates a `MiniAppVersion` row in `validating` status and enqueues `MiniAppJobActions.VALIDATE_BUNDLE` (`validate-miniapp-bundle`) on BullMQ.
5. `BundleValidatorProcessor` executes asynchronously:
   - Downloads `.zip` buffer from MinIO (`StorageService.getObjectBuffer`) and computes `bundleSha256`.
   - Extracts entries in-memory with `fflate.unzipSync`, rejecting path traversal (`..` or leading `/`) and bundles exceeding **25 MB** uncompressed.
   - Validates `manifest.json` against `MiniAppManifestSchema`, checks `manifest.version === submitted.version`, and confirms `manifest.entryPoint` exists in the archive.
   - Scans `.html`, `.js`, and `.mjs` files for disallowed patterns (`eval()`, `new Function()`, external `<script src="http(s)://...">`).
   - Signs `${app.id}:${version.version}:${bundleSha256}` using `MiniappSignerService.signManifest` (Ed25519).
   - Updates `MiniAppVersion` to `published`, sets `MiniApp.latestVersion` and `MiniApp.status = 'active'`, and enqueues `miniapp.version.published` via `EventBusService`.

### Distribution, Verification & Local Caching

1. Mobile host checks `getUserGrant(appId)`. If the Mini App requests scopes the user has not yet granted, the host presents a native consent sheet and persists approval via `POST /v1/miniapps/:appId/grant`.
2. Mobile host calls `POST /v1/miniapps/:appId/launch` (`MiniAppsContract.launchMiniApp`) and receives `MiniAppLaunchBundle`:
   - `app`, `version`, `bundleDownloadUrl` (presigned MinIO URL), `bundleSha256`, `manifestSignature`, `signingPublicKey` (SPKI PEM), `grantedScopes`, `scopedAccessToken`, and `expiresAt`.
3. Mobile host checks local disk at `${FileSystem.documentDirectory}miniapps/${app.id}/${version}/.verified`:
   - **Cache hit:** Verifies `.verified` marker matches `bundleSha256` and skips download/extraction.
   - **Cache miss:**
     1. Downloads `.zip` to `${FileSystem.cacheDirectory}miniapps/${app.id}-${version}.zip`.
     2. Computes SHA-256 via `expo-crypto` and asserts exact match with `bundleSha256`.
     3. Verifies `manifestSignature` against `${app.id}:${version}:${bundleSha256}` using `signingPublicKey` (`@noble/ed25519`). On any mismatch, deletes the temp archive and aborts launch (`BUNDLE_SIGNATURE_INVALID`).
     4. Extracts archive with `fflate.unzipSync` into `${FileSystem.documentDirectory}miniapps/${app.id}/${version}/` (re-checking zip entry paths against traversal), writes `.verified`, and deletes the temp `.zip`.
4. Mobile host mounts `<MiniAppWebViewHost>` pointing to `${bundleDir}${manifest.entryPoint}` with a fresh `scopedAccessToken` held strictly in native memory (never written into WebView `localStorage`).

### Updates & Versioning

- Published versions (`1.0.0`, `1.0.1`, etc.) are immutable.
- `launchMiniApp` always resolves `app.latestVersion` (`status = 'published'`).
- When a new version is published, the mobile host sees a new `version` / `bundleSha256`, downloads and verifies the new directory alongside the old one, and prunes older cached version directories on launch cleanup.

## 3. Permission & Scope Model

Mini Apps use granular `resource:action` scopes defined in `MiniAppScopeSchema` (`@project/miniapp-sdk`):

| Scope | Description |
|---|---|
| `profile:read` | Read user's basic profile (`userId`, display name, avatar) via `superapp:getContext` |
| `wallet:read` | Read wallet balances and recent transaction summaries |
| `finance:pay` | Initiate a payment request (`superapp:requestPayment`, always gated by native confirmation) |
| `commerce:read` | Read catalog products, seller storefronts, and user's order summaries |
| `social:share` | Share a post or deep-link card to the user's social feed (`superapp:shareToFeed`) |
| `comm:notify` | Send structured notification cards or messages on the user's behalf |
| `comm:realtime` | Join/create LiveKit Data Rooms and stream binary Protobuf packets (`superapp:createDataRoom`, `superapp:joinDataRoom`, `superapp:sendData`) |

### Consent & Token Lifecycle

1. **Intersection Enforcement:** `MiniappsService.grantConsent` intersects user-submitted `scopes` against `app.requestedScopes` so a grant can never exceed what the Mini App declared.
2. **Short-Lived Scoped JWT:** On `launchMiniApp`, `MiniappSignerService.mintScopedToken` signs a **15-minute** JWT with claims:
   ```json
   {
     "sub": "<userId>",
     "aud": "miniapp",
     "appId": "<appId>",
     "scopes": ["profile:read", "finance:pay"],
     "exp": 1735689600
   }
   ```
3. **BFF Scope Guard (`MiniappScopesGuard`):** Any BFF endpoint callable on behalf of a Mini App uses `@UseGuards(MiniappScopesGuard)` + `@RequireScopes(...)`. The guard verifies `aud === 'miniapp'`, validates signature and expiration against `JWT_SECRET`, checks that all required scopes are present in `claims.scopes`, and attaches `req.miniappClaims`.
4. **Revocation:** Calling `DELETE /v1/miniapps/:appId/grant` removes the `MiniAppGrant` row so future `launchMiniApp` calls issue zero scopes; active 15-minute tokens can additionally be checked against a Valkey revocation key (`miniapp:revoked:{userId}:{appId}`) for immediate mid-session cutoff.
5. **First-Party Official Mini Apps (`isOfficial: true`):** Verified platform-owned Mini Apps (such as the Official Fiat Ramp Mini App `official-ramp`) carry `isOfficial: true` on `MiniApp`. Official Mini Apps pin to the top of `listMiniApps`, auto-grant their declared `requestedScopes` on `launchMiniApp` without displaying an interactive `MiniAppConsentSheet` prompt, and are permitted to specify an explicit `payeeUserId` on `superapp:requestPayment` (e.g., routing off-ramp debits to `ramp_merchant`).

## 4. Host ↔ Guest Bridge & SDK Architecture

The Mini App client layer is split cleanly between the **Host SDK** (`@project/miniapp-sdk`, already built) and the **Guest WebView Runtime** (injected by the Expo host).

### Host SDK (`@project/miniapp-sdk`)

Used by the Expo mobile app (`apps/mobile`) to discover, consent, and launch Mini Apps over `HttpClient`:

```ts
export interface MiniAppsContract {
  // Consumer Discovery, Consent & Launch
  listMiniApps(q?: MiniAppQuery): Promise<Paged<MiniAppSummary>>;
  getMiniApp(appIdOrSlug: string): Promise<MiniAppSummary>;
  getUserGrant(appId: string): Promise<MiniAppGrant | null>;
  grantConsent(appId: string, input: GrantConsentInput): Promise<MiniAppGrant>;
  revokeConsent(appId: string): Promise<void>;
  launchMiniApp(appId: string): Promise<MiniAppLaunchBundle>;

  // Developer Submission & Lifecycle
  listMyDeveloperApps(): Promise<MiniAppSummary[]>;
  registerMiniApp(input: RegisterMiniAppInput): Promise<MiniAppSummary>;
  submitVersion(appId: string, input: SubmitMiniAppVersionInput): Promise<MiniAppVersionDto>;
  listAppVersions(appId: string): Promise<MiniAppVersionDto[]>;
}
```

### Guest WebView Bridge Protocol (`BridgeRequestMessage` / `BridgeResponseMessage`)

Instead of relying on a third-party native container plugin, the Expo `<WebView>` injects a lightweight bootstrap script (`injectedJavaScriptBeforeContentLoaded`) that defines `window.MiniAppBridge`:

```ts
// Shared protocol types exported by @project/miniapp-sdk
export const BridgeTopicSchema = z.enum([
  'superapp:getContext',
  'superapp:getWallet',
  'superapp:requestPayment',
  'superapp:shareToFeed',
  'superapp:createDataRoom',
  'superapp:joinDataRoom',
  'superapp:listDataRooms',
  'superapp:sendData',
  'superapp:leaveDataRoom',
  'superapp:close',
]);
export type BridgeTopic = z.infer<typeof BridgeTopicSchema>;

export interface GetWalletResponse {
  ownerId: string;
  availableMinor: string;
  reservedMinor: string;
  currency: string;
  decimals: number;
  status: 'active' | 'frozen' | 'provisioning';
}

export interface RequestPaymentPayload {
  amountMinor: string;
  currency?: string;
  memo?: string;
  orderId?: string;
  referenceId?: string;
  payeeUserId?: string; // Allowed only when app.isOfficial === true
}
```

### Bridge Execution Flow (`<MiniAppWebViewHost>`)

```text
Guest WebView (window.MiniAppBridge.invoke('superapp:requestPayment', payload))
  ↓ creates UUID requestId, stores Promise resolver in pending Map
  ↓ calls window.ReactNativeWebView.postMessage(JSON.stringify({ requestId, topic, payload }))
Expo Host (<WebView onMessage={handleBridgeMessage}>)
  ↓ parses & validates message against BridgeTopicSchema
  ↓ checks topic against launchBundle.grantedScopes (e.g. 'wallet:read', 'finance:pay')
  ↓ if topic === 'superapp:requestPayment':
      opens native @ant-design/react-native Modal payment approval sheet + biometric/PIN check
  ↓ executes BFF call using launchBundle.scopedAccessToken (never exposed to WebView JS)
  ↓ sends response into WebView via webViewRef.current.injectJavaScript(...)
Guest WebView
  ↓ window.__superAppBridgeReceive(response) resolves/rejects matching requestId Promise
```

**Why keep `scopedAccessToken` in the Expo Host?**
- The guest JavaScript environment never sees the raw JWT, preventing XSS payloads inside a Mini App from exfiltrating bearer tokens.
- Every BFF call originates from React Native's native `fetch` stack, completely bypassing `file://` WebView CORS restrictions.

## 5. Data Model (Postgres, shared Supabase instance)

Mini App entities in `@project/shared-types` (table prefix `miniapp_`):

| Entity / Table | Key Columns & Purpose |
|---|---|
| `MiniApp` (`mini_apps`) | `id` (UUID), `slug` (unique), `developerUserId`, `name`, `tagline`, `description`, `iconUrl`, `category`, `status` (`draft \| active \| suspended \| archived`), `isOfficial` (`boolean`, default `false`), `latestVersion`, `requestedScopes` (`jsonb`). |

*Note on `StorageService` download URLs:* `MiniappsService.launchMiniApp` resolves a presigned MinIO download URL from `version.bundleObjectKey` (via `StorageService.generatePresignedDownloadUrlByKey(bundleObjectKey)` or stored `bundleAssetId`).

## 6. Security & Sandboxing

### WebView & Filesystem Isolation
- **Dedicated `<WebView>` Instance:** Each Mini App mounts inside its own `react-native-webview` instance (`incognito={false}` per-app or isolated cache partition) and unmounts cleanly on `superapp:close` or screen exit.
- **Directory-Scoped File Access:**
  - **iOS:** Set `allowingReadAccessToURL` strictly to `${FileSystem.documentDirectory}miniapps/${appId}/${version}/` so WKWebView cannot read sibling Mini App directories or host files.
  - **Android:** Set `allowFileAccess={true}`, `allowFileAccessFromFileURLs={false}`, and `allowUniversalAccessFromFileURLs={false}` so `file://` scripts cannot perform arbitrary `XMLHttpRequest`/`fetch` reads against local files.
- **Navigation & Origin Lockdown:**
  - `originWhitelist={['file://*']}` blocks top-level navigation to arbitrary external `http(s)://` URLs.
  - `onShouldStartLoadWithRequest` intercepts any navigation outside the Mini App's bundle directory and either blocks it or prompts to open externally via `expo-web-browser`.

### Network & Content Security Policy (CSP)
- The Expo host injects a strict `<meta http-equiv="Content-Security-Policy" ...>` policy (or enforces `manifest.allowedDomains`) limiting network access to self-contained bundle assets (`default-src 'self' file: data: blob:`).
- All platform API calls (`getContext`, `requestPayment`, `shareToFeed`) flow exclusively through `window.MiniAppBridge` (`postMessage`) rather than direct network `fetch()` calls from the WebView.

### Server-Side Static Scan & Cryptographic Signing
- `BundleValidatorProcessor` enforces a **25 MB** uncompressed limit, rejects path traversal entries (`..`, leading `/`), and scans `.html`, `.js`, and `.mjs` files for `eval()`, `new Function()`, and external `<script src="http(s)://...">`.
- Approved bundles are signed with the BFF's **Ed25519** private key (`MiniappSignerService.signManifest`), and the Expo host verifies both `bundleSha256` and `manifestSignature` before extracting any archive to disk.

### Token Isolation & Native Payment Confirmation
- `scopedAccessToken` (`aud: 'miniapp'`, 15-minute TTL) is held **only in native React Native state** inside `<MiniAppWebViewHost>` and is never passed into the WebView's JavaScript context.
- Any `superapp:requestPayment` bridge call triggers a **mandatory native OS confirmation sheet** (`@gorhom/bottom-sheet` + biometric/PIN authentication) displaying the Mini App name, recipient, and exact amount before the host executes the Finance API call.

## 7. NestJS & Expo Module Structure

### Backend (`server/src/domain/miniapps/` — Implemented)

```text
server/src/domain/miniapps/
├── miniapps.module.ts              # Wires TypeORM entities, BullMQ queue, JwtModule, StorageModule
├── miniapps.controller.ts          # /v1/miniapps/* implementing MiniAppsContract
├── miniapps.service.ts             # Catalog discovery, consent grants, launch bundle assembly, dev portal
├── miniapp-signer.service.ts       # Ed25519 manifest signing + 15m scoped JWT minting (aud: 'miniapp')
├── miniapp-scopes.guard.ts         # @RequireScopes(...) guard verifying MiniApp scoped JWTs
├── bundle-validator.processor.ts   # BullMQ worker: fflate unzip, 25 MB cap, static scan, .wasm validation, Ed25519 sign
└── wasm-hook-runner.service.ts     # In-process node:worker_threads Wasm sandbox + NATS JetStream event router
```

### Shared SDK (`libs/miniapp-sdk/` — Implemented)

```text
libs/miniapp-sdk/src/
├── index.ts
├── types/miniapp.dto.ts            # Zod schemas + BridgeRequestMessage / BridgeResponseMessage types
├── contracts/miniapp.contract.ts   # MiniAppsContract interface
└── client/miniapps-client.ts       # MiniAppsClient over HttpClient
```

### Mobile Client (`apps/mobile/` — `react-native-webview` + `expo-file-system`)

```text
mobile/src/
├── components/miniapps/
│   ├── MiniAppWebViewHost.tsx      # Hardened <WebView> wrapper with directory-locked file access & CSP
│   ├── MiniAppConsentSheet.tsx     # @ant-design/react-native popup Modal scope approval prompt
│   └── MiniAppPaymentSheet.tsx     # Mandatory native payment + biometric/PIN confirmation Modal
├── lib/
│   ├── bundle-manager.ts           # Downloads .zip via expo-file-system, verifies SHA-256 + Ed25519, unzips via fflate
│   ├── bridge-script.ts            # Injected bootstrap script defining window.MiniAppBridge + event listeners
│   ├── bridge-handler.ts           # Routes BridgeRequestMessage topics (getContext, getWallet, requestPayment, shareToFeed, dataRooms, close)
│   └── use-miniapp-datarooms.ts    # Native LiveKit Room Data Channel manager + app.comm.v1.DataPacket Protobuf codec
└── app/miniapps/
    ├── index.tsx                   # Mini App marketplace directory (listMiniApps)
    ├── developer.tsx               # Mini App Developer Portal (registration & version bundle submission)
    └── [appId].tsx                 # Launch screen orchestrating consent → bundle verification → WebView
```

## 8. Developer Experience

### Building a Mini App

1. Developer builds a standard single-page web application (React, Vue, Svelte, or vanilla JS/TS) outputting static assets (`index.html`, JS/CSS chunks, local images/fonts).
2. Developer interacts with the Super App host exclusively through the injected `window.MiniAppBridge` global (with optional TypeScript declarations published in `@project/miniapp-sdk`):
   ```ts
   // Inside the Mini App web bundle
   const ctx = await window.MiniAppBridge.invoke('superapp:getContext');
   console.log('Running for user:', ctx.userId, 'scopes:', ctx.grantedScopes);

   // Requesting a payment (triggers native OS confirmation sheet in Expo host)
   const receipt = await window.MiniAppBridge.invoke('superapp:requestPayment', {
     amountMinor: "1500000",
     currency: 'USD',
     memo: 'Order #1042',
   });
   ```
3. Developer adds a root `manifest.json` declaring `appId`, `name`, `version`, `entryPoint`, `scopes`, and `allowedDomains`, then zips the build output (`dist/`).
4. Developer uploads the `.zip` via `StorageController` and submits the release through the Developer Portal API (`POST /v1/miniapps/developer/apps/:appId/versions`).

### Local Testing & Sandbox Mode

- Developers can test Mini Apps in any desktop browser by loading a lightweight mock shim for `window.MiniAppBridge` that stubs `superapp:getContext`, `superapp:requestPayment`, and `superapp:shareToFeed` responses.
- Developers can also sideload or test `draft`/`active` builds inside the Expo Dev Client pointed at staging BFF endpoints.

## 9. Roadmap

- **P0 (Backend & Shared SDK — Complete):**
  - `DomainMiniappsModule` (`MiniApp`, `MiniAppVersion`, `MiniAppGrant`), `BundleValidatorProcessor` (`fflate` unzip + static scan + Ed25519 signing), `MiniappSignerService` (`15m` `aud: 'miniapp'` scoped JWT), `MiniappScopesGuard`, and `@project/miniapp-sdk` (`MiniAppsContract`, `MiniAppsClient`, `BridgeRequestMessage` / `BridgeResponseMessage`).
- **P1 (Expo Client Sandbox & Vertical Slice — Complete):**
  - Install `react-native-webview`, `expo-file-system`, `expo-local-authentication`, and `@noble/ed25519` in `apps/mobile`.
  - Fix `StorageService.generatePresignedDownloadUrlByKey(assetKey)` so `launchMiniApp` resolves presigned MinIO URLs from `version.bundleObjectKey`.
  - Implement `bundle-manager.ts` (SHA-256 + Ed25519 verification + `fflate` extraction), `MiniAppConsentSheet`, and `<MiniAppWebViewHost>` supporting `superapp:getContext` and `superapp:close` with an end-to-end sample Mini App.
- **P2 (Payments, Social Sharing & Scope Enforcement - Complete):**
  - Attach `@RequireScopes(...)` / `MiniappScopesGuard` to target Finance (`wallet:read`, `finance:pay`), Commerce (`commerce:read`), Social (`social:share`), and Communications (`comm:notify`) endpoints.
  - Wire `superapp:requestPayment` (with mandatory `MiniAppPaymentSheet` biometric/PIN confirmation) and `superapp:shareToFeed` in `bridge-handler.ts`, plus Valkey immediate-revocation checks on `DELETE /v1/miniapps/:appId/grant`.

---

## Server-Side WebAssembly Hooks (`DomainMiniappsModule` + AssemblyScript)

To allow third-party developers and first-party Mini Apps to run custom server-side business logic, react to platform events, and drive authoritative real-time multiplayer state without risking the stability of the main NestJS event loop, `DomainMiniappsModule` includes an in-process **WebAssembly (`.wasm`) sandbox runner** powered by Node.js **`worker_threads`** and V8 **`WebAssembly`**.

### 1. Self-Contained Execution Architecture (`DomainMiniappsModule`)

- **Control Plane (`MiniappsService` & `BundleValidatorProcessor`):** Owns developer bundle upload, static validation, Ed25519 signing, consent grant storage (`MiniAppGrant`), event subscription routing, and scope-enforced host bindings.
- **Worker-Thread Compute Sandbox (`WasmHookRunnerService`):** Runs inside `DomainMiniappsModule` with zero additional Kubernetes pods or external services:
  - Subscribes to domain events via `EventBusService` (NATS JetStream) and connects via `@livekit/rtc-node` as a trusted `system:<appId>` participant to **LiveKit Data Rooms** (`mode: 'authoritative'`), executing `mode: 'realtime'` hooks on incoming `DataPacket` frames and broadcasting `isAuthoritative = true` `outboundPackets`.
  - Fetches Ed25519-verified `.wasm` binaries from **MinIO** on cache miss and caches compiled `WebAssembly.Module` artifacts in memory keyed by `moduleSha256`.
  - Executes each hook inside an isolated `node:worker_threads` `Worker` with a bounded `WebAssembly.Memory` ceiling (`maxMemoryMb`) and a hard parent-thread wall-clock kill timer (`worker.terminate()` at `maxExecutionMs`) so infinite loops (`while (true) {}`) cannot stall the main NestJS event loop.
  - Because `WasmHookRunnerService` lives directly inside `DomainMiniappsModule`, guest host calls (`app_host.host_call`) communicate synchronously/asynchronously over the `Worker` `MessagePort` directly into `MiniappsService` (with Valkey `CACHE_MANAGER` and `EventBusService`) without extra internal HTTP round-trips.

### 2. Extended Full-Stack `manifest.json` (`manifestVersion: "1.1.0"`)

Developers package both their client WebView assets (`client/`) and optional compiled server module (`server/hooks.wasm`) inside a single `.zip` archive signed atomically by `MiniappSignerService`:

```json
{
  "manifestVersion": "1.1.0",
  "appId": "app_loyalty_spin_99",
  "name": "Spin & Earn Rewards",
  "version": "1.2.0",
  "description": "Automatic purchase cashback and provably fair prize wheel for community shops.",
  "client": {
    "entry": "client/index.html",
    "icon": "assets/icon.png",
    "offlineCapable": true
  },
  "scopes": [
    "profile:read",
    "finance:pay",
    "commerce:read",
    "comm:notify",
    "comm:realtime"
  ],
  "serverHooks": {
    "runtime": "wasm-worker-v1",
    "module": "server/hooks.wasm",
    "moduleSha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "limits": {
      "maxMemoryMb": 16,
      "maxExecutionMs": 50
    },
    "subscriptions": [
      {
        "event": "commerce.order.placed",
        "handler": "onOrderPlaced",
        "requiredScopes": ["commerce:read", "comm:notify"],
        "mode": "async"
      },
      {
        "event": "comm.dataroom.packet",
        "handler": "onDataRoomTick",
        "requiredScopes": ["comm:realtime"],
        "mode": "realtime"
      }
    ]
  }
}
```

### 3. Language-Agnostic Protobuf ABI (`app.miniapp.v1`)

To avoid coupling the host runtime to AssemblyScript's internal UTF-16 heap layout, all host ↔ guest calls cross the WebAssembly linear memory boundary exclusively as serialized **Protocol Buffer** byte buffers (`Uint8Array`):

- **Guest Exports:**
  - `alloc(size: i32) -> i32`: Allocates input buffer space inside linear memory.
  - `handle_hook(ptr: i32, len: i32) -> i64`: Executes the target handler on `app.miniapp.v1.HookRequest` bytes and returns packed `(outPtr << 32) | outLen` pointing to serialized `app.miniapp.v1.HookResponse` bytes.
- **Host Imports (`app_host` namespace):**
  - `host_call(ptr: i32, len: i32) -> i64`: Invokes a scope-checked platform capability (`app.miniapp.v1.HostCallRequest` → `HostCallResponse`, e.g., `send_receipt_card`, `broadcast_data_packet`, `kv_get`, `kv_set`, `log`).

### 4. Sandbox Security, Consent Filtering & Loop Prevention

- **Memory & Preemption Limits (`node:worker_threads`):** Every invocation enforces `WebAssembly.Memory({ initial: 1, maximum: maxPages })` (`1 page = 64 KiB`, so `16 MB = 256 pages`), V8 `resourceLimits` on the worker thread, and a strict parent-thread `setTimeout(() => worker.terminate(), maxExecutionMs)` watchdog.
- **Actor-Scoped Consent Filtering:** Global NATS JetStream events (such as `commerce.order.placed`) are **never** broadcast blindly to subscribed Mini Apps. Before spawning a hook execution, `WasmHookRunnerService` verifies that the event's subject actor (`userId`) holds an active `MiniAppGrant` for `appId` covering all `subscription.requiredScopes`.
- **Event Loop & Cascade Guard:** Every NATS envelope tracks `causationDepth` and `originAppId`. `MiniappsService` rejects any state-mutating host call when `causationDepth >= 3` or when a Mini App attempts to emit an event type it is already subscribed to in the same causal chain.
- **Scoped Mini App KV Storage:** Exposes a namespaced Valkey key-value store (`miniapp:kv:{appId}:{key}`, max 64 KiB per value, capped TTL) via `CACHE_MANAGER` so server hooks can persist lightweight game state or counters without direct database access.

---

## Addendum: Resolved Architectural Decisions (v1)

The following decisions resolve the open architectural questions for the Mini App domain with a hardened **`react-native-webview` + `expo-file-system`** runtime while preserving all existing BFF validation, signing, and scope contracts:

1. **Client Container & Bridge Runtime (`react-native-webview` + `expo-file-system`)**
   - **Decision:** Use **`react-native-webview`** loading verified bundles extracted into per-app/version `expo-file-system` directories, bridged via `window.ReactNativeWebView.postMessage` (`BridgeRequestMessage` / `BridgeResponseMessage`).
   - **Rationale:** Fully compatible with Expo SDK ~56 and React Native 0.85+ New Architecture (`newArchEnabled: true`), eliminates third-party commercial portal dependencies, keeps `scopedAccessToken` strictly inside native React Native memory, and avoids `file://` CORS issues by routing platform calls through the host bridge.

2. **Bundle Storage & Distribution**
   - **Decision:** Store approved Mini App `.zip` bundles canonically in **MinIO** via `StorageModule` and serve them via short-lived presigned download URLs (`launchMiniApp` → `bundleDownloadUrl`).
   - **Rationale:** Reuses existing `StorageService` + `AssetMetadata` infrastructure without introducing a separate CDN pipeline in v1, while mobile `expo-file-system` caching ensures each immutable version (`{appId}/{version}`) is downloaded only once per device.

3. **Code Signing & Bundle Integrity**
   - **Decision:** Enforce **BFF-side SHA-256 digesting and Ed25519 manifest signing** (`MiniappSignerService.signManifest` over `${appId}:${version}:${bundleSha256}`), returning `bundleSha256`, `manifestSignature`, and `signingPublicKey` (SPKI PEM) in `MiniAppLaunchBundle`. The mobile host verifies both SHA-256 (`expo-crypto`) and the Ed25519 signature (`@noble/ed25519`) before extracting any `.zip` archive to disk.
   - **Rationale:** Guarantees end-to-end bundle integrity from BFF validation to device storage without requiring third-party developers to manage X.509/PGP signing certificates.

4. **Revenue Model & Platform Commission**
   - **Decision:** Reuse the **Finance domain's merchant payment intent and Blnk commission-split model** (`Commerce.md §6–7`). Monetized Mini App developers register as `merchant` payees in Finance with a configured `commissionRate`. Any `superapp:requestPayment` bridge call triggers a **mandatory native OS confirmation sheet** (`@gorhom/bottom-sheet` + biometric/PIN check via `expo-local-authentication`) before the host executes the payment against the BFF.
   - **Rationale:** Reuses the authoritative double-entry Blnk ledger while guaranteeing explicit native user consent on every financial transaction initiated from a third-party WebView.

5. **Developer Analytics & Telemetry**
   - **Decision:** Exclude developer analytics dashboards and high-frequency telemetry ingestion from the v1 Mini App domain. Usage metrics (launches, bridge invocations, error rates) will be aggregated centrally via **Apache SeaTunnel and Apache Doris** (out of scope for v1).
   - **Rationale:** Protects transactional Supabase Postgres IOPS and keeps cross-domain analytics unified in Doris.

6. **Offline Support**
   - **Decision:** Support **local bundle asset caching only** (`FileSystem.documentDirectory/miniapps/{appId}/{version}/`), allowing cached Mini Apps to render UI instantaneously while failing fast with a normalized `NETWORK_OFFLINE` bridge error on BFF-backed bridge calls when offline.
   - **Rationale:** Avoids bidirectional offline state synchronization and stale `scopedAccessToken` conflicts inside third-party WebViews.

# Draft v 1.0 (SUBJECT TO CHANGE NOT FINAL)

1. Recommended Mobile Architecture & Folder Layout

Use expo-router file-based routing paired with TanStack Query (@tanstack/react-query) for server state and a thin client context for @xmpp/client and auth session state:
text
apps/mobile/                          # (or mobile/ in your Nx workspace)
├── app/                              # expo-router screens
│   ├── _layout.tsx                   # Root providers (QueryClient, PlatformSdk, AuthGate)
│   ├── (auth)/
│   │   ├── login.tsx                 # Authentik OIDC PKCE login (expo-auth-session)
│   │   └── provisioning.tsx          # Live 6-step account readiness tracker
│   ├── (tabs)/
│   │   ├── _layout.tsx               # 5-tab bottom bar (Feed, Market, Chat, Wallet, Apps)
│   │   ├── index.tsx                 # Social Home / Explore / Trending feed
│   │   ├── market.tsx                # Multi-vendor catalog & seller storefronts
│   │   ├── chat.tsx                  # XMPP rooms & receipt threads
│   │   ├── wallet.tsx                # USDC balance, ledger history, QR scan/pay
│   │   └── apps.tsx                  # Mini App store & consent launcher
│   ├── commerce/
│   │   ├── cart.tsx                  # Seller-grouped unified cart & escrow checkout
│   │   └── orders/[orderId].tsx      # Order tracking & return/dispute request
│   ├── comm/
│   │   ├── room/[roomId].tsx         # @xmpp/client chat + inline <superapp-card> receipts
│   │   └── call/[callId].tsx         # @livekit/react-native audio/video room
│   └── miniapps/
│       └── run/[appId].tsx           # @ionic/portals-react-native sandboxed runner
└── src/
    ├── lib/
    │   ├── platform.ts               # Singleton createPlatformClient + expo-secure-store
    │   └── xmpp.tsx                  # XmppProvider wrapping @xmpp/client WebSocket lifecycle
    ├── components/
    │   ├── MoneyText.tsx             # Formats integer minor-unit strings ("1500000" -> "$1.50")
    │   └── ReceiptCard.tsx           # Renders urn:superapp:receipt:0 XMPP stanzas
    └── hooks/
        └── useSession.ts             # Auth state + provisioning status polling
Use code with caution.

2. Why Build in 5 Vertical Slices (Instead of All Screens at Once)


Slice	Goal	Why It Comes in This Order
Slice 1: Foundation & Auth Gate	platform.ts (SecureStore), QueryClientProvider, Authentik PKCE login, and provisioning.tsx gate.	Unlocks real JWT tokens and guarantees all 6 backend services (Blnk, FireFly, GoToSocial, ejabberd, LiveKit) are SUCCEEDED before entering tabs.
Slice 2: Wallet & QR Payments	wallet.tsx, P2P send modal, and expo-camera QR scanner/generator.	Tests financial precision (MoneyText), Idempotency-Key retries, and gives buyers USDC balance to spend in Marketplace.
Slice 3: Marketplace & Multi-Vendor Cart	market.tsx, cart.tsx (seller-grouped), and orders/[orderId].tsx.	Exercises multi-seller checkout (checkoutGroupId) and triggers NATS events that feed directly into Slice 4.
Slice 4: XMPP Chat, Receipt Cards & Calls	XmppProvider (@xmpp/client), room/[roomId].tsx (ReceiptCard), and call/[callId].tsx (@livekit/react-native).	Connects real-time messaging and immediately displays the payment_receipt and order_placed cards generated in Slices 2 & 3.
Slice 5: Social Feed & Mini App Runner	index.tsx (shoppable posts + trending tags) and run/[appId].tsx (@ionic/portals-react-native).	Completes discovery and embeds third-party Mini Apps with SHA-256 + Ed25519 verification and scoped JWTs.


3. Three Practical Expo / Metro Rules for Nx Monorepos

1. Enable Package Exports in metro.config.js: Set config.resolver.unstable_enablePackageExports = true and watch the monorepo root (watchFolders) so Metro resolves @project/platform-sdk and @xmpp/client cleanly.
2. Use an Expo Development Build (npx expo prebuild): @livekit/react-native and @ionic/portals-react-native include native WebRTC/WebView modules, so run on a custom Dev Client (expo-dev-client) rather than Expo Go.
3. Never Format Money with Floats: Keep all amounts as string / BigInt until final display inside a single <MoneyText minor={...} currency="USDC" /> component.
If you're ready to start Slice 1 (Foundation, SecureStore SDK Client, OIDC PKCE Login & Provisioning Gate), let me know:
• Your Expo app folder path in the monorepo (e.g., apps/mobile or mobile)
• Whether expo-router (app/) is already initialized there
I will generate the exact Metro config, platform.ts, and root auth/provisioning screens to match your setup.

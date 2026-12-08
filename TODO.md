Priority
What Remains?

Everything left is in mobile/ (Expo SDK 56 + Expo Router):
1. App Bootstrap & Auth Gate: Wire createPlatformClient with expo-secure-store token storage, @tanstack/react-query provider, expo-auth-session login flow, and the provisioning status gate (GET /v1/identity/me/provisioning).
2. Core Navigation & User-Facing Surfaces:
	• Home & Social Feed (unified activity + shoppable posts)
	• Chats & Calls (@shopify/flash-list thread list, react-native-gifted-chat thread with LINE-style receipt cards, and @livekit/react-native calls)
	• Services (Mini App Hub) & Runtime Screen ([appId].tsx) (connecting MiniAppConsentSheet, prepareMiniAppBundle(), MiniAppWebViewHost, and MiniAppPaymentSheet)
	• Wallet & QR Pay (balances, P2P transfers, QR scanner/generator, on-chain deposit/withdrawal status)
	• Marketplace / Commerce (catalog, multi-vendor cart, escrow checkout, buyer orders)
	• Profile & Settings (account profile, Mini App permission revocation, seller onboarding)
    
Non-Priority
    - We have the `@pydantic/monty` library, should implement a scripting engine module in NestJS application
        - We will need to update the entity to store user python scripts, 
        - We should also define a generic interface that allows developer to define what tools will be exposed to scripting engine bridge at runtime, this allows different engines with different bridge functions exposed. Should do this in a general purpose way
    - We also have the `needle-rs` library, we can use this to create an AI module which will pull a `Needle 2` model, this model can receive user input and execute various application functions as tool calls.
    - We also have the `falkordb` library, our infrastruture uses the `FalkorDB` docker image for Redis, this allows us graph capabilities (we also have our existing pgvector database if needed, but not necessary for now). We likely should build a graph module to interact with our FalcorDB instance.
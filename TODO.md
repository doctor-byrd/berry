Priority
Suggested Phase 7 Mobile Build Plan (apps/mobile/)

1. Step 7.1 — Core Mobile Wiring & Auth Gate:
	• expo-secure-store TokenStorage adapter + singleton platformClient + @tanstack/react-query QueryClientProvider.
	• Authentik PKCE login (expo-auth-session), useSession() hook, and the provisioning progress gate screen (polling /v1/identity/me/provisioning until all 6 downstream services are succeeded).
2. Step 7.2 — Tab Shell & Wallet / QR Finance Screens:
	• 5-tab expo-router layout (Home/Feed, Marketplace, Chat, Wallet, Mini Apps).
	• Wallet balance, transaction history, P2P send, and QR scan/pay flow.
3. Step 7.3 — Multi-Vendor Marketplace & Seller-Grouped Cart:
	• Storefront/product browser, seller-grouped unified cart, and multi-seller escrow checkout.
4. Step 7.4 — Social Feed & Shoppable Posts:
	• Home/Explore/Trending feeds, post composer with MinIO image upload & product tagging, and friend-of-friend discovery.
5. Step 7.5 — Real-Time XMPP Chat (@xmpp/client), Receipt Cards & LiveKit Calls:
	• WebSocket XMPP client rendering inline <superapp-card> receipts + LiveKit audio/video call screen.
6. Step 7.6 — Mini App Launcher (@ionic/portals-react-native):
	• Catalog, scope consent modal, SHA-256 + Ed25519 verification, and Portals WebView bridge.
Before we generate Step 7.1 (apps/mobile/ SDK & Auth/Provisioning Gate), could you share your mobile app's directory structure (e.g., whether your Expo app lives at apps/mobile/ or mobile/ and uses app/ with expo-router) so every file path matches your repo?
    
Non-Priority
    - We have the `@pydantic/monty` library, should implement a scripting engine module in NestJS application
        - We will need to update the entity to store user python scripts, 
        - We should also define a generic interface that allows developer to define what tools will be exposed to scripting engine bridge at runtime, this allows different engines with different bridge functions exposed. Should do this in a general purpose way
    - We also have the `needle-rs` library, we can use this to create an AI module which will pull a `Needle 2` model, this model can receive user input and execute various application functions as tool calls.
    - We also have the `falkordb` library, our infrastruture uses the `FalkorDB` docker image for Redis, this allows us graph capabilities (we also have our existing pgvector database if needed, but not necessary for now). We likely should build a graph module to interact with our FalcorDB instance.
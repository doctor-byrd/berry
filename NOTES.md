# Notes

## Project Setup

Scaffold project:
```sh
npx create-nx-workspace@latest <project-name> --preset=apps
cd <project-name>
```

Create library for shared types:
```sh
npx nx g @nx/js:library shared-types --directory=libs/shared-types --bundler=none

# Remove library
# npx nx g @nx/workspace:remove library-name

# Build library
# npx nx build sdk-core
```

Create backend server - NestJS
```sh
# Add NestJS capabilities
npm install --save-dev @nx/nest
# Generate the server app
npx nx g @nx/nest:app server
```

Create web client - React
```sh
# Add React capabilities
npm install --save-dev @nx/react
npx nx g @nx/react:app web --bundler=vite
```

Create mobile client - Expo React Native
```sh
# Add Expo and React Native capabilities
npm install --save-dev @nx/expo
npx nx g @nx/expo:app mobile
```

## Install packages
All packages should be installed at the top level directory

All of the package versions have been aligned to prevent conflicts you can simply run the install command at the top of the project:
```sh
npm install
```

Shared lib packages
```sh
npm install class-validator
```

Web client packages:
```sh
npm install @tanstack/react-store @tanstack/react-query @tanstack/react-router @tanstack/react-form @tanstack/react-table @tanstack/react-virtual socket.io-client @chakra-ui/react @emotion/react axios
npm install -D @tanstack/router-vite-plugin vite-tsconfig-paths vite-plugin-static-copy
```

Server packages:
```sh
npm i --save-dev @types/passport-jwt
npm install bcryptjs typeorm class-transformer dotenv pg redis ioredis socket.io bullmq passport-jwt zod @socket.io/redis-adapter
npm install nestjs-paginate @nestjs/typeorm @nestjs/bullmq @nestjs/config @nestjs/platform-socket.io @nestjs/jwt @nestjs/passport @nestjs/throttler @nestjs/mapped-types @nestjs/event-emitter
```

Mobile packages:
```sh
npm install @expo-google-fonts/poppins @expo/log-box @react-native-async-storage/async-storage @react-native-community/netinfo @react-navigation/elements @react-navigation/native @rn-primitives/slot @shopify/flash-list class-variance-authority clsx expo-build-properties expo-constants expo-dev-client expo-device expo-font expo-haptics expo-linking expo-router expo-splash-screen expo-status-bar expo-symbols expo-system-ui expo-web-browser nativewind react-native-gesture-handler react-native-reanimated react-native-safe-area-context react-native-screens react-native-uitextview rn-icon-mapper tailwind-merge
npm install -D @babel/core prettier prettier-plugin-tailwindcss tailwindcss
```

## Configurations
Setup tailwind:
```sh
# Install at project root
npm install -D tailwindcss postcss autoprefixer @tailwindcss/vite
```

Configure Vite setup
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Remainder of config
})
```

Import to main css file
```css
/* web/src/styles.css */
@import 'tailwindcss';
```

### Gluestack

To add gluestack components without breaking the monorepo you must manually add the required components from the official [repo](https://github.com/gluestack/gluestack-ui/tree/main/src/components/ui).
Add the following to providers to the app:
```ts
import '../../global.css'; // Ensure your Tailwind CSS entry file is imported once at the top
import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { GluestackUIProvider } from './components/ui/provider';

export function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <GluestackUIProvider mode="light">
          {/* Your app screens / navigation */}
        </GluestackUIProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

export default App;
```

## Development

Run applications:
```sh
# Run server
npx nx serve server
# Run web client
npx nx serve web
# Run mobile client for web
npx nx start mobile --web
# Run mobile client for ios (Mac only)
npx nx run-ios mobile
# Run mobile client for android (Linux/Windows must have Android Studio installed)
npx nx run-android mobile
# Build everything
npx nx run-many -t build
# View project graph
npx nx graph
```

To build the mobile app I will need to prebuild instead of using Expo Go:
```sh
npx expo prebuild
```

### NestJS

Generate resource - Module, Controller, Service
```sh
cd server/src
mkdir <resource-name> && cd <resource-name>
npx nx generate @nx/nest:resource <resource-name>
```

### Storybook

```sh
# Add Storybook plugin for Nx
# If needed run: npx nx g @nx/storybook:migrate-9
nx add @nx/storybook

# Generate config for app
nx g @nx/storybook:configuration <project-name>

# Run storybook
nx storybook <project-name>

# Build static Storybook
nx build-storybook <project-name>

# Run Storybook tests
nx test-storybook <project-name>
```

### Infrastructure


#### Docker & Kubernetes
The following instructions assume you are running on a Debian instance, we will install `Docker` and `K8s`:

Docker
```sh
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install curl and Docker
sudo apt install curl docker.io -y

# Start and enable the Docker service
sudo systemctl start docker
sudo systemctl enable docker

# Run docker without running sudo everytime
sudo usermod -aG docker $USER
```

MiniKube
```sh
# Download the latest stable Debian package
curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube_latest_amd64.deb

# Install the package using dpkg
sudo dpkg -i minikube_latest_amd64.deb

# Clean up the downloaded file
rm minikube_latest_amd64.deb

# Append the alias to your bash configuration file
echo 'alias kubectl="minikube kubectl --"' >> ~/.bashrc

# Reload your terminal settings
source ~/.bashrc

# Run using docker - For extra resources use: minikube start --driver=docker --cpus 4 --memory 8192
minikube start --driver=docker

kubectl get nodes
```

Install `Kompose` to convert docker-compose.yml files to kubernetes configs:
```sh
curl -L https://github.com/kubernetes/kompose/releases/download/v1.38.0/kompose-linux-amd64 -o kompose
chmod +x kompose
sudo mv ./kompose /usr/local/bin/kompose
```

To convert a compose file run:
```sh
kompose convert
```

Spin up the database services and volumes first:
```sh
kubectl apply -f db_init-configmap.yaml

kubectl apply -f supabase-db-data-persistentvolumeclaim.yaml

kubectl apply -f supabase-db-deployment.yaml
kubectl apply -f supabase-db-service.yaml
```

Apply services to Kubenetes:
```sh
kubectl apply -f .
```

Check running services:
```sh
kubectl get pods
```

Troubleshoot service:
```sh
kubectl describe pod <service-name>
```

Test service:
```sh
minikube service <service-name>
```

Expose services locally (must run continuously):
```sh
minikube tunnel
```

Get service information
```sh
kubectl get svc <service-name>
```

Wipe current runtime environment:
```sh
# Stop and delete all running pods and services
kubectl delete deployments --all
kubectl delete services --all

# Delete the persistent storage volume holding the old database files
kubectl delete pvc supabase-db-data
```

Access logs for service:
```sh
kubectl logs -f deployment/<service-name>
```

Restart service:
```sh
kubectl rollout restart deployment/<service-name>
```

Run interactive shell:
```sh
kubectl exec -it deployment/<service-name> -- /bin/sh
```

Check virtual machine is active:
```sh
minikube status
```

Spin down cluster safely:
```sh
minikube stop
```

Delete cluster:
```sh
minikube delete
```

#### Nx

See active Nx projects:
```sh
npx nx show projects
```

#### Services

Default PG Admin runs on port `5050`
- Username: `admin@domain.com`
- Password: `admin_password`

On first setup be sure to connect to the dev db using the information specified in the `docker-compose.yml` file. You can do this by adding the postgres server.
- Default Host: `supabase-db`
- Default Port: `5432`
- Default User: `postgres`
- Default Password: `dev_password`

Default Object Storage Admin runs on port `9001`
- Default User: `storage_admin`
- Default Pasword: `storage_secure_password`

Nest application assumes default bucket `hub-assets` exists so be sure to create it in Object Storage Admin interface before uploading assets.

### Broker
We are using `NATS`

Server: `localhost:4222`
Dashboard: `http://localhost:8222`

Example of receiving messages:
```ts
import { Controller } from '@nestjs/common';
import { MessagePattern, EventPattern, Payload } from '@nestjs/microservices';

@Controller()
export class OrderController {

  // A. RECEIVE AN EVENT (Fire-and-forget, no response expected)
  @EventPattern('inventory.low')
  handleLowInventory(@Payload() data: { itemId: string; stock: number }) {
    console.log(`Received NATS event: Item ${data.itemId} is low on stock (${data.stock}).`);
    // Run background logic here...
  }

  // B. RECEIVE A REQUEST (Expects a return value sent back to the caller)
  @MessagePattern('orders.get_status')
  handleGetOrderStatus(@Payload() data: { orderId: string }) {
    console.log(`Received NATS request for order status: ${data.orderId}`);
    
    // Whatever you return here is automatically sent back over NATS to the requester
    return { orderId: data.orderId, status: 'SHIPPED', updatedAt: new Date() };
  }
}
```

Example of sending messages:
```ts
import { Injectable, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class OrderService {
  // Inject the NATS client proxy using your exact string token
  constructor(@Inject('NATS_SERVICE') private readonly natsClient: ClientProxy) {}

  // A. SEND AN EVENT (Fire-and-forget)
  async notifyPaymentSuccess(orderId: string) {
    const payload = { orderId, amount: 99.99, timestamp: Date.now() };
    
    // .emit() publishes the message immediately without waiting for a reply
    this.natsClient.emit('payment.processed', payload);
    console.log('Fired event to NATS subject "payment.processed"');
  }

  // B. SEND A REQUEST (Waiting for a response)
  async fetchShippingRates(zipCode: string) {
    const payload = { destination: zipCode };

    // .send() returns an RxJS Observable. 
    // We wrap it in firstValueFrom() to convert it into a standard async/await Promise.
    try {
      console.log('Sending request to NATS subject "shipping.calculate"...');
      const response = await firstValueFrom(
        this.natsClient.send('shipping.calculate', payload)
      );
      
      return response; // Contains the response sent back by the other microservice
    } catch (error) {
      console.error('Failed to get response from NATS service:', error);
      throw error;
    }
  }
}
```

Based on the current version of Nest (v11) we will access JetStream features using our `JetstreamService` exported from the `core` module:
```ts
// In constructor
constructor(private readonly jetStream: JetStreamService) {}

// Publishing an auth event
await this.jetStream.publish('app.auth.user_logged_in', { userId: 123 });
// Publishing a background storage event 
await this.jetStream.publish('app.storage.file_uploaded', { assetId: 'xyz' });

```

### Identity

The following configurations assume use for internal services

To setup the identity server go to the following:
```
http://localhost:9002
```
- Default Email: `dev@email.com`
- Default Password: `dev_password`

Add the first application
- Name: Server
- Slug: server

Select Providers then choose OAuth2/OpenID Provider
- Name: Default
- Authorization Flow: default-provider-implicit-consent
- Client type: Confidential
- Redirect URIs: http://localhost:3000/auth/callback # You can add the callback or Frontend URL

Example environment variables that must be set:
```
OIDC_ISSUER_URL=http://localhost:9002/application/o/server/
OIDC_CLIENT_ID=C7XHCzioYPtdA0ulyCTxFwpXkw2mZoxBXYpEzRx0
OIDC_CLIENT_SECRET=7xcqz0syuBLyHDsaU2WPd1H4kNkpyKXPEaUUqIm63VvZHt5bfERmR2xwnJczMak7EvDi2hznwEtUjR4xtdrI2vXYYMwiyCcTDnm5QM6rj5LlwO06aMLCXQiWo1Vn1IQa
OIDC_REDIRECT_URI=http://localhost:3000/auth/callback
OIDC_POST_LOGOUT_REDIRECT_URI=http://localhost:9002/application/o/server/end-session/
OIDC_SCOPES=openid profile email
```

• Go to Directory → Tokens & App passwords → Create:
	• Identifier: nest-bff-bootstrap
	• User: akadmin (or a dedicated admin service user)
	• Intent: API Token
	• Expiring: Unchecked (for local dev)

Add this token to the `IDENTITY_ADMIN_TOKEN`

Enable Sign up

1. **Create the Enrollment Flow**
   - Go to **Flows & Stages → Flows → Create**.
   - **Name:** `App Enrollment`
   - **Title:** `Create your Account`
   - **Slug:** `app-enrollment`
   - **Designation:** `Enrollment`
   - **Authentication:** `Require no authentication`
   - Click **Create**.

   - Go to **Flows & Stages → Stages**.
    - Click Edit on `default-source-enrollment-write`.
    - Change User type from External to Internal (and confirm Create users as inactive is not checked).
    - Click Update.

1. **Create the Prompt Fields (`Flows & Stages → Prompts → Create`)**
   Create the following four prompt fields:
   - **Display Name**
     - **Name:** `app-enrollment-field-name`
     - **Field Key:** `name`
     - **Label:** `Display Name`
     - **Type:** `Text`
     - **Required:** Checked
     - **Order:** `20`
   - **Email**
     - **Name:** `app-enrollment-field-email`
     - **Field Key:** `email`
     - **Label:** `Email`
     - **Type:** `Email`
     - **Required:** Checked
     - **Order:** `30`
   - **Password**
     - **Name:** `app-enrollment-field-password`
     - **Field Key:** `password`
     - **Label:** `Password`
     - **Type:** `Password`
     - **Required:** Checked
     - **Order:** `40`
   - **Confirm Password**
     - **Name:** `app-enrollment-field-password-repeat`
     - **Field Key:** `password_repeat`
     - **Label:** `Confirm Password`
     - **Type:** `Password`
     - **Order:** `50`
     - **Required:** Checked

2. **Attach Fields to the Enrollment Prompt Stage (`Flows & Stages → Stages`)**
   - Click **Edit** on **`default-source-enrollment-prompt`**.
   - Under **Fields**, select all five fields:
     - `default-source-enrollment-field-username`
     - `app-enrollment-field-name`
     - `app-enrollment-field-email`
     - `app-enrollment-field-password`
     - `app-enrollment-field-password-repeat`
   - Click **Update**.

3. **Verify Provider Redirect URIs (`Applications → Providers → Default`)**
   - Ensure your mobile and web callback URIs are listed under **Redirect URIs/Origins (RegEx)** (e.g., `mobile://auth/callback`, `http://localhost:8081/auth/callback`, `http://localhost:3000/auth/callback`).

4. **Bind Built-in Default Stages**
   - Open `Flows & Stages → Flows` **`app-enrollment` → Stage Bindings** and click **Bind existing stage** for each of the following in order:
     - **Order `10`:** `default-source-enrollment-prompt`
     - **Order `20`:** `default-source-enrollment-write`
     - **Order `30`:** `default-source-enrollment-login`

5. **Link to the Default Login Stage**
   - Go to **Flows & Stages → Stages** and click **Edit** on **`default-authentication-identification`**.
   - Scroll down to the **Flow Settings → Enrollment flow** dropdown and select **`app-enrollment`**.
   - Click **Update**.


### Commerce

Initialize commerce services, here we are using Vendure

Access dashboard at `http://localhost:8001/dashboard`

- Default Email: `dev@email.com`
- Default Password: `dev_password`

### Finance

We have configured Hyperledger `Besu` to act as a sandbox environment, in production you can either deploy the infrastructure as is if you need a private blockchain or more likely you can update the services to point the mainnet of your preferred change.

#### FireFly

FireFly requires setting the appropriate configurations set in the `firefly-configmap.yaml` file.
We will need to set the RPC URL for an Ethereum compatible chain, and for the IPFS API and Gateway. By default they are set as follows:

```
ETH RPC URL: http://localhost:8545
IPFS RPC URL: http://localhost:5001
IPFS Gateway URL: http://localhost:8080
```

The FireFly REST API runs on http://localhost:8000

#### Blnk
Blnk is headless, you can access data from endpoints such as `http://localhost:5001/ledgers` and `http://localhost:5001/balances`

You can also use the cli:
```sh
npm i -g @blnkfinance/blnk-cli
blnk connect http://localhost:5001 # Pass the API KEY
# Check Status
blnk info
# List balances
blnk balances list
```

Example usage of SDK:
```ts
import { BlnkInit } from '@blnkfinance/blnk-typescript';

// Initialize the ledger connector pointed at your container port
const blnk = await BlnkInit({
  baseUrl: 'http://localhost:5001',
});

// Create ledger
let response = await blnk.Ledgers.create({   name: 'Customer Savings Account',   meta_data: {     project_owner: 'YOUR_APP_NAME',   }, });

// Use typing hooks to perform a transaction record
response = await blnk.Transactions.create({
  precise_amount: 10000, // $100.00 represented under Blnk's long-int scaling format
  reference: "dep_stripe_unique_ref_1002",
  currency: "USD",
  precision: 100,
  source: "@StripeClearings",
  destination: "bal_user_virtual_wallet_id",
  description: "User inbound card deposit via Saleor-Stripe bridge",
  skip_queue: true
});
```

### Communications

We are using ejabberd for messaging and LiveKit for rich media

LiveKit headless server `http://localhost:7880`
ejabberd admin endpoint `http://localhost:5280/admin`

These values are set inside of the deployment and config files in the infra/ directory
LIVEKIT_API_KEY - `dev_media_key_change_me`
LIVEKIT_API_SECRET - `dev_media_secret_change_me!!32bytes`

Add the superadmin account after the first time starting the server:
```sh
kubectl exec -it deployment/communication-messaging -- ejabberdctl register admin localhost dev_admin_secure_password
```

Provision Admin token, Be sure to save the value to `EJABBERD_ADMIN_TOKEN`:
```sh
kubectl exec -it deployment/communication-messaging -- ejabberdctl oauth_issue_token admin@localhost 822337203500000000 "ejabberd:admin"
```

- ejabberd admin: admin@localhost
- ejabberd pass: dev_admin_secure_password


### Social

We are using **Pleroma**, an ActivityPub server compatible with the Mastodon Client API and `masto.js`.

- **API & Web Endpoint:** `http://localhost:8081`
- **Database:** `pleroma_db` (hosted on `supabase-db`)
- **Default Admin Credentials:**
  - **Email:** `dev@email.com`
  - **Username:** `dev_admin`
  - **Password:** `Dev_Passw0rd!`

Create and promote `dev_admin` via the Pleroma CLI:
```sh
# Create the admin account
kubectl exec deploy/social-api -- su-exec pleroma mix pleroma.user new dev_admin dev@email.com --password 'Dev_Passw0rd!' --admin --assume-yes
```

#### 3. BFF OAuth & User Provisioning
- The BFF automatically registers its OAuth application (`POST /api/v1/apps`) and caches `client_id` / `client_secret`.
- New user signups are provisioned deterministically via `POST /api/v1/accounts` using an app `client_credentials` token, returning an immediately active user `access_token` used by the `masto` client.

### Using BFF Event Bus
```ts
await this.dataSource.transaction(async (manager) => {
  const user = manager.create(User, { email, role: UserRoles.USER });
  await manager.save(user);

  // Committed in the exact same Postgres transaction as the User row
  await this.eventBus.enqueue(manager, {
    type: 'identity.user.created',
    domain: 'identity',
    aggregateId: user.id,
    actorId: user.id,
    traceId: requestId,
    payload: {
      userId: user.id,
      email: user.email,
    },
  });
});
```

### Mini-Apps

Generate a signing key with the command and place it in the secrets/ directory:
```sh
openssl genrsa -out private_key.pem 2048
```

### Design
Migration to `Ant-Design` requires the `_layout.tsx` file to be modified as follows:
```ts
import '../../global.css';
import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { QueryClientProvider } from '@tanstack/react-query';
import { Provider as AntProvider } from '@ant-design/react-native';
import { AuthProvider, useAuth } from '../components/auth/AuthContext';
import { queryClient } from '../lib/api';
import { colors, platform_name, antTheme } from '../lib/design';

SplashScreen.preventAutoHideAsync();

function AuthNavigationGate() {
  const { phase } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (phase === 'initializing') return;

    const currentRoot = segments[0];

    if (phase === 'unauthenticated') {
      if (currentRoot !== 'login') {
        router.replace('/login');
      }
      return;
    }

    if (phase === 'provisioning') {
      if (currentRoot !== 'provisioning') {
        router.replace('/provisioning');
      }
      return;
    }

    // phase === 'authenticated'
    if (currentRoot === 'login' || currentRoot === 'provisioning') {
      router.replace('/');
    }
  }, [phase, segments, router]);

  if (phase === 'initializing') {
    return (
      <View className="flex-1 bg-[#FFFFFF] items-center justify-center px-4">
        <ActivityIndicator size="large" color={colors.brand[700]} />
        <Text className="text-[14px] text-[#6B7280] mt-3 font-medium">
          Loading {platform_name}...
        </Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.surface.primary },
      }}
    />
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    antoutline: require('@ant-design/icons-react-native/fonts/antoutline.ttf'),
    antfill: require('@ant-design/icons-react-native/fonts/antfill.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <AntProvider theme={antTheme}>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <StatusBar style="dark" />
              <AuthNavigationGate />
            </AuthProvider>
          </QueryClientProvider>
        </AntProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
```

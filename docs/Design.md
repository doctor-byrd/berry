# Draft v 1.0 (SUBJECT TO CHANGE NOT FINAL)

# UI/UX Reference Design Document (v2.0)

**Design Inspiration:** LINE Super-App Ecosystem  
**Target Stack:** Expo (React Native) + NativeWind + gluestack-ui + `react-native-gifted-chat`  
**Architecture:** Nx Monorepo (`mobile/`)  

---

## 1. Design Philosophy & UX Principles
Inspired by LINE, our UI balances **high-density utility** with **friendly, approachable simplicity**. Because the application serves as both a real-time messaging hub and a launcher for embedded Mini Apps, the core interface remains calm, crisp, and predictable so third-party services feel native.

* **Content-First Canvas:** Keep navigation chrome, list rows, and cards crisp white (`#FFFFFF`) or ultra-light neutral gray (`#F5F6F8`) so user avatars, chat bubbles, and Mini App icons carry the visual color.
* **Thumb-Zone Ergonomics:** Primary navigation lives in a persistent bottom tab bar; high-frequency actions (Search, QR Scan, Add Contact, New Chat) sit consistently in the top-right header zone.
* **Scannable Hierarchy:** Rely on clear typographic weights, subtle `1px` hairline dividers (`#E5E7EB`), and consistent `16px` horizontal screen padding (`px-4`) so dense feeds and chat lists remain effortless to scan.
* **Universal Component Discipline:** All screens are composed using **gluestack-ui** primitives (`Box`, `VStack`, `HStack`, `Text`, `Heading`, `Button`, `Avatar`, `Input`, `Badge`, `Pressable`, `Actionsheet`) styled via NativeWind utility classes and Flexbox (`flex-row`, `flex-col`) for consistent rendering across iOS, Android, and Web/Storybook.

---

## 2. Color System & Design Tokens

### Brand Indigo Scale (`#560591` – `#F6EBFE`)
Used for primary actions, active navigation states, sent chat bubbles, active filter chips, and focus rings.

| Token | Hex | Semantic Mapping | Usage |
| :--- | :--- | :--- | :--- |
| `brand-900` | `#560591` | `--primary-hover` | Deep Indigo — Pressed button states, high-contrast accents |
| `brand-700` | `#7214B8` | `--primary` | Primary Brand — Primary CTAs, active tab icons, outgoing chat bubbles |
| `brand-500` | `#9333EA` | `--ring` | Interactive Accent — Links, toggles, active indicators, focus rings |
| `brand-300` | `#B86DF5` | `--primary-soft` | Soft Highlight — Dark-mode primary accents, subtle highlights |
| `brand-100` | `#D49EFC` | `--secondary-hover` | Light Lavender — Selected row tints, active pill borders |
| `brand-50`  | `#F6EBFE` | `--secondary` | Ultra-Light Tint — Tinted buttons, Mini App icon containers, soft banners |

### Neutral Canvas & Surfaces

| Token | Hex | Semantic Mapping | Usage |
| :--- | :--- | :--- | :--- |
| `surface-primary` | `#FFFFFF` | `--background` / `--card` | Main screen background, cards, incoming chat bubbles, tab & header bars |
| `surface-secondary` | `#F5F6F8` | `--muted` | Grouped section canvases, search inputs, chat thread canvas |
| `surface-tertiary` | `#EBEDF0` | `--accent` | Pressed states on neutral rows, skeleton loaders, inactive chips |
| `border-hairline` | `#E5E7EB` | `--border` | `1px` list dividers, card outlines, incoming bubble borders |

### Typography & Status Colors

| Token | Hex | Semantic Mapping | Usage |
| :--- | :--- | :--- | :--- |
| `text-primary` | `#111827` | `--foreground` | Primary titles, sender names, incoming & general body text |
| `text-secondary` | `#6B7280` | `--muted-foreground` | Message previews, timestamps, subtitles, inactive tab labels |
| `text-muted` | `#9CA3AF` | `--placeholder` | Input placeholders, disabled states, metadata |
| `text-inverse` | `#FFFFFF` | `--primary-foreground` | Text on `brand-700` / `brand-900` buttons and outgoing chat bubbles |
| `status-success` | `#10B981` | `--success` | Online presence dots, verified badges, completed states |
| `status-danger` | `#EF4444` | `--destructive` | Unread count pills, destructive actions, error states |
| `status-warning` | `#F59E0B` | `--warning` | Pending states, service alerts |

---

## 3. Typography & Spacing Scale

### Typography Scale (`gluestack-ui` `Heading` & `Text`)
* **Screen Title (`Heading`):** `22px` (`text-xl`), `font-bold` (`700`), tracking `-0.02em`, `text-primary`
* **Section Header (`Heading`):** `16px` (`text-base`), `font-bold` (`700`), `text-primary`
* **List Row Title / Sender (`Text`):** `15px` (`text-[15px]`), `font-semibold` (`600`), `text-primary`
* **Body / Chat Message (`Text`):** `15px` (`text-[15px]`), `font-normal` (`400`), line-height `1.4`
* **Preview / Subtitle (`Text`):** `13px` (`text-[13px]`), `font-normal` (`400`), `text-secondary`
* **Caption / Timestamp / Badge (`Text`):** `11px` (`text-[11px]`), `font-medium` (`500`)

### Spacing & Border Radii
* **Screen Horizontal Padding:** `16px` (`px-4`)
* **Section Vertical Gap:** `12px` (`gap-3`) between grouped cards on `#F5F6F8` backgrounds
* **List Row Height:** `68px` (`min-h-[68px]`) for chat rows; `52px` (`min-h-[52px]`) for menu/settings rows
* **Border Radii:**
  * **Cards & Containers:** `16px` (`rounded-2xl`)
  * **Buttons & Form Inputs:** `12px` (`rounded-xl`)
  * **Search Pills & Filter Chips:** `9999px` (`rounded-full`)
  * **Chat Bubbles:** `18px` (`rounded-2xl`) with a sharp `4px` corner on the tail side (`rounded-tl-sm` incoming, `rounded-tr-sm` outgoing)
  * **Avatars:** `9999px` (`rounded-full`) for users; `14px` (`rounded-xl`) squircles for Mini Apps and Official Accounts

---

## 4. Core Navigation & Layout Architecture (LINE Pattern)

1. **Top Header Bar (`56px` height):**
   * Built with `HStack` (`h-14 px-4 bg-white items-center justify-between border-b border-[#E5E7EB]`).
   * **Left:** Bold screen title (`Home`, `Chats`, `Services`, `Wallet/Hub`).
   * **Right:** `HStack` (`gap-4`) of monochrome icon `Pressable` triggers (Search, QR Scanner, Add Contact, Settings).
2. **Search Pill:**
   * Built with gluestack `Input` (`h-9 rounded-full bg-[#F5F6F8] border-0 px-3.5`) directly below the header on primary tabs for instant filtering across chats, contacts, and Mini Apps.
3. **Bottom Tab Bar (`60px` height + safe area):**
   * Crisp `#FFFFFF` surface with a `1px` `#E5E7EB` top border.
   * **4 Core Tabs:** `Home`, `Chats` (with `Badge` unread pill in `#EF4444`), `Services` (Mini App Hub), and `Profile`.
   * **Active State:** Filled icon + bold label in `brand-700` (`#7214B8`).
   * **Inactive State:** Outlined icon + medium label in `text-secondary` (`#6B7280`).

---

## 5. Component Blueprints (`gluestack-ui` + `react-native-gifted-chat`)

### A. Mini App Service Grid (Super-App Launcher)
* **Implementation:** `Box` card (`bg-white rounded-2xl p-4`) containing a Flexbox wrap container (`HStack` with `flex-wrap`) so it renders identically on Native Yoga and Web without CSS Grid.
* **Item Anatomy (`Pressable` at `w-1/4 items-center mb-4`):**
  * `Box` squircle (`w-12 h-12 rounded-2xl bg-[#F6EBFE] items-center justify-center`).
  * `Icon` (`24px`, `text-[#7214B8]`) or Mini App brand artwork.
  * `Text` (`text-xs text-[#111827] text-center mt-1.5`, `numberOfLines={1}`).

### B. Chat List Row
* **Implementation:** Rendered inside `@shopify/flash-list` using gluestack `Pressable` (`px-4 py-3 bg-white active:bg-[#F5F6F8]`) wrapping an `HStack` (`items-center`).
* **Left (`Avatar`):** `size="md"` (`50px` circular) with `AvatarFallbackText` / `AvatarImage` and `AvatarBadge` (`bg-[#10B981] w-3 h-3`) for online presence.
* **Center (`VStack` `flex-1 mx-3`):**
  * Top line: Sender or group name (`Text` `text-[15px] font-semibold text-[#111827]`, `numberOfLines={1}`).
  * Bottom line: Message preview (`Text` `text-[13px] text-[#6B7280]`, `numberOfLines={1}`).
* **Right (`VStack` `items-end justify-between`):**
  * Top: Timestamp (`Text` `text-[11px] text-[#9CA3AF]`).
  * Bottom: Unread `Badge` (`bg-[#EF4444] rounded-full min-w-[20px] h-5 px-1.5 items-center justify-center`) with `BadgeText` (`text-[11px] font-bold text-white`).

### C. Chat Thread & Bubbles (`react-native-gifted-chat`)
* **Thread Canvas:** `GiftedChat` container styled with `bg-[#F5F6F8]` so white incoming bubbles stand out clearly.
* **Custom `renderBubble`:**
  * **Incoming (`position="left"`):** `Box` with `bg-white border border-[#E5E7EB] rounded-2xl rounded-tl-sm px-3.5 py-2.5` and `Text` in `#111827` (`text-[15px] leading-[21px]`).
  * **Outgoing (`position="right"`):** `Box` with `bg-[#7214B8] rounded-2xl rounded-tr-sm px-3.5 py-2.5` and `Text` in `#FFFFFF` (`text-[15px] leading-[21px]`).
* **Custom `renderTime` & `renderTicks` (Signature LINE Metadata):**
  * Positioned outside the bottom edge of the bubble inside a horizontal row (`flex-row items-end gap-1.5`) showing `"Read"` and a `10px` timestamp (`text-[10px] text-[#6B7280]`).
* **Custom `renderInputToolbar` & `renderSend`:**
  * White bottom bar (`bg-white border-t border-[#E5E7EB] px-3 py-2`) paired with `react-native-keyboard-controller` (`KeyboardProvider`) for frame-accurate keyboard tracking.
  * Left attachment trigger (`+` icon opening a gluestack `Actionsheet` for media, files, or Mini App sharing), pill composer `Input` (`bg-[#F5F6F8] rounded-full`), and `brand-700` (`#7214B8`) send `Button`.

### D. Buttons & Interactive Controls (`gluestack-ui`)
* **Primary Button (`Button`):** `bg-[#7214B8] active:bg-[#560591] h-12 rounded-xl` with `ButtonText` (`text-white font-semibold`).
* **Secondary / Tinted Button (`Button`):** `bg-[#F6EBFE] active:bg-[#D49EFC]/40 h-12 rounded-xl` with `ButtonText` (`text-[#560591] font-semibold`).
* **Outline / Ghost Button (`Button`):** `bg-white border border-[#E5E7EB] active:bg-[#F5F6F8] h-11 rounded-xl` with `ButtonText` (`text-[#111827] font-medium`).
* **Filter Chips (`Pressable`):** Horizontal `ScrollView`; inactive is `bg-[#F5F6F8] rounded-full px-3.5 py-1.5` (`text-[#6B7280]`), active is `bg-[#7214B8] rounded-full px-3.5 py-1.5` (`text-white font-semibold`).

---

## 6. Provider & Composition Hierarchy (`mobile/src/app/App.tsx`)

All root screens must mount inside the following provider stack so gestures, keyboard animations, overlays, and toasts work across both `gluestack-ui` and `react-native-gifted-chat`:

1. **`GestureHandlerRootView`** (`react-native-gesture-handler`) — Outermost root flex container.
2. **`KeyboardProvider`** (`react-native-keyboard-controller`) — Manages native keyboard tracking for `GiftedChat`.
3. **`GluestackUIProvider`** (`components/ui/provider`) — Supplies `OverlayProvider`, `ToastProvider`, and `light` / `dark` theme context.

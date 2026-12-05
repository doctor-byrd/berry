# Draft v 1.0 (SUBJECT TO CHANGE NOT FINAL)

# UI/UX Reference Design Document
**Design Inspiration:** LINE Super-App Ecosystem  
**Target Stack:** Expo (React Native) + NativeWind (Tailwind CSS)  
**Prototyping Environment:** React Web Storybook  

---

## 1. Design Philosophy & UX Principles
Inspired by LINE, our UI balances **high-density utility** with **friendly, approachable simplicity**. Because the app acts as both a daily social/messaging hub and a launcher for Mini Apps, the interface must remain calm and structured so third-party services feel native.

* **Content-First Canvas:** Keep chrome and containers crisp white or ultra-light gray so user avatars, chat bubbles, and Mini App icons provide the visual color.
* **Thumb-Zone Ergonomics:** Primary navigation lives in a persistent bottom tab bar; high-frequency actions (search, scan, add, compose) sit predictably at the top right or bottom right.
* **Scannable Hierarchy:** Use clear typographic weights, subtle 1px hairline dividers, and consistent 16px horizontal screen padding to keep dense lists effortless to scan.
* **Web-to-Native Discipline:** Design all Storybook prototypes using Flexbox-only layouts (`display: flex`, column direction by default) and standard Tailwind utility classes so porting to React Native `<View>` and `<Text>` requires zero layout rethinking.

---

## 2. Color System & Tokens

### Brand Indigo Scale (`#560591` – `#D49EFC`)
Used for primary actions, active navigation states, sent chat bubbles, badges, and focus rings.

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `brand-900` | `#560591` | Deep Indigo — Pressed states, high-contrast headers, dark accents |
| `brand-700` | `#7214B8` | Primary Brand — Primary CTA buttons, active tab icons, sent message bubbles |
| `brand-500` | `#9333EA` | Interactive Accent — Links, toggles, active indicators, secondary buttons |
| `brand-300` | `#B86DF5` | Soft Highlight — Focus rings, subtle borders, dark-mode primary accents |
| `brand-100` | `#D49EFC` | Light Lavender — Soft badge backgrounds, selected list item tints, hover states |
| `brand-50`  | `#F6EBFE` | Ultra-Light Tint — Subtle banners, active pill backgrounds |

### Neutral Canvas & Surfaces

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `surface-primary` | `#FFFFFF` | Main app background, cards, bottom tab bar, top navigation header |
| `surface-secondary` | `#F5F6F8` | Grouped section backgrounds (e.g., Home/Services hub), search inputs, received chat bubbles |
| `surface-tertiary` | `#EBEDF0` | Pressed states on neutral rows, skeleton loaders, subtle tags |
| `border-hairline` | `#E5E7EB` | 1px list dividers, card borders, input outlines |

### Typography & Semantic Colors

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `text-primary` | `#111827` | Primary titles, sender names, message body text |
| `text-secondary` | `#6B7280` | Message previews, timestamps, subtitles, inactive tab labels |
| `text-muted` | `#9CA3AF` | Placeholders, disabled labels, metadata |
| `text-inverse` | `#FFFFFF` | Text on `brand-700` / `brand-900` buttons and sent chat bubbles |
| `status-success` | `#10B981` | Online presence dots, completed transactions |
| `status-danger` | `#EF4444` | Unread count badges, destructive actions, error states |
| `status-warning` | `#F59E0B` | Pending states, service alerts |

---

## 3. Typography & Spacing Scale

### Typography (System Sans / Inter / SF Pro)
* **Screen Title:** `22px` (`text-xl`), `font-bold` (`700`), tracking `-0.02em`
* **Section Header:** `16px` (`text-base`), `font-bold` (`700`)
* **List Item Title / Sender:** `15px` (`text-[15px]`), `font-semibold` (`600`)
* **Body / Chat Message:** `15px` (`text-[15px]`), `font-normal` (`400`), line-height `1.4`
* **Preview / Subtitle:** `13px` (`text-[13px]`), `font-normal` (`400`), `text-secondary`
* **Caption / Timestamp / Badge:** `11px` (`text-[11px]`), `font-medium` (`500`)

### Spacing & Radius
* **Screen Horizontal Padding:** `16px` (`px-4`)
* **Section Vertical Gap:** `12px` (`gap-3`) between grouped cards on `#F5F6F8` backgrounds
* **List Row Height:** `64px`–`72px` for chat rows; `52px` for settings/menu rows
* **Border Radii:**
  * **Cards & Containers:** `16px` (`rounded-2xl`)
  * **Buttons & Inputs:** `12px` (`rounded-xl`)
  * **Search Bars & Pills:** `9999px` (`rounded-full`)
  * **Chat Bubbles:** `18px` (`rounded-2xl`) with a sharp `4px` corner on the sender's tail side
  * **Avatars:** `9999px` (`rounded-full`) for users; `14px` (`rounded-xl`) squircles for Mini Apps/Official Accounts

---

## 4. Core Navigation & Layout Architecture (LINE Pattern)

1. **Top Header Bar (`56px` height):**
   * **Left:** Bold screen title (`Home`, `Chats`, `Services`, `Wallet/Hub`).
   * **Right:** Minimal monochrome icon actions (e.g., Search, QR Scanner, Add Friend, Settings) spaced `16px` apart.
2. **Search Pill:**
   * Full-width `#F5F6F8` pill (`36px` height) directly beneath the header on primary tabs for instant filtering across chats, contacts, and Mini Apps.
3. **Bottom Tab Bar (`60px` height + safe area):**
   * Crisp `#FFFFFF` surface with a `1px solid #E5E7EB` top border.
   * **4 to 5 Core Tabs:** e.g., `Home`, `Chats` (with `status-danger` unread pill), `Mini Apps` (Services Grid), `Profile/More`.
   * **Active State:** Filled icon + bold label in `brand-700` (`#7214B8`).
   * **Inactive State:** Outlined icon + medium label in `text-secondary` (`#6B7280`).

---

## 5. Signature Component Blueprints

### A. Mini App Service Grid (Super-App Launcher)
* **Layout:** 4-column grid (`grid-cols-4`) inside a white rounded card (`rounded-2xl`, `p-4`).
* **Item Anatomy:**
  * `48px × 48px` squircle container (`rounded-2xl`) with a subtle `brand-50` (`#F6EBFE`) or neutral `#F5F6F8` background.
  * Crisp `24px` icon in `brand-700` (`#7214B8`) or full-color Mini App brand mark.
  * 1-line truncated label (`12px`, `text-primary`, centered, `mt-1.5`).

### B. Chat List Row
* **Layout:** Horizontal flex row (`px-4 py-3`, `#FFFFFF` background, active press state `#F5F6F8`).
* **Left:** `50px` circular avatar + optional `12px` green online indicator dot at bottom-right.
* **Center (`flex-1`, `mx-3`):**
  * Top line: Sender/Group name (`15px`, `font-semibold`).
  * Bottom line: 1-line truncated message preview (`13px`, `text-secondary`).
* **Right (`items-end`):**
  * Top: Timestamp (`11px`, `text-muted`).
  * Bottom: Unread count pill (`#EF4444` or `brand-700` background, white bold `11px` text, `min-w-[20px] h-5 px-1.5 rounded-full`).

### C. Chat Thread & Bubbles
* **Canvas:** `#F5F6F8` (or a very faint `#F6EBFE` tint) so white incoming bubbles stand out clearly.
* **Incoming Bubble:** `#FFFFFF` background, `text-primary`, subtle `1px solid #E5E7EB` border, `rounded-2xl rounded-tl-sm`.
* **Outgoing Bubble:** `brand-700` (`#7214B8`) background, `#FFFFFF` text, `rounded-2xl rounded-tr-sm`.
* **Metadata:** Small `10px` timestamp and "Read" indicator tucked neatly beside the bottom edge of the bubble (signature LINE detail).

### D. Buttons & Interactive Controls
* **Primary Button:** `bg-[#7214B8]` (`hover:bg-[#560591]`), white `font-semibold` text, `h-12`, `rounded-xl`.
* **Secondary / Tinted Button:** `bg-[#F6EBFE]`, `text-[#560591]`, `font-semibold`, `h-12`, `rounded-xl`.
* **Ghost / Outline Button:** `bg-white`, `border border-[#E5E7EB]`, `text-[#111827]`, `h-11`, `rounded-xl`.
* **Filter Pills / Chips:** Horizontal scroll row; inactive is `bg-[#F5F6F8] text-[#6B7280]`, active is `bg-[#7214B8] text-white` or `bg-[#D49EFC]/30 text-[#560591]`.

---

## 6. Storybook-to-NativeWind Conversion Rules
To ensure every component we build in your React Web Storybook converts cleanly to Expo + NativeWind:

1. **Avoid Web-Only CSS:** Do not use CSS Grid (`grid`) for complex layouts unless trivial; prefer `flex flex-row` and `flex flex-col` since React Native uses Yoga (Flexbox).
2. **Explicit Text Wrappers:** In Storybook, avoid bare text strings inside `<div>` containers alongside other elements—wrap text in `<p>` or `<span>` so they map 1:1 to React Native `<Text>`.
3. **Standardized Tailwind Arbitrary Values:** Use your hex tokens consistently (e.g., `bg-[#7214B8]`, `bg-[#F6EBFE]`, `text-[#560591]`) in Storybook so they can later be dropped directly into `tailwind.config.js` as `bg-brand-700`, `bg-brand-50`, and `text-brand-900`.
4. **Interactive States:** Map web `:hover` and `:active` states in Storybook to React Native `<Pressable>` `pressed` styles (`active:bg-[#560591]`).

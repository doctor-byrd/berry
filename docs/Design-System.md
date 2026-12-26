# Design System

**Target Stack:** Expo (React Native) + NativeWind + `react-native-gifted-chat`

---

## 1. Color System & Design Tokens

### Brand Indigo Scale (`#560591` – `#F6EBFE`)
Used for primary actions, active navigation states, sent chat bubbles, active filter chips, and focus indicators.

| Token | Hex | NativeWind Utility | Usage |
| :--- | :--- | :--- | :--- |
| `brand-900` | `#560591` | `bg-brand-900` / `text-brand-900` | Deep Indigo — Pressed button states, high-contrast accents |
| `brand-700` | `#7214B8` | `bg-brand-700` / `text-brand-700` | Primary Brand — Primary CTAs, active tab icons, outgoing chat bubbles |
| `brand-500` | `#9333EA` | `bg-brand-500` / `ring-brand-500` | Interactive Accent — Links, toggles, active indicators, focus rings |
| `brand-300` | `#B86DF5` | `bg-brand-300` / `text-brand-300` | Soft Highlight — Dark-mode primary accents, subtle highlights |
| `brand-100` | `#D49EFC` | `bg-brand-100` / `border-brand-100` | Light Lavender — Selected row tints, active pill borders |
| `brand-50` | `#F6EBFE` | `bg-brand-50` | Ultra-Light Tint — Tinted buttons, Mini App icon containers, soft banners |

### Neutral Canvas & Surfaces

| Token | Hex | NativeWind Utility | Usage |
| :--- | :--- | :--- | :--- |
| `surface-primary` | `#FFFFFF` | `bg-surface-primary` | Main screen background, cards, incoming chat bubbles, tab & header bars |
| `surface-secondary` | `#F5F6F8` | `bg-surface-secondary` | Grouped section canvases, search inputs, chat thread canvas |
| `surface-tertiary` | `#EBEDF0` | `bg-surface-tertiary` | Pressed states on neutral rows, skeleton loaders, inactive chips |
| `border-hairline` | `#E5E7EB` | `border-border-hairline` | List dividers, card outlines, incoming bubble borders |

### Typography & Status Colors

| Token | Hex | NativeWind Utility | Usage |
| :--- | :--- | :--- | :--- |
| `text-primary` | `#111827` | `text-text-primary` | Primary titles, sender names, incoming & general body text |
| `text-secondary` | `#6B7280` | `text-text-secondary` | Message previews, timestamps, subtitles, inactive tab labels |
| `text-muted` | `#9CA3AF` | `text-text-muted` | Input placeholders, disabled states, metadata |
| `text-inverse` | `#FFFFFF` | `text-text-inverse` | Text on `brand-700` / `brand-900` buttons and outgoing chat bubbles |
| `status-success` | `#10B981` | `bg-status-success` / `text-status-success` | Online presence dots, verified badges, completed states, constructive CTAs |
| `status-danger` | `#EF4444` | `bg-status-danger` / `text-status-danger` | Unread count pills, destructive actions, error states |
| `status-warning` | `#F59E0B` | `bg-status-warning` / `text-status-warning` | Pending states, service alerts |

---

## 2. Component Directory

| Category | Component | Purpose |
| :--- | :--- | :--- |
| **Navigation** | **Top Navigation** | Displays the screen title and primary screen-level action buttons. |
| | **Bottom Navigation** | Fixed bar providing fast access to 3–5 core app destinations. |
| | **Tabs** | Organizes and groups related content views within a single screen. |
| | **Pagination** | Controls page transitions or indicates the current page index. |
| **Actions** | **Box Button** | Standard rectangular button for primary, secondary, or toggle actions. |
| | **Capsule Button** | Floating pill button that scrolls to new content and dismisses on tap/scroll. |
| | **Floating Action Button (FAB)** | Circular overlay button for the primary constructive action on a screen. |
| | **Icon Button** | Compact action or toggle button represented primarily by an icon. |
| | **Text Button** | Low-emphasis button for secondary tasks unrelated to main screen content. |
| **Selection & Inputs** | **Input** | Text field for entering critical user data (e.g., login, sign-up). |
| | **Search Bar** | Input control for querying and filtering app content. |
| | **Chips** | Compact element representing an input, attribute, filter state, or action. |
| | **Checkbox** | Selection control allowing users to choose multiple items from a set. |
| | **Radio Button** | Selection control enforcing a single choice from mutually exclusive options. |
| | **Switch** | Immediate on/off toggle control for system or feature settings. |
| **Overlays & Feedback** | **Bottom Sheet** | Fixed bottom surface presenting contextual tasks or content (modal or interactive). |
| | **Popup** | Modal dialog appearing over screen content for critical alerts or decisions. |
| | **Banner** | Prominent inline message highlighting events, updates, or promotions. |
| | **Snackbar** | Temporary top/bottom message providing action feedback with optional actions. |
| | **Toast Overlay** | Brief, non-interactive overlay confirming system status changes. |
| | **Tooltip** | Contextual popover explaining a specific UI element or function. |
| | **Progress Indicator** | Real-time visual indicator of upload, download, or task completion. |
| | **Spinner** | Indeterminate loading animation when process duration is unknown. |
| | **Empty** | Placeholder view displayed when a list or screen has no content to show. |
| **Data & Media** | **Card** | Contained surface grouping related information and actions. |
| | **List** | Continuous vertical index of text, avatars, or media rows. |
| | **List Header** | Section header introducing and categorizing a group of list items. |
| | **Profile** | Circular avatar component representing a user or entity. |
| | **Image Grid** | Structured multi-column grid for displaying visual media. |
| | **Video Player** | Inline or fullscreen media player with playback controls. |
## 3. Component Specifications

### Banner
**Overview:** Guides users with brief, high-visibility messages about updated services, features, events, or promotions, paired with optional selectable actions.

#### Anatomy
1. **Background Container:** Outer banner surface.
2. **Content Area:** Primary title, description text, caption/label, and optional action button (Text Button or Box Button).
3. **Image Area (Optional):** Visual asset illustrating the banner message.
4. **Control Area (Optional):** Close (`X`) or More (`...`) button for dismissing or expanding options.

#### Placement & Layout
* **Default:** Placed directly beneath **Top Navigation**.
* **Contextual:** May be placed inline within the main content area depending on screen hierarchy.

#### Do's & Don'ts
* **Do:** Use **Pagination** (carousel/pager) when displaying multiple banners on one screen.
* **Don't:** Stack multiple banners vertically on the same page.

---

### Bottom Navigation
**Overview:** Fixed bottom bar providing fast, persistent access to the core top-level destinations of the app.

#### Anatomy
1. **Container Area:** Full-width bottom surface (`surface-primary`) anchored above the device safe area.
2. **Icon:** Visual indicator for each destination (supports `solid` for active and `stroke` for inactive states).
3. **Text Label (Optional):** Short destination title beneath the icon.
4. **Badge Area (Optional):** Status dot or unread count pill (`status-danger`) anchored to the icon.

#### Placement & Layout
* Fixed to the very bottom edge of the screen; remains visible and stationary during vertical scrolling.

#### Do's & Don'ts
* **Do:** Configure **3 to 5** navigation destinations.
* **Do:** Keep text labels concise so they never truncate with an ellipsis or wrap onto two lines.
* **Do:** Use badges on menu icons to surface unread counts or update states.
* **Don't:** Exceed 5 destinations in Bottom Navigation. Use **Tabs** if more than 5 views are required.

---

### Bottom Sheet
**Overview:** A surface anchored to the bottom edge of the screen displaying contextual tasks, pickers, or secondary content related to the underlying screen.

#### Anatomy
1. **Sheet Surface:** Main container with full screen width (`0px` horizontal margin) and a **strict, non-modifiable `14px` top corner radius** (`rounded-t-[14px]`).
2. **Scrim (Conditional):** Darkened backdrop overlay behind the sheet.
   * **Modal Sheet:** Includes scrim (`enabled`). Blocks interaction with the underlying screen until completed or dismissed.
   * **Interactive (Non-Modal) Sheet:** Omits scrim (`disabled`). Allows users to view and interact with the underlying screen simultaneously.
3. **Handlebar (Optional):** Top drag indicator enabling users to expand the sheet to full height.
4. **Header Area (Optional):** Configurable navigation bar, search bar, or tabs divided into `Left`, `Center` (Title), and `Right` slots. May be omitted to start directly with content.
5. **Content Area:** Scrollable container holding arbitrary layouts, lists, or pickers.
6. **Button Area (Optional):** Fixed footer area housing primary actions and up to 3 confirmation checkboxes.

#### Variants & Sub-Component Rules
* **Navigation Bar Header:**
  * Place the Back (`<`) button on the far left.
  * Place the Close (`X`) button on the far right by default. If a task-progression button occupies the right slot, move `X` to the far left. When grouping two or more buttons on either side, always place `X` at the outermost edge.
* **Search Bar / Tabs Header:**
  * Search queries entered in the header filter the Content Area live.
  * Tapping `X` or `Cancel` on the right clears the search/tab filter and restores the pre-search state.
* **Date Picker Usage:**
  * Either render the native OS date picker at the bottom or embed it inside the Content Area with a clear back/depth control to return to the previous step.
* **Button Area:**
  * Supports Box Buttons and up to **3 Checkboxes** with descriptions placed above the button.
  * **Never use a Switch** inside a sheet footer that has a confirmation button, as Switches execute immediately upon toggle.

#### Placement & Layout
* **Default Height:** Hugs content height dynamically (`0%–100%` excluding top status bar safe area).
* **Expanded Height:** Locks at `100%` height (excluding status bar safe area) when expanded via Handlebar. If content exceeds max screen height, internal vertical scrolling activates.
* **Landscape Mode:**
  * Adapts height to content width changes across device resolutions.
  * If content exceeds landscape screen height, internal scroll initializes at offset `0` (topmost content visible first).
  * Any fixed/floating action button in the Button Area remains pinned regardless of orientation change or scroll position.

---

### Box Button
**Overview:** Primary rectangular button used inside content areas or fixed screen footers to trigger key actions or toggle binary states.

#### Anatomy
1. **Button Container:** Rectangular background surface defining visual hierarchy and state.
2. **Label Area:** Center-aligned content supporting `Text`, `Icon`, or `Icon + Text`.

#### Variants & States
* **Visual Variants:**
  * **Solid:** High-emphasis filled container (`brand-700` for primary brand, `status-success` for constructive, `status-danger` for destructive).
  * **Outline:** Medium-emphasis bordered container (`border-hairline` / neutral gray or state color) for secondary or "Off" toggle states.
* **Sizes:** `XSmall` | `Small` | `Medium` | `Large` | `XLarge`
* **Interactive States:**
  * **Active:** Default enabled state ready for user input.
  * **Inactive (Disabled):** Non-interactive state (e.g., before required form fields are filled, or for already purchased/downloaded items). Must display clear status text/icon (e.g., *"Downloaded"*) so the reason is clear while disabled.
  * **Pressed:** Active touch feedback state (`brand-900` for brand primary).
  * **Loading:** Displays an inline progress/spinner indicator inside the button during async tasks (e.g., saving, downloading).
* **On/Off Toggle Mode:**
  * **On:** Rendered as **Solid**; tapping turns the option Off.
  * **Off:** Rendered as **Outline**; tapping turns the option On.

#### Placement & Layout
* **Horizontal Pair (Side-by-Side):** Place the **Primary Action on the right** and the Secondary/Outline action on the left. Best for short labels (e.g., *Cancel* / *OK*) or stepped flows.
* **Vertical Stack:** Place the **Primary Action on top** and Secondary Action below. Preferred when button labels are long or localized into verbose languages.
* **Sticky Bottom Button:** Pinned above scrolled content at the bottom of the screen; sits above all page layers except **Popups** and **Bottom Sheets**.
* **Content / Empty / List Usage:** Can be stacked in columns (excluding `XLarge`), centered inside **Empty** states, or used as On/Off toggles inside **List** rows.

#### Do's & Don'ts
* **Do:** Use **Solid Red (`status-danger`)** for destructive actions (*Delete*, *Replace*, *Remove*) to prompt user caution.
* **Don't:** Use an Outline Red button as a standalone action—Outline Red is reserved strictly for the "Off" state of a destructive toggle.
* **Don't:** Place more than one primary Solid CTA button on a single screen or column group.

---

### Capsule Button
**Overview:** Floating pill-shaped button that jumps the user to new or unread scroll positions (e.g., *"New messages"*) and automatically disappears once tapped or scrolled past.

#### Anatomy
1. **Pill Container:** Rounded capsule background floating above scrollable content.
2. **Text Area:** Concise action or status label.
3. **Media Area (Optional):** Leading icon, user avatar, or content thumbnail.

#### Variants & States
* **Variants:**
  * **Base:** High-contrast highlight fill (`brand-700` or `brand-50`) for standard light surfaces (`surface-primary` / `surface-secondary`).
  * **Mono:** Neutral/high-contrast monochrome fill designed for dark backgrounds or overlaid directly on images.
* **States:** `Active` | `Pressed`

#### Placement & Layout
* Floats above standard scrollable lists/feeds (`z-index` above content, below fixed bars).
* **Top Placement:** Anchored at the top edge of the scrollable content area directly beneath **Top Navigation** (scrolls up when tapped).
* **Bottom Placement:** Anchored at the bottom edge of the scrollable content area directly above **Bottom Navigation** or chat composer (scrolls down when tapped).
* *Note: External margins are excluded from the component bounds and must be verified during Design QA.*

#### Do's & Don'ts
* **Do:** Dismiss the button immediately after the scroll animation finishes OR if the user manually scrolls to the target content.
* **Don't:** Place Capsule Buttons in the middle of the screen; restrict placement strictly to the top or bottom edges of a scrollable container.

---

### Floating Action Button (FAB)
**Overview:** Circular overlay button anchored at the bottom-right corner to trigger the primary constructive action on a screen (e.g., creating a post or starting a chat).

#### Anatomy
1. **Circular Container:** Elevated round surface (`rounded-full`) floating above all screen content.
2. **Center Icon:** Single representative glyph (use `+` exclusively when the FAB expands into sub-actions).
3. **Sub-Action Label (Optional):** Text label displayed next to secondary buttons only when a 2-Depth FAB is expanded.

#### Variants & States
* **Hierarchy & Types:**
  * **1-Depth FAB (`Base`):** Triggers a single immediate constructive action using a specific icon (e.g., compose, camera).
  * **2-Depth Expandable FAB (`Base` trigger + `Mono` sub-actions):** Uses a `+` icon that expands on tap to reveal **3 to 6** related constructive sub-actions (e.g., *Write*, *Camera*, *Relay*).
* **States:** `Active` | `Pressed`

#### Placement & Layout
* Anchored to the **bottom-right corner** with a **`16px` margin** from screen edges.
* When **Bottom Navigation** is present, position the FAB `16px` above the top edge of the Bottom Navigation bar.
* *Note: Outer positioning margins are applied by the parent screen layout and require Design QA.*

#### Do's & Don'ts
* **Do:** Ensure strong visual contrast between the FAB and underlying content overlays.
* **Don't:** Nest expandable FAB menus deeper than 2 levels, include more than 6 sub-actions, or include destructive/unrelated tasks.

---

### Icon Button
**Overview:** Compact button utilizing an icon (with an optional caption label) for space-constrained toolbars, navigation bars, and list rows.

#### Anatomy
1. **Icon:** Clear glyph representing the action.
2. **Text Label (Optional):** Short descriptive label placed below the icon when the glyph alone may be ambiguous.

#### Variants & States
* **Types:**
  * **Single Action:** Triggers an immediate command on tap.
  * **Toggle:** Switches between selected and unselected states; must visually distinguish active vs. inactive state immediately (e.g., `brand-700` solid vs. `text-secondary` stroke).
* **States:** `Active` | `Inactive (Disabled)`

#### Placement & Layout
* **Top Navigation:** Positioned with consistent internal horizontal padding on the left and right slots.
* **Bottom Navigation / Toolbars:** Distributed with equal spacing between adjacent buttons.
* **List / List Header:** Aligned to the right side with standard trailing margin.

#### Do's & Don'ts
* **Do:** Add a brief text label beneath the icon whenever the icon metaphor is not universally self-explanatory.
* **Don't:** Rely on subtle color shifts alone for Toggle Icon Buttons—make the selected state unmistakable.


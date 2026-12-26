# Design System

**Target Stack:** Expo (React Native) + NativeWind + `react-native-gifted-chat`  
**Source Tokens:** `mobile/src/lib/design.ts` & `tailwind.config.js`  
**UI Primitives:** `mobile/src/components/ui/index.ts`

---

## 1. Color System & Design Tokens

### Brand Indigo Scale (`#560591` – `#F6EBFE`)
Used for primary actions, active navigation states, sent chat bubbles, active filter chips, and focus indicators.

| Token (`colors.brand.*`) | Hex | NativeWind Utility | Usage |
| :--- | :--- | :--- | :--- |
| `brand[900]` | `#560591` | `bg-brand-900` / `text-brand-900` | Deep Indigo — Pressed button states, high-contrast accents |
| `brand[700]` | `#7214B8` | `bg-brand-700` / `text-brand-700` | Primary Brand — Primary CTAs, active tab icons, outgoing chat bubbles |
| `brand[500]` | `#9333EA` | `bg-brand-500` / `border-brand-500` | Interactive Accent — Links, toggles, active indicators, focus rings |
| `brand[300]` | `#B86DF5` | `bg-brand-300` / `text-brand-300` | Soft Highlight — Dark-mode primary accents, subtle highlights |
| `brand[100]` | `#D49EFC` | `bg-brand-100` / `border-brand-100` | Light Lavender — Selected row tints, active pill borders |
| `brand[50]` | `#F6EBFE` | `bg-brand-50` | Ultra-Light Tint — Tinted buttons, Mini App icon containers, soft banners |

### Neutral Canvas & Surfaces

| Token (`colors.*`) | Hex | NativeWind Utility | Usage |
| :--- | :--- | :--- | :--- |
| `surface.primary` | `#FFFFFF` | `bg-surface-primary` | Main screen background, cards, incoming chat bubbles, tab & header bars |
| `surface.secondary` | `#F5F6F8` | `bg-surface-secondary` | Grouped section canvases, search inputs, chat thread canvas |
| `surface.tertiary` | `#EBEDF0` | `bg-surface-tertiary` | Pressed states on neutral rows, skeleton loaders, inactive chips |
| `border.hairline` | `#E5E7EB` | `border-border-hairline` | List dividers, card outlines, incoming bubble borders |
| `border.subtle` | `#F3F4F6` | `border-border-subtle` | Ultra-light inner dividers |

### Typography & Status Colors

| Token (`colors.*`) | Hex | NativeWind Utility | Usage |
| :--- | :--- | :--- | :--- |
| `text.primary` | `#111827` | `text-text-primary` | Primary titles, sender names, incoming & general body text |
| `text.secondary` | `#6B7280` | `text-text-secondary` | Message previews, timestamps, subtitles, inactive tab labels |
| `text.muted` | `#9CA3AF` | `text-text-muted` | Input placeholders, disabled states, metadata |
| `text.inverse` | `#FFFFFF` | `text-text-inverse` | Text on `brand-700` / `brand-900` buttons and outgoing chat bubbles |
| `status.success` | `#10B981` | `bg-status-success` / `text-status-success` | Online presence dots, verified badges, completed states |
| `status.danger` | `#EF4444` | `bg-status-danger` / `text-status-danger` | Unread count pills, destructive actions, error states |
| `status.warning` | `#F59E0B` | `bg-status-warning` / `text-status-warning` | Pending states, service alerts |

### Spacing Scale (`4px` Base Grid & Semantic Layout Tokens)
Built on a `4px` base unit (`1` = `4px`) paired with semantic layout spacing tokens in `src/lib/design.ts`.

| Token (`spacing.*`) | Value | NativeWind Utility | Usage |
| :--- | :--- | :--- | :--- |
| `0.5` / `1` / `2` | `2px` / `4px` / `8px` | `gap-0.5` / `gap-1` / `gap-2` | **Image Grid** inner gutters (`2px`), icon gaps (`4px`), **Chips** spacing (`8px`) |
| `sectionGap` | `12px` | `gap-section-gap` / `gap-3` | Vertical gap between grouped **Cards**, **Radio Button** vertical spacing |
| `screenX` | `16px` | `px-screen-x` / `px-4` | **Standard screen horizontal margin**, **FAB** edge offset, **List** row padding |
| `cardPadding` | `16px` | `p-card-p` / `p-4` | Standard internal **Card** padding |
| `6` / `8` | `24px` / `32px` | `p-6` / `px-7` / `p-8` | **Empty** state horizontal padding, **Popup** screen margins |
| `touchMin` | `44px` | `min-h-touch min-w-touch` | Minimum accessible tap target for **Text Buttons** and **Icon Buttons** |
| `rowHeight.compact` | `52px` | `min-h-row-compact` | Settings, contact, and Mini App **List** rows |
| `headerHeight` | `56px` | `h-header` | **Top Navigation** bar height |
| `tabBarHeight` | `60px` | `h-tab-bar` | **Bottom Navigation** bar height (excluding bottom safe area) |
| `rowHeight.chat` | `68px` | `min-h-row-chat` | Standard chat conversation **List** row |

### Typography Scale
Uses system-native font rendering (`SF Pro` on iOS, `Roboto` on Android, plus CJK fallbacks) with fixed mobile size and line-height pairings.

| Token (`typography.*`) | Size / Line Height | Weight | Usage |
| :--- | :--- | :--- | :--- |
| `screenTitle` | `22px` / `28px` | `700` (Bold) | Root tab screen titles (*"Chats"*, *"Mini Apps"*) |
| `sectionHeader` | `16px`–`17px` / `22px` | `600`–`700` | Sub-screen **Top Navigation** titles, **Popup** & **Bottom Sheet** headers |
| `itemTitle` | `15px` / `20px` | `600` (Semibold) | **List** row primary titles, sender names, **Card** headers, **Box Button** labels |
| `body` | `15px` / `21px` | `400` (Regular) | Incoming & outgoing chat message text, form **Inputs**, modal body copy |
| `preview` | `13px` / `18px` | `400` (Regular) | Chat list message previews, **List** subtitles, **Chips**, **Tabs** |
| `miniAppLabel` | `12px` / `15px` | `500` (Medium) | Mini App directory labels, helper/error labels, **Bottom Navigation** labels |
| `caption` / `badge` | `10px`–`11px` / `14px` | `500`–`700` | Timestamps (`11px`), unread count pills (`10px` bold), **Pagination** counters |

### Border Radius Scale

| Token (`radius.*`) | Value | NativeWind Utility | Usage |
| :--- | :--- | :--- | :--- |
| `xs` | `4px` | `rounded-xs` | **Checkbox** indicators, subtle inline tags |
| `sm` | `6px` | `rounded-sm` | Compact badges, small thumbnails |
| `md` | `10px` | `rounded-md` | **Inputs**, **Search Bars**, **Snackbars**, **Tooltips** |
| `lg` | `12px` | `rounded-lg` | **Cards**, **Image Grids**, **Video Player** viewports, **Box Buttons** |
| `xl` / `sheet` | `14px` | `rounded-t-sheet` / `rounded-squircle` | **Bottom Sheet** top corners *(strict, non-modifiable)*, Mini App squircle icons |
| `2xl` | `16px` | `rounded-2xl` | **Popup** modal containers |
| `bubble` / `bubbleTail` | `18px` / `4px` | `rounded-bubble` / `rounded-bubble-tail` | Outgoing & incoming chat bubbles (`4px` tail corner) |
| `full` | `9999px` | `rounded-full` | **Capsule Buttons**, **FABs**, **Chips**, **Profiles**, **Switches**, **Toast Overlays** |

### Elevation & Motion Tokens

| Category | Token | Value / Behavior | Usage |
| :--- | :--- | :--- | :--- |
| **Elevation** | `elevation.flat` / `ring` | `0` shadow / `1px` `border.hairline` | Flat containers, bordered surfaces |
| | `elevation.raised` | `y: 1, blur: 2, opacity: 0.06` | Whisper-quiet lift for incoming chat bubbles & **Cards** |
| | `elevation.floating` | `y: 4, blur: 12, opacity: 0.08` | **Capsule Buttons**, **FABs**, **Snackbars**, **Toast Overlays**, **Tooltips** |
| | `elevation.modal` | `y: 8, blur: 24, opacity: 0.14` | **Bottom Sheets** and **Popups** |
| **Motion** | `duration.instant` / `fast` | `75ms` / `100ms` | Icon toggles, **Switch** transitions, button press feedback |
| | `duration.base` / `sheet` | `200ms` / `280ms` | Chat bubble entry, **Tab** fades (`200ms`), **Bottom Sheet** slides (`280ms`) |

---

## 2. Component Directory

| Category | Component | Exports (`src/components/ui`) | Purpose |
| :--- | :--- | :--- | :--- |
| **Navigation** | **Top Navigation** | `TopNavigation` | Displays the screen title and primary screen-level action buttons. |
| | **Bottom Navigation** | `BottomNavigation` | Fixed bar providing fast access to 3–5 core app destinations. |
| | **Tabs** | `Tabs` | Organizes and groups related content views within a single screen. |
| | **Pagination** | `Pagination` | Controls page transitions or indicates the current page index. |
| **Actions** | **Box Button** | `BoxButton` | Standard rectangular button for primary, secondary, or toggle actions. |
| | **Capsule Button** | `CapsuleButton` | Floating pill button that scrolls to new content and dismisses on tap/scroll. |
| | **Floating Action Button (FAB)** | `FloatingActionButton` | Circular overlay button for the primary constructive action on a screen. |
| | **Icon Button** | `IconButton` | Compact action or toggle button represented primarily by an icon. |
| | **Text Button** | `TextButton` | Low-emphasis button for secondary tasks unrelated to main screen content. |
| **Selection & Inputs** | **Input** | `Input` | Text field for entering critical user data (e.g., login, sign-up). |
| | **Search Bar** | `SearchBar` | Input control for querying and filtering app content. |
| | **Chips** | `Chip`, `ChipGroup` | Compact element representing an input, attribute, filter state, or action. |
| | **Checkbox** | `Checkbox` | Selection control allowing users to choose multiple items from a set. |
| | **Radio Button** | `RadioButton`, `RadioGroup` | Selection control enforcing a single choice from mutually exclusive options. |
| | **Switch** | `Switch` | Immediate on/off toggle control for system or feature settings. |
| **Overlays & Feedback** | **Bottom Sheet** | `BottomSheet` | Fixed bottom surface presenting contextual tasks or content (modal or interactive). |
| | **Popup** | `Popup` | Modal dialog appearing over screen content for critical alerts or decisions. |
| | **Banner** | `Banner` | Prominent inline message highlighting events, updates, or promotions. |
| | **Snackbar** | `Snackbar` | Temporary top/bottom message providing action feedback with optional actions. |
| | **Toast Overlay** | `ToastOverlay` | Brief, non-interactive overlay confirming system status changes. |
| | **Tooltip** | `Tooltip` | Contextual popover explaining a specific UI element or function. |
| | **Progress Indicator** | `ProgressIndicator` | Real-time visual indicator of upload, download, or task completion. |
| | **Spinner** | `Spinner` | Indeterminate loading animation when process duration is unknown. |
| | **Empty** | `Empty` | Placeholder view displayed when a list or screen has no content to show. |
| **Data, Chat & Media** | **Card** | `Card` | Contained surface grouping related information and actions. |
| | **List** | `ListRow` | Continuous vertical index of text, avatars, or media rows. |
| | **List Header** | `ListHeader` | Section header introducing and categorizing a group of list items. |
| | **Profile** | `Profile` | Circular avatar component representing a user or entity. |
| | **Image Grid** | `ImageGrid` | Structured multi-column grid for displaying visual media. |
| | **Video Player** | `VideoPlayer` | Inline or fullscreen media player with playback controls. |
| | **Chat Thread** | `AppChat` | Brand-neutral `react-native-gifted-chat` wrapper mapped to design tokens. |

## 3. Component Specifications

### Banner
**Overview:** Guides users with brief, high-visibility messages about updated services, features, events, or promotions, paired with optional selectable actions.

#### Anatomy
1. **Background Container:** Outer banner surface (`brand-50` for soft informational banners or `surface-primary` with `border-hairline`).
2. **Content Area:** Primary title (`text-primary`), description text (`text-secondary`), caption/label, and optional action button (Text Button or Box Button).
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
1. **Container Area:** Full-width bottom surface (`surface-primary`) with a top `border-hairline`, anchored above the device safe area.
2. **Icon:** Visual indicator for each destination (`solid` in `brand-700` for active; `stroke` in `text-secondary` for inactive).
3. **Text Label (Optional):** Short destination title beneath the icon (`brand-700` active / `text-secondary` inactive).
4. **Badge Area (Optional):** Status dot or unread count pill (`status-danger` with `text-inverse`) anchored to the icon.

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
1. **Sheet Surface:** Main container (`surface-primary`) with full screen width (`0px` horizontal margin) and a **strict, non-modifiable `14px` top corner radius** (`rounded-t-[14px]`).
2. **Scrim (Conditional):** Darkened backdrop overlay behind the sheet.
   * **Modal Sheet:** Includes scrim (`enabled`). Blocks interaction with the underlying screen until completed or dismissed.
   * **Interactive (Non-Modal) Sheet:** Omits scrim (`disabled`). Allows users to view and interact with the underlying screen simultaneously.
3. **Handlebar (Optional):** Top drag indicator (`surface-tertiary`) enabling users to expand the sheet to full height.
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
  * **Solid Primary (`brand-700`):** High-emphasis filled container with `text-inverse` (`#FFFFFF`) for primary actions and active "On" toggle states.
  * **Solid Destructive (`status-danger`):** High-emphasis filled container with `text-inverse` (`#FFFFFF`) for irreversible actions (*Delete*, *Replace*, *Remove*) or active destructive toggle states.
  * **Tinted Secondary (`brand-50`):** Soft Indigo surface with `brand-700` label for low-friction secondary actions.
  * **Outline (`surface-primary` + `border-hairline`):** Medium-emphasis bordered container with `text-primary` for neutral secondary actions or "Off" toggle states.
* **Sizes:** `XSmall` | `Small` | `Medium` | `Large` | `XLarge`
* **Interactive States:**
  * **Active:** Default enabled state (`brand-700` for Solid Primary).
  * **Inactive (Disabled):** Non-interactive state (`surface-tertiary` background with `text-muted` label), used before required form fields are filled or for already purchased/downloaded items. Must display clear status text/icon (e.g., *"Downloaded"*) so the reason is clear while disabled.
  * **Pressed:** Active touch feedback state (`brand-900` for Solid Primary; `brand-100` for Tinted Secondary; `surface-tertiary` for Outline).
  * **Loading:** Displays an inline progress/spinner indicator inside the button during async tasks (e.g., saving, downloading).
* **On/Off Toggle Mode:**
  * **On:** Rendered as **Solid (`brand-700` or `status-danger`)**; tapping turns the option Off.
  * **Off:** Rendered as **Outline (`border-hairline`)**; tapping turns the option On.

#### Placement & Layout
* **Horizontal Pair (Side-by-Side):** Place the **Primary Action (`brand-700` or `status-danger`) on the right** and the Secondary/Outline action on the left. Best for short labels (e.g., *Cancel* / *OK*) or stepped flows.
* **Vertical Stack:** Place the **Primary Action on top** and Secondary Action below. Preferred when button labels are long or localized into verbose languages.
* **Sticky Bottom Button:** Pinned above scrolled content at the bottom of the screen; sits above all page layers except **Popups** and **Bottom Sheets**.
* **Content / Empty / List Usage:** Can be stacked in columns (excluding `XLarge`), centered inside **Empty** states, or used as On/Off toggles inside **List** rows.

#### Do's & Don'ts
* **Do:** Use **Solid Destructive (`status-danger`)** for destructive actions (*Delete*, *Replace*, *Remove*) to prompt user caution.
* **Don't:** Use an Outline Danger button as a standalone action—destructive Outline styling is reserved strictly for the "Off" state of a destructive toggle.
* **Don't:** Place more than one primary Solid CTA button (`brand-700` or `status-danger`) on a single screen or column group.

---

### Capsule Button
**Overview:** Floating pill-shaped button (`rounded-full`) that jumps the user to new or unread scroll positions (e.g., *"New messages"*) and automatically disappears once tapped or scrolled past.

#### Anatomy
1. **Pill Container:** Rounded capsule background floating above scrollable content.
2. **Text Area:** Concise action or status label.
3. **Media Area (Optional):** Leading icon, user avatar, or content thumbnail.

#### Variants & States
* **Variants:**
  * **Base:** High-contrast Brand Indigo fill (`brand-700` with `text-inverse`, `brand-900` when pressed) for standard light surfaces (`surface-primary` / `surface-secondary`).
  * **Mono:** High-contrast monochrome fill (`text-primary` `#111827` or `surface-primary` `#FFFFFF` with subtle elevation) designed for dark backgrounds or overlaid directly on images.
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
**Overview:** Circular overlay button (`rounded-full`) anchored at the bottom-right corner to trigger the primary constructive action on a screen (e.g., creating a post or starting a chat).

#### Anatomy
1. **Circular Container:** Elevated round surface (`rounded-full`) floating above all screen content.
2. **Center Icon:** Single representative glyph (use `+` exclusively when the FAB expands into sub-actions).
3. **Sub-Action Label (Optional):** Text label displayed next to secondary buttons only when a 2-Depth FAB is expanded.

#### Variants & States
* **Hierarchy & Types:**
  * **1-Depth FAB (`Base`):** Uses `brand-700` (`brand-900` pressed) with `text-inverse` icon to trigger a single immediate constructive action (e.g., compose, camera).
  * **2-Depth Expandable FAB (`Base` trigger + `Mono` sub-actions):** Uses a `brand-700` `+` trigger that expands on tap to reveal **3 to 6** `Mono` (`surface-primary` with `text-primary` / `brand-700` icon) sub-actions (e.g., *Write*, *Camera*, *Relay*).
* **States:** `Active` | `Pressed`

#### Placement & Layout
* Anchored to the **bottom-right corner** with a **`16px` margin** from screen edges.
* When **Bottom Navigation** is present, position the FAB `16px` above the top edge of the Bottom Navigation bar.
* *Note: Outer positioning margins are applied by the parent screen layout and require Design QA.*

#### Do's & Don'ts
* **Do:** Ensure strong visual contrast between the FAB (`brand-700`) and underlying content overlays.
* **Don't:** Nest expandable FAB menus deeper than 2 levels, include more than 6 sub-actions, or include destructive/unrelated tasks.

---

### Icon Button
**Overview:** Compact button utilizing an icon (with an optional caption label) for space-constrained toolbars, navigation bars, and list rows.

#### Anatomy
1. **Icon:** Clear glyph representing the action.
2. **Text Label (Optional):** Short descriptive label placed below the icon when the glyph alone may be ambiguous.

#### Variants & States
* **Types:**
  * **Single Action:** Triggers an immediate command on tap (`text-primary` or `brand-700` icon; `surface-tertiary` or `brand-50` circular touch ripple when pressed).
  * **Toggle:** Switches between selected (`brand-700` solid icon) and unselected (`text-secondary` stroke icon) states; must visually distinguish active vs. inactive state immediately.
* **States:** `Active` | `Inactive (Disabled)` (`text-muted`)

#### Placement & Layout
* **Top Navigation:** Positioned with consistent internal horizontal padding on the left and right slots.
* **Bottom Navigation / Toolbars:** Distributed with equal spacing between adjacent buttons.
* **List / List Header:** Aligned to the right side with standard trailing margin.

#### Do's & Don'ts
* **Do:** Add a brief text label beneath the icon whenever the icon metaphor is not universally self-explanatory.
* **Don't:** Rely on subtle color shifts alone for Toggle Icon Buttons—make the selected state unmistakable using `brand-700` and solid fill contrast.

### Text Button
**Overview:** Low-emphasis button without a solid container or border, used for secondary tasks unrelated to the primary content of the screen (e.g., *"Skip"*, *"Learn more"*, *"View all"*).

#### Anatomy
1. **Text Label:** Concise action label (`brand-700` for brand links, `text-secondary` for low-priority dismissal, or `status-danger` for destructive text actions).
2. **Leading/Trailing Icon (Optional):** Compact directional or contextual glyph (e.g., chevron `>`) paired with the label.
3. **Touch Target Container:** Minimum `44px × 44px` hit area with transparent resting background (`brand-50` or `surface-tertiary` subtle fill on press).

#### Variants & States
* **Variants:**
  * **Brand (`brand-700`):** Used for inline links, *"See all"* section headers, and contextual actions.
  * **Neutral (`text-secondary`):** Used for low-emphasis skips, dismissals, or tertiary options.
  * **Destructive (`status-danger`):** Used for secondary destructive actions inside lists or sheets (e.g., *"Clear history"*).
* **Interactive States:**
  * **Active:** Default enabled state.
  * **Pressed:** Darkens label (`brand-900` for Brand) and displays a subtle container tint (`brand-50` or `surface-tertiary`).
  * **Inactive (Disabled):** Rendered in `text-muted` (`#9CA3AF`); non-interactive.

#### Placement & Layout
* **List Header / Card Footer:** Aligned to the trailing edge (`right`) to expand or navigate to full views.
* **Forms & Modals:** Placed beneath primary **Box Buttons** as a low-friction alternative (e.g., *"Forgot password?"* or *"Not now"*).

#### Do's & Don'ts
* **Do:** Maintain at least a `44px` tap target height even when the visible text label is small.
* **Don't:** Use a Text Button for the primary call-to-action on a screen—use a **Box Button** instead.

---

### Chips
**Overview:** Compact, pill-shaped (`rounded-full`) interactive elements used to filter feeds, display selectable tags, represent user input tokens, or trigger quick contextual actions.

#### Anatomy
1. **Chip Container:** Pill-shaped surface (`rounded-full`) with `1px` border.
2. **Text Label:** Concise single-line label.
3. **Leading Media (Optional):** Icon, status dot, or circular **Profile** avatar (`16px–20px`).
4. **Trailing Control (Optional):** Dismiss (`X`) icon for removable input chips or dropdown chevron (`v`) for filter menus.

#### Variants & States
* **Variants:**
  * **Filter Chip:** Toggles a feed or list category on/off.
  * **Input / Removable Chip:** Represents user-selected entities (e.g., chat recipients, search tags) with a trailing `X` button.
  * **Action / Suggestion Chip:** Triggers a quick contextual reply or shortcut (e.g., smart replies above a chat composer).
* **Interactive States:**
  * **Unselected (Default):** `surface-tertiary` (`#EBEDF0`) or `surface-primary` fill with `border-hairline` and `text-primary` label.
  * **Selected (Active):** `brand-50` (`#F6EBFE`) fill with `brand-100` (`#D49EFC`) or `brand-700` border and `brand-700` bold label.
  * **Pressed:** Transitions to `brand-100` (when selected) or `surface-tertiary` (when unselected).
  * **Inactive (Disabled):** `surface-secondary` fill with `text-muted` label and `border-hairline`.

#### Placement & Layout
* **Horizontal Scroll Row:** Placed directly beneath **Top Navigation** or a **Search Bar** with `8px` horizontal gap between chips and `16px` leading/trailing screen padding.
* **Wrapped Cluster:** Wrapped across multiple lines with `8px` row and column gaps inside filter **Bottom Sheets** or recipient pickers.

#### Do's & Don'ts
* **Do:** Keep chip labels short (1–2 words) and prevent text wrapping inside a chip.
* **Don't:** Truncate labels inside a horizontally scrolling chip bar—let the row scroll off-screen naturally.

---

### Checkbox
**Overview:** Binary selection control allowing users to select zero, one, or multiple independent options from a list or confirm agreements.

#### Anatomy
1. **Checkbox Box:** Square indicator (`18px–20px`, `rounded-[4px]`) displaying selection state.
2. **Checkmark / Indeterminate Glyph:** White (`text-inverse`) check icon when selected, or horizontal dash when indeterminate.
3. **Label & Description (Optional):** Primary option text (`text-primary`) and optional helper subtext (`text-secondary`) aligned to the right of the box.

#### Variants & States
* **Selection States:**
  * **Unchecked:** `surface-primary` fill with `1.5px` `border-hairline` border.
  * **Checked:** Solid `brand-700` (`#7214B8`) fill with `text-inverse` checkmark (`brand-900` on press).
  * **Indeterminate:** Solid `brand-700` fill with `text-inverse` minus/dash icon (used for parent *"Select all"* rows when only a subset of children is checked).
* **Interactive States:** `Active` | `Inactive (Disabled)` (`surface-tertiary` fill with `text-muted` icon/label).

#### Placement & Layout
* **Lists & Settings:** Aligned to the leading (`left`) or trailing (`right`) edge of a list row; the entire row should act as the tap target.
* **Bottom Sheet Footer:** Up to **3 Checkboxes** with descriptions may be stacked directly above the primary **Box Button** for legal or confirmation consent.

#### Do's & Don'ts
* **Do:** Use Checkboxes when multiple selections are allowed or when a single option requires explicit confirmation before tapping a submit button.
* **Don't:** Use a Checkbox for settings that take effect immediately without a save/confirm step—use a **Switch** instead.

---

### Radio Button
**Overview:** Circular selection control used when a user must choose exactly one option from a mutually exclusive set.

#### Anatomy
1. **Outer Circle:** Circular ring (`20px`, `rounded-full`).
2. **Inner Dot:** Solid circular indicator (`10px`, `rounded-full`) centered inside the ring when selected.
3. **Label & Description (Optional):** Primary choice label (`text-primary`) and optional supporting description (`text-secondary`).

#### Variants & States
* **Selection States:**
  * **Unselected:** `surface-primary` fill with `1.5px` `border-hairline` outer ring.
  * **Selected:** `2px` `brand-700` outer ring with a solid `brand-700` inner dot (`brand-900` on press).
* **Interactive States:** `Active` | `Inactive (Disabled)` (`border-hairline` ring with `surface-tertiary` fill and `text-muted` label).

#### Placement & Layout
* **Vertical List:** Stacked vertically with `12px–16px` vertical spacing between options so each option has a clean, full-row tap target.
* **Bottom Sheet / Popup:** Commonly used inside modal selectors (e.g., choosing notification mute duration or message auto-delete timer).

#### Do's & Don'ts
* **Do:** Always ensure one Radio Button option is selected by default when presenting a mandatory choice.
* **Don't:** Place Radio Buttons in a horizontal row if labels exceed 1–2 short words—stack them vertically for readability.

---

### Switch
**Overview:** Immediate binary toggle control used to turn a single system setting, feature, or preference On or Off with instant effect.

#### Anatomy
1. **Track:** Pill-shaped background container (`rounded-full`, approx. `44px × 24px`).
2. **Thumb:** Circular knob (`20px`, `rounded-full`) in `surface-primary` (`#FFFFFF`) with subtle elevation that slides between left (Off) and right (On).
3. **Row Label & Description (Optional):** Accompanying setting title (`text-primary`) and caption (`text-secondary`) when used inside a settings list.

#### Variants & States
* **Toggle States:**
  * **Off:** `surface-tertiary` (`#EBEDF0`) track with `surface-primary` thumb aligned left.
  * **On:** Solid `brand-700` (`#7214B8`) track (`brand-900` while pressed) with `surface-primary` thumb aligned right.
* **Interactive States:** `Active` | `Inactive (Disabled)` (`50%` opacity on track and thumb, non-interactive).

#### Placement & Layout
* **Settings & Preferences Lists:** Always anchored to the trailing (`right`) edge of a list row, paired with a descriptive label on the left.

#### Do's & Don'ts
* **Do:** Apply the state change immediately upon toggle without requiring a separate *"Save"* button.
* **Don't:** Place a Switch inside a **Bottom Sheet** button area that has a confirmation button—use a **Checkbox** instead.

### Input
**Overview:** Structured text field used to collect critical user data (such as phone numbers, passwords, profile names, or status messages) with clear validation feedback.

#### Anatomy
1. **Field Label (Optional):** Descriptive title (`text-primary`) anchored above the input container.
2. **Input Container:** Rectangular surface (`surface-secondary` or `surface-primary` with `1px` border, `rounded-[10px]`) housing the text cursor and controls.
3. **Leading Icon / Prefix (Optional):** Contextual glyph or country calling code placed before the text entry area.
4. **Text & Placeholder Area:** Active user input (`text-primary`) or hint copy (`text-muted`).
5. **Trailing Action Area (Optional):** Clear (`X`) button, password visibility toggle (`Icon Button`), or character counter (`text-secondary`).
6. **Helper / Error Message (Optional):** Supporting hint (`text-secondary`) or validation error (`status-danger`) displayed beneath the container.

#### Variants & States
* **Variants:**
  * **Single-Line:** Standard fixed-height field for names, emails, or OTP codes.
  * **Multi-Line (Textarea):** Expandable vertical field for bios, reports, or long descriptions.
* **Interactive States:**
  * **Default (Resting):** `surface-secondary` fill (or `surface-primary` with `border-hairline`) and `text-muted` placeholder.
  * **Focused:** `surface-primary` fill with a `1.5px` `brand-500` (`#9333EA`) focus border/ring.
  * **Filled:** Displays `text-primary` value and reveals the trailing Clear (`X`) button while focused.
  * **Error:** `1.5px` `status-danger` (`#EF4444`) border accompanied by an explicit error message below the field.
  * **Inactive (Disabled):** `surface-tertiary` fill with `text-muted` text; non-interactive.

#### Placement & Layout
* **Forms & Onboarding:** Stacked vertically with `16px` spacing between fields and full container width (`16px` horizontal screen padding).
* **Keyboard Handling:** Automatically scrolls into view above the software keyboard so the active field and its error label remain visible.

#### Do's & Don'ts
* **Do:** Show a clear (`X`) button inside the trailing slot whenever a single-line input is focused and non-empty.
* **Don't:** Rely solely on placeholder text as a field label for critical forms—keep a persistent label above the field.

---

### Search Bar
**Overview:** Specialized input control used to quickly query, filter, and navigate messages, contacts, channels, or Mini Apps.

#### Anatomy
1. **Search Container:** Pill or softly rounded bar (`surface-secondary` `#F5F6F8`, `rounded-full` or `rounded-[10px]`).
2. **Leading Search Icon:** Magnifying glass glyph (`text-secondary`).
3. **Query Text & Placeholder:** Active search string (`text-primary`) or prompt (`text-muted`, e.g., *"Search chats and people"*).
4. **Clear Button (Optional):** Circular `X` icon button appearing inside the bar as soon as text is entered.
5. **Cancel Text Button (Optional):** Trailing *"Cancel"* button appearing outside the bar on focus to exit search mode.

#### Variants & States
* **Variants:**
  * **Inline Header Search:** Embedded directly inside **Top Navigation** or a **Bottom Sheet** header.
  * **Pinned List Search:** Placed at the top of a scrollable **List** (such as the main chat list).
* **Interactive States:**
  * **Idle:** Displays `surface-secondary` fill, search icon, and `text-muted` placeholder.
  * **Focused (Empty):** Activates cursor, reveals trailing *"Cancel"* button (when full-screen search is triggered), and optionally shows recent search **Chips**.
  * **Active (Typing):** Reveals the inner Clear (`X`) button to wipe the query without exiting search mode.

#### Placement & Layout
* **Top Navigation / Bottom Sheet:** Fills available horizontal width between navigation icons (`16px` outer screen margins).
* **Chat & Contact Lists:** Positioned directly below **Top Navigation** above any filter **Chips** or **List Headers**.

#### Do's & Don'ts
* **Do:** Distinguish between tapping the inner `X` (clears text, keeps keyboard open) and tapping *"Cancel"* (clears text, dismisses keyboard, and exits search).
* **Don't:** Trigger heavy network searches on every single keystroke without debouncing (`250ms–300ms`).

---

### Popup
**Overview:** Centered modal dialog appearing over a dimmed backdrop to communicate critical alerts, irreversible confirmations, or blocking decisions.

#### Anatomy
1. **Scrim Backdrop:** Semi-transparent dark overlay (`rgba(17, 24, 39, 0.5)`) blocking interaction with underlying content.
2. **Dialog Container:** Centered card (`surface-primary`, `rounded-[16px]`, max width `320px`) with subtle elevation.
3. **Media / Icon Area (Optional):** Top illustration or warning icon (`status-danger` or `brand-700`).
4. **Content Area:** Bold title (`text-primary`) and concise 1–3 line body explanation (`text-secondary`).
5. **Action Area:** Horizontal pair or vertical stack of **Box Buttons** (or **Text Buttons**).

#### Variants & States
* **Variants:**
  * **Confirmation Popup:** Two actions—secondary dismiss (*Cancel*) on the left and primary confirm (`brand-700`) on the right.
  * **Destructive Popup:** Two actions—*Cancel* on the left and **Solid Destructive (`status-danger`)** on the right (e.g., *Delete Chat*, *Block User*).
  * **Informational / Single-Action Popup:** One primary `brand-700` button acknowledging a system notice.

#### Placement & Layout
* Centered vertically and horizontally on the screen with `24px–32px` minimum horizontal margin from screen edges.
* Sits at the highest z-index layer above **Bottom Sheets**, **FABs**, and navigation bars.

#### Do's & Don'ts
* **Do:** Keep body copy brief and scannable so the user can make a decision without scrolling inside the popup.
* **Don't:** Use a Popup for long forms, multi-select lists, or date pickers—use a **Bottom Sheet** instead.

---

### Snackbar
**Overview:** Temporary, high-visibility notification banner providing immediate feedback after a user-initiated action, optionally paired with an inline recovery action (e.g., *"Message deleted — Undo"*).

#### Anatomy
1. **Container:** Rounded rectangular bar (`#111827` dark surface or `brand-900`, `rounded-[10px]`) spanning screen width minus `16px` horizontal margins.
2. **Leading Icon (Optional):** Status indicator (`status-success`, `status-danger`, or `status-warning`).
3. **Message Text:** Concise 1–2 line feedback copy in `text-inverse` (`#FFFFFF`).
4. **Action Button (Optional):** Single short **Text Button** (`brand-300` `#B86DF5` or `text-inverse` bold) such as *"Undo"* or *"Retry"*.

#### Variants & States
* **Variants:**
  * **Informational / Default:** Neutral dark container (`#111827`) confirming an action.
  * **Actionable:** Includes a single trailing action trigger (*Undo*, *View*).
  * **Error / Retry:** Highlights a failed user action with a `status-danger` leading icon and *"Retry"* button.
* **Lifecycle States:** `Entering` -> `Visible (3s–5s)` -> `Dismissed` (auto-timeout, swipe away, or action tapped).

#### Placement & Layout
* **Bottom Placement (Default):** Anchored `16px` above **Bottom Navigation**, a sticky **Box Button**, or the chat composer toolbar.
* **Top Placement:** Anchored `8px` below **Top Navigation** when bottom overlays (such as an active keyboard or **Bottom Sheet**) occupy the lower screen.

#### Do's & Don'ts
* **Do:** Pause auto-dismiss timers while the user is pressing or interacting with the Snackbar.
* **Don't:** Include more than one action button inside a Snackbar, and never stack multiple Snackbars simultaneously (queue them sequentially).

---

### Toast Overlay
**Overview:** Lightweight, non-interactive overlay confirming passive system status changes (e.g., *"Copied to clipboard"*, *"Saved to gallery"*, *"Muted"*) without interrupting user flow.

#### Anatomy
1. **Pill Container:** Compact translucent dark pill (`rgba(17, 24, 39, 0.88)`, `rounded-full` or `rounded-[12px]`).
2. **Status Icon (Optional):** Crisp monochrome or semantic glyph (`text-inverse` or `status-success` checkmark).
3. **Status Label:** Ultra-brief 1–4 word confirmation in `text-inverse` (`#FFFFFF`).

#### Variants & States
* **Variants:**
  * **Text-Only Toast:** Compact horizontal pill for short confirmations (*"Link copied"*).
  * **Icon + Text Toast:** Centered badge or pill with a leading checkmark or warning glyph (*"Sticker pack downloaded"*).
* **Lifecycle States:** `Fade In` -> `Visible (1.5s–2.5s)` -> `Fade Out`.

#### Placement & Layout
* Centered horizontally near the **bottom third** of the screen (above **Bottom Navigation**) or **dead center** for immediate visual confirmation (such as copying a chat message).
* Passes touch events (`pointerEvents="none"`) directly through to underlying UI elements so it never blocks scrolling or tapping.

#### Do's & Don'ts
* **Do:** Use **Toast Overlay** for passive, non-actionable confirmations and **Snackbar** whenever the user needs an *"Undo"* or *"Retry"* button.
* **Don't:** Use Toast Overlays for critical errors that require user intervention—use a **Popup** or **Banner** instead.
### Tooltip
**Overview:** Contextual floating popover anchored to a specific UI element to explain an icon, highlight a new feature, or provide brief onboarding guidance.

#### Anatomy
1. **Popover Container:** Compact rounded surface (`#111827` dark surface or `brand-700` for feature discovery, `rounded-[8px]`) with subtle shadow.
2. **Directional Beak / Arrow:** Triangular pointer anchored toward the target trigger element.
3. **Message Text:** Concise 1–2 line explanation in `text-inverse` (`#FFFFFF`).
4. **Close Icon (Optional):** Small `X` button (`text-inverse`) when the tooltip requires manual dismissal.

#### Variants & States
* **Variants:**
  * **Informational (`#111827`):** Explains unlabeled **Icon Buttons** or truncated controls.
  * **Feature Discovery (`brand-700`):** Highlights newly launched Mini Apps, chat features, or updated controls.
* **Lifecycle States:** `Hidden` -> `Visible` (triggered on long-press, first-visit onboarding, or info-icon tap) -> `Dismissed` (on outside tap, close tap, or `4s` timeout).

#### Placement & Layout
* Positioned `6px–8px` above or below the target element, automatically flipping direction if near the top or bottom safe area.
* Clamped to a minimum `16px` horizontal margin from screen edges while keeping the directional beak aligned with the target center.

#### Do's & Don'ts
* **Do:** Keep tooltip copy ultra-brief (under 60 characters) and focused on a single control.
* **Don't:** Display more than one Tooltip on screen at a time or place interactive forms/buttons inside a Tooltip.

---

### Progress Indicator
**Overview:** Determinate visual indicator displaying real-time completion progress (`0%–100%`) for file uploads, sticker downloads, media transfers, or multi-step flows.

#### Anatomy
1. **Track:** Background rail (`surface-tertiary` `#EBEDF0` or `brand-100`).
2. **Active Fill / Arc:** Filled bar or circular stroke (`brand-700` `#7214B8`, or `status-success` `#10B981` upon `100%` completion).
3. **Percentage / Status Label (Optional):** Numeric readout (`text-secondary`, e.g., *"65%"*) or cancel control (`Icon Button`) for in-flight media transfers.

#### Variants & States
* **Variants:**
  * **Linear Bar:** Horizontal progress bar (`4px` height, `rounded-full`) used beneath **Top Navigation**, inside upload **Cards**, or in download rows.
  * **Circular Ring:** Compact ring (`24px–48px`) overlaid on media thumbnails (images/videos) in chat threads while uploading or downloading, often paired with a center `X` cancel icon.
* **States:** `In Progress (0%–99%)` | `Paused` (`text-muted`) | `Completed (100%)` (`status-success`) | `Failed` (`status-danger`).

#### Placement & Layout
* **Screen-Level:** Pinned flush along the bottom edge of **Top Navigation** (`2px–3px` height) during page or Mini App loading.
* **Chat Media / Cards:** Centered over the dimmed media thumbnail or anchored below the file title inside a **List** row.

#### Do's & Don'ts
* **Do:** Use a determinate **Progress Indicator** whenever exact percentage or byte progress is known.
* **Don't:** Use a Progress Indicator when duration cannot be calculated—use a **Spinner** instead.

---

### Spinner
**Overview:** Indeterminate circular loading animation indicating an active background process with an unknown completion time (e.g., fetching messages, authenticating, or submitting a form).

#### Anatomy
1. **Animated Ring / Arc:** Rotating circular indicator (`brand-700` `#7214B8` on light surfaces; `text-inverse` `#FFFFFF` inside solid buttons or dark overlays).
2. **Loading Label (Optional):** Brief status caption (`text-secondary`, e.g., *"Loading chats..."*) positioned beneath the spinner for full-screen loads.

#### Variants & States
* **Sizes:**
  * `Small` (`16px`): Embedded inside **Box Buttons** (`Loading` state) or inline list rows.
  * `Medium` (`24px`): Used for pull-to-refresh headers and pagination footers at the top/bottom of chat histories.
  * `Large` (`36px`): Used for full-screen or modal initial content loads.
* **States:** `Spinning (Active)` | `Hidden`

#### Placement & Layout
* **Inline / Button:** Centered inside the button label slot, replacing or sitting alongside the button text.
* **Feed / List Pagination:** Centered horizontally with `16px` vertical padding at the top (older messages) or bottom (more results) of a scrollable **List**.
* **Full-Screen:** Centered vertically and horizontally within the `surface-primary` or `surface-secondary` canvas.

#### Do'ts & Don'ts
* **Do:** Match spinner color to its container (`text-inverse` inside `brand-700` buttons; `brand-700` on `surface-primary`).
* **Don't:** Leave a full-screen Spinner blocking the UI without a timeout or error fallback (**Empty** / **Snackbar**).

---

### Empty
**Overview:** Placeholder view displayed when a screen, chat list, search query, or folder contains no items—or when content fails to load—guiding the user toward a clear next step.

#### Anatomy
1. **Illustration / Icon Container:** Centered visual graphic or soft circular badge (`brand-50` container with `brand-700` icon, `48px–64px`).
2. **Headline:** Clear, friendly title (`text-primary`, e.g., *"No messages yet"* or *"No results found"*).
3. **Description:** Concise 1–2 line explanation (`text-secondary`) telling the user why the view is empty or how to populate it.
4. **Action Button (Optional):** Centered **Box Button** (`brand-700` Solid or `brand-50` Tinted) to trigger a constructive action (e.g., *"Start a chat"*, *"Retry"*).

#### Variants & States
* **Variants:**
  * **First-Time / Zero-Data:** Encourages initial creation (e.g., empty friend list or chat history) with a primary **Box Button**.
  * **No Search / Filter Results:** Prompts the user to adjust keywords or clear active **Chips** (often paired with a **Text Button** *"Clear filters"*).
  * **Network / Load Error:** Displays a warning icon (`text-secondary` or `status-warning`) and a *"Try again"* **Box Button**.

#### Placement & Layout
* Centered vertically and horizontally inside the available content container with `24px–32px` horizontal padding so text wraps cleanly.

#### Do's & Don'ts
* **Do:** Provide an actionable CTA button whenever the user can directly resolve the empty state (such as retrying a failed load or starting a conversation).
* **Don't:** Use technical error codes or blame the user in empty-state copy.

---

### Top Navigation
**Overview:** Fixed header bar anchored at the top of the screen displaying the current view title, back/close navigation, and primary screen-level actions.

#### Anatomy
1. **Header Container:** Full-width surface (`surface-primary` `#FFFFFF` with optional bottom `border-hairline`) respecting the top device status bar safe area.
2. **Left Slot:** Back (`<`), Close (`X`), or brand/profile avatar trigger (**Icon Button** / **Profile**).
3. **Center / Title Area:** Screen title (`text-primary`, bold) with optional subtitle or online status indicator (`text-secondary`, e.g., *"Active now"* in chat threads).
4. **Right Slot:** Up to 2–3 contextual **Icon Buttons** or a single **Text Button** (e.g., Search, Call, Menu `...`, or *"Done"*).

#### Variants & States
* **Variants:**
  * **Root Tab Header:** Left-aligned bold screen title (e.g., *"Chats"*, *"Mini Apps"*) with utility icons on the right and no back button.
  * **Sub-Screen / Chat Header:** Leading Back (`<`) button on the far left, centered or left-aligned title/subtitle, and contextual actions on the right.
  * **Search / Selection Mode Header:** Replaces standard header controls with an embedded **Search Bar** or selected item counter (`"3 selected"`) + bulk actions.
* **Scroll States:** `Flat` (seamless with `surface-primary`) | `Elevated / Bordered` (reveals `border-hairline` once content scrolls beneath it).

#### Placement & Layout
* Fixed at the very top of the viewport immediately below the OS status bar; remains stationary during vertical scrolling.

#### Do's & Don'ts
* **Do:** Truncate long screen or contact names with a single-line ellipsis (`numberOfLines={1}`) so right-slot action icons never shift or clip.
* **Don't:** Crowd the right slot with more than 3 **Icon Buttons**—collapse overflow actions into a `...` menu (**Bottom Sheet**).

---

### Tabs
**Overview:** Horizontal navigation bar used to switch between peer content views or categories within the same screen without leaving the current context.

#### Anatomy
1. **Tab Bar Container:** Full-width horizontal strip (`surface-primary` with bottom `border-hairline`).
2. **Tab Item:** Interactive label (`text-primary` / `brand-700` when active; `text-secondary` when inactive) with optional badge dot or count (`status-danger`).
3. **Active Indicator:** Bottom underline bar (`2px–3px` height, `brand-700` `#7214B8`) sliding smoothly beneath the selected tab.

#### Variants & States
* **Variants:**
  * **Fixed Equal-Width Tabs (2–4 tabs):** Divides screen width equally across tabs (e.g., *Friends* | *Groups* | *Official*).
  * **Scrollable Tabs (5+ tabs):** Left-aligned tabs sized to their label width with horizontal scrolling (used when destinations exceed the 5-item **Bottom Navigation** limit).
* **States:** `Active (Selected)` | `Inactive (Unselected)` | `Pressed` (`brand-50` or `surface-secondary` subtle touch feedback).

#### Placement & Layout
* Placed directly beneath **Top Navigation** (or below a **Search Bar**) and remains sticky at the top of the tabbed content region.

#### Do's & Don'ts
* **Do:** Use concise 1–2 word tab labels and synchronize tab selection with horizontal swipe gestures where appropriate.
* **Don't:** Nest **Tabs** inside another set of Tabs—use **Chips** for secondary sub-filtering within a tab.

---

### Pagination
**Overview:** Compact visual indicator or step control showing the user's current position across multi-page **Banners**, onboarding carousels, or image galleries.

#### Anatomy
1. **Page Indicator Container:** Centered horizontal cluster of dots or a compact numeric pill.
2. **Active Indicator:** Highlighted dot (`brand-700` `#7214B8`, optionally elongated pill `16px × 6px`) representing the current page.
3. **Inactive Indicators:** Unselected dots (`surface-tertiary` `#EBEDF0` or `rgba(255, 255, 255, 0.5)` over dark media, `6px × 6px`).

#### Variants & States
* **Variants:**
  * **Dot Indicator:** Row of `2 to 6` circular/pill dots used beneath promotional **Banners** or onboarding slides.
  * **Numeric Counter Badge:** Compact translucent pill (`rgba(17, 24, 39, 0.72)` with `text-inverse`, e.g., *"2 / 12"*) used when browsing large multi-photo galleries or **Image Grids** exceeding 6 items.
* **States:** `Active Page` | `Inactive Page`

#### Placement & Layout
* **Banners & Carousels:** Centered `8px–12px` above the bottom edge inside the **Banner** container or `8px` directly beneath it.
* **Full-Screen Media Viewer:** Anchored at the top-right or bottom-center above safe-area controls.

#### Do's & Don'ts
* **Do:** Switch from **Dot Indicator** to a **Numeric Counter Badge** (`1 / N`) whenever there are more than 6 pages so dots don't overflow or become unreadable.
* **Don't:** Display Pagination when there is only 1 item/slide.

---

### Card
**Overview:** Contained, elevated or bordered surface grouping related information, media, and actions into a scannable unit (such as Mini App directory tiles, rich chat link previews, or announcement cards).

#### Anatomy
1. **Card Container:** Rounded surface (`surface-primary` `#FFFFFF`, `rounded-[12px]`) with a `1px` `border-hairline` outline (or subtle shadow on `surface-secondary` canvases).
2. **Media Header (Optional):** Full-bleed top thumbnail, banner image, or Mini App icon badge (`brand-50` container).
3. **Body Area:** Card title (`text-primary`), supporting description (`text-secondary`), and optional metadata tags.
4. **Footer / Action Area (Optional):** Divider (`border-hairline`) separating action buttons (**Box Button** or **Text Button**).

#### Variants & States
* **Variants:**
  * **Interactive / Tappable Card:** Acts as a single clickable target (e.g., opening a Mini App or shared article).
  * **Informational / Action Card:** Static container housing internal controls (e.g., interactive chat poll or invite card).
* **States:** `Default` | `Pressed` (`surface-tertiary` or subtle scale feedback on interactive cards) | `Selected` (`brand-50` fill with `brand-100` border).

#### Placement & Layout
* Rendered inside `surface-secondary` (`#F5F6F8`) grouped feeds with `12px–16px` vertical spacing and `16px` horizontal screen margins, or embedded inside incoming/outgoing chat bubbles.

#### Do's & Don'ts
* **Do:** Keep card content focused on one primary subject and limit card actions to 1–2 buttons.
* **Don't:** Nest interactive Cards inside other interactive Cards.

---

### List
**Overview:** Continuous vertical index of standardized rows used for chat conversations, contact directories, settings menus, and Mini App listings.

#### Anatomy
1. **Row Container:** Full-width horizontal container (`surface-primary`, minimum height `56px` for standard rows, `68px–72px` for chat threads).
2. **Leading Slot (Optional):** **Profile** avatar, circular icon badge (`brand-50`), or selection **Checkbox** / **Radio Button**.
3. **Content Slot:** Primary title (`text-primary`, 1 line) and optional secondary preview/subtitle (`text-secondary`, 1–2 lines).
4. **Trailing Slot (Optional):** Timestamp (`text-secondary`), unread count badge (`status-danger`), status text, **Switch**, **Icon Button**, or chevron (`>`).
5. **Divider (Optional):** `1px` `border-hairline` separator inset to align with the start of the Content Slot text.

#### Variants & States
* **Variants:**
  * **Chat Thread Row:** Leading **Profile** (`48px`), sender/group name + message preview, trailing timestamp + unread pill (`status-danger`).
  * **Contact / Mini App Row:** Leading **Profile** or `brand-50` icon tile (`40px`), title + bio/category, trailing action button.
  * **Settings / Menu Row:** Leading icon, setting label, trailing value, chevron (`>`), or **Switch**.
* **States:** `Default` (`surface-primary`) | `Pressed` (`surface-tertiary` `#EBEDF0`) | `Selected` (`brand-50` `#F6EBFE` row tint).

#### Placement & Layout
* Spans full viewport width (`0px` outer horizontal margin) with `16px` internal horizontal row padding.

#### Do's & Don'ts
* **Do:** Inset row dividers to align with the text column (leaving whitespace beneath leading avatars) for cleaner visual scanning.
* **Don't:** Truncate primary row titles across multiple lines—keep primary titles single-line with ellipsis.

---

### List Header
**Overview:** Section header introducing, categorizing, or organizing a group of **List** rows or **Cards** (e.g., *"Pinned Chats"*, *"Favorites"*, *"A"*, *"Today"*).

#### Anatomy
1. **Header Container:** Full-width strip (`surface-secondary` for grouped sections or `surface-primary` with subtle spacing).
2. **Section Title:** Concise label (`text-secondary`, medium/semibold, e.g., *"Recent"* or *"Friends (42)"*).
3. **Trailing Action (Optional):** Compact **Text Button** (e.g., *"See all"*) or **Icon Button** (e.g., sort/collapse toggle).

#### Variants & States
* **Variants:**
  * **Section Title Header:** Standard label introducing a thematic list group.
  * **Sticky Alphabet / Date Header:** Compact sticky divider (`surface-secondary`) used in long contact directories or chat timelines.
* **States:** `Resting` | `Sticky (Pinned during scroll)`

#### Placement & Layout
* Placed immediately above the first row of its corresponding **List** group with `16px` horizontal padding and `8px–12px` top/bottom vertical padding.

#### Do's & Don'ts
* **Do:** Use **List Headers** to break long lists into scannable groups and surface item counts where helpful.
* **Don't:** Wrap List Header titles onto two lines—keep section titles brief.

---

### Profile
**Overview:** Circular avatar component (`rounded-full`) representing a user, group chat, official account, or bot across lists, chat threads, and headers.

#### Anatomy
1. **Avatar Frame:** Circular container (`rounded-full`) with `1px` `border-hairline` inner ring to separate light images from `surface-primary`.
2. **Image / Fallback Monogram:** User photo, or centered initials (`brand-700` text on `brand-50` background) when no photo is set.
3. **Status / Verified Badge (Optional):** Anchored to the bottom-right edge (`status-success` `#10B981` dot with `2px` `surface-primary` border for online presence, or verified checkmark badge).

#### Variants & States
* **Sizes:**
  * `XSmall` (`24px`): Inline mentions, read receipts, and **Chips**.
  * `Small` (`36px`): Incoming chat bubble avatars and **Top Navigation** headers.
  * `Medium` (`48px`): Standard **List** rows (chat threads and contacts).
  * `Large` (`64px–80px`): Profile cards, user settings, and contact detail sheets.
* **Variants:**
  * **Single Avatar:** Individual user or official account photo.
  * **Group Collage Avatar:** 2–4 mini circular tiles arranged inside the circular frame for multi-user group chats.
* **States:** `Online` (`status-success` dot) | `Offline` (no dot) | `Verified` (brand/status badge).

#### Placement & Layout
* Aligned to the leading edge of **List** rows, bottom-left of incoming chat bubbles in `react-native-gifted-chat`, or centered in profile headers.

#### Do's & Don'ts
* **Do:** Always provide a deterministic initials fallback (`brand-50` + `brand-700`) so missing or slow-loading images never appear as blank circles.
* **Don't:** Display online presence dots on `XSmall` (`24px`) avatars—reserve status dots for `Small` (`36px`) and larger.

---

### Image Grid
**Overview:** Structured multi-column thumbnail grid used to display multiple photos cleanly inside chat message bubbles, albums, or media galleries.

#### Anatomy
1. **Grid Container:** Rounded outer wrapper (`rounded-[12px]`, `overflow-hidden`) constraining all inner tiles to a unified outer corner radius.
2. **Image Tiles:** Individual media cells separated by `2px` inner gutters (`surface-primary` or `surface-secondary`).
3. **Overflow Overlay (Optional):** Semi-transparent dark scrim (`rgba(17, 24, 39, 0.6)`) over the final visible tile displaying remaining count (e.g., *"+4"* in `text-inverse`).

#### Variants & States
* **Layout Patterns:**
  * **1 Image:** Single aspect-ratio-preserved card (clamped to min/max height bounds).
  * **2–3 Images:** Equal vertical columns or 1 large leading tile + 2 stacked trailing tiles.
  * **4+ Images:** 2×2 or 3-column square grid; if item count exceeds the grid cap (e.g., 4 in chat bubbles or 9 in feeds), the last tile displays the `+N` overflow count.
* **States:** `Loading` (`surface-tertiary` skeleton tile) | `Loaded` | `Uploading / Downloading` (overlays circular **Progress Indicator**).

#### Placement & Layout
* Embedded inside chat message bubbles (capped to max bubble width) or rendered full-width (`16px` horizontal margins) inside profile galleries and posts.

#### Do's & Don'ts
* **Do:** Apply outer corner rounding (`12px`) to the grid wrapper while keeping inner tile corners sharp (`0px`–`2px`) separated by crisp `2px` gaps.
* **Don't:** Stretch images disproportionately—use `resizeMode="cover"` inside grid tiles and preserve full aspect ratio when tapped into the full-screen viewer.

---

### Video Player
**Overview:** Inline or full-screen media player with intuitive playback, timeline scrubbing, audio mute, and fullscreen controls.

#### Anatomy
1. **Video Viewport:** Media surface (`#000000` letterbox canvas, `rounded-[12px]` when inline) rendering the video stream and poster thumbnail.
2. **Center Play / Pause Overlay:** Translucent circular button (`rgba(17, 24, 39, 0.65)` with `text-inverse` icon) for primary playback control.
3. **Duration / Mute Pill (Inline):** Compact corner badge (`rgba(17, 24, 39, 0.72)`) showing video length (e.g., *"0:42"*) or mute/unmute toggle.
4. **Control Bar (Expanded / Fullscreen):** Bottom gradient scrim housing a **Progress Indicator** scrubber (`brand-500` / `brand-700` active track), elapsed/total timestamps (`text-inverse`), and fullscreen toggle (**Icon Button**).

#### Variants & States
* **Variants:**
  * **Chat Thumbnail Player:** Compact inline preview inside a chat bubble showing poster frame, duration pill, and center Play button; opens full-screen player on tap.
  * **Inline Feed Player:** Auto-plays muted in feed cards with a quick unmute toggle in the bottom-right corner.
  * **Full-Screen Modal Player:** Edge-to-edge dark viewport with auto-hiding transport controls and top-left Close (`X`) button.
* **States:** `Idle (Poster)` | `Buffering` (**Spinner** in `text-inverse`) | `Playing` | `Paused` | `Error` (retry prompt).

#### Placement & Layout
* **Chat Threads:** Constrained to chat bubble width (`rounded-[12px]`) with clear tap target on the center Play button.
* **Full-Screen Mode:** Respects top and bottom safe areas so the scrubber bar and Close (`X`) button never collide with device notches or home indicators.

#### Do's & Don'ts
* **Do:** Auto-hide fullscreen playback controls after `3s` of inactivity and restore them on screen tap.
* **Don't:** Auto-play videos with sound enabled—always default inline auto-play to muted until the user explicitly taps to unmute.

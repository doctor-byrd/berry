# Design System

**Target Stack:**: Expo (React Native) + NativeWind + `@ant-design/react-native` + `react-native-gifted-chat`

## Color System & Design Tokens

### Brand Indigo Scale (`#560591` – `#F6EBFE`)
Used for primary actions, active navigation states, sent chat bubbles, active filter chips, and Ant Design `Provider` theme overrides (`brand_primary` / `brand_primary_tap`).

| Token | Hex | Semantic Mapping | Usage |
| :--- | :--- | :--- | :--- |
| `brand-900` | `#560591` | `brand_primary_tap` | Deep Indigo — Pressed button states, high-contrast accents |
| `brand-700` | `#7214B8` | `brand_primary` | Primary Brand — Primary CTAs, active tab icons, outgoing chat bubbles |
| `brand-500` | `#9333EA` | `--ring` | Interactive Accent — Links, toggles, active indicators, focus rings |
| `brand-300` | `#B86DF5` | `--primary-soft` | Soft Highlight — Dark-mode primary accents, subtle highlights |
| `brand-100` | `#D49EFC` | `--secondary-hover` | Light Lavender — Selected row tints, active pill borders |
| `brand-50`  | `#F6EBFE` | `--secondary` | Ultra-Light Tint — Tinted buttons, Mini App icon containers, soft banners |

### Neutral Canvas & Surfaces

| Token | Hex | Semantic Mapping | Usage |
| :--- | :--- | :--- | :--- |
| `surface-primary` | `#FFFFFF` | `fill_base` | Main screen background, cards, incoming chat bubbles, tab & header bars |
| `surface-secondary` | `#F5F6F8` | `fill_body` | Grouped section canvases, search inputs, chat thread canvas |
| `surface-tertiary` | `#EBEDF0` | `fill_tap` | Pressed states on neutral rows, skeleton loaders, inactive chips |
| `border-hairline` | `#E5E7EB` | `border_color_base` | list dividers, card outlines, incoming bubble borders |

### Typography & Status Colors

| Token | Hex | Semantic Mapping | Usage |
| :--- | :--- | :--- | :--- |
| `text-primary` | `#111827` | `color_text_base` | Primary titles, sender names, incoming & general body text |
| `text-secondary` | `#6B7280` | `color_text_caption` | Message previews, timestamps, subtitles, inactive tab labels |
| `text-muted` | `#9CA3AF` | `color_text_placeholder` | Input placeholders, disabled states, metadata |
| `text-inverse` | `#FFFFFF` | `color_text_base_inverse` | Text on `brand-700` / `brand-900` buttons and outgoing chat bubbles |
| `status-success` | `#10B981` | `brand_success` | Online presence dots, verified badges, completed states |
| `status-danger` | `#EF4444` | `brand_error` | Unread count pills, destructive actions, error states |
| `status-warning` | `#F59E0B` | `brand_warning` | Pending states, service alerts |

## Components

- Banner: A banner is an image component Used to highlight a specific event or promotion.
- Bottom Navigation: A bottom navigation is made up of key features, making it easy and fast for users to access.
- Bottom Sheet: Bottom sheet is a surface fixed at the bottom of the screen which includes content related to the previous screen.
- Box Button: Use the Box button when you have a task targeted at the entire screen and need to provide it through a button.
- Capsule Button: The Capsule button moves the content to the scroll position when there is new content. It disappears when tapped.
- Floating Action Button: Floating Action Button(FAB) performs the most basic and common tasks on the screen.
- Icon Button: Icon button uses an icon as a button.
- Text Button: If the task of the button is not largely related to the overall content of the screen or if it attracts low attention, use the Text button.
- Chips: A small component that can display an input, state, or action.
- Checkbox: The Checkbox is a selection control used to select elements.
- Radio Button: The radio button is used when a single selection is required.
- Switch: Control interface for turning on/off certain options.
- Snackbar: Snackbar provides feedback for actions performed by users. It is provided at the top/bottom, and it may include auxiliary actions.
- Toast Overlay: In general, the Toast overlay is used to provide feedback for actions that alter the system’s status.
- Tooltip: A tooltip is used to provide additional descriptive information for areas containing certain functions.
- Empty: An empty state occurs when contents cannot be properly displayed.
- Input: Input is a component used to enter important information for service such as sign-up or login.
- List Header: The List Header represents the List section.
- Search Bar: Search Bar is used to quickly find information provided by the app
- Pagination: Pagination is a control used to move pages or to show which page you are on.
- Popup: Pop-ups are a type of modal window that appear in front of app content to provide important information or request a decision.
- Profile: Profile refers to a circular component that means a user on the screen.
- Progress Indicator: A progress indicator is a component to show users the progress of an upload or download in real time.
- Spinner: A spinner is used as a general loading animation when the state of the running process is unknown.
- Tabs: A tab is used to organize contents by grouping similar information on the page.
- Top Navigation: A top navigation shows the title and the main action buttons of the current screen.
- Video Player: Video Player is used to control, such as playing video.
- Card: Used to show content in a card-shaped container.
- Image Grid: Used to show images in a list format.
- List: A list is a continuous, vertical index of texts or images.

### Banner
The banner is used as a guiding role by indicating brief, important messages for certain functions or updated services.
It is used to send messages to users and provide related selectable actions. With minimized functions, it can be used for advertisements, promotions, etc.

#### Anatomy
1. Background
    - The background container area of Banner.
2. Content Area
    - You can display text, such as titles or descriptions.
    - You can also display the Text button, Caption, Label, or apply Action Button.
3. Image area(Optional)
    - An area where the image related to the banner content is displayed.
4. Optional button area (Optional)
    - An area where the Close button or More button, to navigate additional functions, is displayed.

#### Usage
Banner is normally placed below top navigation by default, but can be placed in the content area depending on the usage or the applied environment.

Do: 
- Use of pagination is recommended for providing multiple banners on one screen.

Dont:
- Stacking multiple banners on one page is not recommended.

### Bottom Navigation
Bottom Navigation is configured as the key features in the app for fast and easy user access.

#### Anatomy
1. Icon
    - Display content of the tab as an icon.
    - Unselected icons can be classified into solid and stroke types.

2. Text Label (Optional)
    - Display the text label on the tab.
3. Badge area
    - Display badge if there is new content in the tab.
4. Container area
    - This is the background area of the bottom navigation.

#### Usage
Place at the very bottom section of the app screen. It is fixed to the screen and does not disappear even after scrolling.

Do: 
- It is recommended to configure three to five bottom navigation menus.
- You can expose the update status using badge on the menu icon of the bottom navigation.
- Text label must be brief to prevent displaying as ellipsis or two lines.

Dont:
- Menus accessible from the bottom navigation must not exceed five. Use tab if it must exceed five.

### Bottom Sheet
Bottom sheet is a surface fixed at the bottom of the screen which includes content related to the previous screen. 

#### Anatomy
1. Sheet
    - Is a surface containing content related to the previous screen.
2. Scrim (Optional)
    - Is a dark background that emphasizes the tasks on the bottom sheet, it is divided into Modal / Non-Modal depending on the scrim.
    - Scrim (U+2705) = Modal
    - Scrim (U+274E) = Non-Modal (Interactive)
3. Header area (Optional)
    - Serves as a navigating bar and its space is divided into Left / Center / Right.
    - Left: Text, Icon Button
    - Center: Title
    - Right: Text, Icon Button
4. Contents area
    - Can be freely configured like an ordinary screen. If the content exceeds the height of the sheet, scrolling becomes possible.
5. Button area (Optional)
    - Is an area where the Floating Fullpage Button can be displayed.
6. Handlebar (Optional)
    - If a handlebar exists, the "Expandable Sheet" will be displayed for users.

#### Usage
It is divided into the modal type and interactive type depending on the scrim.
The width value should be set so that it is identical to the screen width without any margin. The value of the corner radius is 14 and cannot be modified.

Modal Type: This type cannot execute other tasks until those on the bottom sheet are completed or canceled. A scrim needs to be used behind the bottom sheet.
Interactive Type: This type can interact with the previous screen, unlike the modal type. Do not use a scrim to check the previous screen even if the tasks on the bottom sheet are not complete.
Interaction: You can use the handlebar to expand the bottom sheet.
General: You can omit the header area and immediately start configuring the content area.
Date picker case: When selecting date picker, the system’s default date picker can be displayed at the bottom or the content area can be displayed in the date picker area. In the latter case, a button that has depth in the sheet and that can be moved to the previous depth should be provided.
Header area usage: The header area can include a navigation bar by default. Additionally, the header area may include components such as a search bar or tabs that can control the content area depending on user intervention.
 - Navigation Bar: The header area can include a navigation bar.
     - An "X" button is placed on the right by default. However, if it is used in conjunction with a button that progresses the tasks on the right, move it to the left. Therefore, the "X" button can be placed anywhere in terms of design. However, if it is to be located directionally with two or more buttons, irrespective of whether it is on the left or the right, it should be placed in the most peripheral area.
     - The <"(Back) button must be placed in the far left.
 - Search Bar: The header area can include a search bar. The content searched in the header area are displayed in the content area.
    - If the "X" or "Cancel" button is placed on the right, pressing this button will end the searched task and return to the pre-search state.
 - Tabs: If the "X" or "Cancel" button is placed on the right, pressing this button will end the searched task and return to the pre-search state.
Button Area usage: The button area can include buttons and checkboxes by default. The “Switch” component has the UX of being immediately executed upon selection and thus it is not appropriate for sheets that have a provided action button.
 - Button: Buttons follow the general guidelines for the “Button” component by default.
 - Button & Checkbox: Checkboxes and descriptions can be provided at the top of the button. It is recommended that you do not exceed three checkboxes.
Layout: The basic view can be set to a range between 0% and 100%, excluding the safe area such as status bar. The height of the bottom sheet is determined depending on the height of the content by default. The expanded view is fixed at a 100% height, excluding the safe area such as the status bar. Where the height of the bottom sheet exceeds the maximum height of the device, the height will not expand any more and internal scrolling will be enabled.
 - Landscape mode:
    - By default, the height of the entire bottom sheet is set depending on the height of the content, and the same applies to the horizontal mode.
    - When the height of the content is altered due to differences in the width of devices (when the device does not have a standard resolution), the height of the bottom sheet may also vary.
    - Where the height of the bottom sheet exceeds the maximum height of the screen, a scroll is created when it is converted into horizontal mode. When this occurs, the scroll perspective is set to "0" and the uppermost part of the content will be displayed first.
    - If a floating button is being used in the button area, its location must be fixed regardless of mode conversion or scrolling, according to the characteristics of buttons with a fixed location.


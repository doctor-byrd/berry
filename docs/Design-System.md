# Design System

**Target Stack:**: Expo (React Native) + NativeWind + `react-native-gifted-chat`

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

### Box Button
The Box Button is the most general button in the form of a box. It is placed in the content area or the bottom area of the screen to be used as the button for executing important actions on the screen.

#### Anatomy
1. Button container
    - This shows the form of the button.
    - You can distinguish the button's attribute with the color applied to the button's background.
2. Button label area
    - This shows the button's content.
    - You can apply the text, icon, and the text+icon format using the center alignment by default.

#### Usage
Solid Button
 - States
    - Active: The user can select the button.
    - Inactive: The user cannot select the button.
    - Pressed: This is a status in which a user is pressing the button to execute an action.
    - Loading: You can notify the progress status inside the button when a user has pressed the button. This is used when a button is highly related to switching, such as download and save.

Outline Button
 - States
    - Active: The user can select the button.
    - Inactive: The user cannot select the button.
    - Pressed: This is a status in which a user is pressing the button to execute an action.
    - Loading: You can notify the progress status inside the button when a user has pressed the button. This is used when a button is highly related to switching, such as download and save.

On/Off states
- On: These buttons are turned ON because the user has tapped them. Users can turn off the buttons by re-tapping once again.
- Off: These buttons are turned OFF, yet they are able to be selected.

General actions
- Solid Green and Outline Gray buttons can trigger independent actions when used by itself. However, if you want to use them with on/off features, Solid buttons are only for turned-on state while Outline ones are only for turned-off state.

Destructive actions
- Red buttons can trigger independent actions only by Solid type. Outline types cannot be used independently. When red buttons are used to show on/off states, Solid buttons are for turned-on state and Outline buttons are for turned-off state.

Sizes
- XSmall
- Small
- Medium
- Large
- XLarge

Horizontal Button usage
 - Primary action and secondary action buttons can be aligned parallel.
 - The primary action button is placed on the right.
 - If the primary action is a destructive action, use a red button indicating error.
 - Using the red button, the user can think again whether the task is a mistake before selecting the final action. (Examples of destruction action: Deletem Replace, Remove, etc)
 - Dos:
    - Use a left/right horizontal button as shown in the example when guiding a stepped process.
    - Use an outline button for placing a button with equal importance, even if it is not a primary action, in the bottom area.
 - Donts:
    - The primary action must be placed on the right when you provide a left/right horizontal button in the bottom area.
    - Since green and red buttons are primary buttons, only one button can be placed per screen.

Vertical Button usage
 - Use a single button at the bottom of the screen.
 - This button is the most important CTA as it is the primary action on the screen.
 - When using an up/down vertical alignment on the primary action and the secondary action, place the primary button at the top.
 - Caution:
    - When arranging single buttons vertically, consider the length of the label displayed on the button. If the labels are short and concise, such as OK, Cancel, a horizontal arrangement may be more appropriate.
 - Do:
    - Consider the label length when applying a left/right horizontal button. You must select the button’s alignment considering the situation where the label is long or translated into many languages. In the case of example, a vertical alignment with a spacious label area.

Sticky Button usage
 - Sticky Buttons are fixed at the bottom of the screen and can always be accessed in the same position regardless of the scroll.
 - It is placed in a layer above the scrolled content to have the highest hierarchy on the screen except for dialogues and sheets.

Active & Disabled state usage
 - The button is disabled before entering the information, and becomes enabled after the information is entered.
 - There is no response even after pressing the button in a disabled state, and it proceeds to the next step if you press a button that is in an enabled state.
 - If the button state has changed, provide an indication of such changes inside the button using a text label or icon.
 - Purchased and downloaded stickers cannot be repurchased or re-downloaded. Therefore, indicate the status inside the button using text in order for the status to be recognized even when the button is disabled.

Contents usage
 - It can be used by aligning many buttons in a column. (Excluding extra large buttons)
 - In case multiple buttons are being provided in the same column as a set, using just one most important solid button is recommended.

List usage
 - Use a toggle type button to turn the feature on/off from the list.(Examples of destruction action: Delete, Replace, Remove, etc)

Empty usage
- When it is an empty state without any created content, you can apply box buttons in the center of an area.

Placement
- Box Buttons are placed in the content area or the bottom area of the screen to be used as the button for executing important actions on the screen.
- Apply buttons based on the purpose of the content and their surrounding components.
    - Bottom Area:
        - This button placed in the screen's button area is used for the purpose of executing the most important action.
        - Use one full-single button to fill up the screen’s width or the double-button type to align two same sized buttons on both sides.

### Capsule Button
The Capsule button moves the content to the scroll position when there is new content. It disappears when tapped.

#### Anatomy
1. Button background
    - This is the background that covers the largest area, and it displays the characteristics of the button.
2. Text area
    - This shows the content of the button.
3. Image area (Optional)
    - You can display related images, icons, or profiles.

#### Usage
You can use Capsule buttons in the content areas of various services. Use for services where the content area is scrolled vertically. Keep in mind that Capsule buttons have different spacing between the UI elements inside the button depending on the type.

General Use Cases
 - You can use together with an avatar image.
 - This is used to show the user profile in most cases.
 - You can use it together with an thumbnail image.
 - In most cases, this is used if related to image content

States
 - Active: This is an active state.
 - Pressed: This is a status in which a user is pressing the button to execute an action.

Types
 - Two types of capsule buttons, Base and Mono, are provided based on the highlighting status.
    - Base: Use a conspicuous highlighting color.
    - Mono: Use a weaker highlighting color than the Base type. Or use a strong highlighting color with a dark background.

 - Dos:
    - Select the type based on the highlighting status of the button to provide.
    - The Base type is used as a strong highlighting color if used on a normal white background.
    - The Mono type is used as a stronger highlighting color if it is placed in a dark background or image.
    - Place Capsule buttons above ordinary plane components.
 - Donts:
    - Do not place Capsule buttons in the center area, except for at the top and bottom of the content area.

Interaction
 - Tap the Capsule button to be scrolled to the area to check the content.
    - When placed above contents
        - The Capsule button is at the top, and the screen is scrolled up to check the content when tapped.
        - The Capsule button disappears right after scrolling is complete.
        - The Capsule button disappears if a user reaches the content corresponding to the Capsule button by scrolling directly.
    - When placed below contents
        - The Capsule button is at the bottom, and the screen is scrolled to the bottom to check the content when tapped.
        - The Capsule button disappears right after scrolling is complete.
        - The Capsule button disappears if a user reaches the content corresponding to the Capsule button by scrolling directly.

Placement
 - Capsule buttons are located above ordinary plane components.
 - Top Placement: If the position to be scrolled is at the top of the current scroll position, place the button at the uppermost part of the content area and at the bottom of fixed components, such as Top Navigation. Design QA is required because the margin is not included in the component.
 - Bottom Placement: If the position to be scrolled is at the bottom of the current scroll position, place the button at the bottommost part of the content area and at the top of fixed components, such as Bottom Navigation or toolbar. Design QA is required because the margin is not included in the component.

### Floating Action Button (FAB)
Floating Action Button (FAB) performs the most basic and common tasks on the screen. It is displayed in front of all contents on the screen, and is, in general, shaped circular including an icon at the center.

#### Anatomy
1. Button background
    - This is the background area that covers the largest area, and it displays the characteristics of the button.
2. Icon
    - This displays the content of the button.
3. Text (Optional)
    - Use this only for subordinate buttons displayed when an expandable button is touched.

#### Usage
This is a floating action button that performs a single action. Use a circle button with the representative icon if you want the FAB to perform a specific action. Use the ‘+’ icon only for expansion to avoid confusion.

Use the FAB for the main task to allow maximum space on the screen and provide additional controls for secondary actions, if necessary.

Expandable case with the FAB of Depth 2 when touched. Use for grouping single FABs for display. e. g. Adding content - Write / Camera / Relay


States
 - Active: This is in an enabled status.
 - Pressed: This is a status in which a user is pressing the button.

Types
 - Base: This is the basic type used for 1Depth FAB.
 - Mono: This is primarily used for 2Depth FAB. It may be used for 1Depth FAB under special circumstances.

Dos:
 - Provide 3-6 actions related to the main task.
Donts:
 - Do not expand the menu into deeper depth or provide tasks irrelevant to the main task.

- Constructive action for Lists & Cards
 - The purpose of the FAB is to create new content in the list. Therefore, the floating action button is inherently constructive. It can be displayed and accessed when the content is added to the screen.
 - Caution:
  - Take caution of the overlay with low contrast. The FAB may not be visible if the overlay and background have similar colors or low contrast.

Placement
 - The FAB is always on top of everything on the screen.
 - Place the FAB at the bottom right with a certain margin. It is recommended to place it with a spacing of 16 pts. Design QA is required as it is not included in the bottom and margin components.
 - When there is bottom navigation, the FAB is placed on top of the bottom tab navigation. Design QA is required as it is not included in the bottom and margin components.

### Icon Button
Icon button uses an icon as a button. If the space is not enough or the icon is a metaphor intuitive enough for users to understand, you can use the icon button along without any label.

#### Anatomy
1. Icon
    - This is an icon area representing the content and nature of the button.
2. Text (Optional)
    - If it is difficult to impart the content of the button with an icon alone, you may additionally display the text.

Dos:
- Use simple text so that everyone can understand easily.
Caution:
- Pay close attention whether the icon delivers the message well, especially if it is used alone as a button.

#### Usage

States
 - Active: This is an enabled status.
 - Inactive: This is a disabled status.

Types
 - Icon type
    - Dos: It is recommended to put the text below for accurate delivery of the message.
 - Single Action & Toggle Type
    - Single Action: Button performing a single action.
    - Toggle: It can be used as a toggle button to select or unselect a single item.

Caution: It should clearly indicate the status of the toggle button so that users can recognize the status right away.

Placement
 - Place icon buttons as per need.
 - Top Navigation: Icon buttons should be placed with an internal margin on the left and right in Top Navigation.
 - Bottom Navigation: There should be the same spacing between buttons in Bottom Navigation.
 - List / List Header: Icon buttons should be placed with a margin on the right in the List and List Header.
 - Toolbar: There should be the same spacing between buttons in Toolbar.


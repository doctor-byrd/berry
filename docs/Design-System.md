# Design System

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
Do: Use of pagination is recommended for providing multiple banners on one screen.
Dont: Stacking multiple banners on one page is not recommended.


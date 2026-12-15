# Community team notes

## Phone dashboard navigation and layout

Mode: Operate. Preserve the teal palette, existing content and desktop sidebar. Mega Raid, Mega Loop and Mega Legendary share a collapsed Mega disclosure on all screen sizes; Mega Stones remains a separate destination. The active Mega page highlights the group. On desktop, expanding Mega reveals three indented links in the sidebar; selection collapses the group and returns focus to its trigger.

At widths up to 940px, including phone landscape, a 44px menu button in the topbar opens a left drawer up to 300px wide. The drawer slides over the page with a dim backdrop and its own vertical scrolling. Selecting a page, pressing Escape, tapping the backdrop or the close button dismisses it and returns focus to the menu button. Background content is inert, page scrolling is locked, and keyboard focus stays inside while open; the closed drawer is inert and hidden from assistive technology. Crossing the desktop breakpoint clears drawer state and restores interaction. Reduced motion disables the slide transition.

Phone search occupies a full row, with other filters in two columns. Form text is 16px and main controls have at least 44px touch targets. Legendary and map comparison tables reflow into labeled rows with every column available without horizontal scrolling. Raid identities span the row so long names have space beside the pin action. Dialog form controls retain the phone sizing.

Validation: Firefox with touch emulation at 320, 360, 390, 650, 651, 768, 844, 940, 941 and 1366px, including landscape, keyboard navigation, menu hit testing, focus containment, resizing an open drawer, empty data, guide and team builder dialogs. Light/dark and desktop captures are under `test-results/mobile-review`. Physical Android hardware is not covered by these checks. Remote game artwork is blocked during layout verification; sprite placeholders are intentional in captures.

The community viewer retains the dashboard's teal palette, existing type scale, six-position team strip and icon sprites.

Notes use a quiet section separated by a thin full-width rule. The heading and edit button share one row. Reading text wraps naturally and preserves line breaks. The owner opens an inline editor with a character count and Cancel/Save actions. Saving disables controls and shows a progress label. Errors preserve the draft, Cancel restores the published text, and success returns to reading mode with an inline status message.

Delete sits in a separate footer with a trash icon and the existing danger color. The confirmation step remains required. On narrow screens the explanatory text wraps while the delete action stays reachable.

Deletion confirmation replaces the footer actions in place. A small warning icon introduces a short title and consequence text. Cancel and a solid danger-colored confirmation button sit to the right on desktop and below the message on mobile. Cancel receives initial keyboard focus and restores focus to Delete when dismissed. The confirmation has no surrounding warning box or extra repeated footer.

Verified at desktop 1366 × 768 and mobile 390 × 844, including saved notes, editing and cancellation. Captures are in `.impeccable/notes-review`. The detector reported an existing border accent elsewhere in styles.css, outside the notes change.

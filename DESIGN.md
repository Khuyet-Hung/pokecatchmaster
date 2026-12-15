# Community team notes

The community viewer retains the dashboard's teal palette, existing type scale, six-position team strip and icon sprites.

Notes use a quiet section separated by a thin full-width rule. The heading and edit button share one row. Reading text wraps naturally and preserves line breaks. The owner opens an inline editor with a character count and Cancel/Save actions. Saving disables controls and shows a progress label. Errors preserve the draft, Cancel restores the published text, and success returns to reading mode with an inline status message.

Delete sits in a separate footer with a trash icon and the existing danger color. The confirmation step remains required. On narrow screens the explanatory text wraps while the delete action stays reachable.

Deletion confirmation replaces the footer actions in place. A small warning icon introduces a short title and consequence text. Cancel and a solid danger-colored confirmation button sit to the right on desktop and below the message on mobile. Cancel receives initial keyboard focus and restores focus to Delete when dismissed. The confirmation has no surrounding warning box or extra repeated footer.

Verified at desktop 1366 × 768 and mobile 390 × 844, including saved notes, editing and cancellation. Captures are in `.impeccable/notes-review`. The detector reported an existing border accent elsewhere in styles.css, outside the notes change.

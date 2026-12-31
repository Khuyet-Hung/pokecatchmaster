---
name: "Poke catch master"
description: "Pixel menus for the PCM dashboard and quick views in light and dark themes."
colors:
  action: "#ca2d42"
  selected: "#344d91"
  gold: "#ffda53"
  key-text: "#fff"
  accent: "#a66b12"
  field: "#f0f4ff"
  field-dark: "#101524"
  bg: "#e1e8f7"
  bg-dark: "#141723"
  surface: "#fbfcff"
  surface-dark: "#1c2030"
  surface-alt: "#e9effb"
  surface-alt-dark: "#272d42"
  text: "#19233f"
  text-dark: "#eef1fb"
  muted: "#485877"
  muted-dark: "#b7c1d9"
  border: "#c2cde4"
  border-dark: "#363f58"
  edge: "#92a3c7"
  edge-dark: "#48526e"
  sidebar: "#fbfcff"
  sidebar-dark: "#151925"
  blue: "#315ec7"
  blue-dark: "#92b7ff"
  success: "#12663f"
  success-dark: "#6ceab1"
  warn: "#884400"
  warn-dark: "#ffda74"
  danger: "#ae2339"
  danger-dark: "#ff95a0"
typography:
  timer:
    fontFamily: "PCM Pixel, system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "0"
  headline:
    fontFamily: "PCM Pixel, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "0"
  title:
    fontFamily: "PCM Pixel, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: "0"
  label:
    fontFamily: "PCM Pixel, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: "0"
  button:
    fontFamily: "PCM Pixel, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: "0"
  body:
    fontFamily: "PCM Pixel, system-ui, sans-serif"
    fontSize: "16px"
    lineHeight: 1.45
rounded:
  radius: "2px"
  chip: "2px"
  progress: "2px"
  key: "0px"
spacing:
  gutter: "24px"
  gutter-medium: "16px"
  gutter-phone: "12px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.key-text}"
    rounded: "{rounded.key}"
    padding: "9px 13px"
    typography: "{typography.button}"
  button-secondary:
    backgroundColor: "{colors.surface-alt}"
    textColor: "{colors.text}"
    rounded: "{rounded.key}"
    padding: "9px 13px"
    typography: "{typography.button}"
  search:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text}"
    rounded: "{rounded.key}"
    padding: "7px 10px 7px 34px"
  navigation-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.key-text}"
    rounded: "{rounded.radius}"
    padding: "7px 10px"
    typography: "{typography.label}"
  popup-tab-selected:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.key-text}"
    rounded: "{rounded.key}"
    padding: "7px 4px"
  chip:
    backgroundColor: "{colors.surface-alt}"
    textColor: "{colors.text}"
    rounded: "{rounded.chip}"
    padding: "1px 6px"
  raid:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.key}"
    padding: "12px 16px"
---

# Design System: Poke catch master

## Overview

**Creative North Star: "The PokeCatch Online menu"**

The four popup keys and dashboard menu share item icons and a pressed blue selection. Players can recognize the same destination in either view.

The raid view puts the boss and countdown above filters and the schedule. Headings and notes share the pixel typeface.

**Key Characteristics**

- Light navigation in light mode and navy navigation in dark mode
- Stepped keys with a bright top edge
- Tabular countdown digits

## Colors

[Pixel styles](extension/pixel.css) load after [base styles](extension/styles.css). Unsuffixed surface and text tokens describe light mode. The `-dark` values replace their counterparts under `data-theme="dark"`.

- **Primary** · Red marks primary actions and active segments. Use the theme's danger color for errors and deletion.
- **Secondary** · Cobalt marks selected destinations. Blue picks out timers and focus. Gold marks the active Mega parent and focus on dark navigation or primary keys.
- **Neutral** · The sidebar and phone drawer follow the page theme. Use solid surfaces for lists and alternate surfaces for secondary keys.
- **Fixed amber accent** · Amber (`#a66b12`) supplies link, checkbox and highlight colors through `--accent-ink`, `--accent-fill` and `--accent-wash`.

## Typography

PCM Pixel is a local Jersey 15 derivative with Vietnamese glyphs. Use it throughout the dashboard and popup, including form fields, paragraphs and published notes. Emoji icons keep their dedicated font. Use 16px for body text and 14–15px for short labels, levels and status badges. At 650px and below, the page title and timer shrink to 24px. At 400px and below they become 20px and 21px respectively.

## Layout

The dashboard pairs a sticky 204px sidebar with a flexible column. Content caps at 1700px. Gutters narrow at 1120px and 650px. The popup uses four equal keys with 6px gaps, a framed results area and a full-width dashboard action.

### Phone dashboard navigation and layout

Mega Raid, Mega Loop and Mega Legendary share a Mega group that starts collapsed. Mega Stones has its own navigation item. The active Mega page highlights the group. Once expanded, Mega stays open while switching pages and when reopening the phone drawer. Use the Mega button to collapse the group.

At widths up to 940px, including phone landscape, a 44px menu button in the topbar opens a left drawer up to 300px wide. The drawer slides over the page with a dim backdrop and its own vertical scrolling. Selecting a page, pressing Escape, tapping the backdrop or the close button dismisses it and returns focus to the menu button. Background content is inert, page scrolling is locked, and keyboard focus stays inside while open. The closed drawer is inert and hidden from assistive technology. Crossing the desktop breakpoint clears drawer state and restores interaction. Reduced motion disables the slide transition.

Phone search occupies a full row, with other filters in two columns. Editable text uses 18px PCM Pixel and main controls have at least 44px touch targets. Legendary and map comparison tables reflow into labeled rows with every column available without horizontal scrolling. Raid identities span the row so long names have space beside the pin action. Dialog form controls retain the phone sizing.

## Elevation & Depth

Use `--frame` for panels and the boss card, `--key` for neutral controls and `--key-color` for colored keys. The raised lip gives way to an inset shadow when a key moves down 2px. Use `--shadow` for floating lists and tips. Dialogs dim the page without blur.

## Shapes

Use the 2px and 6px steps in `--step` on action keys and popup tabs. Use 2px notches on fields and tiles. Draw panel corners with offset shadows so menus can extend beyond the frame. Forced colors remove key clipping and outline the selection.

## Components

- **Keys** · Primary keys brighten on hover. Secondary keys take a blue tint. Disabled buttons use 55% opacity. Keep the 3px focus outline inside clipped keys.
- **Navigation** · Selected tabs and pages share a bright inner border and dark lower edge. Popup icons carry accessible names.
- **Search and status** · Use a 2px border and 3px inset shadow. Reserve 34px on the left for search and 32px on the right for the select arrow. Pair the live row tint with a labeled status chip. Use the corresponding success, warning or danger token for state text.
- **Raid card** · Place the sprite and wrapping boss name beside the timer. Keep the selector list above the schedule.

### Community team notes

The viewer keeps its six-position team strip and icon sprites in both themes.

Notes use a quiet section separated by a thin full-width rule. The heading and edit button share one row. Reading text wraps naturally and preserves line breaks. The owner opens an inline editor with a character count and Cancel/Save actions. Saving disables controls and shows a progress label. Errors preserve the draft, Cancel restores the published text, and success returns to reading mode with an inline status message.

Delete sits in a separate footer with a trash icon and the existing danger color. The confirmation step remains required. On narrow screens the explanatory text wraps while the delete action stays reachable.

Deletion confirmation replaces the footer actions in place. A small warning icon introduces a short title and consequence text. Cancel and a solid danger-colored confirmation button sit to the right on desktop and below the message on mobile. Cancel receives initial keyboard focus and restores focus to Delete when dismissed. The confirmation has no surrounding warning box or extra repeated footer.

## Do's and Don'ts

### Do:

- **Do** keep the same 24px item icons and accessible names across quick views and navigation.
- **Do** preserve space for missing sprites and wrap long names in both languages.

### Don't:

- **Don't** clip a filter menu or tooltip at a panel edge.
- **Don't** replace the keyboard focus outline with a color change alone.

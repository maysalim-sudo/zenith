# A real desktop layout (draft, not yet approved)

> **Replaced** by `2026-12-26-desktop-ux-design.md`.

Salim, 2026-12-23: the desktop app is designed "as a big phone": wide buttons, everything
centred. He is right. This replaces that on wide windows; the phone stays as it is.

## Rules
- Content starts at the left and uses the width; no single centred column.
- Buttons are as wide as their label. No full-width buttons.
- Phone sheets become small dialogs, or menus that open at the button.
- Tabs and segmented controls are as wide as their words.
- Hover states, right-click on posters, Esc closes.

## Screens, worst first
1. **Title page:** player on top (built). Below it two columns: poster on the left; title,
   facts, one row of buttons (Play, status, rate) and the text on the right. Seasons, cast
   and similar as full-width rows.
2. **Status and episode sheets:** a compact menu at the button (status, rating, remove).
3. **Library and Browse:** one toolbar row (tabs, type, status, filter box), then a poster
   grid across the whole width.
4. **Home:** wide hero, rows that fill the window, Up Next as a list beside it.
5. **Search, You, Settings:** filters and sections in a side column.

## Scope: every screen (Salim, 2026-12-23: "refactor full design, not just the ones I mentioned")
The "Screens" list above was the start. Build order; each step is checked and committed on its
own, so work can stop after any step without leaving a screen half done.

1. **Shared pieces:** desktop shell (sidebar, top bar, page widths), buttons sized to their
   label, segmented controls and tabs, dialogs and menus in place of sheets, hover and keys.
2. **Title, season, episode, status, sort.**
3. **Home, Library, Upcoming, Watch and Browse.**
4. **Search and its filters.**
5. **Read:** shelves, manga search, sources, title page, chapter reader.
6. **You, Settings, sign-in, Trakt.**
7. **Player, boot and crash screens:** adjust to match.

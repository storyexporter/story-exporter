# Open the popup

Clicking the toolbar icon on a chat page opens a popup. It names the recognised site and kind of chat, shows how many messages are loaded, and offers Load whole chat, or a scroll-up hint on OOC.ai. On any other page it says the page isn't supported.

## Sub-features

- `popup-recognise`: the site line reads `<Platform> — <kind>` for each adapter.
- `popup-count`: the count line reads `N messages loaded`.
- `popup-ooc-hint`: on OOC.ai, the Load row is hidden and the scroll-up hint is shown.
- `popup-unsupported`: on a non-chat page, the site line shows the unsupported message and the chat section stays hidden.

## How to get to it (user POV)

- Open a chat, then click the Story Exporter icon in the toolbar (or in the puzzle-piece menu).

## Driving it with drive.mjs

Preconditions:

- The baseline from the README holds.

- **Tipsy.** Run `drive run --page tipsy --step state:opened --step shot:opened`. `opened.json` has `site` `Tipsy — character chat`, `count` `3 messages loaded`, `loadShown: true` and `hintShown: false`.
- **Afizzy.** Run `drive run --page afizzy --step state:opened`. The site is `Afizzy — character chat` with `3 messages loaded` and `loadShown: true`.
- **OOC.ai character.** Run `drive run --page ooc-character --step state:opened`. The site is `OOC.ai — character chat` with `5 messages loaded`, `loadShown: false` and `hintShown: true`.
- **OOC.ai story.** Run `drive run --page ooc-story --step state:opened`. The site is `OOC.ai — story` with `4 messages loaded` and `hintShown: true`.
- **Unsupported page.** Run `drive run --page ooc-home --step state:opened --step shot:unsupported`. The site begins `This page isn't supported yet` and `chatShown` is `false`.
- **Proof.** `opened.json` and `opened-popup.png` for each page, plus `run.log` showing the URL that was served.

## Gotchas

- The unsupported message only mentions OOC.ai, even though Tipsy and Afizzy are supported. That is the shipped text; assert on its prefix only.
- A URL that matches no adapter's `pathPattern` (a profile page, for example) also shows "unsupported". Use the exact URLs from `drive pages`.
- The popup reads the active tab's URL. The harness keeps one tab, so `chrome.tabs.query` always finds the chat page.

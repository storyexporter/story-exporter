# Contributing

Thanks for helping! Bug reports, fixes and new site adapters are welcome.

## Ground rules

- **Never commit real chats**: no transcripts, screenshots, saved pages, chat IDs or character names from your account. Fixtures must be made up. You may copy a page's *structure* (tags, classes, data attributes), but write your own text.
- Keep the extension local-only: no network requests, analytics, remote code, or new permissions without discussion first.
- Read [RESPONSIBLE_USE.md](RESPONSIBLE_USE.md) before adding a site.

## Setup

```sh
npm ci
npm run build   # extension in dist/: load it via chrome://extensions → Load unpacked
npm test
npm run typecheck
```

## Adding a site

A site is supported by an **adapter**: a JSON file in `src/adapters/` describing where messages are on the page. It holds data only, no code. Each type of chat page gets its own adapter.

1. Open a chat on the site, open DevTools, and find:
   - the element containing all messages (`conversationRoot`). If the site renders hidden mobile and desktop copies, the visible one is used automatically;
   - the selector for each message (`message`), and how to tell yours from the AI's (`userRole`, `assistantRole`). Prefer stable attributes such as `data-testid` or `data-role` over styling classes;
   - the element(s) holding the text inside a message (`content`), and anything to strip from it (`exclude`, e.g. `button`);
   - where the chat or character name is: the page title (`title.from: "documentTitle"` with an optional `pattern`) or an element (`title.from: "selector"`).
2. Copy an existing adapter (e.g. `src/adapters/tipsy-chat.json`), fill it in, and add it to `src/adapters/index.ts`.
3. Check the site's terms. If they restrict automated access, set `"loadWholeChat": false`.
4. Add a **made-up** fixture in `tests/fixtures/` that mirrors the page structure, plus tests in `tests/export.test.ts`: roles, labels, excluded controls, and the file name.
5. Run `npm test`, then try the built extension on a real chat. Note in your PR what you checked (message counts only, no text).

The full adapter format is in `src/adapters/types.ts`, and per-site notes are in `docs/SPEC.md`.

## Pull requests

- Keep them focused and include tests.
- `npm test` and `npm run typecheck` must pass; CI runs both.
- Describe what you tested and on which sites.

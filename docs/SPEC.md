# Story Exporter — MVP Specification

**Version:** 0.2 · **Status:** Agreed for MVP (2026-12-07) · **Target:** Chrome desktop, Manifest V3

v0.1 ("Universal Chat Exporter", proposed) was sharpened in a grilling session. Decisions are recorded in §15; facts verified against live OOC.ai pages are in §5.

## 1. Product goal

Save stories and character role-play chats you can already see on character/story chat platforms as portable Markdown files. First platform: OOC.ai (story episodes and character chats). Long-term, an open-source collection of declarative site adapters.

Core promise: open a chat, click the extension, get a Markdown file. No account, no backend, no telemetry, no chat content sent anywhere.

## 2. MVP scope

The MVP is **personal**: used only by the maintainer, loaded unpacked. Sharing (testers, public repo, terms review) comes later (§13).

### In scope
- Chrome desktop on the maintainer's machine (Linux); load unpacked.
- Two bundled OOC.ai adapters: story episodes and character chats.
- **Load whole chat** button: scrolls the chat to its start so every message is in the page.
- **Export**: extract messages in order with user/AI roles and speaker labels, convert to Markdown locally, download immediately.
- Clear errors for unsupported pages, unrecognized layouts and empty chats.
- Private GitHub repo `story-exporter`, README with install steps.

### Out of scope (MVP)
- Bulk export of many chats, background crawling, private API calls, login automation, sync, cloud storage, downloading images or attachments, mobile, Chrome Web Store.
- Preview, copy-to-clipboard, other formats, custom filenames.
- PRIVACY.md, RESPONSIBLE_USE.md, CONTRIBUTING.md, `schema.json`, CI (needed before sharing, not for personal use).
- Platforms other than OOC.ai, Tipsy and Afizzy.

## 3. User flow

1. Install the unpacked extension; optionally pin it.
2. Open an OOC.ai story episode or character chat while logged in.
3. Click the extension icon. The popup shows the matched adapter ("OOC.ai — story" / "OOC.ai — character chat") and the number of messages currently loaded, or "This page isn't supported yet."
4. Optional: click **Load whole chat**. The extension scrolls the chat to its start, showing progress ("Loaded 340 messages…") and a **Stop** button.
5. Click **Export**. The file downloads immediately. The popup shows the message count and any warnings.

Unrecognized layout or no messages: show an actionable error and download nothing.

## 4. Architecture

TypeScript, Vite, Vitest with jsdom, plain HTML/CSS popup, no UI framework. Everything bundled at build time.

```mermaid
flowchart TD
    P[Popup] --> A[Match adapter from tab URL]
    A --> L[Load whole chat: injected scroller]
    A --> E[Export: injected extractor]
    E --> N[Raw messages: role + content HTML]
    N --> M[Normalize + merge + Markdown in popup]
    M --> D[Blob download]
```

- **Extractor** (injected with `chrome.scripting.executeScript`, isolated world): receives the adapter, re-checks the URL, reads the DOM, clones message content, applies exclusions to the clone, and returns `{role, html}` per message plus the document title. It never changes the page.
- **Loader** (injected, isolated world): the one part allowed to change the page, and only its scroll position. It finds the nearest scrollable ancestor of the conversation root and sets `scrollTop = 0` repeatedly, waiting for new messages. It stops when the count has not grown after 3 tries of ~1.5 s, when the user presses Stop, or after 10 minutes. Its state (running, count, finished) lives in the isolated world, so it keeps going if the popup closes, and the popup shows the state again when reopened.
- **Popup**: Markdown conversion and download (Blob plus an `<a download>`). Add the `downloads` permission only if that proves unreliable.

Manifest permissions: `activeTab`, `scripting` only. No host permissions, content scripts or storage.

```json
{
  "manifest_version": 3,
  "name": "Story Exporter",
  "version": "0.1.0",
  "description": "Save your story and character chats as local Markdown files.",
  "permissions": ["activeTab", "scripting"],
  "action": { "default_popup": "popup.html" }
}
```

## 5. OOC.ai page facts (verified 2026-12-07)

Observed in Chrome on one story episode and one character chat (structure only; no chat text recorded).

- URLs: story `https://ooc.ai/story/<24-hex>/episode/<24-hex>`; character `https://ooc.ai/character/<24-hex>/chat/<24-hex>`.
- Tab title: `<story or character name> - OOC`. Story titles may use Unicode math letters (e.g. `𝑾𝒊𝒕𝒉`).
- Both pages: the message list is `[data-scroll-restoration-id] .px-3` (first match). Message text is in `.wrtn-markdown` (`wrtn-markdown-narration`): `p`, `em`, `strong`, `ol/ul/li`, `hr`, `img`, and code blocks (`.wrtn-codeblock` with `.wrtn-codeblock-header` (language label plus copy button) and `.wrtn-codeblock-content` holding `code`/`span.line`).
- **Story episodes:** each child of the list is one message. User: `div.border-b.border-t.py-5`. AI: a div containing `div.min-h-5.py-8`. A trailing `section` holds reply suggestions. Roles are told apart **only by Tailwind classes** (fragile).
- **Character chats:** each message has `data-sender="user"` or `data-sender="assistant"` (stable). One AI turn is often 2–6 bubbles, each with its own `.wrtn-markdown`. Avatars are outside `.wrtn-markdown`.
- Older messages load ~20 at a time on scroll-up, and loaded messages **stay in the DOM** (559 kept in one chat). No virtualization seen.
- "Continue generating" adds a second AI message right after the first.
- No per-message timestamps or speaker names. Only the currently shown reroll is in the DOM.

### Tipsy (verified 2026-12-07)

- URLs: `https://tipsy.chat/chat/<numeric id>` and `/custom-chat/<numeric id>`.
- Tab title: `Chat With <name | tagline…> | Tipsy Chat NSFW AI Character`.
- Chat container `[data-testid='chat.window.view']`; messages `[data-testid='chat.message.userView']` / `[data-testid='chat.message.characterView']` (stable test ids); text in `[data-chat-entry-content]` (`p`, `em`, `strong`, `br`, `img`, `span.markdown-tts-text`). Action bar buttons sit inside the last message.
- The scroll area (`.overflow-auto`) is *inside* the chat container, so the loader searches up from the first message.

### Afizzy (verified 2026-12-07)

- URLs: `https://afizzy.com/chats/<id>` (e.g. `chat_start_<hex>`). Tab title is just "Afizzy"; the character's name is the visible `header h1`.
- The page renders **two copies** of the chat (mobile `data-testid=mobile-chat-scroll`, desktop `desktop-chat-scroll`); only one is visible. The engine picks the first *visible* root and title element.
- Messages `[data-story-role="USER" | "CHARACTER"]` inside `[data-chat-message-list]`; text in `[data-testid=message-content]` (`p.whitespace-pre-wrap`, `span`). The opening tagline (`data-testid=opening-tagline`) is not a message and is left out.

## 6. Adapter contract

Adapters are JSON data checked against a TypeScript type plus a validation test (no `schema.json` yet). The engine owns all behavior.

```json
{
  "schemaVersion": 1,
  "id": "ooc-ai-character",
  "platform": "OOC.ai",
  "filePrefix": "ooc-ai",
  "match": {
    "hostnames": ["ooc.ai"],
    "pathPattern": "^/character/[0-9a-f]{24}/chat/[0-9a-f]{24}/?$"
  },
  "title": { "from": "documentTitle", "pattern": "^(.+?) - OOC$" },
  "selectors": {
    "conversationRoot": "[data-scroll-restoration-id] .px-3",
    "message": "[data-sender]",
    "userRole": "[data-sender='user']",
    "assistantRole": "[data-sender='assistant']",
    "content": ".wrtn-markdown",
    "exclude": [".wrtn-codeblock-header", "button"]
  },
  "labels": { "user": "You", "assistant": { "from": "title" } }
}
```

The story adapter differs in: `pathPattern` `^/story/[0-9a-f]{24}/episode/[0-9a-f]{24}/?$`, `message` `:scope > div`, `userRole` `.border-b.border-t.py-5`, `assistantRole` `:has(> .min-h-5.py-8)`, and `labels.assistant` `"Narrator"`.

Title and labels: `title.from` is `documentTitle` or `selector` (first visible match's text). `title.pattern` and `labels.assistant.pattern` are optional regexes whose first capture group is used; no match means no title (generic file name) or the fallback label.

Rules:
- HTTPS plus an exact hostname match plus a path regex; the extractor checks the URL again. Unmatched → no extraction.
- `message` is queried within the root; role selectors are tested on each message element (`matches`). `content` may match several elements per message (bubbles); they are joined with blank lines.
- A message matching neither role becomes `unknown`, with a warning. No conversation root, or zero messages → error, no file.
- Exclusions apply to cloned content only. Hidden (`display:none`) messages are skipped.
- Never read forms, inputs, storage, cookies or anything outside the root (except `document.title`).
- Tests validate every bundled adapter: known keys only, unique ids, selectors parse, regex compiles.
- Fixtures are synthetic HTML written to mirror §5's structure; never real chats.

## 7. Normalized data model

```ts
type Role = 'user' | 'assistant' | 'unknown';
type Message = { role: Role; speaker: string; markdown: string };
type Conversation = {
  platform: string;          // "OOC.ai"
  adapterId: string;
  title?: string;
  exportedAt: string;        // ISO 8601
  scope: 'whole-chat' | 'loaded-messages';
  messages: Message[];
  warnings: string[];
};
```

- **Merging:** back-to-back assistant messages, and bubbles within one message, become one section, with parts separated by blank lines. User messages are never merged.
- **Scope:** `whole-chat` only if Load whole chat finished by reaching the start (not stopped or timed out) on this page; otherwise `loaded-messages`.
- Never invent timestamps or names. No source URL in the file.

## 8. Markdown format

```markdown
# Wren

- Platform: OOC.ai (character chat)
- Exported: 2026-12-07T23:00:00Z
- Scope: Whole chat
- Messages: 412

## Wren

*She looks up from the book.*

"You came back."

## You

I sit down across from her.
```

- Speaker labels: user "You"; AI is the character's name (from the title) in character chats and "Narrator" in story chats. If there is no title, the AI label is "Character".
- `loaded-messages` scope line: "Scope: Loaded messages only (may be incomplete — use Load whole chat)".
- Our own allowlist converter (no library): paragraphs, line breaks, `em`/`strong`, lists, blockquotes, `hr`, inline code, code blocks (fences longer than any backtick run inside), `https:` links, and images as `![alt](https-url)`. Images with non-https sources become their alt text. The extension never fetches images.
- Everything else becomes plain text. Scripts, styles, buttons and raw HTML are dropped. Markdown-special characters in plain text are escaped so the content renders literally; `*` from actual `em` tags is kept.
- Filename: `ooc-ai-<title-slug>-<YYYY-MM-DD>.md`. The slug is the title NFKC-normalized (so `𝑾𝒊𝒕𝒉` becomes `With`), lowercased, ASCII letters/digits/hyphens, at most 60 characters; `ooc-ai-chat-<date>.md` without a title. UTF-8.

## 9. Privacy and security

- No network requests by the extension, no persistent storage, no logging of chat text.
- The page is read only after the user clicks Export; only the scroll position changes, and only after the user clicks Load whole chat.
- Before injecting, re-check tab id and URL; abort if the tab navigated.
- Chat content is untrusted data: never executed, never rendered as HTML in the popup.

## 10. Repository layout

```text
story-exporter/
  public/manifest.json
  src/
    popup/      # popup.html, popup.ts, popup.css
    engine/     # adapter matching, extractor, loader, normalize/merge
    markdown/   # allowlist HTML→Markdown, filename
    adapters/   # ooc-ai-story.json, ooc-ai-character.json, index.ts, types.ts
  tests/
    fixtures/   # synthetic HTML mirroring §5
    *.test.ts
  docs/SPEC.md
  README.md
  LICENSE       # MIT
  package.json
```

Scripts: `npm run dev`, `npm run build` (→ `dist/`), `npm test`, `npm run typecheck`, `npm run lint`. Commit the lockfile. Never commit real chats or secrets.

## 11. MVP milestones

1. **Scaffold:** Vite + TS MV3 build, popup shows the matched adapter; loads unpacked.
2. **Engine + Markdown:** adapter types and validation, extractor, merging, converter, filename; unit tests on synthetic fixtures.
3. **OOC adapters:** story + character JSON; fixture tests; manual check on real pages.
4. **Load whole chat:** loader with progress and Stop; scope line.
5. **Polish:** error states, README.

## 12. Acceptance tests

| Scenario | Expected result |
|---|---|
| Character chat fixture, 10 messages, multi-bubble AI turns | Correct order and roles; bubbles joined into one section per turn |
| Story fixture with "continue generating" (two AI messages in a row) | One Narrator section |
| Story fixture with reply-suggestion section and code block | Suggestions excluded; code block fenced; no "Copy" text |
| Repeated identical messages | Both kept |
| Image in AI message | `![alt](https://…)`; nothing fetched |
| Malicious fixture (script, `javascript:` link, raw HTML) | No execution; no raw HTML or unsafe link in output |
| Message matching neither role | Kept as unknown with a warning |
| Unsupported URL / missing root / zero messages | Error, no download |
| Title with Unicode math letters | Readable heading; ASCII slug in filename |
| Load whole chat on a long real chat | Reaches the start; message count matches what the page shows; scope "Whole chat" |
| Stop pressed / not run | Scope "Loaded messages only" |
| Tab navigates during export | Abort |
| Network panel during use | No requests from the extension |
| Real story + character chat on OOC.ai | Clean, readable Markdown |

## 13. Later (not MVP)

- Before sharing: review OOC.ai's user terms; PRIVACY.md, RESPONSIBLE_USE.md, CONTRIBUTING.md; `schema.json` and CI; private alpha with 3–5 testers (unpacked ZIP); then a public repo.
- More platforms via reviewed adapters; preview, copy, more formats; Chrome Web Store.
- Note: a similar product exists ("Wilds AI: Universal AI Chat & Story Exporter"); compare before going public.

## 14. Risks and assumptions

- Story-episode role detection depends on Tailwind class names; an OOC.ai redesign will break it. Fixture tests can't catch that; the extension must fail with a clear "layout not recognized" error rather than export a wrong file.
- Scrolling to the start triggers OOC.ai's own paged loading, as manual scrolling does. Load whole chat is user-triggered and waits between steps.
- The popup closes when it loses focus; loading continues in the page, and export needs the popup open again.

## 15. Decisions (grilling, 2026-12-07)

| Topic | Decision |
|---|---|
| Audience | Personal MVP; terms review and tester docs later |
| Name | Story Exporter; repo `story-exporter` |
| Stack | TypeScript, Vite, Vitest + jsdom, plain popup |
| Export click | Download immediately; show count and warnings |
| Adapters | JSON + TS type + validation test; `schema.json` later |
| Markdown | Own allowlist converter |
| Code hosting | Private GitHub repo now, public later |
| Pages | OOC.ai story episodes and character chats (two adapters) |
| Older messages | Separate "Load whole chat" button scrolls to start |
| Split AI turns | One section per turn (bubbles + consecutive AI messages joined) |
| Labels | "You" / character name; "You" / "Narrator" in stories |
| Images | Markdown link to original URL; never fetched |

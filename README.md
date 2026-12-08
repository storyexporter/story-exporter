# Story Exporter

<img src="public/icons/icon-128.png" alt="" width="64" align="right" />

A Chrome extension that saves your story and character role-play chats as files on your computer.

| Site | Which chats | Load whole chat |
|---|---|---|
| OOC.ai | story episodes and character chats | — (scroll up by hand; see below) |
| Tipsy | character chats | ✓ |
| Afizzy | character chats | ✓ |

Nothing leaves your computer: no account, no server, no tracking. The extension only reads the chat page when you click one of its buttons, and the file goes straight to your Downloads folder. See [PRIVACY.md](PRIVACY.md).

*Story Exporter is an independent project, not affiliated with or endorsed by OOC.ai, Tipsy or Afizzy. Use it for your own chats; see [RESPONSIBLE_USE.md](RESPONSIBLE_USE.md).*

The files are Markdown (`.md`): plain text with light formatting such as `*italics*`. You can open them in any text editor, or in apps that display Markdown nicely, such as Obsidian, Typora or VS Code.

---

## Install (no programming needed)

Takes about 3 minutes. You need **Google Chrome** on a computer (Windows or Mac). Other Chromium browsers such as Edge, Brave or Arc work the same way.

### 1. Download

1. Go to the **[Releases page](https://github.com/storyexporter/story-exporter/releases)**. While the project is in private testing, you must be signed in to GitHub with an account that has been invited.
2. Under the newest release, click **`story-exporter-v….zip`** to download it.

### 2. Unzip it into a folder you'll keep

1. Find the downloaded zip, usually in your **Downloads** folder.
2. Unzip it:
   - **Windows:** right-click the zip, choose **Extract All…**, then **Extract**.
   - **Mac:** double-click the zip.
3. You now have a folder called **`story-exporter`**. Move it somewhere permanent, for example your **Documents** folder.

   ⚠️ Chrome loads the extension from this folder every time it starts. If you delete or move the folder later, the extension stops working.

### 3. Add it to Chrome

1. In Chrome, type **`chrome://extensions`** into the address bar and press Enter.
2. In the top-right corner, switch on **Developer mode**.
3. Click **Load unpacked**, which appears at the top left once Developer mode is on.
4. Select the **`story-exporter`** folder: the one that directly contains `manifest.json`, not the zip and not a folder above it. Then click **Select** (Windows) or **Open** (Mac).
5. A **Story Exporter** card appears. Installation is done.

### 4. Pin the button (recommended)

Click the **puzzle-piece icon** to the right of Chrome's address bar, then click the **pin** next to Story Exporter. Its icon, an open book with a download arrow, now stays in your toolbar.

> Chrome may sometimes show a notice about extensions in Developer mode. That's expected for extensions installed this way; choose to keep it.

---

## Use

1. Open a chat on one of the supported sites.
2. Click the **Story Exporter** icon. It tells you which site it recognised and how many messages are loaded.
3. *(Recommended for long chats)* Make sure the whole chat is loaded:
   - **Tipsy, Afizzy:** click **Load whole chat**. It scrolls back to the very first message so older messages load. This can take a minute for long chats. You can close the little window meanwhile; reopen it to see progress, or press **Stop**.
   - **OOC.ai:** scroll up in the chat yourself until you reach the first message. OOC.ai's terms forbid automated access, so the extension doesn't scroll for you there.
4. Click **Export**. A file such as `ooc-ai-wren-2026-12-07.md` is saved to your Downloads folder.

The top of the file says **Scope: Whole chat** if Load whole chat reached the beginning. Otherwise, including on OOC.ai, it says the export may be incomplete, as a reminder to check that you scrolled all the way up.

### What's in the file

- A heading for each turn: **You**, and the character's name (or **Narrator** for OOC.ai stories). An AI reply that was split into several bubbles, or continued with "Continue generating", becomes one section.
- Italics, bold, lists, quotes and status boxes are kept. Pictures are kept as links to where the site stores them; the extension doesn't download them.
- Buttons, reply suggestions and anything else that isn't chat text are left out.

### If something goes wrong

| You see | What to do |
|---|---|
| "This page isn't supported yet" | Open the chat itself, not the character's profile or the home page. |
| "Couldn't find the chat on this page" | Wait for the chat to finish loading, then try again. |
| "The page changed" | You moved to another chat. Close and reopen the Story Exporter window. |
| "Couldn't tell your messages from the AI's" | The site has changed its layout and the extension needs an update. Please report it (below). |
| Nothing downloads | Check whether Chrome blocked the download, shown in the address bar or the downloads icon. |
| The icon is gone after a restart | The `story-exporter` folder was moved or deleted. Put it back, or load it again (step 3). |

**Report a problem:** open an [issue](https://github.com/storyexporter/story-exporter/issues) and describe what went wrong, which site it was, and the message count you expected. Please **don't paste private chat text**.

### Update to a new version

1. Download the new zip from the [Releases page](https://github.com/storyexporter/story-exporter/releases) and unzip it.
2. Replace the contents of your existing `story-exporter` folder with the new files.
3. Go to `chrome://extensions` and click the **reload** icon (↻) on the Story Exporter card.

### Uninstall

Go to `chrome://extensions`, click **Remove** on the Story Exporter card, then delete the `story-exporter` folder.

---

## Agent Instructions

*For AI coding agents such as Claude Code, asked to install this extension for a user. Users: you can paste this to your agent: "Install the Story Exporter Chrome extension by following the Agent Instructions in https://github.com/storyexporter/story-exporter".*

**What you can and can't do.** You can download and unpack the release. **The user must do the Chrome steps themselves:**
- Switching on Developer mode is a browser security setting; don't change it for them.
- Don't install the extension through policies, the registry, command-line flags or by editing Chrome's profile files.

**Steps:**

1. **Check access.** While the project is in private testing the repo is private; once public, this always succeeds.
   ```sh
   gh auth status && gh release list --repo storyexporter/story-exporter --limit 1
   ```
   If this fails with "not found", the user's GitHub account has no access. Ask them to accept their invitation at https://github.com/storyexporter/story-exporter/invitations, or ask the owner to invite them. If `gh` isn't installed or signed in, ask the user to download the zip by hand (see "Install" above) and skip to step 3.

2. **Download the latest release zip** to a temporary folder:
   ```sh
   TMP=$(mktemp -d)
   TAG=$(gh release list --repo storyexporter/story-exporter --limit 1 --json tagName -q '.[0].tagName')
   gh release download "$TAG" --repo storyexporter/story-exporter --pattern 'story-exporter-*.zip' --dir "$TMP"
   echo "Downloaded $TAG"
   ```
   Releases are marked pre-release, so always pass the tag. Without it, `gh release download` looks for a "latest" full release and fails with "release not found".

3. **Unpack it to a permanent folder.** Use `~/story-exporter-extension` unless the user prefers another place. If the folder already exists from an earlier install, replace its contents; this is how updates work.
   ```sh
   DEST="$HOME/story-exporter-extension"
   rm -rf "$DEST" && mkdir -p "$DEST"
   unzip -q "$TMP"/story-exporter-*.zip -d "$TMP/x"
   cp -R "$TMP/x/story-exporter/." "$DEST/"
   test -f "$DEST/manifest.json" && echo "Ready: $DEST"
   ```
   On Windows without a Unix shell, use PowerShell:
   ```powershell
   $dest = "$HOME\story-exporter-extension"
   Expand-Archive <zip> -DestinationPath $env:TEMP\se -Force
   Remove-Item $dest -Recurse -Force -ErrorAction SilentlyContinue
   Copy-Item $env:TEMP\se\story-exporter $dest -Recurse
   ```

4. **Hand over to the user** with these exact steps, giving the real folder path:
   1. Open `chrome://extensions` in Chrome.
   2. Switch on **Developer mode** (top right).
   3. Click **Load unpacked** and select the folder `<DEST>`. For an update, click the reload icon ↻ on the Story Exporter card instead.
   4. Optional: pin it from the puzzle-piece menu.

5. **Tell them how to use it:** open a chat on OOC.ai, Tipsy or Afizzy, click the icon, optionally **Load whole chat**, then **Export**.

To **build from source** instead (Node 20+): `git clone`, then `npm ci && npm run build`, and use the `dist/` folder as `<DEST>`.

---

## Develop

```sh
npm ci
npm run build     # outputs the extension to dist/
npm run dev       # rebuild dist/ on every change
npm test          # Vitest + jsdom, synthetic fixtures in tests/fixtures
npm run typecheck
npm run icons     # re-render public/icons/ from assets/icon*.svg
```

- `src/adapters/`: one JSON file per supported page type (data only), plus validation. Adding a site usually means adding an adapter and a fixture.
- `src/engine/`: `extract.ts` and `loader.ts` are injected into the page and must stay self-contained, with no imports or outer variables at run time. `tests/injected.test.ts` checks this.
- `src/markdown/`: the allowlist HTML→Markdown converter, the file layout and the file name.
- `docs/SPEC.md`: the MVP spec, verified page structures per site, and decisions. `docs/RELEASE_PLAN.md`: the road to the Chrome Web Store.
- Contributing and adding a site: [CONTRIBUTING.md](CONTRIBUTING.md).

**Releasing:** bump `version` in `public/manifest.json` and `package.json`, commit, then push a tag such as `v0.2.0`. The Release workflow tests, builds and zips the extension and publishes the GitHub release. Tags with a hyphen, such as `v0.2.0-rc1`, become pre-releases.

### Known limits

- OOC.ai story pages tell your messages from the AI's only by styling class names. A redesign will break that adapter; export then stops with an error rather than guessing.
- Only the reroll shown on screen is exported.
- File names and contents may be private, and your OS may sync your Downloads folder.

Never commit real chats; fixtures are synthetic.

## License

MIT

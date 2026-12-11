---
name: verify-story-exporter
description: Drive the real Story Exporter Chrome extension (built dist/ or an unzipped GitHub release) in a throwaway headless Chrome. Click its toolbar popup, Load whole chat, Export, and capture the downloaded Markdown, popup state and screenshots as proof. Chat pages are the synthetic tests/fixtures served at the real OOC.ai/Tipsy/Afizzy URLs. Use it to prove a popup or export change works end to end, to compare a release build with local, or to replay a bug report's saved page.
---

# Verify Story Exporter

Story Exporter is a Manifest V3 Chrome extension with no server. A user opens a chat page, clicks the toolbar icon and uses the popup (`src/popup/`). The harness reproduces exactly that in Google Chrome:

- `Extensions.loadUnpacked` installs the extension into a fresh temp profile. Branded Chrome ignores `--load-extension`, so this goes through the DevTools protocol.
- The chat tab navigates to the real site URL. The harness intercepts every request: it answers the chat URL with a fixture and blocks everything else. **No real site is ever contacted.** This rule is mandatory: OOC.ai's terms forbid automated access, so never point this harness, or any other automation, at the live sites.
- `Extensions.triggerAction` clicks the toolbar icon. This grants `activeTab` just as a real click does, so the popup runs its real code path.
- Buttons are clicked inside the popup page, and the file is caught through Chrome's download events.

Everything lives in one dependency-free script: `.claude/skills/verify-story-exporter/scripts/drive.mjs` (Node 20+, Chrome 140+ for `Extensions.*`; proven on Chrome 158, Node 24).

## Launch

The script starts and stops its own Chrome for each `run`. There is no long-lived instance.

1. Build the extension: `npm ci` (once) and `npm run build`, which writes `dist/`.
2. Optional, to test what users download: unzip the release into a scratch folder.
   ```sh
   S=<your scratch dir>; mkdir -p "$S/rel" && curl -fsSL -o "$S/rel/se.zip" https://github.com/storyexporter/story-exporter/releases/latest/download/story-exporter.zip && unzip -q -o "$S/rel/se.zip" -d "$S/rel"
   ```
   Then pass `--ext "$S/rel/story-exporter"`.
3. Each `run` creates `$TMPDIR/story-exporter-verify-XXXX` (the profile), launches `google-chrome --headless --remote-debugging-pipe --enable-unsafe-extension-debugging`, and prints `popup opened: {...}` once the popup has finished its first check. That line means the instance is ready.

Set `CHROME=/path/to/chrome` if Chrome is not at `/usr/bin/google-chrome(-stable)` or the macOS default.

## Doctor

Run this first, and again whenever anything looks off. It only reads; its one write is a throwaway build in a temp dir, which it deletes.

```sh
node .claude/skills/verify-story-exporter/scripts/drive.mjs doctor            # checks dist/
node .claude/skills/verify-story-exporter/scripts/drive.mjs doctor --ext <dir> # checks another build
```

It prints JSON and exits non-zero on a problem. Here is what each field checks:
- `chrome` / `chromeVersion`: Chrome was found and starts headless.
- `extensionId`: the build actually loads as an extension, so the manifest is valid.
- `distMatchesSource` (only for `dist/`): a fresh `vite build` of the current source is byte-identical to `dist/`. If it is false, run `npm run build`; otherwise you would be proving a stale build.
- `manifestVersion` / `packageVersion`: which version you are driving.
- `leftoverProfiles`: temp profiles from crashed runs. Delete only those paths (see Cleanup).

## Drive

```sh
node .claude/skills/verify-story-exporter/scripts/drive.mjs pages   # list page names and URLs
node .claude/skills/verify-story-exporter/scripts/drive.mjs run --page <name> [--ext <dir>] [--out <dir>] --step <step> ...
```

| Page | URL served | Fixture | Expect |
|---|---|---|---|
| `ooc-character` | `https://ooc.ai/character/<24hex>/chat/<24hex>` | `character.html`, title `Wren - OOC` | 5 messages, no Load button, hint shown |
| `ooc-story` | `https://ooc.ai/story/<24hex>/episode/<24hex>` | `story.html` | 4 messages → 3 sections |
| `tipsy` | `https://tipsy.chat/chat/1000000000000000001` | `tipsy.html` | 3 messages, Load button |
| `afizzy` | `https://afizzy.com/chats/chat_start_…` | `afizzy.html` | 3 messages, Load button |
| `ooc-home` | `https://ooc.ai/` | stub | "This page isn't supported yet…" |
| `tipsy-empty` | `https://tipsy.chat/chat/1000000000000000009` | stub with no chat | 0 messages; errors |
| `custom` | `--url <https url>` | `--file <html>` (`--title` for fragments) | replays a saved or sanitized page |

The steps run in order after the popup opens. The handles are the popup's element ids from `src/popup/popup.html`:

| Step | Does |
|---|---|
| `click:load` / `click:stop` / `click:export` | Clicks that popup button, waiting up to 5 s for it to be visible and enabled (Stop appears only after Load starts) |
| `wait:<id>:<text>` | Waits for `#<id>` text to contain `<text>` (`count` 90 s, others 30 s). Useful ids: `site`, `count`, `status` |
| `wait-done` | Waits until nothing is loading or exporting. Use it when the outcome may be success or error, as in a replay |
| `download` | Waits for the export to finish downloading and copies the file into the out dir |
| `reopen` | Closes the popup and clicks the toolbar icon again (the same tab, so loader state persists) |
| `state:<name>` | Writes the popup's visible state to `<out>/<name>.json`: site, count, hint/load/stop visibility, export disabled, status, error flag, warnings |
| `shot:<name>` | `<out>/<name>-popup.png` and `<out>/<name>-page.png` |

Canonical full journey:

```sh
node .claude/skills/verify-story-exporter/scripts/drive.mjs run --page tipsy \
  --step state:opened --step click:load --step "wait:count:whole chat" \
  --step reopen --step state:reopened \
  --step click:export --step wait:status:Exported --step download \
  --step shot:exported --step state:exported
```

The exit code is 0 only when every step passed. The first failing step prints `FAILED: <reason>`, and the run then still cleans up and writes its evidence.

## Evidence

Each run writes to `--out`, which defaults to `.verify-artifacts/<page>-<timestamp>/` in the repo (gitignored). Prefer your session scratchpad for throwaway checks. The folder holds:

- `run.log`: the Chrome version, the extension path, version and id, the URL served, every step with its result, and the count of blocked outside requests.
- The exported `.md` file under the name the extension chose, which proves the download side effect.
- `*.json` popup states and `*-popup.png` / `*-page.png` screenshots.

Proof standards:
- Drive the popup through `triggerAction` and its buttons. Never call `extractConversation` or `normalize` directly; the Vitest suite already covers those.
- Capture state before **and** after the action (for example `state:opened` and `state:exported`), not only the final screen.
- For an export, the proof is the downloaded file's contents (headings, `Scope:` line, message count) plus the popup status. A status line alone proves nothing.
- The fixtures are a stand-in for the live sites. A pass proves the extension against the *recorded* page structure, not that a site has not changed its layout since. To check a live site, the user must test it by hand in their own Chrome. A sanitized copy of a real page, replayed with `--page custom`, is the closest the harness gets.

## Cleanup

`run` and `doctor` tear down everything they create: they close the Chrome they spawned (Browser.close, then SIGKILL to the process group the script created, which covers Chrome's helper processes), delete the temp profile (retrying until helpers stop writing to it) and the `.downloads` staging folder, and keep the out dir. Ctrl-C does the same.

After a crash, `doctor` lists `leftoverProfiles`. Remove exactly those paths with `rm -rf <path>`. If a Chrome from a crashed run is still alive, find it with `ps -eo pid,args | grep '[s]tory-exporter-verify-.*--headless'` and kill that PID only. A plain `pgrep -f` also matches your own shell. Never `pkill chrome`: the user's own browser is running.

Never delete `.verify-artifacts/` or an `--out` dir as part of cleanup. That is the proof.

## Feature map

See `features/README.md`. Run the recipe for every entry point a feature lists, not just the easiest one.

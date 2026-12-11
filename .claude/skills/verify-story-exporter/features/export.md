# Export

Export reads the loaded messages, turns them into Markdown in the popup, and downloads a `.md` file named `<prefix>-<title-slug>-<YYYY-MM-DD>.md`. The popup reports `Exported N sections from M messages.` and lists warnings, such as when only the loaded messages were exported. Pages it can't read produce an error and no file.

## Sub-features

- `export-tipsy`: `tipsy-lantern-keeper-cozy-mystery-anypov-<date>.md`, 3 sections; speakers Lantern Keeper / You / Lantern Keeper; the image is kept as a link.
- `export-afizzy`: `afizzy-juniper-<date>.md`, 3 sections; speakers Juniper / You / Juniper.
- `export-ooc-character`: `ooc-ai-wren-<date>.md`, 5 sections from 5 messages.
- `export-ooc-story`: `ooc-ai-the-clockwork-window-of-time-<date>.md`, 3 sections from 4 messages (consecutive Narrator bubbles merged); the heading keeps the Unicode title.
- `export-scope`: the file's `Scope:` line and the popup warning depend on whether Load whole chat reached the start.
- `export-no-chat`: a page with no chat shows an error and downloads nothing.

## How to get to it (user POV)

- In the popup, click **Export**. The file lands in Downloads.

## Driving it with drive.mjs

Preconditions:

- The baseline from the README holds.

- **Per site.** For each page in `tipsy`, `afizzy`, `ooc-character`, `ooc-story`, run `drive run --page <page> --step state:before --step click:export --step wait:status:Exported --step download --step state:exported`. `run.log` names the downloaded file, and the out dir holds it.
- **Check the file.** Open the `.md`. It starts with `# <title>`, then lists `- Platform:`, `- Exported:`, `- Scope:` and `- Messages:`, then one `## <speaker>` per section. It contains no button text (`Regenerate`, `Retry`, `Reroll`, `Edit`).
- **Partial scope.** Exporting without Load gives `Scope: Loaded messages only (may be incomplete — …)`, and `exported.json` has one warning starting `Only the messages loaded on the page were exported.` On OOC.ai the hint says to scroll up; on Tipsy and Afizzy it says to use Load whole chat.
- **Whole scope.** On `tipsy` or `afizzy`, run `--step click:load --step "wait:count:whole chat"` before exporting. The file then says `Scope: Whole chat` and the popup has no warnings.
- **No chat.** Run `drive run --page tipsy-empty --step click:export --step wait:status:find --step state:err`. The status is `Couldn't find the chat on this page. Wait for it to load, or the site layout may have changed.`, and `run.log` has no `downloaded:` line.
- **Proof.** The downloaded `.md`, `before.json`/`exported.json`, and `shot:exported` for the popup.

## Gotchas

- The date in the file name is the local date, while the `Exported:` line is UTC. Near midnight the two can differ.
- Story fixtures merge consecutive AI bubbles, so the section count is lower than the message count. That is expected.
- The images in the fixtures point at `*.example.test` and are blocked, which `run.log` reports. The Markdown keeps the links, which is correct.
- "The page changed. Reopen Story Exporter." needs the tab to navigate between popup open and export. The harness has no step for that yet, so report it as not covered; do not count it as verified.
- "Couldn't tell your messages from the AI's" needs a fixture whose messages match no role selector. None ships yet; replay one with `--page custom`.

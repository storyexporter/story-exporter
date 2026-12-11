# Load whole chat

On Tipsy and Afizzy, Load whole chat scrolls the chat back to its first message so older messages load. The count shows progress, a Stop button replaces Load while it runs, and loading carries on if the popup is closed. Reopening the popup shows the result. Once the start is reached, the count reads `— whole chat` and the export says `Scope: Whole chat`.

## Sub-features

- `load-run`: clicking Load runs the scroller until three tries in a row add no messages, then the count reads `N messages loaded — whole chat` and Load is disabled.
- `load-persist`: closing and reopening the popup keeps the finished (or running) state.
- `load-stop`: Stop ends loading early, and the status says `Loading stopped. The export may be incomplete.`
- `load-no-chat`: on a page with no chat, Load reports `Couldn't find the chat on this page.`
- `load-off-ooc`: on OOC.ai, Load is not offered.

## How to get to it (user POV)

- In the popup, click **Load whole chat**. Optionally close the popup and click the toolbar icon again to see progress.

## Driving it with drive.mjs

Preconditions:

- The baseline from the README holds.

- **Run to start.** Run `drive run --page tipsy --step state:before --step click:load --step "wait:count:whole chat" --step state:loaded`. `loaded.json` has `count` `3 messages loaded — whole chat` and `loadDisabled: true`. This takes about 5 s: three idle tries of 1.5 s.
- **Persist across reopen.** Add `--step reopen --step state:reopened` after the wait. `reopened.json` still shows `— whole chat` and `loadDisabled: true`.
- **Feeds the export.** Continue with `--step click:export --step wait:status:Exported --step download`. The downloaded file contains `- Scope: Whole chat`, and the popup shows no warnings.
- **No chat on the page.** Run `drive run --page tipsy-empty --step click:load --step wait:status:find --step state:err`. `err.json` has `status` `Couldn't find the chat on this page.` and `statusIsError: true`.
- **OOC.ai.** Run `drive run --page ooc-character --step state:opened`. The result is `loadShown: false` and `hintShown: true`. `click:load` fails because the button is hidden, which is the correct behavior.
- **Proof.** `before.json`, `loaded.json`, `reopened.json`, the `.md` with `Scope: Whole chat`, and `run.log`.

## Gotchas

- The fixtures are short and static, so loading finishes within ~5 s. That still leaves time for Stop. Run `drive run --page afizzy --step click:load --step click:stop --step wait:status:stopped --step state:stopped`; `stopped.json` has `status` `Loading stopped. The export may be incomplete.` and `count` without `whole chat`. If the scroller finished first, `click:stop` fails because the button is hidden. Record that as inconclusive and do not count it as a pass.
- Never call the injected `runLoader` directly. The state lives in the extension's isolated world on the page, and only the popup path exercises it.
- The 10-minute timeout (`Loading took over 10 minutes`) cannot be reached with fixtures. Leave it to the unit tests.

# Story Exporter verification map

This directory is the maintained source for verifying Story Exporter's user-facing behavior. Read this index before driving the extension, then use the matching feature file as the recipe. In every file, `drive` stands for `node .claude/skills/verify-story-exporter/scripts/drive.mjs`.

## Baseline preconditions

- `npm run build` is done and `drive doctor` reports `"ok": true` with `distMatchesSource: true`. To verify another build, run `drive doctor --ext <dir>` for that build.
- Google Chrome 140+ is installed (Chrome 158 is proven). Set `CHROME` if it is not at the default path.
- Every run uses its own fresh temp profile, so runs can go in parallel and never touch the user's Chrome.
- Chat pages come only from `tests/fixtures` or a `--page custom` file. Never drive the live OOC.ai, Tipsy or Afizzy sites.

## Driving conventions

- Start each recipe from a fresh `drive run`. State only carries over within one run, through `reopen`.
- Address popup elements by their ids from `src/popup/popup.html`: `site`, `count`, `hint`, `load`, `stop`, `export`, `status`, `warnings`.
- Treat the commands as literal. Quote any step that contains spaces, for example `"wait:count:whole chat"`.
- File names end in the local date of the run. Match the prefix and slug, not the date.

## Proof and skip reporting

- Capture `state:<before>` and `state:<after>` around the action under test.
- An export proof is the downloaded `.md` in the out dir plus `state:` JSON showing the status line and warnings.
- UI proof adds `shot:<name>`. The popup screenshot shows the app name and site line.
- Each run's `run.log` records the extension path, version and id, which tie the evidence to one build.
- If a path cannot be driven, report the attempted command and the unmet precondition. Do not report it as verified through some other path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph that describes the behavior the user sees. It then has exactly four H2 sections, in this order:

1. `Sub-features`
2. `How to get to it (user POV)`
3. `Driving it with drive.mjs`
4. `Gotchas`

## Features

- [Open the popup](./open-popup.md): site recognition, message count and unsupported pages.
- [Load whole chat](./load-whole-chat.md): auto-scroll to the first message, Stop, and progress after the popup is reopened.
- [Export](./export.md): Markdown download per site, the scope line, warnings and error paths.
- [Release build](./release-build.md): the same journeys against the zip users download from GitHub, and replays of a reported page.

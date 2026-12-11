# Release build

Users install the `story-exporter.zip` from the latest GitHub release, not `dist/`. This feature proves that the published zip loads and behaves like the local build, and replays a page from a bug report against either build.

## Sub-features

- `release-identical`: the release zip's `story-exporter/` folder is byte-identical to a fresh build of the tagged commit.
- `release-loads`: the release folder loads in Chrome, and the popup journeys pass with `--ext`.
- `release-replay`: a page from a bug report (sanitized, with no private chat text) is replayed at its real URL with `--page custom`.

## How to get to it (user POV)

- Click the README's **Download Story Exporter** link, unzip it, then in `chrome://extensions` click **Load unpacked** and choose the inner `story-exporter` folder.

## Driving it with drive.mjs

Preconditions:

- A scratch dir `$S`, network access to github.com, and `gh` authenticated if you want the tag name.

- **Download.** Run `mkdir -p "$S/rel" && curl -fsSL -o "$S/rel/se.zip" https://github.com/storyexporter/story-exporter/releases/latest/download/story-exporter.zip && unzip -q -o "$S/rel/se.zip" -d "$S/rel"`. `$S/rel/story-exporter/manifest.json` exists.
- **Compare.** Run `gh release view --json tagName`, check out that tag in a worktree (`git worktree add --detach "$S/tag" <tag>`), then run `npm ci && npm run build` there and `diff -r "$S/tag/dist" "$S/rel/story-exporter"`. There is no output. Remove the worktree afterwards with `git worktree remove --force "$S/tag"`.
- **Doctor.** Run `drive doctor --ext "$S/rel/story-exporter"`. `ok: true`, and `extensionId` is present.
- **Journey.** Run `drive run --page afizzy --ext "$S/rel/story-exporter" --step click:load --step "wait:count:whole chat" --step click:export --step wait:status:Exported --step download`. `run.log` shows the release path and version, and a `.md` file downloads.
- **Replay a report.** Save the reporter's page HTML (sanitized) to a file, then run `drive run --page custom --url "<their chat URL>" --file <file> --ext <build> --step state:opened --step click:export --step wait-done --step state:after`. Compare the `after.json` from the release build with the one from `dist/`.
- **Proof.** The empty `diff`, the doctor JSON, `run.log` with the release path, and the downloaded file.

## Gotchas

- The zip contains a top-level `story-exporter/` folder. Load *that* folder; the folder above it has no `manifest.json`. This is the most common user install mistake.
- A replayed page may succeed or fail. `wait-done` waits for either outcome without assuming which one; read `after.json` for the real result.
- Never put real chat text in the repo or in shared evidence. Replays of user pages stay in the scratchpad.
- A pass here proves the build works against recorded page structure. A report of "broken on the live site" with identical builds points to a site layout change, which only the user can confirm by hand in their own Chrome.

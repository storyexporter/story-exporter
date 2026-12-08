# Release plan: public GitHub → Chrome Web Store

**Status:** M1 done 2026-12-07: public at github.com/storyexporter/story-exporter, v0.2.0 released with 3 sites (OOC.ai, Tipsy, Afizzy). Next: M2. Zeta (zeta-ai.io) was dropped for now: its chat is in a cross-origin frame (frame.pingpong.ai) that needs an extra host permission.

Two milestones, in order: **M1 public GitHub release** (v0.2.0), then **M2 Chrome Web Store** listing (v1.0.0). M2 reuses most of M1's work (privacy policy, disclaimers, clean repo).

---

## 0. What we found (facts to plan around)

### Site terms (read 2026-12-07; not legal advice)

| Site | Who owns your chats | What could conflict | Gaps |
|---|---|---|---|
| **OOC.ai** ([Terms](https://ooc.ai/policy/service), updated 2026-10-14) | "you own all rights in and to your User Content", and "Your Prompts and any resulting Outputs constitute User Content". | §e(xii) bans "robots, spiders, scrapers or any other automated means to access the Services for any purpose". §e(i) bans copying "content … found in or on the Services". Export of your *own* content is the defensible part; **Load whole chat** (automatic scrolling) is the riskiest feature. | — |
| **Afizzy** ([Terms](https://afizzy.com/terms), updated 2026-06-24, operator SophosAI) | "You retain ownership of any original content you create". AI outputs: "may not be eligible for copyright protection". | §6.A allows downloading "Our Materials for your individual use". §6.F bans copying or distributing "our Service" without permission. No scraping clause. | Privacy policy not read. |
| **Tipsy** | Unknown | Unknown | **Terms not found:** no link on the site or in its menus. A third-party review says they were updated 2026-08-07. We need the in-app terms. |

None of the three offers its own chat export, which is the reason for this tool, and also why operators may care.

### Chrome Web Store (developer docs, checked 2026-12-07)

- **Account:** one-time **$5** registration fee (now paid up front), plus a trader / non-trader declaration (EU). Some countries can't register.
- **Listing:** 128px icon (done), **1–5 screenshots at 1280×800** (or 640×400), **small promo tile 440×280**, plain-text summary, description. Keyword stuffing can get an item removed.
- **Privacy:**
  - We need a public **privacy policy URL**, plus a statement that our data use complies with the "Limited Use" policy.
  - The dashboard asks for a single-purpose statement, a justification for each permission (`activeTab`, `scripting`) and a remote-code declaration (none).
  - Reading browsing content is allowed "to the extent required for a user-facing feature described prominently" in the listing *and* the UI.
- **Our advantages for review:** `activeTab` only (no host permissions), no network requests, no remote code, no stored data.

### Repo hygiene issues found

- Tests contain **real chat IDs** from your accounts (OOC story, OOC character, Tipsy, Afizzy) and real character names from your chats. They need replacing with made-up ones before going public. They're also in **git history**.
- Every commit's author email is your personal Gmail. Once the repo is public, anyone can see it.

---

## Decisions (2026-12-07)

| Question | Decision |
|---|---|
| OOC.ai and its "automated means" clause | Keep OOC.ai, with **Load whole chat turned off** there (`"loadWholeChat": false`); users scroll up by hand. **Done.** |
| Git history | **Fresh history:** one "initial public release" commit, authored with the GitHub noreply address; the private repo and its v0.1.x pre-releases are replaced. |
| Publisher | A **new GitHub organisation** and a **Chrome Web Store group publisher** for the project. |
| Tipsy (terms not found) | **Keep Tipsy** in the public release without a terms review. |

## M1: Public GitHub release (v0.2.0)

**Gate (all must hold):**
- (a) the site-terms decision below is made;
- (b) the tester has installed and exported on at least 2 sites without help;
- (c) the outside-tester bugs are fixed.

| # | Work | Who |
|---|---|---|
| 1 | ~~Decide per-site stance~~ **Done:** OOC.ai without Load whole chat; Tipsy and Afizzy unchanged. | Done |
| 2 | **Done:** **Clean the repo:** ~~replace real IDs and names in tests~~ (done). At publish time, push one fresh commit to the new org's repo, authored with the `noreply` address. | Me (you create the org) |
| 3 | **Done:** **Docs:** add `PRIVACY.md` (what's read, where it goes, Limited Use statement). Add `RESPONSIBLE_USE.md`: your own chats only, not affiliated with OOC.ai / Tipsy / Afizzy, and how a site operator can ask us to remove an adapter. Add `CONTRIBUTING.md` (how to add a site adapter, synthetic fixtures only), `SECURITY.md`, and issue templates ("export looks wrong", "add a site"). Add a "Not affiliated" line to the README. | Me |
| 4 | **Done:** **CI:** a GitHub Action that runs tests, typecheck and build on every PR. A release workflow builds the `story-exporter-vX.zip` on each tag, so releases stop depending on my machine. | Me |
| 5 | **Partly done:** v0.2.0 tested by the owner in Chrome on real long chats (2026-12-07): works. Still open: **Polish from alpha feedback:** at least one real long-chat Load whole chat test per site, Windows and Mac install checks, any wording fixes. | Me + tester |
| 6 | **Done:** **Flip the repo to public**, publish **v0.2.0** as a normal release (not a pre-release), and drop the pre-release workaround from the agent instructions. | You flip the visibility; I do the release |

## M2: Chrome Web Store (v1.0.0)

**Gate:** M1 done; at least 2 weeks public with no breakage reports; site stance settled.

| # | Work | Who |
|---|---|---|
| 7 | **Developer account:** register, pay $5, set the publisher name and support email, and make the trader / non-trader declaration (non-trader if free with no ads). | You |
| 8 | **Privacy policy URL:** serve `PRIVACY.md` via GitHub Pages (e.g. `storyexporter.github.io/story-exporter/privacy`). | Me |
| 9 | **Store assets:** 3–5 screenshots at 1280×800, made from **synthetic, SFW demo chats** (never real ones; these sites skew NSFW, and screenshots are reviewed). A 440×280 promo tile from the icon. A summary of 132 characters or fewer, and a description naming the supported sites factually, with no "official" wording. | Me (you approve) |
| 10 | **Privacy-practices form**, drafted for you to paste: single purpose ("export the chat you are viewing to a Markdown file"); `activeTab` (reads the current tab only after a click); `scripting` (injects the reader and scroller into that tab); no remote code; data handled locally, never transmitted. | Me drafts; you submit |
| 11 | **Package:** a clean zip from CI, version 1.0.0, a store-specific README link, and a check that no test or dev files are included. | Me |
| 12 | **Submit and review:** expect days to a few weeks. Common rejection risks: a vague single purpose, screenshots showing mature content, keyword stuffing, missing privacy URL. | You submit; I fix any rejection |
| 13 | **After launch:** testers switch from unpacked to the store version, which auto-updates. Each release then bumps the version, CI builds the zip, and you upload it. | Both |

---

## Risks

- **A site changes its layout:** that adapter breaks. Already handled by failing with an error, not a wrong file. Each break needs a quick release; on the store that means another review.
- **A site operator objects:** we'd need to remove its adapter in a release. `RESPONSIBLE_USE.md` gives operators a contact route.
- **Store rejection for "scraping":** mitigated by our tiny permissions and a clear, user-triggered single purpose.
- **Your identity:** your GitHub handle, any publisher name, and possibly your email become public. Decide before M1.

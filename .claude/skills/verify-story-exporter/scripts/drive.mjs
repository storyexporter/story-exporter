#!/usr/bin/env node
// Drives the real Story Exporter extension in a throwaway headless Chrome profile.
// Chat pages are served from tests/fixtures at the real site URLs by intercepting requests;
// every other request is blocked, so no real site is ever contacted.
// No dependencies: Chrome DevTools Protocol over --remote-debugging-pipe.
//
//   node drive.mjs doctor [--ext <dir>]
//   node drive.mjs run --page <name> [--ext <dir>] [--out <dir>] [--step <step>]...
//   node drive.mjs run --page custom --url <https url> --file <html> [--title <t>] ...
//     (a full HTML document is served as-is; a fragment is wrapped with <title>)
//   node drive.mjs pages
//
// Steps (run in order after the popup opens):
//   click:<id>            click the popup button with that id (load, stop, export); waits up to 5 s for it
//   wait:<id>:<text>      wait until the popup element's text contains <text> (30 s; #count waits 90 s)
//   wait-done             wait until nothing is loading or exporting (use when the outcome is unknown)
//   download              wait for the export file and copy it to the out dir
//   reopen                close the popup and click the toolbar icon again
//   shot:<name>           screenshot the popup and the page to <out>/<name>-popup.png / -page.png
//   state:<name>          write the popup's visible state to <out>/<name>.json
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const FIX = join(REPO, 'tests/fixtures');

export const PAGES = {
  'ooc-character': {
    url: 'https://ooc.ai/character/0123456789abcdef01234567/chat/89abcdef0123456789abcdef',
    fixture: 'character.html', title: 'Wren - OOC',
  },
  'ooc-story': {
    url: 'https://ooc.ai/story/fedcba9876543210fedcba98/episode/76543210fedcba9876543210',
    fixture: 'story.html', title: 'The Clockwork 𝑾𝒊𝒏𝒅𝒐𝒘 𝒐𝒇 𝑻𝒊𝒎𝒆 - OOC',
  },
  tipsy: {
    url: 'https://tipsy.chat/chat/1000000000000000001',
    fixture: 'tipsy.html', title: 'Chat With Lantern Keeper | Cozy Mystery | ΑΩ AnyPOV | Tipsy Chat NSFW AI Character',
  },
  afizzy: {
    url: 'https://afizzy.com/chats/chat_start_0000aaaa1111bbbb2222cccc3333dddd',
    fixture: 'afizzy.html', title: 'Afizzy',
  },
  'ooc-home': { url: 'https://ooc.ai/', body: '<h1>Home</h1>', title: 'OOC' },
  'tipsy-empty': { url: 'https://tipsy.chat/chat/1000000000000000009', body: '<main>Loading…</main>', title: 'Chat With Nobody | Tipsy' },
};

function args(argv) {
  const o = { _: [], step: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const v = argv[++i];
      if (k === 'step') o.step.push(v);
      else o[k] = v;
    } else o._.push(a);
  }
  return o;
}

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  for (const c of ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']) if (existsSync(c)) return c;
  throw new Error('Google Chrome not found. Set CHROME=/path/to/chrome.');
}

function listFiles(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(join(dir, e.name), base) : [join(dir, e.name).slice(base.length + 1)]);
}

class Cdp {
  constructor(proc) {
    this.proc = proc; this.id = 0; this.pending = new Map(); this.listeners = []; this.buf = '';
    proc.stdio[4].on('data', (d) => {
      this.buf += d.toString('utf8');
      let i;
      while ((i = this.buf.indexOf('\0')) >= 0) {
        const msg = JSON.parse(this.buf.slice(0, i));
        this.buf = this.buf.slice(i + 1);
        if (msg.id && this.pending.has(msg.id)) {
          const { res, rej, method } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          msg.error ? rej(new Error(`${method}: ${msg.error.message}`)) : res(msg.result);
        } else for (const l of [...this.listeners]) l(msg);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    this.proc.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    return new Promise((res, rej) => this.pending.set(id, { res, rej, method }));
  }
  on(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter((l) => l !== fn); }; }
  waitFor(pred, ms, what) {
    return new Promise((res, rej) => {
      const t = setTimeout(() => { off(); rej(new Error(`Timed out after ${ms} ms waiting for ${what}`)); }, ms);
      const off = this.on((m) => { if (pred(m)) { clearTimeout(t); off(); res(m); } });
    });
  }
}

async function launch(profile) {
  const chrome = findChrome();
  const proc = spawn(chrome, [
    '--headless', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
    `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-component-update', '--disable-sync',
    '--window-size=1000,800', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], detached: true });
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d; });
  proc.on('exit', (code) => { if (code) process.stderr.write(`chrome exited ${code}\n${stderr.slice(-2000)}`); });
  const cdp = new Cdp(proc);
  const v = await cdp.send('Browser.getVersion');
  return { proc, cdp, version: v.product };
}

async function evalIn(cdp, sessionId, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) throw new Error(`evaluate failed: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
}

const POPUP_STATE = `(() => {
  const g = (id) => document.getElementById(id);
  const vis = (id) => !!g(id) && !g(id).hidden && !g(id).closest('[hidden]');
  return {
    site: g('site')?.textContent, chatShown: vis('chat'), count: g('count')?.textContent,
    hintShown: vis('hint'), loadShown: vis('load'), loadDisabled: g('load')?.disabled,
    stopShown: vis('stop'), exportDisabled: g('export')?.disabled,
    status: g('status')?.textContent, statusIsError: g('status')?.classList.contains('error'),
    warnings: [...document.querySelectorAll('#warnings li')].map((l) => l.textContent),
  };
})()`;

async function doctor(o) {
  const ext = resolve(o.ext ?? join(REPO, 'dist'));
  const report = { ext, ok: true, problems: [] };
  const bad = (p) => { report.ok = false; report.problems.push(p); };
  try { report.chrome = findChrome(); } catch (e) { bad(e.message); }
  const mf = join(ext, 'manifest.json');
  if (!existsSync(mf)) bad(`${mf} is missing. Run npm run build, or pass --ext <unzipped story-exporter folder>.`);
  else {
    report.manifestVersion = JSON.parse(readFileSync(mf, 'utf8')).version;
    report.packageVersion = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8')).version;
    if (ext === join(REPO, 'dist')) {
      // Build the current source into a temp dir and compare file contents with dist/.
      const tmpOut = mkdtempSync(join(tmpdir(), 'story-exporter-verify-build-'));
      try {
        const r = spawnSync(join(REPO, 'node_modules/.bin/vite'), ['build', '--outDir', tmpOut, '--logLevel', 'error'], { cwd: REPO, encoding: 'utf8' });
        if (r.status !== 0) bad(`vite build failed: ${r.stderr || r.error}`);
        else {
          const a = listFiles(tmpOut), d = listFiles(ext);
          const diff = [...new Set([...a, ...d])].filter((f) => !a.includes(f) || !d.includes(f) ||
            !readFileSync(join(tmpOut, f)).equals(readFileSync(join(ext, f))));
          report.distMatchesSource = diff.length === 0;
          if (diff.length) bad(`dist/ differs from a fresh build of the source (${diff.join(', ')}). Run npm run build.`);
        }
      } finally { rmSync(tmpOut, { recursive: true, force: true }); }
    }
  }
  for (const f of new Set(Object.values(PAGES).map((p) => p.fixture).filter(Boolean)))
    if (!existsSync(join(FIX, f))) bad(`fixture ${f} missing`);
  const leftovers = readdirSync(tmpdir()).filter((n) => n.startsWith('story-exporter-verify-'));
  if (leftovers.length) report.leftoverProfiles = leftovers.map((n) => join(tmpdir(), n));
  if (report.chrome && report.ok) {
    const profile = mkdtempSync(join(tmpdir(), 'story-exporter-verify-'));
    let b;
    try {
      b = await launch(profile);
      report.chromeVersion = b.version;
      const { id } = await b.cdp.send('Extensions.loadUnpacked', { path: ext });
      report.extensionId = id;
    } catch (e) { bad(`Chrome/extension load failed: ${e.message}`); }
    finally { await close(b, profile); }
  }
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.ok ? 0 : 1;
}

async function close(b, profile) {
  if (b) {
    try { await Promise.race([b.cdp.send('Browser.close'), new Promise((r) => setTimeout(r, 3000))]); } catch {}
    if (b.proc.exitCode === null) b.proc.kill('SIGKILL');
    await new Promise((r) => (b.proc.exitCode !== null ? r() : b.proc.once('exit', r)));
    // Chrome's helper processes share the process group we created; make sure none outlive the run.
    try { process.kill(-b.proc.pid, 'SIGKILL'); } catch {}
  }
  // Exiting helpers can recreate files in the profile; delete until it stays gone.
  for (let i = 0; i < 20; i++) {
    rmSync(profile, { recursive: true, force: true });
    await new Promise((r) => setTimeout(r, 250));
    if (!existsSync(profile)) break;
  }
}

async function run(o) {
  const page = o.page === 'custom'
    ? { url: o.url, file: o.file && resolve(o.file), title: o.title ?? '' }
    : PAGES[o.page];
  if (o.page === 'custom' && (!page.url || !page.file)) throw new Error('--page custom needs --url <https url> and --file <html file>');
  if (!page) throw new Error(`--page must be one of: ${Object.keys(PAGES).join(', ')}`);
  const ext = resolve(o.ext ?? join(REPO, 'dist'));
  const runId = new Date().toISOString().replace(/[:.]/g, '-');
  const out = resolve(o.out ?? join(REPO, '.verify-artifacts', `${o.page}-${runId}`));
  mkdirSync(out, { recursive: true });
  const dl = join(out, '.downloads');
  mkdirSync(dl, { recursive: true });
  const log = [];
  const note = (s) => { log.push(s); console.log(s); };

  const profile = mkdtempSync(join(tmpdir(), 'story-exporter-verify-'));
  const cleanup = () => { try { rmSync(profile, { recursive: true, force: true }); } catch {} };
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => {
    try { process.kill(-b.proc.pid, 'SIGKILL'); } catch {}
    cleanup(); process.exit(130);
  });
  let b;
  let failed;
  try {
    b = await launch(profile);
    const { cdp } = b;
    note(`chrome: ${b.version}`);
    const { id: extId } = await cdp.send('Extensions.loadUnpacked', { path: ext });
    const manifest = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
    note(`extension: ${ext} (version ${manifest.version}, id ${extId})`);
    await cdp.send('Target.setDiscoverTargets', { discover: true });
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl, eventsEnabled: true });
    const downloads = [];
    cdp.on((m) => {
      if (m.method === 'Browser.downloadWillBegin') downloads.push({ guid: m.params.guid, name: m.params.suggestedFilename });
      if (m.method === 'Browser.downloadProgress' && m.params.state === 'completed') {
        const d = downloads.find((x) => x.guid === m.params.guid); if (d) d.done = true;
      }
    });

    // The chat tab.
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: pageS } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    const pageHost = new URL(page.url).host;
    const blocked = [];
    cdp.on(async (m) => {
      if (m.method !== 'Fetch.requestPaused' || m.sessionId !== pageS) return;
      const { requestId, request } = m.params;
      try {
        if (request.url.split('#')[0] === page.url) {
          const raw = page.file ? readFileSync(page.file, 'utf8') : null;
          const body = page.body ?? raw ?? readFileSync(join(FIX, page.fixture), 'utf8');
          const html = raw && /^\s*<(!doctype|html)/i.test(raw) ? raw : `<!doctype html><html><head><meta charset="utf-8"><title>${page.title}</title></head><body>${body}</body></html>`;
          await cdp.send('Fetch.fulfillRequest', {
            requestId, responseCode: 200,
            responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
            body: Buffer.from(html).toString('base64'),
          }, pageS);
        } else {
          blocked.push(request.url);
          await cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }, pageS);
        }
      } catch {}
    });
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, pageS);
    await cdp.send('Page.enable', {}, pageS);
    const loaded = cdp.waitFor((m) => m.sessionId === pageS && m.method === 'Page.loadEventFired', 15000, 'chat page load');
    await cdp.send('Page.navigate', { url: page.url }, pageS);
    await loaded;
    note(`page: ${page.url} (${page.fixture ?? page.file ?? 'inline stub'}, served locally; real site not contacted)`);

    let popS, popTarget;
    const openPopup = async () => {
      // The popup target is created with an empty URL and gets its URL in a later targetInfoChanged.
      const created = cdp.waitFor((m) => (m.method === 'Target.targetCreated' || m.method === 'Target.targetInfoChanged') &&
        m.params.targetInfo.url === `chrome-extension://${extId}/popup.html` && m.params.targetInfo.targetId !== popTarget, 10000, 'popup to open');
      created.catch(() => {});
      // triggerAction wants the tab target that wraps the page target.
      const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] });
      const tab = targetInfos.find((t) => t.url === page.url);
      if (!tab) throw new Error(`No tab target for ${page.url}`);
      await cdp.send('Extensions.triggerAction', { id: extId, targetId: tab.targetId });
      popTarget = (await created).params.targetInfo.targetId;
      ({ sessionId: popS } = await cdp.send('Target.attachToTarget', { targetId: popTarget, flatten: true }));
      await cdp.send('Runtime.enable', {}, popS);
      await waitText('site', '', 10000, (t) => t && t !== 'Checking this page…');
      note(`popup opened: ${JSON.stringify(await evalIn(cdp, popS, POPUP_STATE))}`);
    };
    const waitText = async (id, text, ms, pred = (t) => t?.includes(text)) => {
      const end = Date.now() + ms;
      for (;;) {
        let t;
        try { t = await evalIn(cdp, popS, `document.getElementById(${JSON.stringify(id)})?.textContent`); } catch {}
        if (pred(t)) return t;
        if (Date.now() > end) throw new Error(`Timed out waiting for #${id} to contain "${text}" (last: ${JSON.stringify(t)})`);
        await new Promise((r) => setTimeout(r, 250));
      }
    };

    await openPopup();
    for (const step of o.step) {
      const [kind, ...rest] = step.split(':');
      const argStr = rest.join(':');
      if (kind === 'click') {
        // The popup re-renders asynchronously (Stop appears only after Load's first reply), so wait up to 5 s.
        let ok = false;
        for (const end = Date.now() + 5000; !ok && Date.now() < end; await new Promise((r) => setTimeout(r, 100)))
          ok = await evalIn(cdp, popS, `(() => { const b = document.getElementById(${JSON.stringify(argStr)});
            if (!b || b.hidden || b.disabled) return false; b.click(); return true; })()`);
        if (!ok) throw new Error(`#${argStr} stayed missing, hidden or disabled for 5 s`);
        note(`click #${argStr}`);
      } else if (kind === 'wait') {
        const [id, ...t] = rest;
        const got = await waitText(id, t.join(':'), id === 'count' ? 90000 : 30000);
        note(`#${id}: ${got}`);
      } else if (kind === 'wait-done') {
        // Settled: not loading, not exporting, Export enabled. For journeys whose outcome is unknown.
        const end = Date.now() + 90000;
        for (;;) {
          const st = await evalIn(cdp, popS, POPUP_STATE);
          if (!st.stopShown && !st.exportDisabled && st.status !== 'Exporting…') { note(`settled: ${st.status || '(no status)'}`); break; }
          if (Date.now() > end) throw new Error('Popup did not settle within 90 s');
          await new Promise((r) => setTimeout(r, 250));
        }
      } else if (kind === 'download') {
        const end = Date.now() + 15000;
        while (!downloads.some((d) => d.done)) {
          if (Date.now() > end) throw new Error('No download completed within 15 s');
          await new Promise((r) => setTimeout(r, 200));
        }
        for (const d of downloads.filter((x) => x.done && !x.copied)) {
          copyFileSync(join(dl, d.name), join(out, d.name));
          d.copied = true;
          note(`downloaded: ${join(out, d.name)}`);
        }
      } else if (kind === 'reopen') {
        const gone = cdp.waitFor((m) => m.method === 'Target.targetDestroyed' && m.params.targetId === popTarget, 10000, 'popup to close');
        await cdp.send('Target.closeTarget', { targetId: popTarget });
        await gone;
        note('popup closed');
        await openPopup();
      } else if (kind === 'shot') {
        for (const [s, suffix] of [[popS, 'popup'], [pageS, 'page']]) {
          const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' }, s);
          writeFileSync(join(out, `${argStr}-${suffix}.png`), Buffer.from(data, 'base64'));
        }
        note(`screenshots: ${join(out, `${argStr}-popup.png`)}, ${join(out, `${argStr}-page.png`)}`);
      } else if (kind === 'state') {
        const st = await evalIn(cdp, popS, POPUP_STATE);
        writeFileSync(join(out, `${argStr}.json`), JSON.stringify(st, null, 2) + '\n');
        note(`state ${argStr}: ${JSON.stringify(st)}`);
      } else throw new Error(`Unknown step ${step}`);
    }
    if (blocked.length) note(`blocked ${blocked.length} outside request(s), e.g. ${blocked[0]}`);
    if (downloads.some((d) => !d.copied)) note(`unexpected extra download(s): ${downloads.filter((d) => !d.copied).map((d) => d.name).join(', ')}`);
  } catch (e) {
    failed = e;
    note(`FAILED: ${e.message}`);
  } finally {
    await close(b, profile);
    rmSync(dl, { recursive: true, force: true });
    writeFileSync(join(out, 'run.log'), log.join('\n') + '\n');
    console.log(`evidence: ${out}`);
  }
  process.exitCode = failed ? 1 : 0;
}

const o = args(process.argv.slice(2));
const cmd = o._[0];
if (cmd === 'doctor') await doctor(o);
else if (cmd === 'run') await run(o);
else if (cmd === 'pages') for (const [k, v] of Object.entries(PAGES)) console.log(`${k}\t${v.url}`);
else { console.error('usage: drive.mjs doctor|pages|run --page <name> [--ext <dir>] [--out <dir>] [--step <step>]...'); process.exitCode = 2; }

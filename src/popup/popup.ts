import { matchAdapter, type Adapter } from '../adapters';
import { extractConversation, type ExtractResult } from '../engine/extract';
import { runLoader, type LoaderCommand, type LoaderState } from '../engine/loader';
import { normalize } from '../engine/normalize';
import { fileName, renderMarkdown } from '../markdown/render';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const site = $('site');
const chat = $('chat');
const count = $('count');
const loadBtn = $<HTMLButtonElement>('load');
const loadRow = $('loadRow');
const hint = $('hint');
const stopBtn = $<HTMLButtonElement>('stop');
const exportBtn = $<HTMLButtonElement>('export');
const status = $('status');
const warnings = $('warnings');

let tabId: number | undefined;
let tabUrl: string | undefined;
let adapter: Adapter | undefined;
let poll: number | undefined;

function setStatus(msg: string, error = false) {
  status.textContent = msg;
  status.classList.toggle('error', error);
}

async function inject<A extends unknown[], R>(func: (...args: A) => R, args: A): Promise<R> {
  if (tabId === undefined || !adapter) throw new Error('No tab');
  const tab = await chrome.tabs.get(tabId);
  if (tab.url !== tabUrl) throw new Error('The page changed. Reopen Story Exporter.');
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  return res?.result as R;
}

function loader(cmd: LoaderCommand) {
  return inject(runLoader, [adapter!, cmd]);
}

function showLoader(s: LoaderState) {
  count.textContent = s.running
    ? `Loading… ${s.count} messages so far`
    : `${s.count} message${s.count === 1 ? '' : 's'} loaded${s.reachedStart ? ' — whole chat' : ''}`;
  loadBtn.hidden = s.running;
  stopBtn.hidden = !s.running;
  loadBtn.disabled = s.reachedStart;
  exportBtn.disabled = s.running;
  if (s.error) setStatus(s.error, true);
  else if (s.stopped && !s.running) setStatus('Loading stopped. The export may be incomplete.');
  else if (s.timedOut) setStatus('Loading took over 10 minutes and stopped. The export may be incomplete.');
}

async function refresh() {
  try {
    const s = await loader('status');
    showLoader(s);
    if (!s.running && poll !== undefined) {
      clearInterval(poll);
      poll = undefined;
    }
  } catch (e) {
    setStatus((e as Error).message, true);
  }
}

function startPolling() {
  if (poll === undefined) poll = window.setInterval(refresh, 1000);
}

loadBtn.addEventListener('click', async () => {
  setStatus('');
  try {
    showLoader(await loader('start'));
    startPolling();
  } catch (e) {
    setStatus((e as Error).message, true);
  }
});

stopBtn.addEventListener('click', async () => {
  try {
    showLoader(await loader('stop'));
  } catch (e) {
    setStatus((e as Error).message, true);
  }
});

exportBtn.addEventListener('click', async () => {
  if (!adapter) return;
  setStatus('Exporting…');
  warnings.replaceChildren();
  exportBtn.disabled = true;
  try {
    const state = await loader('status');
    const res = await inject(extractConversation, [adapter]) as ExtractResult;
    if (!res) throw new Error("Couldn't read the page.");
    if (!res.ok) throw new Error(res.error);
    if (res.href !== tabUrl) throw new Error('The page changed. Reopen Story Exporter.');
    const conv = normalize(adapter, res, { scope: state.reachedStart ? 'whole-chat' : 'loaded-messages' });
    if (conv.messages.length === 0) throw new Error('No messages found. Wait for the chat to load, or the site layout may have changed.');
    if (conv.messages.every((m) => m.role === 'unknown')) {
      throw new Error("Couldn't tell your messages from the AI's. The site layout may have changed, so nothing was exported.");
    }
    download(fileName(conv), renderMarkdown(conv));
    setStatus(`Exported ${conv.messages.length} section${conv.messages.length === 1 ? '' : 's'} from ${res.messages.length} messages.`);
    for (const w of conv.warnings) {
      const li = document.createElement('li');
      li.textContent = w;
      warnings.append(li);
    }
  } catch (e) {
    setStatus((e as Error).message, true);
  } finally {
    exportBtn.disabled = false;
  }
});

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id;
  tabUrl = tab?.url;
  adapter = matchAdapter(tabUrl);
  if (!adapter || tabId === undefined) {
    site.textContent = "This page isn't supported yet. Open an OOC.ai story or character chat.";
    return;
  }
  site.textContent = `${adapter.platform} — ${adapter.kind}`;
  chat.hidden = false;
  if (adapter.loadWholeChat === false) {
    loadRow.hidden = true;
    hint.hidden = false;
  }
  await refresh();
  const s = await loader('status').catch(() => undefined);
  if (s?.running) startPolling();
}

init().catch((e) => setStatus((e as Error).message, true));

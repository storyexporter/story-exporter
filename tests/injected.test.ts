import { ADAPTERS } from '../src/adapters';
import { extractConversation } from '../src/engine/extract';
import { runLoader } from '../src/engine/loader';
import { loadFixture } from './helpers';

/** chrome.scripting.executeScript sends func.toString() to the page, so outer references would break. */
function reserialize<F extends (...a: never[]) => unknown>(f: F): F {
  return new Function(`return (${f.toString()})`)() as F;
}

const character = ADAPTERS.find((a) => a.id === 'ooc-ai-character')!;
const CPATH = '/character/0123456789abcdef01234567/chat/89abcdef0123456789abcdef';

describe('injected functions are self-contained', () => {
  beforeEach(() => loadFixture('character.html', CPATH, 'Wren - OOC'));

  it('extractConversation works after serialization', () => {
    const res = reserialize(extractConversation)(JSON.parse(JSON.stringify(character)));
    expect(res.ok && res.messages.length).toBe(5);
  });

  it('runLoader status works after serialization', () => {
    const s = reserialize(runLoader)(JSON.parse(JSON.stringify(character)), 'status');
    expect(s).toMatchObject({ running: false, reachedStart: false, count: 5 });
  });
});

describe('runLoader', () => {
  // The OOC adapters turn Load whole chat off; test the scrolling engine with it switched on.
  const scrollable = { ...character, loadWholeChat: true };
  beforeEach(() => {
    vi.useFakeTimers();
    loadFixture('character.html', CPATH, 'Wren - OOC');
    delete (globalThis as Record<string, unknown>).__storyExporterLoader;
  });
  afterEach(() => vi.useRealTimers());

  it('reaches the start once no new messages arrive', async () => {
    const root = document.querySelector('.px-3')!;
    let added = 0;
    const s0 = runLoader(scrollable, 'start');
    expect(s0.running).toBe(true);
    // Simulate the site loading 2 older messages on the first scroll.
    const first = root.firstElementChild!;
    for (; added < 2; added++) root.insertBefore(first.cloneNode(true), root.firstChild);
    await vi.advanceTimersByTimeAsync(1500 * 5);
    const s = runLoader(scrollable, 'status');
    expect(s).toMatchObject({ running: false, reachedStart: true, count: 7 });
  });

  it('stop leaves reachedStart false', async () => {
    runLoader(scrollable, 'start');
    runLoader(scrollable, 'stop');
    await vi.advanceTimersByTimeAsync(1500 * 5);
    expect(runLoader(scrollable, 'status')).toMatchObject({ running: false, reachedStart: false, stopped: true });
  });

  it('a second start while running does not start another loop', () => {
    runLoader(scrollable, 'start');
    expect(runLoader(scrollable, 'start').running).toBe(true);
  });
});

describe('sites with Load whole chat turned off', () => {
  beforeEach(() => {
    loadFixture('character.html', CPATH, 'Wren - OOC');
    delete (globalThis as Record<string, unknown>).__storyExporterLoader;
  });

  it('refuses to scroll on OOC.ai', () => {
    expect(character.loadWholeChat).toBe(false);
    const s = runLoader(character, 'start');
    expect(s.running).toBe(false);
    expect(s.error).toMatch(/turned off for this site/);
  });

  it('still reports the loaded message count', () => {
    expect(runLoader(character, 'status').count).toBe(5);
  });
});

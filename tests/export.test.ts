import { ADAPTERS, matchAdapter } from '../src/adapters';
import { extractConversation } from '../src/engine/extract';
import { normalize } from '../src/engine/normalize';
import { fileName, renderMarkdown } from '../src/markdown/render';
import { loadFixture } from './helpers';

const story = ADAPTERS.find((a) => a.id === 'ooc-ai-story')!;
const character = ADAPTERS.find((a) => a.id === 'ooc-ai-character')!;
const CPATH = '/character/0123456789abcdef01234567/chat/89abcdef0123456789abcdef';
const SPATH = '/story/fedcba9876543210fedcba98/episode/76543210fedcba9876543210';
const NOW = new Date('2026-12-07T23:00:00Z');

function exportPage(adapter: typeof story, scope: 'whole-chat' | 'loaded-messages' = 'whole-chat') {
  const res = extractConversation(adapter);
  if (!res.ok) throw new Error(res.error);
  return { res, conv: normalize(adapter, res, { scope, now: NOW }) };
}

describe('character chat export', () => {
  beforeEach(() => loadFixture('character.html', CPATH, 'Wren - OOC'));

  it('joins bubbles into one turn, labels speakers, keeps repeats', () => {
    const { conv } = exportPage(character);
    expect(conv.title).toBe('Wren');
    expect(conv.messages.map((m) => [m.role, m.speaker])).toEqual([
      ['assistant', 'Wren'],
      ['user', 'You'],
      ['assistant', 'Wren'],
      ['user', 'You'],
      ['user', 'You'],
    ]);
    expect(conv.messages[0]!.markdown).toBe('*She looks up from the book.*\n\n"You came back."');
    expect(conv.messages[2]!.markdown).toBe('"Tea?" **She smiles.**\n\n![A quiet library](https://cdn.example.test/scene.png)');
  });

  it('renders the file and its name', () => {
    const { conv } = exportPage(character);
    expect(renderMarkdown(conv)).toBe(
      [
        '# Wren',
        '',
        '- Platform: OOC.ai (character chat)',
        '- Exported: 2026-12-07T23:00:00Z',
        '- Scope: Whole chat',
        '- Messages: 5',
        '',
        '## Wren',
        '',
        '*She looks up from the book.*',
        '',
        '"You came back."',
        '',
        '## You',
        '',
        'I sit down across from her.',
        '',
        '## Wren',
        '',
        '"Tea?" **She smiles.**',
        '',
        '![A quiet library](https://cdn.example.test/scene.png)',
        '',
        '## You',
        '',
        'Yes please.',
        '',
        '## You',
        '',
        'Yes please.',
        '',
      ].join('\n'),
    );
    expect(fileName(conv, NOW)).toMatch(/^ooc-ai-wren-2026-12-0[78]\.md$/);
  });

  it('does not change the page', () => {
    const before = document.body.innerHTML;
    exportPage(character);
    expect(document.body.innerHTML).toBe(before);
  });

  it('falls back to "Character" without a title', () => {
    document.title = '';
    const { conv } = exportPage(character);
    expect(conv.messages[0]!.speaker).toBe('Character');
  });
});

describe('story export', () => {
  beforeEach(() => loadFixture('story.html', SPATH, 'The Clockwork 𝑾𝒊𝒏𝒅𝒐𝒘 𝒐𝒇 𝑻𝒊𝒎𝒆 - OOC'));

  it('merges continue-generating, excludes suggestions and code headers', () => {
    const { conv } = exportPage(story);
    expect(conv.messages.map((m) => m.speaker)).toEqual(['Narrator', 'You', 'Narrator']);
    expect(conv.messages[2]!.markdown).toBe('```\nHP: 100/100\nGold: 12\n```\n\nHe reads it slowly, and his\n\neyes widen.');
    const md = renderMarkdown(conv);
    expect(md).not.toContain('Suggested reply');
    expect(md).not.toContain('Copy');
    expect(md).not.toContain('status');
    expect(md).not.toContain('Reroll');
  });

  it('makes an ASCII filename from a fancy Unicode title', () => {
    const { conv } = exportPage(story);
    expect(conv.title).toBe('The Clockwork 𝑾𝒊𝒏𝒅𝒐𝒘 𝒐𝒇 𝑻𝒊𝒎𝒆');
    expect(fileName(conv, new Date(2026, 11, 7))).toBe('ooc-ai-the-clockwork-window-of-time-2026-12-07.md');
  });

  it('marks loaded-only exports as possibly incomplete', () => {
    const { conv } = exportPage(story, 'loaded-messages');
    expect(renderMarkdown(conv)).toContain('- Scope: Loaded messages only (may be incomplete — scroll up to the first message before exporting)');
    expect(conv.warnings.some((w) => w.includes('scroll up to the first message'))).toBe(true);
  });

  it('treats unrecognised layouts as unknown, never guessing', () => {
    document.querySelectorAll('.border-b').forEach((e) => e.classList.remove('border-b'));
    const { conv } = exportPage(story);
    expect(conv.messages.map((m) => m.role)).toEqual(['assistant', 'unknown', 'assistant']);
    expect(conv.warnings[0]).toMatch(/couldn't be identified/);
  });
});

describe('errors and safety', () => {
  it('refuses a page whose URL does not match', () => {
    loadFixture('character.html', '/story/fedcba9876543210fedcba98', 'x');
    expect(extractConversation(character)).toEqual({ ok: false, error: expect.stringMatching(/no longer matches/) });
  });

  it('reports a missing chat root', () => {
    loadFixture('character.html', CPATH, 'Wren - OOC');
    document.body.innerHTML = '<div>nothing here</div>';
    expect(extractConversation(character)).toEqual({ ok: false, error: expect.stringMatching(/Couldn't find the chat/) });
  });

  it('returns no messages for an empty chat', () => {
    loadFixture('character.html', CPATH, 'Wren - OOC');
    document.body.innerHTML = '<div data-scroll-restoration-id="x"><div class="px-3"></div></div>';
    const res = extractConversation(character);
    expect(res.ok && res.messages).toEqual([]);
  });

  it('neutralizes malicious content', () => {
    loadFixture('malicious.html', CPATH, 'Evil - OOC');
    const { conv } = exportPage(character);
    const md = renderMarkdown(conv);
    expect((window as unknown as Record<string, unknown>).__pwned).toBeUndefined();
    expect(md).not.toMatch(/<script|<iframe|javascript:|onerror|evil\.test/);
    expect(md).toContain('[ok](https://example.test/a%20%28b%29)');
    expect(md).toContain('\\<b\\>not bold\\</b\\>');
    expect(md).toContain('````\n```\nnested fence\n```\n````');
    expect(conv.messages.map((m) => m.role)).toEqual(['assistant', 'unknown']);
    expect(conv.warnings.some((w) => w.includes('hidden'))).toBe(true);
    expect(md).not.toContain('hidden\n');
  });
});

describe('tipsy export', () => {
  const tipsy = ADAPTERS.find((a) => a.id === 'tipsy-chat')!;
  beforeEach(() => {
    loadFixture('tipsy.html', '/', 'Chat With Lantern Keeper | Cozy Mystery | ΑΩ AnyPOV | Tipsy Chat NSFW AI Character');
    vi.stubGlobal('location', new URL('https://tipsy.chat/chat/1000000000000000001'));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('extracts roles, short speaker name and content without controls or the input box', () => {
    const { conv } = exportPage(tipsy);
    expect(conv.title).toBe('Lantern Keeper | Cozy Mystery | ΑΩ AnyPOV');
    expect(conv.messages.map((m) => [m.role, m.speaker])).toEqual([
      ['assistant', 'Lantern Keeper'],
      ['user', 'You'],
      ['assistant', 'Lantern Keeper'],
    ]);
    expect(conv.messages[0]!.markdown).toBe('*The rain taps the window.*\n\n"Can you see the light?"\n\n![A lighthouse at dusk](https://img.example.test/scene.webp)');
    expect(conv.messages[2]!.markdown).toBe('**Good eyes.**  \nShe lights the lamp.');
    const md = renderMarkdown(conv);
    expect(md).not.toMatch(/Regenerate|Like|Retry|draft text/);
    expect(fileName(conv, new Date(2026, 11, 7))).toBe('tipsy-lantern-keeper-cozy-mystery-anypov-2026-12-07.md');
  });

  it('matches custom chats too', () => {
    expect(matchAdapter('https://tipsy.chat/custom-chat/1000000000000000002')?.id).toBe('tipsy-chat');
    expect(matchAdapter('https://tipsy.chat/')).toBeUndefined();
  });

  it('uses the fallback label when the title format changes', () => {
    document.title = 'Something else';
    const { conv } = exportPage(tipsy);
    expect(conv.title).toBeUndefined();
    expect(conv.messages[0]!.speaker).toBe('Character');
  });
});

describe('afizzy export', () => {
  const afizzy = ADAPTERS.find((a) => a.id === 'afizzy')!;
  beforeEach(() => {
    loadFixture('afizzy.html', '/', 'Afizzy');
    vi.stubGlobal('location', new URL('https://afizzy.com/chats/chat_start_0000aaaa1111bbbb2222cccc3333dddd'));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('reads the visible copy only, names the character from the header, skips the tagline and buttons', () => {
    const { conv } = exportPage(afizzy);
    expect(conv.title).toBe('Juniper');
    expect(conv.messages.map((m) => [m.role, m.speaker])).toEqual([
      ['assistant', 'Juniper'],
      ['user', 'You'],
      ['assistant', 'Juniper'],
    ]);
    expect(conv.messages[0]!.markdown).toBe("Juniper is sorting seed packets at the greenhouse.\n\n\"Oh! A visitor. Mind the tomatoes.\"");
    expect(conv.messages[2]!.markdown).toBe('Juniper laughs softly.  \nShe smiles.');
    const md = renderMarkdown(conv);
    expect(md).not.toMatch(/mobile copy|kind and clever|Regenerate|Model|⋯/);
    expect(fileName(conv, new Date(2026, 11, 7))).toBe('afizzy-juniper-2026-12-07.md');
  });

  it('matches chat pages only', () => {
    expect(matchAdapter('https://afizzy.com/chats/chat_start_0000aaaa1111bbbb2222cccc3333dddd')?.id).toBe('afizzy');
    expect(matchAdapter('https://afizzy.com/characters/character_0000000000000000')).toBeUndefined();
  });
});

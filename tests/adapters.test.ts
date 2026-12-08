import { ADAPTERS, matchAdapter } from '../src/adapters';
import { validateAdapter } from '../src/adapters/validate';

const check = (s: string) => document.createDocumentFragment().querySelector(s);
const C = 'https://ooc.ai/character/0123456789abcdef01234567/chat/89abcdef0123456789abcdef';
const S = 'https://ooc.ai/story/fedcba9876543210fedcba98/episode/76543210fedcba9876543210';

describe('bundled adapters', () => {
  it.each(ADAPTERS.map((a) => [a.id, a]))('%s is valid', (_id, a) => {
    expect(validateAdapter(a, check)).toEqual([]);
  });

  it('have unique ids', () => {
    expect(new Set(ADAPTERS.map((a) => a.id)).size).toBe(ADAPTERS.length);
  });

  it('rejects unknown keys and bad selectors', () => {
    const bad = { ...ADAPTERS[0], extra: 1, selectors: { ...ADAPTERS[0]!.selectors, message: 'div[' } };
    const errs = validateAdapter(bad, check);
    expect(errs).toContain('unknown key: extra');
  });

  it('reports invalid selectors', () => {
    const bad = { ...ADAPTERS[0], selectors: { ...ADAPTERS[0]!.selectors, message: 'div[' } };
    expect(validateAdapter(bad, check)).toContain('invalid selector: div[');
  });
});

describe('matchAdapter', () => {
  it('matches story and character chats', () => {
    expect(matchAdapter(S)?.id).toBe('ooc-ai-story');
    expect(matchAdapter(C)?.id).toBe('ooc-ai-character');
    expect(matchAdapter(C + '?x=1')?.id).toBe('ooc-ai-character');
  });

  it.each([
    ['http (not https)', C.replace('https', 'http')],
    ['lookalike host', C.replace('ooc.ai', 'ooc.ai.evil.test')],
    ['subdomain', C.replace('ooc.ai', 'api.ooc.ai')],
    ['story overview page', 'https://ooc.ai/story/fedcba9876543210fedcba98'],
    ['other site', 'https://example.com/story/fedcba9876543210fedcba98/episode/76543210fedcba9876543210'],
    ['undefined', undefined],
    ['garbage', 'not a url'],
  ])('rejects %s', (_n, url) => {
    expect(matchAdapter(url)).toBeUndefined();
  });
});

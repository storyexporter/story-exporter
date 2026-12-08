import type { Adapter } from './types';
import character from './ooc-ai-character.json';
import story from './ooc-ai-story.json';
import tipsy from './tipsy-chat.json';
import afizzy from './afizzy.json';

export const ADAPTERS: Adapter[] = [story as Adapter, character as Adapter, tipsy as Adapter, afizzy as Adapter];

/** Finds the adapter for a URL: HTTPS, exact hostname, anchored path regex. */
export function matchAdapter(url: string | undefined, adapters: Adapter[] = ADAPTERS): Adapter | undefined {
  if (!url) return undefined;
  let u: URL;
  try { u = new URL(url); } catch { return undefined; }
  if (u.protocol !== 'https:') return undefined;
  return adapters.find(
    (a) => a.match.hostnames.includes(u.hostname) && new RegExp(a.match.pathPattern).test(u.pathname),
  );
}

export type { Adapter };

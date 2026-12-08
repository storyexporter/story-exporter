import type { Adapter } from './types';

const TOP = ['schemaVersion', 'id', 'platform', 'kind', 'filePrefix', 'match', 'title', 'selectors', 'labels'];
const OPTIONAL = ['loadWholeChat'];
const SELECTORS = ['conversationRoot', 'message', 'userRole', 'assistantRole', 'content', 'exclude'];

/** Returns a list of problems with an adapter; empty means valid. `checkSelector` throws on invalid CSS. */
export function validateAdapter(a: unknown, checkSelector: (s: string) => void): string[] {
  const errs: string[] = [];
  if (typeof a !== 'object' || a === null) return ['not an object'];
  const o = a as Record<string, unknown>;
  for (const k of Object.keys(o)) if (!TOP.includes(k) && !OPTIONAL.includes(k)) errs.push(`unknown key: ${k}`);
  if ('loadWholeChat' in o && typeof o.loadWholeChat !== 'boolean') errs.push('loadWholeChat must be a boolean');
  for (const k of TOP) if (!(k in o)) errs.push(`missing key: ${k}`);
  if (errs.length) return errs;
  const ad = a as Adapter;
  if (ad.schemaVersion !== 1) errs.push('schemaVersion must be 1');
  if (!/^[a-z0-9-]+$/.test(ad.id)) errs.push('id must be kebab-case');
  if (!/^[a-z0-9-]+$/.test(ad.filePrefix)) errs.push('filePrefix must be kebab-case');
  if (!Array.isArray(ad.match.hostnames) || ad.match.hostnames.length === 0) errs.push('match.hostnames empty');
  for (const h of ad.match.hostnames ?? []) if (!/^[a-z0-9.-]+$/.test(h)) errs.push(`bad hostname: ${h}`);
  try {
    new RegExp(ad.match.pathPattern);
    if (!ad.match.pathPattern.startsWith('^') || !ad.match.pathPattern.endsWith('$')) errs.push('pathPattern must be anchored with ^ and $');
  } catch {
    errs.push('pathPattern is not a valid regex');
  }
  if (ad.title.from === 'selector') {
    try { checkSelector(ad.title.selector); } catch { errs.push(`invalid selector: ${ad.title.selector}`); }
  } else if (ad.title.from !== 'documentTitle') errs.push('title.from must be documentTitle or selector');
  for (const [k, pat] of [['title.pattern', ad.title.pattern], ['labels.assistant.pattern', typeof ad.labels.assistant === 'object' ? ad.labels.assistant.pattern : undefined]] as const) {
    if (pat === undefined) continue;
    try {
      new RegExp(pat);
      if (!/(^|[^\\])\((?!\?)/.test(pat)) errs.push(`${k} needs a capture group`);
    } catch {
      errs.push(`${k} is not a valid regex`);
    }
  }
  for (const k of Object.keys(ad.selectors)) if (!SELECTORS.includes(k)) errs.push(`unknown selector: ${k}`);
  const sels = [ad.selectors.conversationRoot, ad.selectors.message, ad.selectors.userRole, ad.selectors.assistantRole, ad.selectors.content, ...(ad.selectors.exclude ?? [])];
  for (const s of sels) {
    if (typeof s !== 'string' || !s) { errs.push('empty selector'); continue; }
    try { checkSelector(s); } catch { errs.push(`invalid selector: ${s}`); }
  }
  if (typeof ad.labels.user !== 'string') errs.push('labels.user must be a string');
  const as = ad.labels.assistant;
  if (typeof as !== 'string' && !(as && as.from === 'title' && typeof as.fallback === 'string')) errs.push('labels.assistant invalid');
  return errs;
}

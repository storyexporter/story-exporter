import type { Conversation } from '../engine/normalize';
import { escapeText } from './convert';

const oneLine = (s: string) => escapeText(s.replace(/\s+/g, ' ').trim()).replace(/^([#+=-])/, '\\$1');

export function renderMarkdown(c: Conversation): string {
  const out: string[] = [];
  out.push(`# ${oneLine(c.title || `${c.platform} ${c.kind}`)}`);
  out.push(
    [
      `- Platform: ${c.platform} (${c.kind})`,
      `- Exported: ${c.exportedAt}`,
      `- Scope: ${c.scope === 'whole-chat' ? 'Whole chat' : `Loaded messages only (may be incomplete — ${c.loadHint})`}`,
      `- Messages: ${c.messages.length}`,
    ].join('\n'),
  );
  for (const m of c.messages) {
    out.push(`## ${oneLine(m.speaker)}`);
    out.push(m.markdown);
  }
  return out.join('\n\n') + '\n';
}

/** `<prefix>-<title-slug>-<YYYY-MM-DD>.md`, ASCII only, slug at most 60 characters. */
export function fileName(c: Conversation, now: Date = new Date()): string {
  const slug = (c.title ?? '')
    .normalize('NFKC')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `${c.filePrefix}-${slug || 'chat'}-${date}.md`;
}

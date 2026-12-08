import type { Adapter } from '../adapters/types';
import { htmlToMarkdown } from '../markdown/convert';
import type { RawMessage } from './extract';

export type Role = 'user' | 'assistant' | 'unknown';
export type Message = { role: Role; speaker: string; markdown: string };
export type Conversation = {
  platform: string;
  kind: string;
  adapterId: string;
  filePrefix: string;
  title?: string;
  exportedAt: string;
  scope: 'whole-chat' | 'loaded-messages';
  /** How the user gets the whole chat on this site, for the scope line and warnings. */
  loadHint: string;
  messages: Message[];
  warnings: string[];
};

export function normalize(
  adapter: Adapter,
  raw: { title: string; messages: RawMessage[]; hiddenSkipped: number },
  opts: { scope: Conversation['scope']; now?: Date },
): Conversation {
  const title = raw.title || undefined;
  const assistantLabel = labelFromTitle(adapter.labels.assistant, title);
  const label = (r: Role) => (r === 'user' ? adapter.labels.user : r === 'assistant' ? assistantLabel : 'Unknown');

  const warnings: string[] = [];
  const messages: Message[] = [];
  let empty = 0;
  let unknown = 0;

  for (const m of raw.messages) {
    const markdown = m.parts.map(htmlToMarkdown).filter(Boolean).join('\n\n');
    if (!markdown) { empty++; continue; }
    if (m.role === 'unknown') unknown++;
    const prev = messages[messages.length - 1];
    if (prev && m.role === 'assistant' && prev.role === 'assistant') {
      prev.markdown += `\n\n${markdown}`;
      continue;
    }
    messages.push({ role: m.role, speaker: label(m.role), markdown });
  }

  if (unknown) warnings.push(`${unknown} message(s) couldn't be identified as yours or the AI's; they're labelled "Unknown".`);
  if (empty) warnings.push(`${empty} empty message(s) skipped.`);
  if (raw.hiddenSkipped) warnings.push(`${raw.hiddenSkipped} hidden message(s) skipped.`);
  const loadHint = adapter.loadWholeChat === false ? 'scroll up to the first message before exporting' : 'use Load whole chat';
  if (opts.scope === 'loaded-messages') warnings.push(`Only the messages loaded on the page were exported. To get everything, ${loadHint}.`);

  return {
    platform: adapter.platform,
    kind: adapter.kind,
    adapterId: adapter.id,
    filePrefix: adapter.filePrefix,
    title,
    exportedAt: (opts.now ?? new Date()).toISOString().replace(/\.\d{3}Z$/, 'Z'),
    scope: opts.scope,
    loadHint,
    messages,
    warnings,
  };
}

function labelFromTitle(spec: Adapter['labels']['assistant'], title: string | undefined): string {
  if (typeof spec === 'string') return spec;
  if (!title) return spec.fallback;
  if (!spec.pattern) return title;
  const m = new RegExp(spec.pattern).exec(title);
  return (m && m[1] ? m[1].trim() : '') || spec.fallback;
}

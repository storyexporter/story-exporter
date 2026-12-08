/**
 * Allowlist HTML → Markdown converter. Chat content is untrusted: only known elements become
 * Markdown, everything else becomes escaped plain text, and nothing is ever fetched or executed.
 * Parse with DOMParser (an inert document: no scripts run, no images load).
 */

const BLOCK = new Set([
  'p', 'div', 'section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'figure', 'figcaption',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'hr', 'table', 'thead',
  'tbody', 'tfoot', 'tr', 'details', 'summary', 'dl', 'dt', 'dd', 'center',
]);

const DROP = new Set([
  'script', 'style', 'noscript', 'template', 'button', 'input', 'select', 'option', 'textarea', 'form',
  'svg', 'iframe', 'object', 'embed', 'video', 'audio', 'canvas', 'link', 'meta', 'head', 'title',
  'math', 'picture', 'source', 'track', 'map', 'area', 'dialog',
]);

export function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  return blocks(doc.body).join('\n\n').trim();
}

/** Escapes characters that Markdown would otherwise treat as markup. */
export function escapeText(s: string): string {
  return s.replace(/[\\`*_[\]<>|~]/g, '\\$&');
}

function tag(n: Node): string {
  return n.nodeType === 1 ? (n as Element).tagName.toLowerCase() : '';
}

function blocks(parent: Node): string[] {
  const out: string[] = [];
  let buf = '';
  const flush = () => {
    const t = tidy(buf);
    if (t) out.push(t);
    buf = '';
  };
  for (const child of Array.from(parent.childNodes)) {
    if (child.nodeType === 3) {
      buf += text(child.textContent ?? '');
      continue;
    }
    if (child.nodeType !== 1) continue;
    const t = tag(child);
    if (DROP.has(t)) continue;
    if (BLOCK.has(t) || (t === 'code' && (child.textContent ?? '').includes('\n'))) {
      flush();
      out.push(...blockElement(child as Element));
    } else {
      buf += inline(child);
    }
  }
  flush();
  return out;
}

function blockElement(el: Element): string[] {
  const t = tag(el);
  if (/^h[1-6]$/.test(t)) {
    const level = Math.min(6, Number(t[1]) + 2); // stay below the "## Speaker" sections
    const body = tidy(inlineChildren(el)).replace(/\s*\n\s*/g, ' ');
    return body ? [`${'#'.repeat(level)} ${body}`] : [];
  }
  if (t === 'hr') return ['---'];
  if (t === 'pre' || t === 'code') {
    const code = (el.textContent ?? '').replace(/\n+$/, '');
    return code.trim() ? [fence(code)] : [];
  }
  if (t === 'ul' || t === 'ol') {
    const l = list(el, t === 'ol');
    return l ? [l] : [];
  }
  if (t === 'blockquote') {
    const inner = blocks(el).join('\n\n');
    return inner ? [inner.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n')] : [];
  }
  if (t === 'table') {
    const rows = Array.from(el.querySelectorAll('tr'))
      .map((tr) =>
        Array.from(tr.children)
          .map((c) => tidy(inlineChildren(c)).replace(/\s*\n\s*/g, ' '))
          .filter(Boolean)
          .join(' · '),
      )
      .filter(Boolean);
    return rows.length ? [rows.join('  \n')] : [];
  }
  return blocks(el);
}

function list(el: Element, ordered: boolean): string {
  const startAttr = Number(el.getAttribute('start'));
  let n = ordered && Number.isInteger(startAttr) && startAttr > 0 ? startAttr : 1;
  const items: string[] = [];
  for (const li of Array.from(el.children)) {
    if (tag(li) !== 'li') continue;
    const marker = ordered ? `${n++}.` : '-';
    const body = blocks(li).join('\n');
    const pad = ' '.repeat(marker.length + 1);
    const lines = (body || '').split('\n');
    items.push([`${marker} ${lines[0] ?? ''}`.trimEnd(), ...lines.slice(1).map((l) => (l ? pad + l : ''))].join('\n'));
  }
  return items.join('\n');
}

function inlineChildren(el: Node): string {
  return Array.from(el.childNodes).map(inline).join('');
}

function inline(node: Node): string {
  if (node.nodeType === 3) return text(node.textContent ?? '');
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const t = tag(el);
  if (DROP.has(t)) return '';
  switch (t) {
    case 'br':
      return '\n';
    case 'em':
    case 'i':
    case 'cite':
      return wrap('*', inlineChildren(el));
    case 'strong':
    case 'b':
      return wrap('**', inlineChildren(el));
    case 'del':
    case 's':
    case 'strike':
      return wrap('~~', inlineChildren(el));
    case 'code': {
      const c = (el.textContent ?? '').replace(/\s+/g, ' ');
      if (!c.trim()) return '';
      const ticks = '`'.repeat(longestRun(c, '`') + 1);
      const pad = c.startsWith('`') || c.endsWith('`') ? ' ' : '';
      return `${ticks}${pad}${c}${pad}${ticks}`;
    }
    case 'a': {
      const label = inlineChildren(el).trim();
      const href = safeUrl(el.getAttribute('href'));
      if (!href) return label;
      return `[${label || escapeText(href)}](${href})`;
    }
    case 'img': {
      const alt = escapeText((el.getAttribute('alt') ?? '').replace(/\s+/g, ' ').trim());
      const src = safeUrl(el.getAttribute('src'));
      return src ? `![${alt}](${src})` : alt;
    }
    default:
      if (BLOCK.has(t)) return `\n${inlineChildren(el)}\n`;
      return inlineChildren(el);
  }
}

/** Collapses spaces but keeps newlines (chat bubbles render with pre-wrap), then escapes. */
function text(s: string): string {
  return escapeText(s.replace(/[ \t\r\f\v ]+/g, ' '));
}

function wrap(mark: string, s: string): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
  if (!m || !m[2]) return s;
  return `${m[1]}${mark}${m[2]}${mark}${m[3]}`;
}

/** Trims lines, escapes block markers at line starts, and turns single newlines into hard breaks. */
function tidy(s: string): string {
  const lines = s.split('\n').map((l) =>
    l
      .replace(/ +/g, ' ')
      .trim()
      .replace(/^(\d+)([.)])(\s|$)/, '$1\\$2$3')
      .replace(/^([#+=-])/, '\\$1'),
  );
  const paras: string[][] = [[]];
  for (const l of lines) {
    if (l) paras[paras.length - 1]!.push(l);
    else if (paras[paras.length - 1]!.length) paras.push([]);
  }
  return paras
    .filter((p) => p.length)
    .map((p) => p.join('  \n'))
    .join('\n\n');
}

function fence(code: string): string {
  const ticks = '`'.repeat(Math.max(3, longestRun(code, '`') + 1));
  return `${ticks}\n${code}\n${ticks}`;
}

function longestRun(s: string, ch: string): number {
  let best = 0;
  let cur = 0;
  for (const c of s) {
    cur = c === ch ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

/** Only absolute https URLs survive; parentheses and spaces are percent-encoded. */
export function safeUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') return null;
    return u.href.replace(/[()\s<>]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
  } catch {
    return null;
  }
}

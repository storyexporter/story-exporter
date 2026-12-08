import { htmlToMarkdown } from '../src/markdown/convert';

describe('htmlToMarkdown', () => {
  it('converts paragraphs and emphasis', () => {
    expect(htmlToMarkdown('<p><em>She smiles.</em></p><p>"Hi," <strong>she</strong> says.</p>')).toBe(
      '*She smiles.*\n\n"Hi," **she** says.',
    );
  });

  it('keeps spaces outside emphasis markers', () => {
    expect(htmlToMarkdown('<p>a<em> b </em>c</p>')).toBe('a *b* c');
  });

  it('converts lists, nested lists and quotes', () => {
    expect(htmlToMarkdown('<ul><li>one</li><li>two<ul><li>inner</li></ul></li></ul>')).toBe('- one\n- two\n  - inner');
    expect(htmlToMarkdown('<ol start="3"><li>a</li><li>b</li></ol>')).toBe('3. a\n4. b');
    expect(htmlToMarkdown('<blockquote><p>q1</p><p>q2</p></blockquote>')).toBe('> q1\n>\n> q2');
  });

  it('turns line breaks into hard breaks', () => {
    expect(htmlToMarkdown('<p>line one<br>line two</p>')).toBe('line one  \nline two');
    expect(htmlToMarkdown('<p>pre-wrap one\npre-wrap two</p>')).toBe('pre-wrap one  \npre-wrap two');
  });

  it('fences code blocks longer than any backtick run inside', () => {
    expect(htmlToMarkdown('<pre><code>a\nb</code></pre>')).toBe('```\na\nb\n```');
    expect(htmlToMarkdown('<pre><code>```\nx\n```</code></pre>')).toBe('````\n```\nx\n```\n````');
    expect(htmlToMarkdown('<p>use <code>a`b</code></p>')).toBe('use ``a`b``');
  });

  it('keeps https links and images, drops unsafe ones', () => {
    expect(htmlToMarkdown('<a href="https://x.test/a (b)">x</a>')).toBe('[x](https://x.test/a%20%28b%29)');
    expect(htmlToMarkdown('<a href="javascript:alert(1)">click</a>')).toBe('click');
    expect(htmlToMarkdown('<a href="http://x.test">plain</a>')).toBe('plain');
    expect(htmlToMarkdown('<img src="https://cdn.test/i.png" alt="A [quiet] room">')).toBe('![A \\[quiet\\] room](https://cdn.test/i.png)');
    expect(htmlToMarkdown('<img src="data:image/png;base64,AAAA" alt="inline">')).toBe('inline');
  });

  it('escapes text that would otherwise be Markdown', () => {
    expect(htmlToMarkdown('<p># not a heading</p>')).toBe('\\# not a heading');
    expect(htmlToMarkdown('<p>1. not a list</p>')).toBe('1\\. not a list');
    expect(htmlToMarkdown('<p>- dash</p>')).toBe('\\- dash');
    expect(htmlToMarkdown('<p>*stars* and _under_ and [x](y) and &lt;b&gt;</p>')).toBe(
      '\\*stars\\* and \\_under\\_ and \\[x\\](y) and \\<b\\>',
    );
  });

  it('drops scripts, styles, controls and embeds', () => {
    expect(htmlToMarkdown('<p>a<script>x()</script><style>p{}</style><button>Copy</button><iframe src="https://e.test"></iframe>b</p>')).toBe('ab');
  });

  it('demotes headings below speaker sections', () => {
    expect(htmlToMarkdown('<h1>Chapter</h1><h2>Part</h2>')).toBe('### Chapter\n\n#### Part');
  });

  it('flattens tables to lines', () => {
    expect(htmlToMarkdown('<table><tr><th>HP</th><td>100</td></tr><tr><th>MP</th><td>5</td></tr></table>')).toBe('HP · 100  \nMP · 5');
  });

  it('keeps Unicode', () => {
    expect(htmlToMarkdown('<p>こんにちは 😊 𝑾𝒊𝒕𝒉</p>')).toBe('こんにちは 😊 𝑾𝒊𝒕𝒉');
  });
});

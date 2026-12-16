// Prints a resume markdown file (README.md by default) to the A4 PDF.
// The markdown is the single source: edit it, run this, commit both.
//
//   node build/build-pdf.js                      README.md -> "Noeman Elsayed Akram | Resume.pdf"
//   node build/build-pdf.js in.md out.pdf        any other variant
//
// Needs Playwright with Chromium (npm i -g playwright && npx playwright install chromium).

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const input = path.resolve(process.argv[2] || path.join(root, 'README.md'));
const output = path.resolve(process.argv[3] || path.join(root, 'Noeman Elsayed Akram | Resume.pdf'));
const TITLE = 'Noeman Elsayed Akram | Resume';

function inline(text) {
  return text
    .replace(/&(?!#?\w+;)/g, '&amp;')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function toHtml(md) {
  const out = [];
  let para = [];
  let list = false;
  let last = '';
  const closeList = () => { if (list) { out.push('</ul>'); list = false; } };
  const flush = () => {
    if (!para.length) return;
    const body = para.map((l, i) => inline(l.trimEnd()) + (i < para.length - 1 && / {2}$/.test(l) ? '<br>' : ' ')).join('').trim();
    let cls = '';
    if (last === 'h1') cls = ' class="contact"';
    else if (last === 'h3' && /^<em>[^<]*<\/em>$/.test(body)) cls = ' class="date"';
    out.push(`<p${cls}>${body}</p>`);
    last = 'p';
    para = [];
  };
  for (const line of md.split('\n')) {
    const h = line.match(/^(#{1,3}) (.*)$/);
    const li = line.match(/^\* (.*)$/);
    if (h) {
      flush(); closeList();
      const n = h[1].length;
      out.push(`<h${n}>${inline(h[2])}</h${n}>`);
      last = 'h' + n;
    } else if (li) {
      flush();
      if (!list) { out.push('<ul>'); list = true; }
      out.push(`<li>${inline(li[1])}</li>`);
      last = 'li';
    } else if (/^---\s*$/.test(line) || !line.trim()) {
      flush(); closeList();
    } else {
      closeList();
      para.push(line);
    }
  }
  flush(); closeList();
  return out.join('\n');
}

const CSS = `
@page { size: A4; margin: 31.5pt 33.5pt 31.5pt 33.75pt; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
  margin: 0; color: #111827;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Helvetica Neue", Arial, sans-serif;
  font-size: 10.24pt; line-height: 1.25; letter-spacing: -0.01em;
  -webkit-font-smoothing: antialiased;
}
a { color: #0f5db8; text-decoration: underline; text-decoration-thickness: 0.75pt; text-underline-offset: 1.5pt; }
strong { font-weight: 700; }
h1 { font-size: 24pt; line-height: 1.05; font-weight: 700; letter-spacing: -0.025em; margin: 0 0 3.5pt; }
p.contact { font-size: 9.8pt; line-height: 14.2pt; color: #4b5563; margin: 0; }
p.contact strong { color: #111827; }
h2 {
  font-size: 10.2pt; font-weight: 700; letter-spacing: 0.13em; text-transform: uppercase;
  margin: 8pt 0 5.5pt; padding-bottom: 3pt; border-bottom: 0.75pt solid #d1d5db;
  break-after: avoid;
}
h3 { font-size: 10.8pt; line-height: 1.25; font-weight: 700; margin: 6.5pt 0 1pt; break-after: avoid; }
h3 a { color: #111827; }
h3 em { color: #6b7280; }
h2 + h3 { margin-top: 0; }
p { margin: 0; }
p.date { color: #6b7280; break-after: avoid; }
ul { margin: 4pt 0 0; padding-left: 12.75pt; }
h2 + ul { margin-top: 0; }
li { margin: 0 0 2.9pt; break-inside: avoid; padding-left: 0; }
li em { color: #6b7280; }
`;

(async () => {
  const md = fs.readFileSync(input, 'utf8');
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${TITLE}</title><style>${CSS}</style></head><body>\n${toHtml(md)}\n</body></html>`;
  if (process.env.KEEP_HTML) fs.writeFileSync(output.replace(/\.pdf$/i, '.html'), html);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: output, format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false, tagged: true });
  await browser.close();
  console.log('wrote', output);
})();

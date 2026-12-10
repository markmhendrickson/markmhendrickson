// Tests for essay_to_platforms.js. Run from react-app: node --test scripts/essay-to-platforms/
// jsdom is a devDependency of this site (npm ci). To use another install, set JSDOM_PATH to its path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
let JSDOM;
try {
  ({ JSDOM } = require(process.env.JSDOM_PATH || 'jsdom'));
} catch (e) {
  throw new Error('jsdom not found. Run npm ci in react-app, or set JSDOM_PATH to a jsdom install.');
}

const BASE = 'https://example.com/posts/sample/';
const code = fs.readFileSync(path.join(here, 'essay_to_platforms.js'), 'utf8');
const convert = new Function('URL', code + '\nreturn essayToPlatforms;')(URL);
const fixture = fs.readFileSync(path.join(here, 'fixtures', 'essay.html'), 'utf8');

const load = (html) => new JSDOM(html, { url: BASE }).window.document;
const allUploads = (doc) => {
  const u = {};
  doc.querySelectorAll('img').forEach((i) => { u[new URL(i.getAttribute('src'), BASE).href] = { url: 'u', w: 1, h: 1 }; });
  return u;
};
const run = (html = fixture, uploads) => {
  const doc = load(html);
  return convert(doc, BASE, uploads || allUploads(doc));
};
const walk = (n, fn, parent) => { fn(n, parent); (n.content || []).forEach((c) => walk(c, fn, n.type)); };

test('the fixture converts with no warnings', () => {
  assert.deepEqual(run().warnings, []);
});

test('fails closed: an image that was not uploaded is reported', () => {
  const r = run(fixture, {});
  assert.ok(r.warnings.some((w) => w.startsWith('image not uploaded')));
});

test('fails closed: an element it does not understand is reported', () => {
  const r = run(fixture.replace('<hr>', '<table><tr><td>x</td></tr></table>'));
  assert.ok(r.warnings.includes('element not understood: TABLE'));
});

test('fails closed: a missing key takeaways box is reported', () => {
  const r = run(fixture.replace('<h5>Key takeaways</h5>', '<h6>Other</h6>'));
  assert.ok(r.warnings.includes('key takeaways box not found'));
});

test('a figure with no picture stays one quoted panel, not loose blocks', () => {
  const r = run();
  const quotes = r.substack.content.filter((n) => n.type === 'blockquote' && n.content[0].content[0].text === 'Approval request');
  assert.equal(quotes.length, 1);
  assert.equal(r.substack.content.filter((n) => n.type === 'ordered_list').length, 0);
  const texts = [];
  walk(quotes[0], (n) => { if (n.type === 'text') texts.push(n.text); });
  assert.ok(texts.includes('Approval request'));
  assert.ok(texts.includes('Pay the invoice'));
});

test('a bold that wraps a whole paragraph in a boxed note is dropped', () => {
  const r = run();
  const note = r.substack.content.find((n) => n.type === 'blockquote' && n.content[0].content[0].text === 'A boxed note');
  assert.ok(note, 'boxed note present');
  const body = note.content[1];
  assert.ok(body.content.every((c) => !(c.marks || []).some((m) => m.type === 'strong')));
});

test('no line break inside a caption and no empty blocks', () => {
  const r = run();
  let breaks = 0; let empty = 0;
  walk(r.substack, (n, parent) => {
    if (n.type === 'hard_break' && parent === 'caption') breaks += 1;
    if ((n.type === 'paragraph' || n.type === 'heading') && !(n.content || []).length) empty += 1;
  });
  assert.equal(breaks, 0);
  assert.equal(empty, 0);
});

test('headings keep their level and links become absolute', () => {
  const r = run();
  const levels = r.substack.content.filter((n) => n.type === 'heading').map((n) => n.attrs.level);
  assert.deepEqual(levels, [2, 3]);
  const hrefs = [];
  walk(r.substack, (n) => (n.marks || []).forEach((m) => { if (m.type === 'link') hrefs.push(m.attrs.href); }));
  assert.ok(hrefs.includes('https://example.com/x'));
  assert.ok(hrefs.includes('https://example.com/posts/other/'));
});

test('Medium output maps H2 to h3 and H3 to h4, with no empty tags, and lists pictures to upload', () => {
  const r = run();
  assert.match(r.mediumHtml, /<h3>A section heading<\/h3>/);
  assert.match(r.mediumHtml, /<h4>A sub-heading<\/h4>/);
  assert.equal((r.mediumHtml.match(/<(p|h3|h4|li|blockquote)><\/\1>/g) || []).length, 0);
  assert.equal(r.pictures.length, 2);
  assert.equal(r.pictures[1].caption, 'Figure 1 What the figure shows.');
});

// Fail-closed cases: each of these used to throw or drop content with no warning.
const inProse = (body) => fixture.replace(/<div class="post-prose">[\s\S]*<\/div>\n<\/article>/, '<div class="post-prose">' + body + '</div></article>');
const warns = (body) => run(inProse(body)).warnings;

test('a missing title header or post body is a warning, not a crash', () => {
  assert.ok(run('<article><div class="post-prose"><p>x</p></div></article>').warnings.includes('title header not found'));
  assert.ok(run('<article><header><h1>T</h1></header></article>').warnings.includes('post body (.post-prose) not found'));
});

test('a link with no usable href is reported and does not become a link to "null"', () => {
  const r = run(inProse('<p>See <a>this</a> and <a href="http://">that</a>.</p>'));
  assert.equal(r.warnings.filter((w) => w.startsWith('link without a usable href')).length, 2);
  const hrefs = [];
  walk(r.substack, (n) => (n.marks || []).forEach((m) => { if (m.type === 'link') hrefs.push(m.attrs.href); }));
  assert.ok(hrefs.every((h) => !h.endsWith('/null') && h !== 'http://'));
  assert.ok(!r.substack.content.some((n) => JSON.stringify(n).includes('"text":"this"') && JSON.stringify(n).includes('"link"')));
});

test('a nested list is reported instead of flattened silently', () => {
  assert.ok(warns('<ul><li>One<ul><li>a</li></ul></li></ul>').includes('nested list not supported'));
});

test('inline elements with no mapping are reported', () => {
  assert.ok(warns('<p>Run <code>x</code> now.</p>').includes('inline element not understood: CODE'));
});

test('boxed note content other than headings and paragraphs is reported', () => {
  assert.ok(warns('<aside><h4>H</h4><ul><li>lost</li></ul></aside>').includes('boxed note content not understood: UL'));
});

test('a figure with more than one picture is reported', () => {
  const r = run(inProse('<figure><img src="/a.png"><img src="/b.png"></figure>'), { 'https://example.com/a.png': { url: 'u', w: 1, h: 1 } });
  assert.ok(r.warnings.includes('figure with more than one picture'));
});

test('text-only mock-up lines are kept, not dropped', () => {
  const r = run(inProse('<figure><figcaption>Figure 2: a mock-up</figcaption><div><ol><li>Step one</li></ol></div></figure>'));
  const texts = [];
  walk(r.substack, (n) => { if (n.type === 'text') texts.push(n.text); });
  assert.ok(texts.includes('Step one'));
  assert.ok(texts.includes('Figure 2: a mock-up'));
});

test('empty headings are not emitted and a caption with no label has no line break', () => {
  const r = run(inProse('<h2></h2><h2><a href="#x"><svg></svg></a></h2><figure><img src="/i.png"><figcaption>One<br>Two</figcaption></figure>'), { 'https://example.com/i.png': { url: 'u', w: 1, h: 1 } });
  assert.equal(r.substack.content.filter((n) => n.type === 'heading').length, 0);
  assert.equal((r.mediumHtml.match(/<h3><\/h3>/g) || []).length, 0);
  let breaks = 0;
  walk(r.substack, (n, parent) => { if (n.type === 'hard_break' && parent === 'caption') breaks += 1; });
  assert.equal(breaks, 0);
});

test('a numbered list keeps its start number', () => {
  const r = run(inProse('<ol start="3"><li>c</li></ol>'));
  const ol = r.substack.content.find((n) => n.type === 'ordered_list');
  assert.equal(ol.attrs.start, 3);
});

test('Medium: a boxed note whose first paragraph is plain text does not lose it', () => {
  const r = run(inProse('<aside><p>See <a href="https://example.com/d">docs</a> for more</p><p>x</p></aside>'));
  assert.match(r.mediumHtml, /docs/);
  assert.doesNotMatch(r.mediumHtml, /<h4>See <\/h4>/);
});

test('the boxed note is a heading line plus normal paragraphs in Medium', () => {
  const r = run();
  assert.match(r.mediumHtml, /<h4>A boxed note<\/h4><blockquote>This whole paragraph is bold/);
});

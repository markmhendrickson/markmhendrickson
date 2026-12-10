// Tests for essay_to_platforms.js. Run from react-app: node --test scripts/essay-to-platforms/essay_to_platforms.test.mjs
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

// Review round 2 (Sites): losses that raised no warning on live pages.
const IMG = (...srcs) => Object.fromEntries(['/images/posts/sample-hero.png', ...srcs].map((s) => ['https://example.com' + s, { url: 'u', w: 1, h: 1 }]));
const linksOf = (r) => { const out = []; walk(r.substack, (n) => (n.marks || []).forEach((m) => { if (m.type === 'link') out.push([m.attrs.href, n.text]); })); return out; };

test('links in a picture caption label and in text beside the label are kept', () => {
  const r = run(inProse('<figure><img src="/i.png"><figcaption><span class="essay-paper-label"><a href="https://example.com/label">Attendance drop-off</a></span> A <a href="https://example.com/more">longer</a> caption</figcaption></figure>'), IMG('/i.png'));
  assert.deepEqual(r.warnings, []);
  const links = linksOf(r);
  assert.ok(links.some(([h, t]) => h === 'https://example.com/label' && t === 'Attendance drop-off'));
  assert.ok(links.some(([h]) => h === 'https://example.com/more'));
});

test('a link lost from a caption is caught even when the same address appears elsewhere on the page', () => {
  // The fixture already links https://example.com/x in the first paragraph. A caption label that links the same
  // address must still be present in the output, matched by its text.
  const html = inProse('<p>See <a href="https://example.com/x">first</a>.</p><figure><img src="/i.png"><figcaption><span class="essay-paper-label"><a href="https://example.com/x">Second</a></span></figcaption></figure>');
  const r = run(html, IMG('/i.png'));
  assert.deepEqual(r.warnings, []);
  assert.ok(linksOf(r).some(([h, t]) => h === 'https://example.com/x' && t === 'Second'));
});

test('a figure drawn as inline SVG, canvas or video is reported, not dropped silently', () => {
  assert.ok(warns('<figure><svg viewBox="0 0 10 10"><rect width="5" height="5"/></svg><figcaption>Diagram</figcaption></figure>').includes('figure is a drawing or media, not a mock-up'));
  assert.ok(warns('<figure><canvas></canvas></figure>').includes('figure is a drawing or media, not a mock-up'));
  assert.ok(warns('<figure><div><svg viewBox="0 0 10 10"></svg></div><figcaption>Diagram</figcaption></figure>').includes('figure has no text to convert (a drawing?)'));
});

test('an SVG icon inside a real text mock-up is allowed', () => {
  assert.deepEqual(warns('<figure><figcaption><p>Figure</p><p>A panel.</p></figcaption><div><svg viewBox="0 0 4 4" aria-hidden="true"></svg><h4>Assistant</h4><p>Hello there.</p></div></figure>'), []);
});

test('the audit reports text the rules dropped: loose text, list item extras, text beside the takeaways list', () => {
  assert.ok(warns('<div><p>kept</p>Loose words here</div>').some((w) => w.startsWith('content lost: Loose words here')));
  assert.ok(warns('<ul><li><p>Item</p><pre>code block text</pre></li></ul>').includes('list item content not understood'));
  const r = run(fixture.replace('</ul>\n  </aside>', '</ul><p>Stray takeaway note</p></aside>'));
  assert.ok(r.warnings.some((w) => w.startsWith('content lost: Stray takeaway note')));
});

test('a link around a picture is reported because the link would be lost', () => {
  const r = run(inProse('<figure><a href="https://example.com/big"><img src="/i.png"></a></figure>'), IMG('/i.png'));
  assert.ok(r.warnings.some((w) => w === 'content lost: link to https://example.com/big'));
});

test('only web and mail links are kept; a javascript: link is reported', () => {
  const r = run(inProse('<p><a href="javascript:alert(1)">bad</a> <a href="mailto:a@example.com">mail</a></p>'));
  assert.ok(r.warnings.some((w) => w.startsWith('link without a usable href: bad')));
  const hrefs = linksOf(r).map(([h]) => h);
  assert.ok(!hrefs.some((h) => h.startsWith('javascript:')));
  assert.ok(hrefs.includes('mailto:a@example.com'));
});

test('a picture with an unusable src is reported, not thrown', () => {
  const r = run(inProse('<figure><img src="http://"></figure>'), {});
  assert.ok(r.warnings.includes('picture with an unusable src'));
});

test('a line break in a caption or a heading becomes a space, not joined words', () => {
  const r = run(inProse('<h2>One<br>Two</h2><figure><img src="/i.png"><figcaption>Cap A<br>Cap B</figcaption></figure>'), IMG('/i.png'));
  const heading = r.substack.content.find((n) => n.type === 'heading');
  assert.equal(heading.content.map((c) => c.text).join(''), 'One Two');
  assert.equal(r.pictures[1].caption, 'Cap A Cap B');
});

test('Medium keeps a numbered list start number', () => {
  assert.match(run(inProse('<ol start="3"><li>c</li></ol>')).mediumHtml, /<ol start="3">/);
});

// Review round 3 (Waxwing, via Sites).
test('a paragraph holding only a line break is dropped, not kept as an empty paragraph', () => {
  const r = run(inProse('<p><br></p><p>kept</p>'));
  let empty = 0;
  walk(r.substack, (n) => { if (n.type === 'paragraph' && !(n.content || []).length) empty += 1; });
  assert.equal(empty, 0);
  assert.doesNotMatch(r.mediumHtml, /<p><br><\/p>/);
});

test('a numbered list starting at 0 keeps its start in both outputs', () => {
  const r = run(inProse('<ol start="0"><li>zero</li></ol>'));
  assert.equal(r.substack.content.find((n) => n.type === 'ordered_list').attrs.start, 0);
  assert.match(r.mediumHtml, /<ol start="0">/);
});

test('boxed-note text outside headings and paragraphs is reported, not dropped', () => {
  const r = run(inProse('<aside><h4>Note</h4><p>Kept.</p>Loose words in the note</aside>'));
  assert.ok(r.warnings.some((w) => w.startsWith('content lost: Loose words in the note')));
});

test('the Key takeaways box comes before the hero picture on purpose', () => {
  const r = run();
  const kinds = r.substack.content.map((n) => n.type);
  assert.ok(kinds.indexOf('bullet_list') < kinds.indexOf('captionedImage'));
});

// Review round 4 (Sites): Medium links, repeated text, double bold, drawings in a div.
test('Medium keeps links in picture captions (captionHtml) and in boxed-note headings', () => {
  const r = run(inProse('<figure><img src="/i.png"><figcaption><span class="essay-paper-label"><a href="https://example.com/label">Attendance</a></span> text</figcaption></figure><aside><h4><a href="https://example.com/h">Linked note</a></h4><p>Body.</p></aside>'), IMG('/i.png'));
  assert.deepEqual(r.warnings, []);
  assert.match(r.pictures[1].captionHtml, /<a href="https:\/\/example.com\/label">/);
  assert.equal(r.pictures[1].caption, 'Attendance text');
  assert.match(r.mediumHtml, /<h4><a href="https:\/\/example.com\/h">Linked note<\/a><\/h4>/);
});

test('repeated text cannot hide a loss: a dropped phrase that also starts a longer one is reported', () => {
  const r = run(inProse('<div>Read more<p>Read more about it</p></div>'));
  assert.ok(r.warnings.some((w) => w.startsWith('content lost: Read more')));
});

test('a sentence used twice is counted twice', () => {
  const r = run(inProse('<div>Same words here<p>Same words here</p></div>'));
  assert.ok(r.warnings.some((w) => w.startsWith('content lost: Same words here')));
});

test('a picture link is still reported when its address is linked elsewhere on the page', () => {
  const r = run(inProse('<p><a href="https://example.com/big">Big</a></p><figure><a href="https://example.com/big"><img src="/i.png"></a></figure>'), IMG('/i.png'));
  assert.ok(r.warnings.includes('content lost: link to https://example.com/big'));
});

test('bold inside an already bold heading does not get a second bold mark', () => {
  const r = run(inProse('<aside><h4><strong>Bold head</strong></h4><p>Body.</p></aside>'));
  const note = r.substack.content.find((n) => n.type === 'blockquote' && n.content[0].content[0].text === 'Bold head');
  assert.equal(note.content[0].content[0].marks.filter((m) => m.type === 'strong').length, 1);
});

test('a drawing in a figure part with no text is reported, an icon beside text is not', () => {
  assert.ok(warns('<figure><figcaption><p>Fig</p><p>Cap</p></figcaption><div><div><svg viewBox="0 0 4 4"></svg></div><div><p>Some text</p></div></div></figure>').includes('part of a figure is a drawing, not text'));
});

// Review round 5: body pictures are rendered as <p><button><img></button></p>.
test('a picture inside a button in a paragraph is converted as a picture', () => {
  const r = run(inProse('<p>Intro.</p><p><button><img src="/a.png" alt="A"></button></p>'), IMG('/a.png'));
  assert.deepEqual(r.warnings, []);
  assert.equal(r.pictures.length, 2); // the fixture hero plus this one
  assert.equal(r.pictures[1].alt, 'A');
});

test('a button with text in the post body is reported', () => {
  assert.ok(warns('<p>Intro.</p><p><button>Buy now</button></p>').includes('button not converted: Buy now'));
});

test('every picture on the page must be in the output', () => {
  const r = run(inProse('<p>Words <img src="/a.png"></p>'), IMG('/a.png'));
  assert.ok(r.warnings.some((w) => w.startsWith('pictures lost: the page has 2, the output has 1')));
});

test('the dry run reports a malformed picture address instead of crashing', async () => {
  const { execFileSync, spawnSync } = await import('node:child_process');
  const os = await import('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'essay-dry-'));
  const page = path.join(dir, 'page.html');
  fs.writeFileSync(page, inProse('<figure><img src="http://"></figure>'));
  const r = spawnSync(process.execPath, [path.join(here, 'dryrun_essay.cjs'), page, BASE], { env: process.env, encoding: 'utf8' });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /picture with an unusable src/);
  assert.doesNotMatch(r.stderr, /TypeError|Invalid URL/);
});

// Review round 6: a short list of supported elements, warn on the rest.
test('an element not on the supported list is reported wherever it sits', () => {
  assert.ok(warns('<p>Hello <svg><circle/></svg></p>').includes('element not on the supported list: svg (not marked aria-hidden)'));
  assert.ok(warns('<aside><h4>H</h4><p>t</p><video></video></aside>').includes('element not on the supported list: VIDEO'));
  assert.ok(warns('<p>Hello</p><iframe src="https://example.com/e"></iframe>').includes('element not on the supported list: IFRAME'));
});

test('a decorative svg (aria-hidden) is allowed and its contents are skipped', () => {
  assert.deepEqual(warns('<p>Hello <svg aria-hidden="true"><title>icon</title><circle/></svg></p>'), []);
});

test('text next to a picture inside a button is not skipped by the audit', () => {
  const r = run(inProse('<button><img src="/b.png">Some text</button>'), IMG('/b.png'));
  assert.ok(r.warnings.some((w) => w.startsWith('content lost: Some text')));
});

test('a picture that is a direct child of the title header is reported', () => {
  const html = fixture.replace('<header><h1>A sample essay</h1></header>', '<header><h1>A sample essay</h1><img src="/images/posts/sample-hero.png"></header>');
  assert.ok(run(html).warnings.includes('picture in the title header is not converted'));
  assert.ok(!run().warnings.includes('picture in the title header is not converted'));
});

test('picture descriptions (alt) survive', () => {
  const r = run(inProse('<figure><img src="/i.png" alt="A described picture"></figure>'), IMG('/i.png'));
  assert.equal(r.substack.content.filter((n) => n.type === 'captionedImage')[1].content[0].attrs.alt, 'A described picture');
  assert.equal(r.pictures[1].alt, 'A described picture');
});

test('odd spellings of javascript: and data: links are refused', () => {
  for (const href of ['JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,hi', 'vbscript:x']) {
    const r = run(inProse('<p><a href="' + href + '">bad</a></p>'));
    const hrefs = linksOf(r).map(([h]) => h);
    assert.ok(!hrefs.some((h) => /^(javascript|data|vbscript):/i.test(h)), href);
    assert.ok(r.warnings.some((w) => w.startsWith('link without a usable href')), href);
  }
});

// Decorative lines before headings are skipped; a real section break is kept.
test('a decorative hr (aria-hidden) is skipped and a plain hr is kept', () => {
  const r = run(inProse('<hr aria-hidden="true"><h2>Section</h2><p>Text.</p><hr><p>After.</p>'));
  assert.deepEqual(r.warnings, []);
  const rules = (n) => (n.type === 'horizontal_rule' ? 1 : 0) + (n.content || []).reduce((a, c) => a + rules(c), 0);
  const before = rules(run(inProse('<h2>Section</h2><p>Text.</p><hr><p>After.</p>')).substack);
  assert.equal(rules(r.substack), before);
  assert.equal((r.mediumHtml.match(/<hr>/g) || []).length, (run(inProse('<h2>Section</h2><p>Text.</p><hr><p>After.</p>')).mediumHtml.match(/<hr>/g) || []).length);
});

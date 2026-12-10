// Dry run of essay_to_platforms.js on a saved copy of a live post. Writes nothing online.
// usage: node dryrun_essay.cjs <page.html> <post url>   (jsdom from npm ci, or set JSDOM_PATH)
// Prints the warnings, block counts and checks the formatting rules the converter exists to keep.
const fs = require('fs');
const path = require('path');
const base = process.argv[3];
if (!process.argv[2] || !base) { console.error('usage: node dryrun_essay.cjs <page.html> <post url>'); process.exit(2); }
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = fs.readFileSync(process.argv[2], 'utf8');
const doc = new JSDOM(html, { url: base }).window.document;
const code = fs.readFileSync(path.join(__dirname, 'essay_to_platforms.js'), 'utf8');
const convert = new Function('URL', code + '\nreturn essayToPlatforms;')(URL);
const uploads = {};
doc.querySelectorAll('img').forEach((i) => { try { uploads[new URL(i.getAttribute('src'), base).href] = { url: 'x', w: 1, h: 1 }; } catch (e) { /* the converter reports an unusable src */ } });
const r = convert(doc, base, uploads);
const types = {}; let text = ''; let links = 0; let hbCaption = 0; let strongBodies = 0; let empty = 0;
const walk = (n, parent) => {
  types[n.type] = (types[n.type] || 0) + 1;
  if (n.type === 'text') { text += n.text; links += (n.marks || []).filter((m) => m.type === 'link').length; }
  if (n.type === 'hard_break' && parent === 'caption') hbCaption += 1;
  if ((n.type === 'paragraph' || n.type === 'heading') && !(n.content || []).length) empty += 1;
  (n.content || []).forEach((c) => walk(c, n.type));
};
walk(r.substack);
r.substack.content.filter((n) => n.type === 'blockquote').forEach((q) => q.content.forEach((p, j) => {
  if (j > 0 && p.content.length === 1 && (p.content[0].marks || []).some((m) => m.type === 'strong') && p.content[0].text.length > 60) strongBodies += 1;
}));
// Whitespace-stripped text and a checksum, to compare against the live page's text.
const s = text.replace(/\s+/g, '').replace(/ /g, '');
let h = 5381; for (const ch of s) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0;
console.log('warnings:', r.warnings);
console.log('chars', s.length, 'hash', h, 'links', links, 'pictures', types.captionedImage);
console.log('blocks', { heading: types.heading, blockquote: types.blockquote, ordered_list: types.ordered_list || 0, bullet_list: types.bullet_list });
console.log('captions with line break:', hbCaption, '| bold note bodies:', strongBodies, '| empty blocks:', empty);
const mediumEmpty = (r.mediumHtml.match(/<(p|h3|h4|li|blockquote)><\/\1>/g) || []).length;
console.log('medium: h3', (r.mediumHtml.match(/<h3>/g) || []).length, 'h4', (r.mediumHtml.match(/<h4>/g) || []).length, 'quotes', (r.mediumHtml.match(/<blockquote>/g) || []).length, 'empty', mediumEmpty, 'pictures to upload', r.pictures.length);
// Exit 1 when it is not safe to publish: any warning, or any of the formatting rules broken.
const problems = r.warnings.length + hbCaption + strongBodies + empty + mediumEmpty;
if (problems) { console.error('NOT SAFE TO PUBLISH: ' + problems + ' problem(s) above'); process.exit(1); }
console.log('ok: no warnings, no rule violations');

// Turns a rendered essay on markmhendrickson.com into a Substack body and Medium paste HTML.
// Run in the page of the live post: essayToPlatforms(document, location.href, uploads)
// uploads: { absoluteImageSrc: {url, w, h} } from Substack's image upload.
// Fails closed: an element it does not understand is reported in `warnings`;
// do not publish while `warnings` is non-empty.
//
// Rules added 2026-11-26 after the Constara launch post came out mis-formatted:
//  1. A figure with no image is an interface mock-up. Keep it as one quoted panel.
//     Never unroll it into loose paragraphs, headings, or numbered lists.
//  2. In a boxed note (aside), drop a bold that wraps a whole paragraph: the site
//     styles it as normal text.
//  3. No line break inside a Substack caption (it froze the editor).
//  4. Headings: H2 stays a section heading, H3 a sub-heading. No empty blocks.
function essayToPlatforms(doc, base, uploads) {
  const warnings = [];
  const ws = (s) => s.replace(/\s+/g, ' ');
  const txt = (el) => ws(el.textContent).trim();
  const T = (text, marks) => (marks && marks.length ? { type: 'text', marks, text } : { type: 'text', text });
  const BR = { type: 'hard_break' };
  const P = (content) => ({ type: 'paragraph', attrs: { textAlign: null }, content });
  const link = (href) => ({ type: 'link', attrs: { href, target: '_blank', rel: 'noopener noreferrer nofollow', class: null } });

  const INLINE_OK = new Set(['STRONG', 'B', 'EM', 'I', 'SPAN']);

  function inline(node, marks, out) {
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) {
        const t = ws(ch.textContent);
        if (t) out.push(T(t, marks.slice()));
        continue;
      }
      if (ch.nodeType !== 1) continue;
      const tag = ch.tagName.toUpperCase();
      if (tag === 'SVG' || tag === 'SCRIPT' || tag === 'BUTTON') continue;
      if (tag === 'BR') { out.push(BR); continue; }
      let m = marks;
      if (tag === 'A') {
        const href = ch.getAttribute('href');
        let abs = null;
        try { abs = href ? new URL(href, base).href : null; } catch (e) { abs = null; }
        if (abs) m = marks.concat([link(abs)]); else warnings.push('link without a usable href: ' + txt(ch));
      } else if (!INLINE_OK.has(tag)) warnings.push('inline element not understood: ' + tag);
      else if (tag === 'STRONG' || tag === 'B') m = marks.concat([{ type: 'strong' }]);
      else if (tag === 'EM' || tag === 'I') m = marks.concat([{ type: 'em' }]);
      inline(ch, m, out);
    }
    return out;
  }
  function trim(a) {
    while (a.length && a[0].type === 'text') { a[0].text = a[0].text.replace(/^\s+/, ''); if (a[0].text) break; a.shift(); }
    while (a.length && a[a.length - 1].type === 'text') { const l = a[a.length - 1]; l.text = l.text.replace(/\s+$/, ''); if (l.text) break; a.pop(); }
    return a;
  }
  const para = (el, marks) => { const c = trim(inline(el, marks || [], [])); return c.length ? [P(c)] : []; };
  const strongPara = (el) => (txt(el) ? [P([T(txt(el), [{ type: 'strong' }])])] : []);
  const heading = (el, level) => { const c = trim(inline(el, [], [])); return c.length ? [{ type: 'heading', attrs: { level }, content: c }] : []; };

  function list(el) {
    const ordered = el.tagName === 'OL';
    const items = [...el.children].filter((x) => x.tagName === 'LI').map((li) => {
      if (li.querySelector('ul,ol')) warnings.push('nested list not supported');
      const ps = [...li.children].filter((x) => x.tagName === 'P');
      if (ps.length && [...li.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) warnings.push('list item mixes text and paragraphs');
      return { type: 'list_item', content: ps.length ? ps.flatMap((p) => para(p)) : para(li) };
    }).filter((i) => i.content.length);
    if (!items.length) return [];
    return [Object.assign({ type: ordered ? 'ordered_list' : 'bullet_list', content: items }, ordered ? { attrs: { start: parseInt(el.getAttribute('start'), 10) || 1 } } : {})];
  }

  function imageFigure(f, img) {
    if (f.querySelectorAll('img').length > 1) warnings.push('figure with more than one picture');
    const src = new URL(img.getAttribute('src'), base).href;
    const u = uploads[src];
    if (!u) { warnings.push('image not uploaded: ' + src); return []; }
    const node = { type: 'captionedImage', content: [{ type: 'image2', attrs: { src: u.url, height: u.h, width: u.w, alt: img.getAttribute('alt') || null } }] };
    const cap = f.querySelector('figcaption');
    if (cap) {
      const label = cap.querySelector('.essay-paper-label');
      let content;
      if (label) {
        const rest = [...cap.children].filter((c) => c !== label).map(txt).join(' ').trim();
        content = [T(txt(label), [{ type: 'strong' }])].concat(rest ? [T(' ' + rest)] : []);
      } else content = trim(inline(cap, [], []).filter((n) => n.type !== 'hard_break'));
      if (content.length) node.content.push({ type: 'caption', content });
    }
    return [node];
  }

  // A run of <p> children read as "label, then value".
  function labelled(el, markType) {
    const ps = [...el.children].filter((c) => c.tagName === 'P');
    if (ps.length < 2 || ps.length !== el.children.length) return null;
    const rest = ps.slice(1).map(txt).join(' ');
    return P([T(txt(ps[0]), [{ type: markType }]), BR, T(rest)]);
  }

  function mockFigure(f) {
    const out = [];
    const cap = f.querySelector(':scope > figcaption');
    if (cap && cap.children.length) [...cap.children].forEach((c, i) => out.push(...(i === 0 ? strongPara(c) : para(c))));
    else if (cap) out.push(...strongPara(cap));
    const quoted = [];
    const walk = (el, inChat) => {
      const tag = el.tagName.toUpperCase();
      if (/^H[1-6]$/.test(tag) || tag === 'BUTTON') quoted.push(...strongPara(el));
      else if (tag === 'P') quoted.push(...para(el));
      else if (tag === 'LI' || tag === 'DIV') {
        const pair = labelled(el, inChat ? 'strong' : 'em');
        if (pair) quoted.push(pair);
        else if (!el.children.length) quoted.push(...para(el));
        else {
          [...el.childNodes].forEach((n) => { if (n.nodeType === 3 && n.textContent.trim()) warnings.push('mock-up text beside elements: ' + ws(n.textContent).trim().slice(0, 40)); });
          [...el.children].forEach((c) => walk(c, inChat));
        }
      } else if (tag === 'OL' || tag === 'UL') [...el.children].forEach((c) => walk(c, true));
      else if (tag !== 'SVG') warnings.push('mock-up element not understood: ' + tag);
    };
    [...f.children].filter((c) => c !== cap).forEach((c) => walk(c, false));
    if (quoted.length) out.push({ type: 'blockquote', content: quoted });
    return out;
  }

  function aside(el) {
    const inner = [];
    el.querySelectorAll('ul,ol,figure,table,blockquote,img,pre').forEach((x) => warnings.push('boxed note content not understood: ' + x.tagName));
    el.querySelectorAll('h1,h2,h3,h4,h5,h6,p').forEach((x) => {
      if (/^H/.test(x.tagName)) { inner.push(...strongPara(x)); return; }
      const whole = x.children.length === 1 && /^(STRONG|B)$/.test(x.children[0].tagName) && txt(x.children[0]) === txt(x);
      inner.push(...para(whole ? x.children[0] : x));
    });
    return inner.length ? [{ type: 'blockquote', attrs: { callout: true }, content: inner }] : [];
  }

  function block(el) {
    const tag = el.tagName.toUpperCase();
    switch (tag) {
      case 'P': return para(el);
      case 'H2': return heading(el, 2);
      case 'H3': case 'H4': return heading(el, 3);
      case 'HR': return [{ type: 'horizontal_rule' }];
      case 'UL': case 'OL': return list(el);
      case 'ASIDE': return aside(el);
      case 'FIGURE': { const img = el.querySelector('img'); return img ? imageFigure(el, img) : mockFigure(el); }
      case 'DIV': {
        const blocky = [...el.children].some((c) => /^(P|H\d|UL|OL|FIGURE|DIV|ASIDE|HR)$/.test(c.tagName));
        if (!blocky && el.querySelector('table,blockquote,img,pre')) { warnings.push('element not understood inside a div'); return []; }
        return blocky ? [...el.children].flatMap(block) : para(el);
      }
      case 'SVG': case 'SCRIPT': case 'STYLE': case 'BUTTON': return [];
      default: warnings.push('element not understood: ' + tag); return [];
    }
  }

  const content = [];
  const takeawaysHeading = doc.querySelector('h5');
  const takeaways = takeawaysHeading && takeawaysHeading.parentElement.querySelector('ul');
  if (takeaways) content.push(...strongPara(takeawaysHeading), ...list(takeaways));
  else warnings.push('key takeaways box not found');
  const h1 = doc.querySelector('h1');
  const header = h1 && h1.closest('header');
  const prose = doc.querySelector('.post-prose');
  if (!header) warnings.push('title header not found');
  else {
    const hero = [...header.parentElement.children].find((c) => c.tagName === 'FIGURE');
    if (hero) content.push(...block(hero));
  }
  if (!prose) warnings.push('post body (.post-prose) not found');
  else [...prose.children].forEach((c) => content.push(...block(c)));

  // Medium paste HTML. Pictures are not pasteable there, so they are listed for upload.
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const run = (n) => {
    if (n.type === 'hard_break') return '<br>';
    return (n.marks || []).reduceRight((h, m) => m.type === 'link' ? '<a href="' + esc(m.attrs.href) + '">' + h + '</a>' : '<' + m.type + '>' + h + '</' + m.type + '>', esc(n.text));
  };
  const inl = (n) => (n.content || []).map(run).join('');
  const pictures = [];
  const medium = (n, i) => {
    if (n.type === 'paragraph') {
      const label = i === 0 && n.content.length === 1 && takeaways;
      return label ? '<h4>' + esc(n.content[0].text) + '</h4>' : '<p>' + inl(n) + '</p>';
    }
    if (n.type === 'heading') { const t = n.attrs.level === 2 ? 'h3' : 'h4'; return '<' + t + '>' + inl(n) + '</' + t + '>'; }
    if (n.type === 'horizontal_rule') return '<hr>';
    if (n.type === 'bullet_list' || n.type === 'ordered_list') {
      const t = n.type === 'bullet_list' ? 'ul' : 'ol';
      return '<' + t + '>' + n.content.map((li) => '<li>' + li.content.map(inl).join('<br>') + '</li>').join('') + '</' + t + '>';
    }
    if (n.type === 'blockquote') {
      const head = (p) => p.content.length === 1 && p.content[0].type === 'text' && (p.content[0].marks || []).some((m) => m.type === 'strong');
      return n.content.map((p, j) => (n.attrs && n.attrs.callout && j === 0 && head(p) ? '<h4>' + esc(p.content[0].text) + '</h4>' : '<blockquote>' + inl(p) + '</blockquote>')).join('');
    }
    if (n.type === 'captionedImage') { pictures.push({ alt: n.content[0].attrs.alt, caption: n.content[1] ? n.content[1].content.map((c) => c.text).join('') : '' }); return ''; }
    warnings.push('no Medium rule for ' + n.type);
    return '';
  };
  const mediumHtml = content.map(medium).join('');
  const substack = { type: 'doc', content: content.map((n) => (n.type === 'blockquote' ? { type: n.type, content: n.content } : n)) };
  return { substack, mediumHtml, pictures, warnings };
}

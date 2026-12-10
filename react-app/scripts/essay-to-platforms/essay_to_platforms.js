// Turns a rendered essay on markmhendrickson.com into a Substack body and Medium paste HTML.
// Run in the page of the live post: essayToPlatforms(document, location.href, uploads)
// uploads: { absoluteImageSrc: {url, w, h} } from Substack's image upload.
// This file is one plain function with no imports so the same text can be pasted into a browser console;
// the tests and the dry run load it as text for that reason.
// Fails closed: anything it does not understand, and any text or link in the converted regions that is
// missing from the output, is reported in `warnings`. Do not publish while `warnings` is non-empty.
//
// Rules added 2026-11-26 after the Constara launch post came out mis-formatted:
//  1. A figure with no image is an interface mock-up. Keep it as one quoted panel.
//     Never unroll it into loose paragraphs, headings, or numbered lists.
//     A figure that is a drawing or media (not text) is reported, not converted.
//  2. In a boxed note (aside), drop a bold that wraps a whole paragraph: the site
//     styles it as normal text.
//  3. No line break inside a Substack caption (it froze the editor). A <br> becomes a space.
//  4. Headings: H2 stays a section heading, H3 a sub-heading. No empty blocks.
function essayToPlatforms(doc, base, uploads) {
  const warnings = [];
  const ws = (s) => s.replace(/\s+/g, ' ');
  const SKIP_TEXT = /^(SVG|SCRIPT|STYLE)$/;
  const textOf = (el) => {
    let s = '';
    for (const n of el.childNodes) {
      if (n.nodeType === 3) s += n.textContent;
      else if (n.nodeType === 1) {
        const t = n.tagName.toUpperCase();
        if (t === 'BR') s += ' ';
        else if (!SKIP_TEXT.test(t)) s += textOf(n);
      }
    }
    return s;
  };
  const txt = (el) => ws(textOf(el)).trim();
  const T = (text, marks) => (marks && marks.length ? { type: 'text', marks, text } : { type: 'text', text });
  const BR = { type: 'hard_break' };
  const noBreaks = (a) => a.map((n) => (n.type === 'hard_break' ? T(' ') : n));
  const P = (content) => ({ type: 'paragraph', attrs: { textAlign: null }, content });
  const link = (href) => ({ type: 'link', attrs: { href, target: '_blank', rel: 'noopener noreferrer nofollow', class: null } });
  // Only web and mail links are kept; a javascript: or data: link is reported.
  const safeHref = (href) => {
    if (!href) return null;
    try { const u = new URL(href, base); return /^(https?:|mailto:)$/.test(u.protocol) ? u.href : null; } catch (e) { return null; }
  };

  const INLINE_OK = new Set(['STRONG', 'B', 'EM', 'I', 'SPAN']);

  function inlineChild(ch, marks, out) {
    if (ch.nodeType === 3) {
      const t = ws(ch.textContent);
      if (t) out.push(T(t, marks.slice()));
      return;
    }
    if (ch.nodeType !== 1) return;
    const tag = ch.tagName.toUpperCase();
    if (tag === 'SVG' || tag === 'SCRIPT') return;
    if (tag === 'BUTTON') { if (txt(ch) || ch.querySelector('img')) warnings.push('button not converted: ' + txt(ch).slice(0, 40)); return; }
    if (tag === 'BR') { out.push(BR); return; }
    let m = marks;
    if (tag === 'A') {
      const abs = safeHref(ch.getAttribute('href'));
      if (abs) m = marks.concat([link(abs)]); else warnings.push('link without a usable href: ' + txt(ch));
    } else if (!INLINE_OK.has(tag)) warnings.push('inline element not understood: ' + tag);
    else if (tag === 'STRONG' || tag === 'B') m = marks.some((x) => x.type === 'strong') ? marks : marks.concat([{ type: 'strong' }]);
    else if (tag === 'EM' || tag === 'I') m = marks.some((x) => x.type === 'em') ? marks : marks.concat([{ type: 'em' }]);
    inline(ch, m, out);
  }
  function inline(node, marks, out) {
    for (const ch of node.childNodes) inlineChild(ch, marks, out);
    return out;
  }
  function trim(a) {
    // Leading and trailing spaces and line breaks go, so a paragraph holding only a <br> is empty and dropped.
    while (a.length && a[0].type === 'hard_break') a.shift();
    while (a.length && a[a.length - 1].type === 'hard_break') a.pop();
    while (a.length && a[0].type === 'text') { a[0].text = a[0].text.replace(/^\s+/, ''); if (a[0].text) break; a.shift(); }
    while (a.length && a[a.length - 1].type === 'text') { const l = a[a.length - 1]; l.text = l.text.replace(/\s+$/, ''); if (l.text) break; a.pop(); }
    while (a.length && a[0].type === 'hard_break') a.shift();
    while (a.length && a[a.length - 1].type === 'hard_break') a.pop();
    return a;
  }
  const para = (el, marks) => { const c = trim(inline(el, marks || [], [])); return c.length ? [P(c)] : []; };
  const strongPara = (el) => { const c = trim(noBreaks(inline(el, [{ type: 'strong' }], []))); return c.length ? [P(c)] : []; };
  const heading = (el, level) => { const c = trim(noBreaks(inline(el, [], []))); return c.length ? [{ type: 'heading', attrs: { level }, content: c }] : []; };

  function list(el) {
    const ordered = el.tagName === 'OL';
    const items = [...el.children].filter((x) => x.tagName === 'LI').map((li) => {
      if (li.querySelector('ul,ol')) warnings.push('nested list not supported');
      if (li.querySelector('pre,blockquote,img,table')) warnings.push('list item content not understood');
      const ps = [...li.children].filter((x) => x.tagName === 'P');
      if (ps.length && [...li.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) warnings.push('list item mixes text and paragraphs');
      return { type: 'list_item', content: ps.length ? ps.flatMap((p) => para(p)) : para(li) };
    }).filter((i) => i.content.length);
    if (!items.length) return [];
    const start = parseInt(el.getAttribute('start'), 10);
    return [Object.assign({ type: ordered ? 'ordered_list' : 'bullet_list', content: items }, ordered ? { attrs: { start: Number.isNaN(start) ? 1 : start } } : {})];
  }

  function imageFigure(f, img) {
    if (f.querySelectorAll('img').length > 1) warnings.push('figure with more than one picture');
    let src;
    try { src = new URL(img.getAttribute('src'), base).href; } catch (e) { warnings.push('picture with an unusable src'); return []; }
    const u = uploads[src];
    if (!u) { warnings.push('image not uploaded: ' + src); return []; }
    const node = { type: 'captionedImage', content: [{ type: 'image2', attrs: { src: u.url, height: u.h, width: u.w, alt: img.getAttribute('alt') || null } }] };
    const cap = f.querySelector('figcaption');
    if (cap) {
      const label = cap.querySelector('.essay-paper-label');
      const content = [];
      // Two neighbouring boxes (the label and a span, say) are joined with one space; ordinary text is left as is.
      const boxy = (c) => c === label || (c.nodeType === 1 && /^(SPAN|DIV|P)$/.test(c.tagName.toUpperCase()));
      let prev = null;
      for (const ch of cap.childNodes) {
        const piece = [];
        if (ch === label) inline(label, [{ type: 'strong' }], piece); else inlineChild(ch, [], piece);
        if (!piece.length || piece.every((n) => n.type === 'text' && !n.text.trim())) continue;
        if (content.length && prev && boxy(prev) && boxy(ch)) content.push(T(' '));
        content.push(...piece);
        prev = ch;
      }
      const c = trim(noBreaks(content));
      if (c.length) node.content.push({ type: 'caption', content: c });
    }
    return [node];
  }

  // A run of <p> children read as "label, then value".
  function labelled(el, markType) {
    const ps = [...el.children].filter((c) => c.tagName === 'P');
    if (ps.length < 2 || ps.length !== el.children.length) return null;
    const rest = [];
    ps.slice(1).forEach((p, i) => { if (i) rest.push(T(' ')); inline(p, [], rest); });
    return P(trim([...inline(ps[0], [{ type: markType }], []), BR, ...rest]));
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
        if (!txt(el) && el.querySelector('svg,canvas,video')) { warnings.push('part of a figure is a drawing, not text'); return; }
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
    if (!quoted.length) warnings.push('figure has no text to convert (a drawing?)');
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

  // The site renders a body picture as <p><button><img></button></p>; that is a picture, not a button.
  function paragraphPicture(el) {
    if (txt(el)) { warnings.push('picture inside a paragraph that also has text'); return para(el); }
    return imageFigure(el, el.querySelector('img'));
  }

  function block(el) {
    const tag = el.tagName.toUpperCase();
    switch (tag) {
      case 'P': return el.querySelector('img') ? paragraphPicture(el) : para(el);
      case 'H2': return heading(el, 2);
      case 'H3': case 'H4': return heading(el, 3);
      // The site draws a decorative line (aria-hidden) before section headings; a real section break has no aria-hidden.
      case 'HR': return el.getAttribute('aria-hidden') === 'true' ? [] : [{ type: 'horizontal_rule' }];
      case 'UL': case 'OL': return list(el);
      case 'ASIDE': return aside(el);
      case 'FIGURE': {
        const img = el.querySelector('img');
        if (img) return imageFigure(el, img);
        if (el.querySelector('canvas,video,[role="img"]:not(svg)') || [...el.children].some((c) => c.tagName.toUpperCase() === 'SVG')) {
          warnings.push('figure is a drawing or media, not a mock-up');
          return [];
        }
        return mockFigure(el);
      }
      case 'DIV': {
        const blocky = [...el.children].some((c) => /^(P|H\d|UL|OL|FIGURE|DIV|ASIDE|HR)$/.test(c.tagName));
        if (!blocky && el.querySelector('table,blockquote,img,pre')) { warnings.push('element not understood inside a div'); return []; }
        return blocky ? [...el.children].flatMap(block) : para(el);
      }
      case 'BUTTON': {
        const img = el.querySelector('img');
        if (img) return imageFigure(el, img);
        if (txt(el)) warnings.push('button not converted: ' + txt(el).slice(0, 40));
        return [];
      }
      case 'SVG': case 'SCRIPT': case 'STYLE': return [];
      default: warnings.push('element not understood: ' + tag); return [];
    }
  }

  const content = [];
  const regions = [];
  const takeawaysHeading = doc.querySelector('h5');
  const takeaways = takeawaysHeading && takeawaysHeading.parentElement.querySelector('ul');
  if (takeaways) { content.push(...strongPara(takeawaysHeading), ...list(takeaways)); regions.push(takeawaysHeading.parentElement); }
  else warnings.push('key takeaways box not found');
  const h1 = doc.querySelector('h1');
  const header = h1 && h1.closest('header');
  const prose = doc.querySelector('.post-prose');
  if (!header) warnings.push('title header not found');
  else {
    const hero = [...header.parentElement.children].find((c) => c.tagName === 'FIGURE');
    if (hero) { content.push(...block(hero)); regions.push(hero); }
    if ([...header.children].some((c) => c.tagName.toUpperCase() === 'IMG')) warnings.push('picture in the title header is not converted');
  }
  if (!prose) warnings.push('post body (.post-prose) not found');
  else { [...prose.children].forEach((c) => content.push(...block(c))); regions.push(prose); }

  // Medium paste HTML. Pictures are not pasteable there, so they are listed for upload.
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const run = (n) => {
    if (n.type === 'hard_break') return '<br>';
    return (n.marks || []).reduceRight((h, m) => m.type === 'link' ? '<a href="' + esc(m.attrs.href) + '">' + h + '</a>' : '<' + m.type + '>' + h + '</' + m.type + '>', esc(n.text));
  };
  const inl = (n) => (n.content || []).map(run).join('');
  // A heading line is already bold in Medium, so its bold mark is dropped but its links and emphasis stay.
  const inlHead = (n) => (n.content || []).map((c) => run(c.type === 'text' ? Object.assign({}, c, { marks: (c.marks || []).filter((m) => m.type !== 'strong') }) : c)).join('');
  const pictures = [];
  const medium = (n, i) => {
    if (n.type === 'paragraph') {
      const label = i === 0 && n.content.length === 1 && takeaways;
      return label ? '<h4>' + inlHead(n) + '</h4>' : '<p>' + inl(n) + '</p>';
    }
    if (n.type === 'heading') { const t = n.attrs.level === 2 ? 'h3' : 'h4'; return '<' + t + '>' + inl(n) + '</' + t + '>'; }
    if (n.type === 'horizontal_rule') return '<hr>';
    if (n.type === 'bullet_list' || n.type === 'ordered_list') {
      const t = n.type === 'bullet_list' ? 'ul' : 'ol';
      const start = n.attrs && n.attrs.start !== 1 ? ' start="' + n.attrs.start + '"' : '';
      return '<' + t + start + '>' + n.content.map((li) => '<li>' + li.content.map(inl).join('<br>') + '</li>').join('') + '</' + t + '>';
    }
    if (n.type === 'blockquote') {
      const head = (p) => p.content.length === 1 && p.content[0].type === 'text' && (p.content[0].marks || []).some((m) => m.type === 'strong');
      return n.content.map((p, j) => (n.attrs && n.attrs.callout && j === 0 && head(p) ? '<h4>' + inlHead(p) + '</h4>' : '<blockquote>' + inl(p) + '</blockquote>')).join('');
    }
    if (n.type === 'captionedImage') {
      const cap = n.content[1];
      // `caption` is plain text; `captionHtml` keeps the caption's links for pasting.
      pictures.push({ alt: n.content[0].attrs.alt, caption: cap ? cap.content.map((c) => c.text).join('') : '', captionHtml: cap ? inl(cap) : '' });
      return '';
    }
    warnings.push('no Medium rule for ' + n.type);
    return '';
  };
  const mediumHtml = content.map(medium).join('');
  const substack = { type: 'doc', content: content.map((n) => (n.type === 'blockquote' ? { type: n.type, content: n.content } : n)) };
  // Audit: every text node and link in the converted regions must be in BOTH outputs, counted by occurrence,
  // so repeated words cannot hide a loss. This catches anything the rules above dropped without saying so.
  const strip = (t) => t.replace(/\s+/g, '');
  const srcTexts = [];
  const srcLinks = [];
  const gather = (el) => {
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { const t = strip(n.textContent); if (t) srcTexts.push({ t, shown: ws(n.textContent).trim() }); }
      else if (n.nodeType === 1) {
        const tag = n.tagName.toUpperCase();
        if (/^(SVG|SCRIPT|STYLE|H1)$/.test(tag)) continue; // the title is not part of the body
        if (tag === 'A' && (txt(n) || n.querySelector('img'))) {
          const abs = safeHref(n.getAttribute('href'));
          if (abs) srcLinks.push({ href: abs, probe: strip(textOf(n)).slice(0, 12) });
        }
        gather(n);
      }
    }
  };
  regions.forEach(gather);
  // The converter handles this list of elements and warns on every other one, so a kind of content
  // nobody thought of cannot be dropped silently. A drawing must be marked aria-hidden (decorative).
  const OK_TAGS = new Set(['H2', 'H3', 'H4', 'H5', 'P', 'DIV', 'UL', 'OL', 'LI', 'A', 'STRONG', 'B', 'EM', 'I', 'SPAN', 'BR', 'HR', 'IMG', 'FIGURE', 'FIGCAPTION', 'ASIDE', 'BUTTON']);
  const badTags = new Set();
  const checkTags = (el) => {
    for (const c of el.children) {
      const t = c.tagName.toUpperCase();
      if (t === 'SVG') { if (c.getAttribute('aria-hidden') !== 'true') badTags.add('svg (not marked aria-hidden)'); continue; }
      if (!OK_TAGS.has(t)) badTags.add(t);
      checkTags(c);
    }
  };
  regions.forEach(checkTags);
  badTags.forEach((t) => warnings.push('element not on the supported list: ' + t));
  const srcImgs = new Set();
  regions.forEach((r) => r.querySelectorAll('img').forEach((i) => srcImgs.add(i)));
  let outImgs = 0;
  const countImgs = (n) => { if (n.type === 'captionedImage') outImgs += 1; (n.content || []).forEach(countImgs); };
  content.forEach(countImgs);
  if (srcImgs.size !== outImgs) warnings.push('pictures lost: the page has ' + srcImgs.size + ', the output has ' + outImgs);
  srcTexts.sort((x, y) => y.t.length - x.t.length); // longest first, so a short phrase cannot eat part of a longer one
  const check = (label, hay, runs) => {
    const lost = [];
    srcTexts.forEach((s) => { const i = hay.indexOf(s.t); if (i < 0) lost.push(s.shown); else hay = hay.slice(0, i) + hay.slice(i + s.t.length); });
    srcLinks.forEach((l) => {
      const i = runs.findIndex((r) => r.href === l.href && (!l.probe ? false : (r.t.includes(l.probe) || (r.t && l.probe.includes(r.t)))));
      if (i < 0) lost.push('link to ' + l.href); else runs.splice(i, 1);
    });
    lost.slice(0, 8).forEach((w) => warnings.push(label + w.slice(0, 80)));
    if (lost.length > 8) warnings.push(label + 'and ' + (lost.length - 8) + ' more');
  };
  const subText = [];
  const subRuns = [];
  const collect = (n) => {
    if (n.type === 'text') subText.push(n.text);
    (n.marks || []).forEach((m) => { if (m.type === 'link') subRuns.push({ href: m.attrs.href, t: strip(n.text || '') }); });
    (n.content || []).forEach(collect);
  };
  content.forEach(collect);
  check('content lost: ', strip(subText.join('')), subRuns);
  // Medium: parse the HTML and the picture captions back, and compare the same way.
  const box = doc.createElement('div');
  box.innerHTML = mediumHtml + pictures.map((p) => '<p>' + p.captionHtml + '</p>').join('');
  check('Medium output lost: ', strip(box.textContent), [...box.querySelectorAll('a[href]')].map((a) => ({ href: a.getAttribute('href'), t: strip(a.textContent) })));

  return { substack, mediumHtml, pictures, warnings };
}

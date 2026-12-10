# Essay to Substack and Medium

`essay_to_platforms.js` turns a rendered essay on this site into a Substack body (editor JSON) and Medium paste HTML. It runs in the browser on the live post: `essayToPlatforms(document, location.href, uploads)`, where `uploads` maps each absolute image URL to `{url, w, h}` from Substack's image upload. The file is one plain function with no imports so the same text can be pasted into a browser console. The tests and the dry run load it as text for that reason.

It fails closed. Anything it does not understand is added to `warnings`. After converting, it also checks that every text node and link in the Key takeaways box, the hero figure and the post body is in both outputs, the Substack body and the Medium HTML (picture captions included), counted by occurrence so repeated words cannot hide a loss, and warns on anything missing. Medium has no picture upload by paste, so `pictures` lists each picture with its `caption` as plain text and `captionHtml` with the caption's links. Do not publish while `warnings` is not empty.

Formatting rules it keeps (found when the Constara launch post cross-posted badly):

1. A figure with no picture is an interface mock-up. It stays one quoted panel, never loose paragraphs, headings, or numbered lists. A figure that is a drawing or media (an inline SVG, canvas or video) is reported, not converted.
2. In a boxed note, a bold that wraps a whole paragraph is dropped, because the site shows it as normal text.
3. No line break inside a Substack caption. A line break becomes a space.
4. H2 stays a section heading, H3 a sub-heading. No empty blocks.

## Check it

From `react-app`, after `npm ci` (jsdom is a devDependency; set `JSDOM_PATH` to use another install). Name the file, because passing the folder only works on Node 20:

```bash
node --test scripts/essay-to-platforms/essay_to_platforms.test.mjs
```

CI runs the same command (`verify.yml`). The tests use a synthetic page in `fixtures/essay.html`. To dry-run a real post, save its page HTML and run:

```bash
node scripts/essay-to-platforms/dryrun_essay.cjs page.html https://markmhendrickson.com/posts/<slug>/
```

The dry run writes nothing online. It prints the warnings and counts, checks the formatting rules above, and exits 1 when there is any warning or violation.

## What it converts

It converts these elements: `h2`, `h3`, `h4`, `h5`, `p`, `div`, `ul`, `ol`, `li`, `a`, `strong`, `b`, `em`, `i`, `span`, `br`, `hr`, `img`, `figure`, `figcaption`, `aside`, `button`, and an `svg` marked `aria-hidden="true"` (decorative; its contents are skipped). It warns on every other element in the title figure, the Key takeaways box and the post body, so a drawing, video, iframe, canvas, table or code block cannot be dropped silently. A picture that is a direct child of the title header is reported too.

Decorative lines (`<hr aria-hidden="true">`, which the site draws before section headings) are skipped; a plain `<hr>` is kept as a horizontal rule on both platforms.

## What it reports instead of converting

Nested lists, inline elements it has no mapping for (code, superscript, strikethrough and similar), boxed-note content other than headings and paragraphs, list items holding code blocks, quotations or pictures, figures with more than one picture, figures that are drawings, links with no usable address (only web and mail links are kept), a picture with an unusable address, a missing title header or post body, and any text or link it dropped. A `<button>` holding a picture (how the site renders a body picture) is converted as a picture; a button with text in the post body is reported, while buttons inside a text mock-up are kept as a line. Every picture on the page must be in the output, or it warns. H4 in the body is treated as a sub-heading like H3. Medium has no marker for where a picture goes: `pictures` lists them in page order for manual placement.

## Order and what is not converted

The output starts with the Key takeaways box, then the hero picture, then the post body. That is the order a Substack post is built in and it is deliberate; it differs from the page, where the hero comes first. Anything in the title header besides the title and the hero figure (a subtitle, a call-to-action link, a date) is not converted. Add it by hand if the post needs it.

## Which posts convert

Most older posts will not convert. Run on 95 saved live posts, only 19 came out with no warning. The common stops are inline code, quotations, code blocks, and posts with no Key takeaways box. They stop safely with a warning. Pasting into the real Substack and Medium editors has not been tested here.

## Scope

This tool only prepares text. Posting to Substack or Medium is a separate step that needs approval for the exact text each time.

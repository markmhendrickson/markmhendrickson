# Essay to Substack and Medium

`essay_to_platforms.js` turns a rendered essay on this site into a Substack body (editor JSON) and Medium paste HTML. It runs in the browser on the live post: `essayToPlatforms(document, location.href, uploads)`, where `uploads` maps each absolute image URL to `{url, w, h}` from Substack's image upload.

It fails closed. Anything it does not understand is added to `warnings`. Do not publish while `warnings` is not empty.

Formatting rules it keeps (found when the Constara launch post cross-posted badly):

1. A figure with no picture is an interface mock-up. It stays one quoted panel, never loose paragraphs, headings, or numbered lists.
2. In a boxed note, a bold that wraps a whole paragraph is dropped, because the site shows it as normal text.
3. No line break inside a Substack caption.
4. H2 stays a section heading, H3 a sub-heading. No empty blocks.

## Check it

From `react-app`, after `npm ci` (jsdom is a devDependency; set `JSDOM_PATH` to use another install):

```bash
node --test scripts/essay-to-platforms/
```

The tests use a synthetic page in `fixtures/essay.html`. To dry-run a real post, save its page HTML and run:

```bash
node scripts/essay-to-platforms/dryrun_essay.cjs page.html https://markmhendrickson.com/posts/<slug>/
```

The dry run writes nothing online. It prints the warnings and counts, checks the formatting rules above, and exits 1 when there is any warning or violation.

## What it reports instead of converting

Nested lists, inline elements it has no mapping for (code, superscript, strikethrough and similar), boxed-note content other than headings and paragraphs, figures with more than one picture, links with no usable address, and a missing title header or post body. H4 in the body is treated as a sub-heading like H3. Medium has no marker for where a picture goes: `pictures` lists them in page order for manual placement.

## Scope

This tool only prepares text. Posting to Substack or Medium is a separate step that needs approval for the exact text each time.

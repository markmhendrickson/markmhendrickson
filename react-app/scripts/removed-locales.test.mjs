import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { buildLocales, removedLocales as removed } from './build-locales.mjs'

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(app, 'dist')

test('build publishes only selected locale routes, discovery links, feeds and assets', () => {
  const sitemap = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8')
  const pages = ['index.html', 'posts/index.html', ...buildLocales.filter((locale) => locale !== 'en').flatMap((locale) => [`${locale}/index.html`, `${locale}/posts/index.html`])]
  const documents = pages.map((page) => new JSDOM(fs.readFileSync(path.join(dist, page), 'utf8')).window.document)
  const expectedTags = new Set(['en-US', 'es-ES', 'ca-ES', 'en', 'es', 'ca'])
  for (const locale of removed) {
    assert(!fs.existsSync(path.join(dist, locale)), `${locale}: no page, feed or Markdown directory`)
    assert(!fs.existsSync(path.join(dist, 'api', `posts.${locale}.json`)), `${locale}: no public post cache`)
    assert(!fs.existsSync(path.join(dist, 'api', `agent.${locale}.json`)), `${locale}: no public agent cache`)
    assert(!sitemap.includes(`https://markmhendrickson.com/${locale}/`), `${locale}: no sitemap route`)
    for (const file of ['robots.txt', 'llms.txt', 'llms-full.txt', 'rss.xml']) {
      const content = fs.readFileSync(path.join(dist, file), 'utf8')
      assert(!content.includes(`https://markmhendrickson.com/${locale}/`), `${locale}: no ${file} route`)
    }
  }
  for (const doc of documents) {
    const tags = new Set([...doc.querySelectorAll('link[hreflang]')].map((link) => link.getAttribute('hreflang')))
    assert([...tags].every((tag) => expectedTags.has(tag) || tag === 'x-default'), 'alternates use only active locales')
    assert([...doc.querySelectorAll('meta[property="og:locale:alternate"]')].every((meta) => ['en_US', 'es_ES', 'ca_ES'].includes(meta.content)), 'Open Graph alternates use only active locales')
    assert([...doc.querySelectorAll('a[href]')].every((link) => !removed.some((locale) => link.getAttribute('href').startsWith(`/${locale}/`))), 'language navigation excludes retired locales')
  }
  assert(sitemap.includes('https://markmhendrickson.com/es/'))
  assert(sitemap.includes('https://markmhendrickson.com/ca/'))
  assert(fs.existsSync(path.join(dist, 'es', 'rss.xml')))
  assert(fs.existsSync(path.join(dist, 'ca', 'rss.xml')))
  const root = documents[0]
  assert(root.querySelector('link[hreflang="es-ES"]'))
  assert(root.querySelector('link[hreflang="ca-ES"]'))
  for (const doc of [documents[2], documents[4]]) {
    assert(doc.querySelector('link[hreflang="es-ES"]'), 'localized home links to Spanish')
    assert(doc.querySelector('link[hreflang="ca-ES"]'), 'localized home links to Catalan')
  }
})

test('client and SSR bundles exclude retired locale metadata and translated post caches', () => {
  const js = [
    ...fs.readdirSync(path.join(dist, 'assets')).filter((name) => name.endsWith('.js'))
      .map((name) => fs.readFileSync(path.join(dist, 'assets', name), 'utf8')),
    fs.readFileSync(path.join(dist, 'server/entry-server.js'), 'utf8'),
  ].join('\n')
  for (const retiredText of ['Русский', 'Deutsch', 'ar_AR', 'zh-CN']) {
    assert(!js.includes(retiredText), `retired locale UI metadata excluded: ${retiredText}`)
  }
  const posts = (locale) => JSON.parse(fs.readFileSync(path.join(app, 'cache', `posts.${locale}.json`), 'utf8'))
  const englishBody = new Map(posts('en').map((post) => [post.canonicalSlug, post.body]))
  for (const locale of removed) {
    // Posts published after the language was retired carry the English body there, so sample a translated one.
    const phrase = posts(locale)
      .filter((post) => typeof post.body === 'string' && post.body.length > 200)
      .map((post) => ({ text: post.body.slice(0, 120), english: englishBody.get(post.canonicalSlug) }))
      .find(({ text, english }) => english && !english.startsWith(text))?.text
    assert(phrase, `${locale}: a translated post to sample`)
    assert(!js.includes(phrase), `${locale}: localized post body excluded from JS`)
  }
})

const ogLocaleByLocale = { en: 'en_US', es: 'es_ES', ca: 'ca_ES' }

function prerenderedPages(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'server' ? [] : prerenderedPages(full)
    return entry.name === 'index.html' ? [full] : []
  })
}

function metaContents(html, property) {
  return [...html.matchAll(/<meta\b[^>]*>/g)]
    .map((match) => match[0])
    .filter((tag) => tag.includes(`property="${property}"`))
    .map((tag) => /content="([^"]*)"/.exec(tag)?.[1])
}

test('each prerendered page carries exactly one og:locale for its language, with the other locales as alternates', () => {
  // dist/p/ holds only the generated short-link redirect stubs (noindex, no Open
  // Graph tags; generate-short-links.mjs rewrites that directory), not pages of the site.
  // dist/withings-callback/ is a static file copied from public/, noindex, with no Open Graph tags, and shipped byte for byte.
  const pages = prerenderedPages(dist)
    .filter((file) => !['p', 'withings-callback'].some((dir) => path.relative(dist, file).startsWith(`${dir}${path.sep}`)))
  const counts = { en: 0, es: 0, ca: 0 }
  for (const file of pages) {
    const route = path.relative(dist, file)
    const locale = buildLocales.find((code) => code !== 'en' && route.startsWith(`${code}${path.sep}`)) ?? 'en'
    const html = fs.readFileSync(file, 'utf8')
    const expected = ogLocaleByLocale[locale]
    assert.deepEqual(metaContents(html, 'og:locale'), [expected], `${route}: one og:locale ${expected}`)
    const alternates = Object.values(ogLocaleByLocale).filter((value) => value !== expected).sort()
    assert.deepEqual(metaContents(html, 'og:locale:alternate').sort(), alternates, `${route}: og:locale:alternate lists only the other locales`)
    counts[locale] += 1
  }
  for (const locale of buildLocales) assert(counts[locale] > 0, `${locale}: prerendered pages checked`)
  const constara = {
    'es/posts/lanzamiento-de-constara/index.html': 'es_ES',
    'ca/posts/launching-constara/index.html': 'ca_ES',
    'posts/launching-constara/index.html': 'en_US',
  }
  for (const [page, expected] of Object.entries(constara)) {
    const html = fs.readFileSync(path.join(dist, page), 'utf8')
    assert.deepEqual(metaContents(html, 'og:locale'), [expected], `${page}: og:locale ${expected}`)
  }
})

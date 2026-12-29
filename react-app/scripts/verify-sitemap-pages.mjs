#!/usr/bin/env node
/**
 * Verify that every URL in dist/sitemap.xml is a page worth indexing. Run after prerender in build:ci.
 *
 * Each HTML URL must have a prerendered dist/<path>/index.html whose #root holds an <h1> or real body text,
 * and must have a self-referencing canonical. Redirect-only routes (src/lib/redirect-only-routes.mjs)
 * have an empty shell. File URLs (llms.txt, llms-full.txt) only need to exist. Anything unreadable fails the build.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isRedirectOnlyPath } from '../src/lib/redirect-only-routes.mjs'
import { availableLocales } from './build-locales.mjs'

export const SITE_ORIGIN = 'https://markmhendrickson.com'
/** Visible #root text (scripts and tags stripped) a page without an <h1> needs to count as real content. */
export const MIN_BODY_TEXT_CHARS = 200

export function sitemapLocs(xml) {
  return [...String(xml).matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map((match) => match[1])
}

/** Null when the prerendered HTML has an <h1> or real body text in #root; otherwise the reason it does not. */
export function renderedContentProblem(html) {
  const start = html.indexOf('<div id="root">')
  if (start === -1) return 'no #root element'
  const end = html.indexOf('</body>', start)
  const body = html
    .slice(start + '<div id="root">'.length, end === -1 ? undefined : end)
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
  if (/<h1[\s>]/i.test(body)) return null
  const text = body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  if (text.length >= MIN_BODY_TEXT_CHARS) return null
  return `no <h1> and only ${text.length} characters of rendered text`
}

/** dist-relative file for a sitemap URL path: `/es/meet/` -> `es/meet/index.html`, `/llms.txt` -> `llms.txt`. */
export function distRelForPath(pathname) {
  if (/\/[^/]+\.[a-z0-9]+$/i.test(pathname)) return { rel: pathname.slice(1), isFile: true }
  const segs = pathname.split('/').filter(Boolean)
  return { rel: segs.length ? `${segs.join('/')}/index.html` : 'index.html', isFile: false }
}

/** Require exactly one canonical for every indexed HTML page. */
export function canonicalProblem(html, url) {
  const links = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((match) => match[0])
    .filter((tag) => /\brel=["']canonical["']/i.test(tag))
  if (links.length !== 1) return `expected one canonical link, found ${links.length}`
  const href = links[0].match(/\bhref=["']([^"']+)["']/i)?.[1]
  if (href !== url) return `canonical ${href ?? '(missing href)'} differs from sitemap URL`
  return null
}

/**
 * Problems with a sitemap, as `{ url, reason }`. `readDistFile(rel)` returns the file text, or null when it is missing.
 * An empty or unparseable sitemap is itself a problem, so a broken input can never pass silently.
 */
export function sitemapProblems(sitemapXml, readDistFile, localePrefixes) {
  const locs = sitemapLocs(sitemapXml)
  if (!locs.length) return [{ url: 'sitemap.xml', reason: 'no <loc> entries' }]
  const problems = []
  for (const url of locs) {
    if (!url.startsWith(`${SITE_ORIGIN}/`)) {
      problems.push({ url, reason: `not under ${SITE_ORIGIN}/` })
      continue
    }
    const pathname = url.slice(SITE_ORIGIN.length)
    if (isRedirectOnlyPath(pathname, localePrefixes)) {
      problems.push({ url, reason: 'redirect-only route (client-side Navigate, empty prerendered shell)' })
      continue
    }
    const { rel, isFile } = distRelForPath(pathname)
    const text = readDistFile(rel)
    if (text == null) {
      problems.push({ url, reason: `missing dist/${rel}` })
      continue
    }
    if (isFile) continue
    const canonicalReason = canonicalProblem(text, url)
    if (canonicalReason) problems.push({ url, reason: `${canonicalReason} in dist/${rel}` })
    const reason = renderedContentProblem(text)
    if (reason) problems.push({ url, reason: `${reason} in dist/${rel}` })
  }
  return problems
}

function main() {
  const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
  const readDistFile = (rel) => {
    try {
      return fs.readFileSync(path.join(distDir, rel), 'utf-8')
    } catch (e) {
      if (e?.code === 'ENOENT') return null
      throw e
    }
  }
  const sitemapXml = readDistFile('sitemap.xml')
  if (sitemapXml == null) {
    console.error('verify-sitemap: dist/sitemap.xml is missing')
    process.exit(1)
  }
  // Every known locale, not only the built ones: a wider prefix set can only flag more redirect-only URLs.
  const problems = sitemapProblems(sitemapXml, readDistFile, availableLocales)
  if (problems.length) {
    for (const { url, reason } of problems) console.error(`verify-sitemap: ${url} — ${reason}`)
    console.error(`verify-sitemap: ${problems.length} sitemap URL(s) failed`)
    process.exit(1)
  }
  console.log(`verify-sitemap: OK — ${sitemapLocs(sitemapXml).length} sitemap URLs, each a rendered page or listed file`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()

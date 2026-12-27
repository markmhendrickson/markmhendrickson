import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { REDIRECT_ONLY_ROUTES, isRedirectOnlyPath } from '../src/lib/redirect-only-routes.mjs'
import { renderedContentProblem, sitemapLocs, sitemapProblems } from './verify-sitemap-pages.mjs'

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(appRoot, 'dist')
const locales = ['es', 'ca']
const page = (root) => `<html><body><div id="root">${root}</div><script type="module" src="/a.js"></script></body></html>`
const realPage = page('<main><h1>Meet</h1><p>Book a call.</p></main>')
const shell = page('')
const sitemap = (...paths) =>
  `<urlset>${paths.map((p) => `<url><loc>https://markmhendrickson.com${p}</loc></url>`).join('')}</urlset>`

test('redirect-only paths match in every locale, with or without the trailing slash', () => {
  for (const p of ['/about', '/about/', '/es/about/', '/ca/schedule', '/posts/customer-development-with-agents/',
    '/es/posts/personalized-customer-research-with-agents/']) {
    assert.equal(isRedirectOnlyPath(p, locales), true, p)
  }
  for (const p of ['/', '/meet/', '/es/', '/posts/customer-research-through-agents/', '/posts/about/', '/es/aboutx/']) {
    assert.equal(isRedirectOnlyPath(p, locales), false, p)
  }
})

test('the route table builds every <Navigate> route from REDIRECT_ONLY_ROUTES', () => {
  const app = fs.readFileSync(path.join(appRoot, 'src/App.tsx'), 'utf8')
  const localized = app.slice(app.indexOf('function LocalizedAppRoutes'), app.indexOf('const routes ='))
  assert.match(localized, /REDIRECT_ONLY_ROUTES\.map\(/)
  assert.equal([...localized.matchAll(/<Navigate\b/g)].length, 1, 'a hand-written <Navigate> route bypasses REDIRECT_ONLY_ROUTES')
  assert.deepEqual(REDIRECT_ONLY_ROUTES.map((r) => r.path).sort(), [
    '/about', '/posts/customer-development-with-agents', '/posts/personalized-customer-research-with-agents', '/schedule',
  ])
})

test('rendered content: an <h1> or real body text passes; an empty or script-only #root fails', () => {
  assert.equal(renderedContentProblem(realPage), null)
  assert.equal(renderedContentProblem(page(`<form><p>${'Confirm your subscription. '.repeat(10)}</p></form>`)), null)
  assert.match(renderedContentProblem(shell), /no <h1> and only 0 characters/)
  assert.match(renderedContentProblem(page('<script type="application/json">{"title":"<h1>x</h1>"}</script>')), /no <h1>/)
  assert.match(renderedContentProblem('<html><body></body></html>'), /no #root/)
})

test('sitemap problems: redirect-only, shell, missing and off-site URLs fail; pages and listed files pass', () => {
  const files = { 'meet/index.html': realPage, 'es/about/index.html': realPage, 'timeline/index.html': shell, 'llms.txt': 'x' }
  const read = (rel) => files[rel] ?? null
  const problems = sitemapProblems(
    sitemap('/meet/', '/llms.txt', '/es/about/', '/timeline/', '/songs/') + '<loc>https://example.com/x/</loc>',
    read,
    locales,
  )
  assert.deepEqual(problems.map((p) => p.url), [
    'https://markmhendrickson.com/es/about/',
    'https://markmhendrickson.com/timeline/',
    'https://markmhendrickson.com/songs/',
    'https://example.com/x/',
  ])
  assert.match(problems[0].reason, /redirect-only/, 'a redirect-only route fails even if its HTML looked real')
  assert.match(problems[1].reason, /no <h1>/)
  assert.match(problems[2].reason, /missing dist\/songs\/index\.html/)
  assert.deepEqual(sitemapProblems(sitemap('/meet/', '/llms.txt'), read, locales), [])
})

test('an empty or unparseable sitemap fails closed', () => {
  assert.deepEqual(sitemapProblems('', () => realPage, locales), [{ url: 'sitemap.xml', reason: 'no <loc> entries' }])
  assert.equal(sitemapProblems('<urlset></urlset>', () => realPage, locales).length, 1)
})

test('a build lists no redirect-only address and passes the sitemap check', { skip: !fs.existsSync(path.join(distDir, 'sitemap.xml')) && 'no dist/ build' }, () => {
  const locs = sitemapLocs(fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8'))
  for (const p of ['/about/', '/schedule/', '/posts/customer-development-with-agents/', '/posts/personalized-customer-research-with-agents/']) {
    for (const prefix of ['', '/es', '/ca']) {
      assert.ok(!locs.includes(`https://markmhendrickson.com${prefix}${p}`), `${prefix}${p} is listed`)
    }
  }
  assert.ok(locs.includes('https://markmhendrickson.com/meet/'), 'the redirect target is still listed')
  assert.ok(locs.includes('https://markmhendrickson.com/llms.txt') && locs.includes('https://markmhendrickson.com/llms-full.txt'))
  // The redirect routes still prerender so the client-side redirect keeps working.
  for (const rel of ['about/index.html', 'es/schedule/index.html', 'posts/customer-development-with-agents/index.html']) {
    assert.ok(fs.existsSync(path.join(distDir, rel)), rel)
  }
  execFileSync(process.execPath, ['scripts/verify-sitemap-pages.mjs'], { cwd: appRoot, stdio: 'pipe' })
})

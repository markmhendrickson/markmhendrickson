import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pagePath = path.join(root, 'public/withings-callback/index.html')
const robotsPath = path.join(root, 'public/robots.txt')
const distDir = path.join(root, 'dist')

const readPage = () => fs.readFileSync(pagePath, 'utf8')

const requiredMeta = [
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="robots" content="noindex, nofollow, noarchive">',
  '<meta name="referrer" content="no-referrer">',
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">`,
]

const forbiddenTag = /<(script|form|a|link|img|iframe|object|embed|base|meta\s+http-equiv="refresh")[\s>\/]/i

test('the callback page carries every required meta tag', () => {
  const html = readPage()
  for (const tag of requiredMeta) assert.ok(html.includes(tag), `missing ${tag}`)
  assert.ok(html.includes('<title>Copy this address</title>'), 'missing title')
})

test('the callback page contains no scripts, forms, links, images or frames', () => {
  const match = forbiddenTag.exec(readPage())
  assert.equal(match, null, `forbidden tag present: ${match && match[0]}`)
})

test('the callback page shows the instruction sentence verbatim', () => {
  assert.ok(
    readPage().includes(
      "Copy the full address from your browser's address bar, then paste it into the terminal prompt.",
    ),
  )
})

test('robots.txt disallows the callback path', () => {
  assert.match(fs.readFileSync(robotsPath, 'utf8'), /^Disallow: \/withings-callback\/$/m)
})

test('a build ships the page and keeps it out of the sitemap', { skip: !fs.existsSync(distDir) && 'no dist/ build' }, () => {
  assert.ok(fs.existsSync(path.join(distDir, 'withings-callback/index.html')), 'dist page missing')
  assert.equal(fs.readFileSync(path.join(distDir, 'withings-callback/index.html'), 'utf8'), readPage(), 'the build ships the page byte for byte')
  const sitemapPath = path.join(distDir, 'sitemap.xml')
  assert.ok(fs.existsSync(sitemapPath), 'dist/sitemap.xml missing')
  assert.ok(!fs.readFileSync(sitemapPath, 'utf8').includes('withings-callback'), 'sitemap lists the callback page')
})

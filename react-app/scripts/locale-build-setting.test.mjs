import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('one production setting selects English, Spanish and Catalan for Vite and prerender', (t) => {
  const setting = readFileSync(path.join(app, '.env.production'), 'utf8').trim()
  assert.equal(setting, 'VITE_WEBSITE_LOCALES=en,es,ca')
  assert.equal(loadEnv('production', app, 'VITE_').VITE_WEBSITE_LOCALES, 'en,es,ca')

  const dir = mkdtempSync(path.join(tmpdir(), 'website-locales-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const routesFile = path.join(dir, 'routes.json')
  const { WEBSITE_LOCALES, VITE_WEBSITE_LOCALES, ...env } = process.env
  execFileSync(process.execPath, ['server.js', '--list-post-routes-out', routesFile], {
    cwd: app,
    env: { ...env, NODE_ENV: 'production' },
  })
  const routes = JSON.parse(readFileSync(routesFile, 'utf8'))
  assert(routes.some((route) => route.startsWith('/es/posts/')))
  assert(routes.some((route) => route.startsWith('/ca/posts/')))
  assert(!routes.some((route) => /^\/(zh|hi|ar|fr|pt|ru|bn|ur|id|de)\//.test(route)))
})

test('the translation check covers the shipped languages, and only those', (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'website-translations-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(path.join(dir, 'scripts'))
  mkdirSync(path.join(dir, 'cache'))
  cpSync(path.join(app, 'scripts/validate_post_translations.py'), path.join(dir, 'scripts/validate_post_translations.py'))

  const english = { slug: 'a-post', canonicalSlug: 'a-post', published: true, title: 'A post', excerpt: 'What it is', summary: 'The point', body: 'This is the body of the post' }
  const translated = (locale) => ({ ...english, title: `${locale} title`, excerpt: `${locale} excerpt`, summary: `${locale} summary`, body: `${locale} text` })
  const write = (name, posts) => writeFileSync(path.join(dir, 'cache', name), JSON.stringify(posts))
  const check = (setting) => {
    writeFileSync(path.join(dir, '.env.production'), setting)
    const { status, stdout, stderr } = spawnSync('python3', ['scripts/validate_post_translations.py'], { cwd: dir, encoding: 'utf8' })
    return { status, output: stdout + stderr }
  }
  write('posts.json', [english])
  write('posts.en.json', [english])
  for (const locale of ['es', 'ca']) write(`posts.${locale}.json`, [translated(locale)])
  // A retired language still holding the English text does not block a post.
  write('posts.zh.json', [english])

  const shipped = 'VITE_WEBSITE_LOCALES=en,es,ca\n'
  const passing = check(shipped)
  assert.equal(passing.status, 0, passing.output)
  assert.match(passing.output, /locales: es, ca\)/)

  // A shipped language left in English, or with no entry, still fails.
  write('posts.ca.json', [english])
  assert.match(check(shipped).output, /ca: untranslated fallback content/)
  assert.equal(check(shipped).status, 1)
  write('posts.ca.json', [])
  assert.match(check(shipped).output, /ca: missing entries/)
  assert.equal(check(shipped).status, 1)
  write('posts.ca.json', [translated('ca')])

  // Bringing a language back brings its check back.
  assert.match(check('VITE_WEBSITE_LOCALES=en,es,ca,zh\n').output, /zh: untranslated fallback content/)

  // A missing, unusable or ambiguous setting is an error, never a pass. Vite lets a later line win, accepts
  // `export` and spaces, and lets a quoted value swallow the lines after it, so the file may hold nothing but
  // the one plain line. Otherwise this check could read a different list from the build.
  const key = 'VITE_WEBSITE_LOCALES'
  const refusedSettings = [
    '', `${key}=\n`, `${key}=en\n`, `${key}=en,en\n`, `${key}=es,ca\n`, `${key}=en,,ca\n`, `${key}=en,es,es\n`,
    `${key}=en,es\n${key}=en,es,ca\n`,
    `${key}=en,es\nexport ${key}=en,es,ca\n`,
    `${key}=en,es\n  ${key} = en,es,ca\n`,
    `${key}=en,es\n${key}: en,es,ca\n`,
    `export ${key}=en,es,ca\n`,
    `${key}="en,es,ca"\n`,
    ...['"', "'", '`'].map((quote) => `OTHER=${quote}\n${key}=en,es,ca\n${quote}\n`),
    `# a comment\n${key}=en,es,ca\n`,
    `${key}=en,es,ca\nOTHER=1\n`,
    `${key}=en,es,ca \n`,
    `\uFEFF${key}=en,es,ca\n`,
  ]
  for (const setting of refusedSettings) {
    const refused = check(setting)
    assert.equal(refused.status, 1, `refused: ${JSON.stringify(setting)}`)
    assert.match(refused.output, /must contain only VITE_WEBSITE_LOCALES/)
  }
})

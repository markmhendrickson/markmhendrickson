import assert from 'node:assert/strict'
import {test} from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {JSDOM} from 'jsdom'
import {createPostMarkdownRepository} from './post-markdown.mjs'
import { buildLocales } from './build-locales.mjs'
const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dist=process.env.WEBSITE_TEST_DIST??path.join(app,'dist')
const {render}=await import(pathToFileURL(path.join(dist,'server/entry-server.js')).href)
const essay='your-agents-need-a-system-of-record',locales=buildLocales
function assertStrip(html,locale){
 const d=new JSDOM(html).window.document,strip=d.querySelectorAll('article .essay-product-strip');assert.equal(strip.length,1,`${locale}: once in article`)
 const link=strip[0].querySelector('a');assert.equal(link.getAttribute('href'),`https://neotoma.io/${locale==='es'?'es':'en'}/`);assert(link.textContent.trim().length>0)
 assert.equal(strip[0].querySelector('[role="img"]').getAttribute('aria-label'),'Neotoma')
 assert.deepEqual([...strip[0].querySelectorAll('img')].map(n=>n.getAttribute('src')),['/brand/neotoma/n2-nav-light.svg','/brand/neotoma/n2-nav-dark.svg'])
 assert(strip[0].compareDocumentPosition(d.querySelector('article h1'))&4,'product reference precedes title')
 assert(strip[0].closest('header'),'product strip stays in article header')
 assert.equal(d.querySelectorAll('main > header .essay-product-strip').length,0,'no duplicate sticky-header brand')
 return link.textContent.trim()
}
test('essay product strip appears above title once across every locale and editorial query',()=>{
 const labels=[];for(const locale of locales)for(const query of ['', '?design=editorial']){const route=`${locale==='en'?'':'/'+locale}/posts/${essay}/${query}`;labels.push(assertStrip(render(route),locale))}
 assert(labels.includes('Visit Neotoma'));assert(labels.includes('Visitar Neotoma'));assert.equal(new Set(labels).size,locales.length,'all built locales have an authored label')
 const editorial=render(`/posts/${essay}/`,{}, {postBody:'![Opening art](/images/posts/neotoma-paper/hero.png "hero")\n\nEssay body.'})
 assertStrip(editorial,'en');assert(new JSDOM(editorial).window.document.querySelector('article > header.post-takeover'),'hero editorial header also retains strip')
})
test('unrelated posts, homepage, draft preview and Markdown do not acquire product promotion',()=>{
 for(const route of ['/','/posts/three-types-of-design/','/es/posts/three-types-of-design/','/posts/missing-post/'])assert(!render(route).includes('essay-product-strip'),route)
 assert(!render('/posts/draft-strip-fixture/',{}, {unlistedPost:{slug:'draft-strip-fixture',title:'Preview',published:true,body:'Preview body'}}).includes('essay-product-strip'))
 const repo=createPostMarkdownRepository(app);for(const locale of locales){const markdown=repo.resolve(essay,locale);assert(markdown);assert(!markdown.includes('essay-product-strip'));assert(!markdown.includes('/brand/neotoma/'));assert(!markdown.includes('Visit Neotoma'))}
})
test('both accepted solid N2 logo files match their provenance exactly',()=>{
 const provenance=JSON.parse(fs.readFileSync(path.join(app,'public/brand/neotoma/PROVENANCE.json')))
 assert(provenance.identity.includes('Retained sheets'));assert.equal(provenance.source_commit,'2aed03818f5742e34d4bbc24d7a09662db76dd20')
 for(const[name,spec]of Object.entries(provenance.files)){const bytes=fs.readFileSync(path.join(app,'public/brand/neotoma',name));assert.equal(createHash('sha256').update(bytes).digest('hex'),spec.sha256);assert(!bytes.toString().includes('<text'),'accepted outlined lockup without font/network dependency')}
})
test('the Ateles essay links its repository above the title in every shipped language',()=>{
 const labels={en:'View on GitHub',es:'Ver en GitHub',ca:'Mostra a GitHub'}
 assert.deepEqual([...locales].sort(),Object.keys(labels).sort(),'every shipped language has a checked label')
 for(const locale of locales)for(const query of ['', '?design=editorial']){
  const d=new JSDOM(render(`${locale==='en'?'':'/'+locale}/posts/who-said-the-agent-could/${query}`)).window.document
  const strip=d.querySelectorAll('article .essay-product-strip');assert.equal(strip.length,1,`${locale}: once in article`)
  const links=strip[0].querySelectorAll('a');assert.equal(links.length,1);assert.equal(links[0].getAttribute('href'),'https://github.com/markmhendrickson/ateles')
  assert.equal(links[0].textContent.trim(),labels[locale]);assert.equal(strip[0].querySelector('[role="img"]').getAttribute('aria-label'),'Ateles')
  assert.deepEqual([...strip[0].querySelectorAll('img')].map(n=>n.getAttribute('src')),['/brand/ateles/a2-nav-light.svg','/brand/ateles/a2-nav-dark.svg'],'A2 lockup replaces the GitHub icon')
  assert(strip[0].compareDocumentPosition(d.querySelector('article h1'))&4,'link precedes title')
 }
})
test('Ateles essay strip shows the A2 lockup in every locale and keeps its GitHub button',()=>{
 const labels={en:'View on GitHub',es:'Ver en GitHub',ca:'Mostra a GitHub'}
 for(const[locale,label]of Object.entries(labels)){
  const d=new JSDOM(render(`${locale==='en'?'':'/'+locale}/posts/who-said-the-agent-could/`)).window.document,strip=d.querySelectorAll('article .essay-product-strip')
  assert.equal(strip.length,1,`${locale}: once in article`)
  assert.equal(strip[0].querySelector('[role="img"]').getAttribute('aria-label'),'Ateles')
  assert.deepEqual([...strip[0].querySelectorAll('img')].map(n=>[n.getAttribute('src'),n.getAttribute('alt')]),[['/brand/ateles/a2-nav-light.svg',''],['/brand/ateles/a2-nav-dark.svg','']])
  assert.equal(strip[0].querySelectorAll('svg.lucide-github').length,0,`${locale}: no GitHub icon in the strip`)
  const link=strip[0].querySelector('a');assert.equal(link.getAttribute('href'),'https://github.com/markmhendrickson/ateles');assert.equal(link.textContent.trim(),label)
  assert.equal(link.querySelectorAll('svg.lucide-external-link').length,1)
 }
})
test('both accepted solid A2 logo files match their provenance exactly',()=>{
 const provenance=JSON.parse(fs.readFileSync(path.join(app,'public/brand/ateles/PROVENANCE.json')))
 assert(provenance.identity.includes('A2'));assert.equal(provenance.source_commit,'a487e735946514faefb7eb27440996ac48c84264')
 assert.deepEqual(Object.keys(provenance.files).sort(),['a2-nav-dark.svg','a2-nav-light.svg'])
 for(const[name,spec]of Object.entries(provenance.files)){const bytes=fs.readFileSync(path.join(app,'public/brand/ateles',name));assert.equal(createHash('sha256').update(bytes).digest('hex'),spec.sha256);assert(!bytes.toString().includes('<text'),'accepted outlined lockup without font/network dependency')}
})
test('site footer product cards show the dark Neotoma and Ateles lockups',()=>{
 for(const route of ['/','/posts/who-said-the-agent-could/','/es/posts/three-types-of-design/']){
  const cards=[...new JSDOM(render(route)).window.document.querySelectorAll('footer.bg-zinc-950 a')]
  assert.equal(cards.length,2,`${route}: two product cards`)
  assert.deepEqual(cards.map(c=>[...c.querySelectorAll('img')].map(n=>[n.getAttribute('src'),n.getAttribute('alt')])),[[['/brand/neotoma/n2-nav-dark.svg','']],[['/brand/ateles/a2-nav-dark.svg','']]])
  assert.deepEqual(cards.map(c=>c.querySelector('.sr-only')?.textContent),['Neotoma','Ateles'],`${route}: card names stay available to screen readers`)
  for(const c of cards)assert.equal(c.querySelectorAll('svg.lucide-file-check-2, svg.lucide-network, svg.lucide-file-check').length,0)
 }
})

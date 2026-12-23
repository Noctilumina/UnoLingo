// Builds the Cultuur course (with the sayings, scripts/cultuur/spreekwoord.mjs): public/cultuur/items.json from the topic files in scripts/cultuur/.
//
//   node scripts/build-cultuur.mjs            the items, using pictures already fetched
//   node scripts/build-cultuur.mjs --images   also fetch missing pictures from Wikimedia Commons
//
// The pictures (see wikimedia.mjs) go in public/cultuur/img/; who made them and their licences in
// scripts/cultuur/credits.json, shown with the picture in the app.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchImages } from './wikimedia.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const pub = path.join(here, '..', 'public', 'cultuur')
const imgDir = path.join(pub, 'img')
const creditsFile = path.join(here, 'cultuur', 'credits.json')

const topics = ['feest', 'eten', 'kunst', 'gebouw', 'koning', 'politiek', 'gewoonte', 'spreekwoord', 'sport', 'boek']
// Which picture question a topic's items get by default (an item can set its own `pk`).
const defaultPk = { feest: 'none', eten: 'eten', kunst: 'none', gebouw: 'plek', koning: 'none', politiek: 'none', gewoonte: 'none', spreekwoord: 'none', sport: 'none', boek: 'none' }

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const items = []
for (const topic of topics) {
  const { default: list } = await import(`./cultuur/${topic}.mjs`)
  for (const it of list) {
    // Sayings have no questions of their own: theirs are made from the meaning and the left-out word.
    if ((it.q ?? []).some((q) => q.length !== 5 || new Set(q.slice(1)).size !== 4)) throw new Error(`vraag klopt niet bij ${it.n}`)
    items.push({ id: `cu-${topic}-${slug(it.n)}`, topic, ...it })
  }
}
const ids = new Set(items.map((i) => i.id))
if (ids.size !== items.length) throw new Error('dubbele id')

const credits = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, 'utf8')) : {}

if (process.argv.includes('--images')) {
  await fetchImages(items, imgDir, credits)
  fs.writeFileSync(creditsFile, JSON.stringify(credits, null, 2) + '\n')
}

const out = items.map((it) => {
  const c = credits[it.id]
  const pic = c && fs.existsSync(path.join(imgDir, c.file)) ? c : null
  return {
    id: it.id,
    topic: it.topic,
    name: it.n,
    sub: it.s,
    ...(it.m ? { month: it.m } : {}),
    text: it.t,
    words: it.w,
    qs: it.q ?? [],
    ...(it.b ? { saying: { ...(it.g ? { group: it.g } : {}), wrong: it.mw, blank: it.b, blankWrong: it.bw, literal: it.l, example: it.v } } : {}),
    pk: it.pk ?? defaultPk[it.topic],
    ...(pic ? { img: `cultuur/img/${pic.file}`, credit: { by: pic.by, licence: pic.licence, source: pic.source } } : {}),
  }
})
fs.mkdirSync(pub, { recursive: true })
fs.writeFileSync(path.join(pub, 'items.json'), JSON.stringify(out))
console.log(`${out.length} onderwerpen, ${out.filter((o) => o.img).length} met een plaatje`)

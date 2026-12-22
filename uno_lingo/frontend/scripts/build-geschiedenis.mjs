// Builds the Geschiedenis course: public/geschiedenis/items.json from the files per tijdvak in
// scripts/geschiedenis/ (tv1.mjs … tv10.mjs).
//
//   node scripts/build-geschiedenis.mjs            the items, using pictures already fetched
//   node scripts/build-geschiedenis.mjs --images   also fetch missing pictures from Wikimedia Commons
//
// The pictures (see wikimedia.mjs) go in public/geschiedenis/img/; who made them and their
// licences in scripts/geschiedenis/credits.json, shown with the picture in the app.
// PNG pictures were turned into JPEG on a white background afterwards (with System.Drawing on
// Windows), as the PNG thumbnails of paintings and maps were several times bigger; credits.json
// names the .jpg files.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchImages } from './wikimedia.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const pub = path.join(here, '..', 'public', 'geschiedenis')
const imgDir = path.join(pub, 'img')
const creditsFile = path.join(here, 'geschiedenis', 'credits.json')

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const items = []
for (let tv = 1; tv <= 10; tv++) {
  const file = path.join(here, 'geschiedenis', `tv${tv}.mjs`)
  if (!fs.existsSync(file)) continue
  const { default: list } = await import(`./geschiedenis/tv${tv}.mjs`)
  // In order of time, so new items come in that order.
  for (const it of [...list].sort((a, b) => a.y - b.y)) {
    if (it.q.some((q) => q.length !== 5 || new Set(q.slice(1)).size !== 4)) throw new Error(`vraag klopt niet bij ${it.n}`)
    if (typeof it.y !== 'number' || !it.o) throw new Error(`jaartal of volgorde ontbreekt bij ${it.n}`)
    items.push({ id: `ge-${tv}-${slug(it.n)}`, tv, ...it })
  }
}
const ids = new Set(items.map((i) => i.id))
if (ids.size !== items.length) throw new Error('dubbele id: ' + items.map((i) => i.id).filter((x, i, a) => a.indexOf(x) !== i))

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
    tv: it.tv,
    name: it.n,
    sub: it.s,
    year: it.y,
    ...(it.e !== undefined ? { end: it.e } : {}),
    ...(it.c ? { circa: true } : {}),
    order: it.o,
    ...(it.yq ? { yq: it.yq } : {}),
    people: it.p ?? [],
    person: it.pk === 'persoon',
    text: it.t,
    words: it.w,
    qs: it.q,
    ...(pic ? { img: `geschiedenis/img/${pic.file}`, credit: { by: pic.by, licence: pic.licence, source: pic.source } } : {}),
  }
})
fs.mkdirSync(pub, { recursive: true })
fs.writeFileSync(path.join(pub, 'items.json'), JSON.stringify(out))
console.log(`${out.length} gebeurtenissen en personen, ${out.filter((o) => o.img).length} met een plaatje`)

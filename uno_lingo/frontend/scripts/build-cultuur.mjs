// Builds the Cultuur course: public/cultuur/items.json from the topic files in scripts/cultuur/.
//
//   node scripts/build-cultuur.mjs            the items, using pictures already fetched
//   node scripts/build-cultuur.mjs --images   also fetch missing pictures from Wikimedia Commons
//
// A picture is the lead image of the item's nl.wikipedia article, if it lives on Commons under a
// free licence (public domain, CC0, CC BY or CC BY-SA). It is saved 480 px wide as
// public/cultuur/img/<id>.<ext>; who made it and its licence go in scripts/cultuur/credits.json,
// and are shown with the picture in the app.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const pub = path.join(here, '..', 'public', 'cultuur')
const imgDir = path.join(pub, 'img')
const creditsFile = path.join(here, 'cultuur', 'credits.json')

const topics = ['feest', 'eten', 'kunst', 'gebouw', 'koning', 'politiek', 'gewoonte', 'sport', 'boek']
// Which picture question a topic's items get by default (an item can set its own `pk`).
const defaultPk = { feest: 'none', eten: 'eten', kunst: 'none', gebouw: 'plek', koning: 'none', politiek: 'none', gewoonte: 'none', sport: 'none', boek: 'none' }

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const items = []
for (const topic of topics) {
  const { default: list } = await import(`./cultuur/${topic}.mjs`)
  for (const it of list) {
    if (it.q.some((q) => q.length !== 5 || new Set(q.slice(1)).size !== 4)) throw new Error(`vraag klopt niet bij ${it.n}`)
    items.push({ id: `cu-${topic}-${slug(it.n)}`, topic, ...it })
  }
}
const ids = new Set(items.map((i) => i.id))
if (ids.size !== items.length) throw new Error('dubbele id')

const credits = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, 'utf8')) : {}

if (process.argv.includes('--images')) {
  fs.mkdirSync(imgDir, { recursive: true })
  const headers = { 'User-Agent': 'UnoLingo-build/1.0 (language learning app; build script)' }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  // Wikimedia asks for few requests at a time: one by one, with a pause, and waiting on a 429.
  const get = async (url) => {
    for (let wait = 2000; ; wait *= 2) {
      const r = await fetch(url, { headers })
      if (r.status !== 429 || wait > 60000) return r
      await sleep(wait)
    }
  }
  const api = async (host, params) => {
    const r = await get(`https://${host}/w/api.php?` + new URLSearchParams({ format: 'json', formatversion: '2', ...params }))
    if (!r.ok) throw new Error(`${host}: ${r.status}`)
    await sleep(500)
    return r.json()
  }
  const free = /^(public domain|pd|cc0|cc by|cc-by|attribution)/i
  const strip = (html) => (html ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
  const todo = items.filter((it) => it.img && !credits[it.id])
  // The articles' lead images, fifty titles per request.
  const fileOf = new Map()
  for (let i = 0; i < todo.length; i += 50) {
    const q = (await api('nl.wikipedia.org', { action: 'query', redirects: '1', prop: 'pageimages', piprop: 'name', pilimit: '50', titles: todo.slice(i, i + 50).map((t) => t.img).join('|') })).query
    const to = new Map([...(q.normalized ?? []), ...(q.redirects ?? [])].map((x) => [x.from, x.to]))
    const final = (t) => (to.has(t) ? final(to.get(t)) : t)
    for (const it of todo.slice(i, i + 50)) {
      const page = q.pages.find((p) => p.title === final(it.img))
      if (page?.pageimage) fileOf.set(it.id, page.pageimage)
      else console.log(`geen plaatje: ${it.n} (${it.img})`)
    }
  }
  // Their licences and 480 px thumbnails on Commons, fifty files per request.
  const infoOf = new Map()
  const files = [...new Set(fileOf.values())]
  for (let i = 0; i < files.length; i += 50) {
    const q = (await api('commons.wikimedia.org', { action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '480', titles: files.slice(i, i + 50).map((f) => `File:${f}`).join('|') })).query
    const to = new Map((q.normalized ?? []).map((x) => [x.to, x.from]))
    for (const p of q.pages) if (p.imageinfo) infoOf.set((to.get(p.title) ?? p.title).replace(/^File:/, '').replace(/ /g, '_'), p.imageinfo[0])
  }
  for (const it of todo) {
    const name = fileOf.get(it.id)
    if (!name) continue
    const ii = infoOf.get(name.replace(/ /g, '_'))
    const licence = ii?.extmetadata?.LicenseShortName?.value ?? ''
    if (!ii || !free.test(licence)) {
      console.log(`niet vrij of niet op Commons: ${it.n} (${name}, ${licence || 'onbekend'})`)
      continue
    }
    try {
      const r = await get(ii.thumburl)
      const body = Buffer.from(await r.arrayBuffer())
      // Only real images: JPEG or PNG signatures.
      const isJpg = body[0] === 0xff && body[1] === 0xd8, isPng = body[0] === 0x89 && body[1] === 0x50
      if (!r.ok || !(isJpg || isPng)) throw new Error(`download ${r.status}`)
      const file = `${it.id}.${isPng ? 'png' : 'jpg'}`
      fs.writeFileSync(path.join(imgDir, file), body)
      credits[it.id] = { file, by: strip(ii.extmetadata?.Artist?.value) || 'onbekend', licence, source: ii.descriptionurl }
      console.log(`ok: ${it.n} · ${Math.round(body.length / 1024)} KB · ${licence}`)
    } catch (e) {
      console.log(`fout bij ${it.n}: ${e.message}`)
    }
    await sleep(1000)
  }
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
    qs: it.q,
    pk: it.pk ?? defaultPk[it.topic],
    ...(pic ? { img: `cultuur/img/${pic.file}`, credit: { by: pic.by, licence: pic.licence, source: pic.source } } : {}),
  }
})
fs.mkdirSync(pub, { recursive: true })
fs.writeFileSync(path.join(pub, 'items.json'), JSON.stringify(out))
console.log(`${out.length} onderwerpen, ${out.filter((o) => o.img).length} met een plaatje`)

// Fetches pictures for course items from Wikimedia Commons, for build-cultuur.mjs and
// build-geschiedenis.mjs.
//
// A picture is the lead image of the item's nl.wikipedia article (`img` is the article title), if it
// lives on Commons under a free licence (public domain, CC0, CC BY, CC BY-SA, or "no restrictions" from archives). It is saved 480 px
// wide as <imgDir>/<id>.<ext>; who made it and its licence go in `credits`, keyed by item id.
import fs from 'node:fs'
import path from 'node:path'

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
const free = /^(public domain|pd|cc0|cc by|cc-by|attribution|no restrictions)/i
const strip = (html) => (html ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()

/** Fetches the pictures of `items` ({id, n, img}) that have none in `credits` yet; updates `credits`. */
export async function fetchImages(items, imgDir, credits) {
  fs.mkdirSync(imgDir, { recursive: true })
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
}

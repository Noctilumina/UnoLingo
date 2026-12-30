<script lang="ts">
  import AppHeader from '../components/AppHeader.svelte'
  import { back, links } from '../lib/router.svelte'
  import changelog from '../../../CHANGELOG.md?raw'

  type Release = { version: string; date: string; items: string[] }

  /** The add-on's CHANGELOG.md: "## 0.9.0 – 21 December 2026" headings with "- " items. */
  const releases: Release[] = []
  for (const line of changelog.split(/\r?\n/)) {
    const head = line.match(/^## (\S+)\s*[–-]\s*(.+)$/)
    if (head) releases.push({ version: head[1], date: head[2].trim(), items: [] })
    else if (line.startsWith('- ') && releases.length) releases[releases.length - 1].items.push(line.slice(2))
    else if (line.trim() && releases.length && releases[releases.length - 1].items.length)
      releases[releases.length - 1].items[releases[releases.length - 1].items.length - 1] += ' ' + line.trim()
  }

  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
  /** Only **bold** is used in the changelog. */
  const rich = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
</script>

<AppHeader title="Wat is er nieuw" back={() => back(links.profiel())} avatar={false} />

<main class="page narrow">
  <p class="now">Je gebruikt versie <strong>{__APP_VERSION__}</strong>.</p>
  {#each releases as r (r.version)}
    <section>
      <h2><span class="v">{r.version}</span><span class="date">{r.date}</span></h2>
      <ul>
        {#each r.items as item, i (i)}
          <li>{@html rich(item)}</li>
        {/each}
      </ul>
    </section>
  {/each}
</main>

<style>
  .now {
    margin: 4px 0 20px;
    color: var(--ink-2);
  }
  section {
    padding: 18px 0;
    border-top: 1px solid var(--line);
  }
  h2 {
    margin: 0 0 10px;
    display: flex;
    align-items: baseline;
    gap: 12px;
    font-size: 18px;
  }
  .date {
    font-size: 13px;
    font-weight: 400;
    color: var(--ink-3);
  }
  ul {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 15px;
    line-height: 1.5;
  }
</style>

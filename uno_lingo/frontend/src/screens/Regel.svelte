<script lang="ts">
  /** One grammar rule, or with no id the list of all rules. */
  import AppHeader from '../components/AppHeader.svelte'
  import { back, links } from '../lib/router.svelte'
  import { guideRule, guideRules } from '../lib/guide'

  let { id }: { id: string } = $props()
  const rule = $derived(id ? guideRule(id) : undefined)
  const rules = $derived(guideRules())

  const parts = (s: string) => s.split(/(\*\*.+?\*\*)/).filter(Boolean).map((t) => ({ t: t.replace(/\*\*/g, ''), b: t.startsWith('**') }))
</script>

{#snippet rich(s: string)}{#each parts(s) as x, i (i)}{#if x.b}<strong>{x.t}</strong>{:else}{x.t}{/if}{/each}{/snippet}

{#if rule}
  <AppHeader title="Grammatica" back={() => back(links.regels())} avatar={false} />
  <main class="page narrow">
    <h1>{rule.title}</h1>
    <p class="summary">{rule.summary}</p>
    {#each rule.blocks as b, i (i)}
      <section>
        {#if b.head}<h2>{b.head}</h2>{/if}
        {#if b.text}<p>{@render rich(b.text)}</p>{/if}
        {#if b.table}
          <table>
            <tbody>
              {#each b.table as row, r (r)}
                <tr>{#each row as cell, c (c)}<td>{@render rich(cell)}</td>{/each}</tr>
              {/each}
            </tbody>
          </table>
        {/if}
        {#if b.examples}
          <ul class="examples">
            {#each b.examples as ex, e (e)}<li>{@render rich(ex)}</li>{/each}
          </ul>
        {/if}
      </section>
    {/each}
    {#if rule.related.length}
      <h2 class="see">Zie ook</h2>
      <div class="chips">
        {#each rule.related as r (r)}
          {@const other = guideRule(r)}
          {#if other}<a class="chip" href={links.regel(other.id)}>{other.title}</a>{/if}
        {/each}
      </div>
    {/if}
    <a class="all" href={links.regels()}>Alle grammatica</a>
  </main>
{:else}
  <AppHeader title="Grammatica" back={() => back(links.woordenboek())} avatar={false} />
  <main class="page narrow">
    <p class="summary">Korte uitleg bij de regels die je tegenkomt. Je vindt ze ook via het zoekveld van het woordenboek.</p>
    <ul class="list">
      {#each rules as r (r.id)}
        <li>
          <a href={links.regel(r.id)}>
            <span class="t">{r.title}</span>
            <span class="s">{r.summary}</span>
          </a>
        </li>
      {/each}
    </ul>
  </main>
{/if}

<style>
  h1 {
    margin: 4px 0 6px;
    font-size: 28px;
    letter-spacing: -0.4px;
  }
  .summary {
    margin: 0 0 18px;
    color: var(--ink-2);
    line-height: 1.5;
  }
  section {
    padding: 14px 0;
    border-top: 1px solid var(--line);
  }
  h2 {
    margin: 0 0 6px;
    font-size: 16px;
  }
  p {
    margin: 0 0 8px;
    line-height: 1.55;
  }
  .examples {
    margin: 8px 0 0;
    padding: 10px 14px;
    list-style: none;
    border-radius: 12px;
    background: #f6f6f6;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-style: italic;
    line-height: 1.45;
  }
  table {
    width: 100%;
    margin: 8px 0 0;
    border-collapse: collapse;
    font-size: 14px;
  }
  td {
    padding: 7px 8px;
    border-bottom: 1px solid var(--line);
    vertical-align: top;
    line-height: 1.4;
  }
  td:first-child {
    font-weight: 600;
    white-space: nowrap;
    padding-left: 0;
  }
  .see {
    margin-top: 18px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .chip {
    padding: 8px 14px;
    border-radius: 18px;
    border: 1px solid var(--line-strong);
    color: var(--ink);
    text-decoration: none;
    font-size: 14px;
  }
  .all {
    display: inline-block;
    margin: 24px 0 8px;
    color: var(--ww);
    font-weight: 600;
    text-decoration: none;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .list a {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 14px 0;
    border-bottom: 1px solid var(--line);
    color: inherit;
    text-decoration: none;
  }
  .t {
    font-weight: 600;
  }
  .s {
    font-size: 14px;
    color: var(--ink-3);
  }
</style>

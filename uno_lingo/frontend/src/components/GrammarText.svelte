<script lang="ts">
  /**
   * A question instruction in which grammar terms (verleden tijd, meervoud) can be tapped
   * for a short explanation with an example. **bold** stays bold.
   */
  import type { Term } from '../lib/grammar'
  import { guideRuleForTerm, guideTerms } from '../lib/guide'
  import { links } from '../lib/router.svelte'

  let { text }: { text: string } = $props()

  // The terms of the language being learned (ich-vorm in Duits, ik-vorm in Nederlands).
  const grammar = $derived(guideTerms())
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = $derived(
    new RegExp(`(\\*\\*.+?\\*\\*|${Object.keys(grammar).sort((a, b) => b.length - a.length).map(escape).join('|')})`, 'g'),
  )

  type Part = { text: string; bold: boolean; term: Term | null }
  const parts = $derived(
    text
      .split(pattern)
      .filter((t) => t !== '')
      .map((t): Part => {
        const bold = t.startsWith('**') && t.endsWith('**')
        const plain = bold ? t.slice(2, -2) : t
        return { text: plain, bold, term: grammar[plain] ?? null }
      }),
  )

  let open = $state<{ term: Term; top: number; rule: string | null } | null>(null)

  function show(e: MouseEvent, term: Term, key: string) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    open = { term, top: r.bottom + 10, rule: guideRuleForTerm(key) ?? null }
  }

  const example = (s: string) => s.split(/(\*\*.+?\*\*)/).map((t) => ({ t: t.replace(/\*\*/g, ''), b: t.startsWith('**') }))
</script>

{#each parts as p, i (i)}{#if p.term}<button class={['term', { bold: p.bold }]} onclick={(e) => show(e, p.term!, p.text)}>{p.text}</button>{:else if p.bold}<strong>{p.text}</strong>{:else}{p.text}{/if}{/each}

{#if open}
  <span class="backdrop" role="presentation" onclick={() => (open = null)}></span>
  <span class="explain" role="dialog" aria-label={open.term.title} style:top="{open.top}px">
    <span class="title">{open.term.title}</span>
    <span class="text">{open.term.text}</span>
    <span class="example"><em>{#each example(open.term.example) as x, i (i)}{#if x.b}<strong>{x.t}</strong>{:else}{x.t}{/if}{/each}</em></span>
    {#if open.rule}<a class="more" href={links.regel(open.rule)} onclick={() => (open = null)}>Meer uitleg →</a>{/if}
  </span>
{/if}

<style>
  .more {
    align-self: flex-start;
    color: var(--ww);
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
  }
  .term {
    border: 0;
    background: none;
    padding: 0;
    font: inherit;
    color: inherit;
    cursor: pointer;
    text-decoration: underline dotted var(--ww) 2px;
    text-underline-offset: 5px;
  }
  .term.bold {
    font-weight: 700;
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
  }
  .explain {
    position: fixed;
    left: 20px;
    right: 20px;
    max-width: 440px;
    margin: 0 auto;
    z-index: 61;
    box-sizing: border-box;
    padding: 16px;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: 0 12px 34px rgba(0, 0, 0, 0.22);
    display: flex;
    flex-direction: column;
    gap: 8px;
    text-align: left;
    font-weight: 400;
    animation: pop 160ms ease;
  }
  .title {
    font-size: 17px;
    font-weight: 700;
    color: var(--ink);
  }
  .text {
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink-2);
  }
  .example {
    font-size: 14px;
    line-height: 1.5;
    padding: 10px 12px;
    background: #f6f6f6;
    border-radius: 10px;
    color: var(--ink);
  }
</style>

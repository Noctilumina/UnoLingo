<script lang="ts">
  /**
   * Renders a sentence where ___ is a blank and [[word]] is highlighted. With lookup, the other
   * Dutch words can be long-pressed for their meaning; the blank and the highlighted word cannot,
   * so the answer is never given away.
   */
  import LookupText from './LookupText.svelte'

  let { text, accent = 'var(--ink)', lookup = false, answer = '' }: { text: string; accent?: string; lookup?: boolean; answer?: string } = $props()

  const parts = $derived(
    text.split(/(___|\[\[[^\]]+\]\])/).map((p) =>
      p === '___'
        ? { kind: 'blank' as const, text: '' }
        : p.startsWith('[[')
          ? { kind: 'mark' as const, text: p.slice(2, -2) }
          : { kind: 'text' as const, text: p },
    ),
  )
</script>

{#each parts as p, i (i)}{#if p.kind === 'blank'}<span class="blank"><span class="sr-only">(leeg)</span></span>{:else if p.kind === 'mark'}<mark style:text-decoration-color={accent}>{p.text}</mark>{:else if lookup}<LookupText text={p.text} browse={false} secret={answer} />{:else}{p.text}{/if}{/each}

<style>
  .blank {
    display: inline-block;
    width: 3.2em;
    border-bottom: 2.5px solid var(--ink);
    margin: 0 2px;
    transform: translateY(-0.15em);
  }
  mark {
    background: none;
    color: inherit;
    text-decoration: underline;
    text-decoration-thickness: 3px;
    text-underline-offset: 5px;
  }
</style>

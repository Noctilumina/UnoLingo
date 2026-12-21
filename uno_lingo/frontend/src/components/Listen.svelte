<script lang="ts">
  /** A round button that says the word out loud; purple while it plays. */
  import { speak } from '../lib/speak'

  let { word, audio, size = 44 }: { word: string; audio?: string | null; size?: number } = $props()
  let playing = $state(false)

  async function play(e: Event) {
    e.stopPropagation()
    playing = true
    await speak(word, audio)
    playing = false
  }
</script>

<button class={['listen', { playing }]} style:width="{size}px" style:height="{size}px" aria-label="Uitspreken: {word}" onclick={play}>
  <svg aria-hidden="true" width={Math.round(size * 0.45)} height={Math.round(size * 0.45)} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></svg>
</button>

<style>
  .listen {
    flex-shrink: 0;
    border: 0;
    border-radius: 50%;
    background: #f2f2f2;
    color: var(--ink);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    cursor: pointer;
    transition: background 150ms ease, color 150ms ease;
  }
  .listen.playing {
    background: var(--ww);
    color: #fff;
  }
</style>

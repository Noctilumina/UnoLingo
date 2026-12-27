<script lang="ts">
  /** A flag as a stack of three rounded slabs: the Dutch one (red, white, blue) or the German one. */
  let { width = 150, flag = 'nl' }: { width?: number; flag?: 'nl' | 'de' } = $props()

  // Per slab, bottom first: top face, left side, right side.
  const colours = {
    nl: [['#3A64B0', '#21468B', '#183670'], ['#FFFFFF', '#F1F1F1', '#DADADA'], ['#D8434E', '#AE1C28', '#8E1520']],
    de: [['#FFD84D', '#FFCE00', '#D9AE00'], ['#E83A3A', '#DD0000', '#B00000'], ['#3A3A3A', '#1A1A1A', '#000000']],
  }
  const c = $derived(colours[flag])
</script>

<svg aria-hidden="true" {width} height={Math.round(width * 116 / 150)} viewBox="0 0 150 116"><mask id="flag-1"><path d="M75.00 40.36L29.50 65.84L29.50 70.96L75.00 96.44L120.50 70.96L120.50 65.84Z" fill="#fff" stroke="#fff" stroke-width="9" stroke-linejoin="round"/></mask>
  <g mask="url(#flag-1)">
    <path d="M75 35.2l50 28-50 28-50-28z" fill={c[0][0]}/>
    <path d="M25 63.2v10.4l50 28v-10.4z" fill={c[0][1]}/>
    <path d="M125 63.2v10.4l-50 28v-10.4z" fill={c[0][2]}/>
  </g><mask id="flag-2"><path d="M75.00 27.76L29.50 53.24L29.50 58.36L75.00 83.84L120.50 58.36L120.50 53.24Z" fill="#fff" stroke="#fff" stroke-width="9" stroke-linejoin="round"/></mask>
  <g mask="url(#flag-2)">
    <path d="M75 22.6l50 28-50 28-50-28z" fill={c[1][0]}/>
    <path d="M25 50.6v10.4l50 28v-10.4z" fill={c[1][1]}/>
    <path d="M125 50.6v10.4l-50 28v-10.4z" fill={c[1][2]}/>
  </g><mask id="flag-3"><path d="M75.00 15.16L29.50 40.64L29.50 45.76L75.00 71.24L120.50 45.76L120.50 40.64Z" fill="#fff" stroke="#fff" stroke-width="9" stroke-linejoin="round"/></mask>
  <g mask="url(#flag-3)">
    <path d="M75 10l50 28-50 28-50-28z" fill={c[2][0]}/>
    <path d="M25 38v10.4l50 28v-10.4z" fill={c[2][1]}/>
    <path d="M125 38v10.4l-50 28v-10.4z" fill={c[2][2]}/>
  </g><circle cx="128" cy="18" r="10" fill="#7C5CFF"/><rect x="8" y="84" width="18" height="18" rx="4" fill="#2EC4B6"/></svg>

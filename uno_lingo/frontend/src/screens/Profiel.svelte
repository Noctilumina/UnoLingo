<script lang="ts">
  import Skeleton from '../components/Skeleton.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import Sheet from '../components/Sheet.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type Settings } from '../lib/api'
  import { back, links } from '../lib/router.svelte'
  import { app, inHomeAssistant } from '../lib/session.svelte'
  import { wordTypeOrder, wordTypes, type WordType } from '../lib/wordTypes'
  import { awakeChoices, saveScreenAwake, screenAwake } from '../lib/screenAwake.svelte'
  import { appKeyboard, saveAppKeyboard } from '../lib/appKeyboard.svelte'
  import { canVibrate, celebrate, cheer, saveCelebrate } from '../lib/celebrate.svelte'
  import { haptics, saveHaptics } from '../lib/haptics.svelte'
  import { applyTheme, backgrounds, type Background } from '../lib/theme.svelte'
  import { wordTypes as shapesOf } from '../lib/wordTypes'

  function pickBackground(b: Background) {
    if (!settings) return
    settings.background = b
    applyTheme(b)
    save()
  }
  import Confetti from '../components/Confetti.svelte'
  import SpeechLab from '../components/SpeechLab.svelte'
  import { askMic, checkMic, mic } from '../lib/mic.svelte'

  checkMic()
  let asking = $state(false)
  async function giveMic() {
    asking = true
    await askMic()
    asking = false
  }
  const micText = $derived(
    {
      granted: 'Toegestaan. Bij spreekoefeningen kan Uno Lingo meeluisteren.',
      prompt: 'Nog niet gevraagd. Tik op Toestaan, je browser vraagt het dan.',
      unknown: 'Tik op Toestaan, je browser vraagt het dan.',
      denied: 'Geweigerd. Zet hem weer aan bij de site-instellingen van je browser (het slotje naast het adres).',
      blocked: 'In de zijbalk van Home Assistant mag Uno Lingo de microfoon niet gebruiken. Open Uno Lingo op zijn eigen adres om te spreken.',
      unsupported: 'Deze browser of dit adres kan de microfoon niet gebruiken.',
    }[mic.state],
  )
  import Milestone from '../components/Milestone.svelte'

  // Try the celebration without learning a word first.
  let burst = $state(0)
  let showMilestone = $state(false)
  function tryWord() {
    burst++
    cheer()
  }
  function tryMilestone() {
    showMilestone = true
    cheer(true)
  }

  let settings = $state<Settings | null>(null)
  let help = $state<WordType | null>(null)
  const helpInfo = $derived(help ? wordTypes[help] : null)

  $effect(() => {
    api.settings().then((s) => (settings = s))
  })

  const repsKey = (t: WordType) => (`reps${t[0].toUpperCase()}${t[1]}`) as 'repsWw' | 'repsZn' | 'repsBn' | 'repsBw' | 'repsFw'

  let saving: Promise<unknown> = Promise.resolve()
  function save() {
    if (!settings) return
    const snapshot = { ...settings }
    saving = saving.then(() => api.saveSettings(snapshot))
  }

  function step(t: WordType, delta: number) {
    if (!settings) return
    const key = repsKey(t)
    settings[key] = Math.max(1, Math.min(20, settings[key] + delta))
    save()
  }

  const toggles: { key: 'bothDirections' | 'skipArticles' | 'speaking' | 'regional'; label: string; hint: string }[] = [
    { key: 'bothDirections', label: 'Beide richtingen', hint: 'Engels naar Nederlands en andersom' },
    { key: 'skipArticles', label: 'Lidwoorden overslaan', hint: 'de, het en een komen niet langs' },
    { key: 'speaking', label: 'Spreekoefeningen', hint: 'Altijd over te slaan als het niet uitkomt' },
    { key: 'regional', label: 'Nederlands uit andere landen', hint: 'Ook betekenissen die alleen in België, Suriname of elders gebruikt worden' },
  ]
</script>

<AppHeader title="Profiel" back={() => back(links.home())} avatar={false} />

<main class="page narrow">
  <section class="me">
    <span class="avatar" aria-hidden="true">{(app.user?.displayName ?? '?').slice(0, 1).toUpperCase()}</span>
    <span class="name">{app.user?.displayName}</span>
  </section>

  {#if settings}
    <section>
      <h2 class="label-caps">Herhalingen per woordsoort</h2>
      {#each wordTypeOrder as t (t)}
        <div class="row rep">
          <WordTypeTile type={t} size={30} radius={9} />
          <span class="row-main">
            <span class="type-name">
              {wordTypes[t].singular}
              <button class="help" onclick={() => (help = t)} aria-label="Wat is een {wordTypes[t].singular.toLowerCase()}?">
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 17h.01" /></svg>
              </button>
            </span>
            <span class="row-sub">{wordTypes[t].repsUnit}</span>
          </span>
          <span class="stepper">
            <button onclick={() => step(t, -1)} aria-label="Minder herhalingen voor {wordTypes[t].singular.toLowerCase()}" disabled={settings[repsKey(t)] <= 1}>−</button>
            <span class="n" aria-live="polite">{settings[repsKey(t)]}</span>
            <button onclick={() => step(t, 1)} aria-label="Meer herhalingen voor {wordTypes[t].singular.toLowerCase()}" disabled={settings[repsKey(t)] >= 20}>+</button>
          </span>
        </div>
      {/each}
      <p class="reps-note">Elk goed antwoord is een punt, goed in één keer telt dubbel en fout kost twee punten. Zo weet je zeker dat je een woord echt kent.</p>
    </section>

    <section>
      <h2 class="label-caps">Oefenen</h2>
      {#each toggles as t (t.key)}
        <div class="row">
          <span class="row-main">
            <span class="row-title toggle-title">{t.label}</span>
            <span class="row-sub">{t.hint}</span>
          </span>
          <button
            role="switch"
            aria-checked={settings[t.key]}
            aria-label={t.label}
            class={['switch', { on: settings[t.key] }]}
            onclick={() => {
              settings![t.key] = !settings![t.key]
              save()
            }}><span></span></button
          >
        </div>
      {/each}
      <div class="row">
        <span class="row-main">
          <span class="row-title toggle-title">Microfoon</span>
          <span class="row-sub">{micText}</span>
        </span>
        {#if mic.state !== 'granted' && mic.state !== 'blocked' && mic.state !== 'unsupported'}
          <button class="btn-secondary mic-button" disabled={asking} onclick={giveMic}>{mic.state === 'denied' ? 'Opnieuw' : 'Toestaan'}</button>
        {/if}
      </div>
    </section>

    <section>
      <h2 class="label-caps">Achtergrond bij het oefenen</h2>
      <div class="swatches" role="radiogroup" aria-label="Achtergrond">
        {#each Object.entries(backgrounds) as [key, b] (key)}
          <button
            role="radio"
            aria-checked={settings.background === key}
            class={['swatch', { on: settings.background === key }]}
            onclick={() => pickBackground(key as Background)}
          >
            <span class="swatch-face" style:background={b.bg}>
              {#if b.fill}
                <svg width="24" height="24" viewBox="0 0 54 54" style="left: 8px; top: 10px; transform: rotate(-12deg)"><path d={shapesOf.ww.shape} fill={b.fill} stroke="#fff" stroke-width="5" stroke-linejoin="round" /></svg>
                <svg width="18" height="18" viewBox="0 0 54 54" style="right: 8px; top: 36px; transform: rotate(20deg)"><path d={shapesOf.zn.shape} fill={b.fill} stroke="#fff" stroke-width="5" /></svg>
                <svg width="20" height="20" viewBox="0 0 54 54" style="left: 14px; bottom: 12px"><path d={shapesOf.bn.shape} fill={b.fill} stroke="#fff" stroke-width="5" /></svg>
              {/if}
            </span>
            <span class="swatch-name">{b.name}</span>
          </button>
        {/each}
      </div>
      {#if settings.background !== 'wit'}
        <div class="row">
          <span class="row-main">
            <span class="row-title toggle-title">Vormen tonen</span>
            <span class="row-sub">De omlijnde woordsoortvormen op de achtergrond. Uit voor alleen de kleur.</span>
          </span>
          <button
            role="switch"
            aria-checked={!settings.hideShapes}
            aria-label="Vormen tonen"
            class={['switch', { on: !settings.hideShapes }]}
            onclick={() => {
              settings!.hideShapes = !settings!.hideShapes
              applyTheme(undefined, settings!.hideShapes)
              save()
            }}><span></span></button
          >
        </div>
      {/if}
    </section>
  {:else}
    <SkeletonRows count={7} />
  {/if}

  <section>
    <h2 class="label-caps">Toetsenbord</h2>
    <div class="row">
      <span class="row-main">
        <span class="row-title toggle-title">Toetsenbord van de taal die je leert</span>
        <span class="row-sub">Typ met een Nederlands toetsenbord met é, ë en ï (bij Duits: met ä, ö, ü en ß), in plaats van het toetsenbord van je telefoon. Geldt voor dit toestel.</span>
      </span>
      <button
        role="switch"
        aria-checked={appKeyboard.on}
        aria-label="Toetsenbord van de taal die je leert"
        class={['switch', { on: appKeyboard.on }]}
        onclick={() => {
          appKeyboard.on = !appKeyboard.on
          saveAppKeyboard()
        }}><span></span></button
      >
    </div>
    {#if canVibrate}
    <div class="row">
      <span class="row-main">
        <span class="row-title toggle-title">Tikken voelen</span>
        <span class="row-sub">Een heel korte trilling bij elke knop en toets die je indrukt. Geldt voor dit toestel.</span>
      </span>
      <button
        role="switch"
        aria-checked={haptics.on}
        aria-label="Tikken voelen"
        class={['switch', { on: haptics.on }]}
        onclick={() => {
          haptics.on = !haptics.on
          saveHaptics()
        }}><span></span></button
      >
    </div>
    {/if}
  </section>

  <section>
    <h2 class="label-caps">Geleerd woord</h2>
    {#if canVibrate}
    <div class="row">
      <span class="row-main">
        <span class="row-title toggle-title">Trillen</span>
        <span class="row-sub">Een korte trilling als een woord geleerd is. Geldt voor dit toestel.</span>
      </span>
      <button
        role="switch"
        aria-checked={celebrate.vibrate}
        aria-label="Trillen"
        class={['switch', { on: celebrate.vibrate }]}
        onclick={() => {
          celebrate.vibrate = !celebrate.vibrate
          saveCelebrate()
          if (celebrate.vibrate) cheer()
        }}><span></span></button
      >
    </div>
    {/if}
    <div class="row">
      <span class="row-main">
        <span class="row-title toggle-title">Geluid</span>
        <span class="row-sub">Applaus en gejuich als een woord geleerd is. Geldt voor dit toestel.</span>
      </span>
      <button
        role="switch"
        aria-checked={celebrate.chime}
        aria-label="Geluid"
        class={['switch', { on: celebrate.chime }]}
        onclick={() => {
          celebrate.chime = !celebrate.chime
          saveCelebrate()
          if (celebrate.chime) cheer()
        }}><span></span></button
      >
    </div>
    <div class="try">
      <span class="row-sub">Laat zien hoe het eruitziet:</span>
      <span class="try-buttons">
        <button class="btn-secondary" onclick={tryWord}>Woord geleerd</button>
        <button class="btn-secondary" onclick={tryMilestone}>Mijlpaal</button>
      </span>
    </div>
  </section>

  <section>
    <h2 class="label-caps">Scherm</h2>
    <div class="row">
      <span class="row-main">
        <span class="row-title toggle-title">Scherm aan houden</span>
        <span class="row-sub">{screenAwake.supported ? 'Je scherm gaat niet uit terwijl je oefent. Geldt voor dit toestel.' : 'Deze browser kan het scherm niet aan houden.'}</span>
      </span>
      <button
        role="switch"
        aria-checked={screenAwake.on}
        aria-label="Scherm aan houden"
        disabled={!screenAwake.supported}
        class={['switch', { on: screenAwake.on }]}
        onclick={() => {
          screenAwake.on = !screenAwake.on
          saveScreenAwake()
        }}><span></span></button
      >
    </div>
    {#if screenAwake.on}
      <div class="row">
        <span class="row-main">
          <span class="row-title toggle-title">Toch uit na</span>
          <span class="row-sub">Zonder tikken gaat je scherm na deze tijd weer gewoon uit</span>
        </span>
        <select
          class="awake-select"
          aria-label="Toch uit na"
          value={screenAwake.minutes}
          onchange={(e) => {
            screenAwake.minutes = Number(e.currentTarget.value)
            saveScreenAwake()
          }}
        >
          {#each awakeChoices as m (m)}<option value={m}>{m === 0 ? 'Nooit' : `${m} min`}</option>{/each}
        </select>
      </div>
    {/if}
  </section>

  {#if app.user?.developer}
    <section>
      <h2 class="label-caps">Ontwikkelaar: spraak testen</h2>
      <SpeechLab />
    </section>
  {/if}

  <section>
    <h2 class="label-caps">Over Uno Lingo</h2>
    <a class="row about" href={links.nieuw()}>
      <span class="row-main">
        <span class="type-name">Wat is er nieuw</span>
        <span class="row-sub">Versie {__APP_VERSION__}</span>
      </span>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6" /></svg>
    </a>
    <a class="row about" href={links.feedback()}>
      <span class="row-main">
        <span class="type-name">Feedback</span>
        <span class="row-sub">Wat leerlingen hebben gemeld bij vragen</span>
      </span>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6" /></svg>
    </a>
  </section>
</main>

{#key burst}{#if burst > 0}<Confetti />{/if}{/key}
{#if showMilestone}<Milestone count={100} days={12} hardest="ondanks" onclose={() => (showMilestone = false)} />{/if}

{#if !inHomeAssistant && app.user?.id && !app.user.id.startsWith('dev-')}
  <a class="logout" href="auth/logout">Uitloggen</a>
{/if}

{#if help && helpInfo}
  <Sheet label="Uitleg {helpInfo.singular.toLowerCase()}" onclose={() => (help = null)}>
    <div class="help-head">
      <WordTypeTile type={help} size={44} />
      <span>
        <h2>{helpInfo.singular}</h2>
        <span class="muted">In het Engels: {helpInfo.english}</span>
      </span>
    </div>
    <p class="help-text">
      {helpInfo.explanation}: {#each helpInfo.examples as ex, i (ex)}<em>{ex}</em>{i < helpInfo.examples.length - 1 ? ', ' : '.'}{/each}
    </p>
    <p class="help-note">{helpInfo.repsNote}</p>
    <button class="btn-primary" onclick={() => (help = null)}>Sluiten</button>
  </Sheet>
{/if}

<style>
  .swatches {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    padding: 8px 0 4px;
  }
  .swatch {
    border: 0;
    background: none;
    padding: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    font: inherit;
    color: var(--ink);
    cursor: pointer;
  }
  .swatch-face {
    position: relative;
    width: 100%;
    aspect-ratio: 3 / 4;
    border-radius: 14px;
    border: 1.5px solid #dadada;
    overflow: hidden;
  }
  .swatch.on .swatch-face {
    border: 2.5px solid var(--ink);
  }
  .swatch-face svg {
    position: absolute;
  }
  .swatch-name {
    font-size: 13px;
  }
  .swatch.on .swatch-name {
    font-weight: 700;
  }
  .try {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 0 4px;
  }
  .mic-button {
    flex: 0 0 auto;
    width: auto;
    min-width: 0;
    padding: 0 18px;
  }
  .try-buttons {
    display: flex;
    gap: 8px;
  }
  .try-buttons button {
    flex: 1;
  }
  .awake-select {
    flex-shrink: 0;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 12px;
    border: 1.5px solid var(--line-strong);
    background: var(--paper);
    color: var(--ink);
    font: 600 15px Sora, sans-serif;
  }
  .about {
    color: inherit;
    text-decoration: none;
  }
  .reps-note {
    margin: 12px 0 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--muted);
  }
  .me {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .avatar {
    width: 52px;
    height: 52px;
    border-radius: 26px;
    background: var(--ww-bg);
    color: #4b2fc9;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    font-weight: 700;
  }
  .name {
    font-size: 20px;
    font-weight: 700;
  }
  h2.label-caps {
    margin-bottom: 4px;
  }
  .rep {
    gap: 10px;
    padding: 8px 0;
  }
  .type-name {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 2px;
    font-size: 14px;
    font-weight: 500;
    line-height: 1.3;
  }
  .help {
    width: 32px;
    height: 32px;
    border: 0;
    background: none;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--ink-3);
    cursor: pointer;
  }
  .stepper {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .stepper button {
    width: 40px;
    height: 40px;
    border-radius: 20px;
    border: 1px solid var(--line-strong);
    background: #fff;
    font-size: 18px;
    font-weight: 600;
    cursor: pointer;
  }
  .n {
    width: 26px;
    text-align: center;
    font-size: 16px;
    font-weight: 700;
  }
  .toggle-title {
    font-size: 14px;
    font-weight: 500;
  }
  .switch {
    width: 50px;
    height: 30px;
    flex-shrink: 0;
    border-radius: 15px;
    border: 0;
    padding: 3px;
    display: flex;
    background: var(--line-strong);
    cursor: pointer;
    transition: background 150ms;
  }
  .switch span {
    width: 24px;
    height: 24px;
    border-radius: 12px;
    background: #fff;
    transition: transform 150ms;
  }
  .switch.on {
    background: var(--ink);
  }
  .switch.on span {
    transform: translateX(20px);
  }
  .logout {
    display: block;
    padding: 0 20px 28px;
    font-size: 15px;
    font-weight: 500;
    color: var(--bad);
    text-decoration: none;
  }
  .help-head {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .help-head h2 {
    margin: 0;
    font-size: 20px;
  }
  .help-text {
    margin: 0;
    font-size: 15px;
    line-height: 1.55;
  }
  .help-note {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    color: var(--ink-2);
  }
</style>

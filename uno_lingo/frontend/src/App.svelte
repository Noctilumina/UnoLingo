<script lang="ts">
  import { onMount } from 'svelte'
  import Splash from './components/Splash.svelte'
  import Category from './screens/Category.svelte'
  import Entry from './screens/Entry.svelte'
  import Home from './screens/Home.svelte'
  import Lemma from './screens/Lemma.svelte'
  import Practice from './screens/Practice.svelte'
  import Profiel from './screens/Profiel.svelte'
  import Nieuw from './screens/Nieuw.svelte'
  import FeedbackList from './screens/FeedbackList.svelte'
  import Sessie from './screens/Sessie.svelte'
  import Voortgang from './screens/Voortgang.svelte'
  import Woordenboek from './screens/Woordenboek.svelte'
  import Regel from './screens/Regel.svelte'
  import TopoHome from './screens/TopoHome.svelte'
  import TopoPractice from './screens/TopoPractice.svelte'
  import TopoVoortgang from './screens/TopoVoortgang.svelte'
  import Atlas from './screens/Atlas.svelte'
  import CultuurHome from './screens/CultuurHome.svelte'
  import CultuurPractice from './screens/CultuurPractice.svelte'
  import CultuurVoortgang from './screens/CultuurVoortgang.svelte'
  import Gids from './screens/Gids.svelte'
  import GeschiedenisHome from './screens/GeschiedenisHome.svelte'
  import GeschiedenisPractice from './screens/GeschiedenisPractice.svelte'
  import GeschiedenisVoortgang from './screens/GeschiedenisVoortgang.svelte'
  import Tijdlijn from './screens/Tijdlijn.svelte'
  import { course } from './lib/course.svelte'
  import { api, ApiError } from './lib/api'
  import { router } from './lib/router.svelte'
  import { app } from './lib/session.svelte'
  import { isWordType } from './lib/wordTypes'
  import { startScreenAwake } from './lib/screenAwake.svelte'
  import Backdrop from './components/Backdrop.svelte'
  import { applyTheme } from './lib/theme.svelte'

  /** The splash shows at least this long, so the tip can be read. */
  const minimumSplashMs = 1400

  let error = $state<string | null>(null)
  let splashDone = $state(false)

  onMount(() => {
    startScreenAwake()
    // The colour from this device first, then the account's choice.
    applyTheme()
    const timer = setTimeout(() => (splashDone = true), minimumSplashMs)
    api
      .me()
      .then((me) => {
        app.user = me
        api.settings().then((s) => applyTheme(s.background, s.hideShapes)).catch(() => {})
      })
      .catch((e) => {
        error =
          e instanceof ApiError && e.status === 401
            ? 'Je bent niet ingelogd. Open Uno Lingo via Home Assistant.'
            : 'Uno Lingo is even niet bereikbaar. Probeer het straks opnieuw.'
      })
    return () => clearTimeout(timer)
  })

  const route = $derived(router.route)
</script>

<!-- The chosen background (colour and shapes) belongs to practising; other screens stay white. -->
<Backdrop hidden={route.name !== 'oefenen' || !app.user || !splashDone} />

{#if error}
  <main class="error" role="alert">{error}</main>
{:else if !app.user || !splashDone}
  <Splash />
{:else if route.name === 'home'}
  {#if course.id === 'topo'}<TopoHome />{:else if course.id === 'cultuur'}<CultuurHome />{:else if course.id === 'geschiedenis'}<GeschiedenisHome />{:else}<Home />{/if}
{:else if route.name === 'topo-oefenen'}
  {#key `${route.area}-${route.kind}`}<TopoPractice areaId={route.area} kind={route.kind} />{/key}
{:else if route.name === 'cultuur-oefenen'}
  {#key route.topic}<CultuurPractice topic={route.topic} />{/key}
{:else if route.name === 'geschiedenis-oefenen'}
  {#key route.tv}<GeschiedenisPractice tv={route.tv} />{/key}
{:else if route.name === 'tijdlijn'}
  {#key route.id}<Tijdlijn id={route.id} />{/key}
{:else if route.name === 'gids'}
  {#key route.id}<Gids id={route.id} />{/key}
{:else if route.name === 'atlas'}
  {#key route.id}<Atlas id={route.id} />{/key}
{:else if route.name === 'woordenboek'}
  <Woordenboek />
{:else if route.name === 'woord'}
  {#key route.lemma}<Lemma lemma={route.lemma} />{/key}
{:else if route.name === 'voortgang'}
  {#if course.id === 'topo'}<TopoVoortgang />{:else if course.id === 'cultuur'}<CultuurVoortgang />{:else if course.id === 'geschiedenis'}<GeschiedenisVoortgang />{:else}<Voortgang />{/if}
{:else if route.name === 'soort' && isWordType(route.type)}
  {#key `${route.type}-${route.tab}`}<Category type={route.type} tab={route.tab} />{/key}
{:else if route.name === 'entry'}
  {#key route.id}<Entry id={route.id} />{/key}
{:else if route.name === 'oefenen'}
  {#key route.focus}<Practice focus={route.focus} />{/key}
{:else if route.name === 'sessie'}
  {#key route.id}<Sessie id={route.id} />{/key}
{:else if route.name === 'profiel'}
  <Profiel />
{:else if route.name === 'nieuw'}
  <Nieuw />
{:else if route.name === 'regel'}
  {#key route.id}<Regel id={route.id} />{/key}
{:else if route.name === 'feedback'}
  <FeedbackList />
{:else}
  <Home />
{/if}

<style>
  .error {
    padding: 40px 24px;
    font-size: 15px;
    line-height: 1.5;
  }
</style>

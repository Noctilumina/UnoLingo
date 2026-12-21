import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { inHomeAssistant } from './lib/session.svelte'
import { listenForTaps } from './lib/haptics.svelte'
import { listenForSwipes } from './lib/swipe'
import { listenForPracticeWipe } from './lib/wipe'

const app = mount(App, {
  target: document.getElementById('app')!,
})

// Installable on the own address only; inside Home Assistant the sidebar is the app.
if (!inHomeAssistant && 'serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {})
}

listenForTaps()
listenForSwipes()
listenForPracticeWipe()

export default app

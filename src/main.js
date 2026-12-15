import { createApp } from 'vue'
import './styles/sanctuary.css'
import App from './App.vue'
import { createAppRouter } from './router.js'
import { applyDocumentLang } from './i18n/index.js'
import { watchForUpdates } from './services/updates.js'
import { sessionRunning } from './composables/useSession.js'
import './composables/usePreferences.js' // applies theme and motion before the first paint

applyDocumentLang()
createApp(App).use(createAppRouter()).mount('#app')

// Offline support. The worker's scope is ./ (that is, /ishizue/), never the
// origin root, which Engawa and Tsugite share (design §2.2).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    const registration = navigator.serviceWorker.register('./sw.js', { scope: './' })
    registration.catch(() => {}) // Ishizue still works online without the worker.
    watchForUpdates({ registration, busy: () => sessionRunning.value })
  })
}

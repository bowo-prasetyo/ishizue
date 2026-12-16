import { createApp } from 'vue'
import './styles/sanctuary.css'
import App from './App.vue'
import { createAppRouter } from './router.js'
import { applyDocumentLang } from './i18n/index.js'
import { appRoot, pageLocale } from './i18n/pages.js'
import { watchForUpdates } from './services/updates.js'
import { sessionRunning } from './composables/useSession.js'
import './composables/usePreferences.js' // applies theme and motion before the first paint

applyDocumentLang()
createApp(App).use(createAppRouter()).mount('#app')

// Offline support. The worker lives at the app root (/ishizue/), never the
// origin root, which the sibling apps share (design §2.2), and covers every
// language's page, including ./ja/ and ./id/, one folder down (design §2.4).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    const root = appRoot(location.href, pageLocale())
    const registration = navigator.serviceWorker.register(new URL('sw.js', root), { scope: root.pathname })
    registration.catch(() => {}) // Ishizue still works online without the worker.
    watchForUpdates({ registration, busy: () => sessionRunning.value })
  })
}

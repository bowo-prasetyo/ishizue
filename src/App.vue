<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from './i18n/index.js'
import { usePreferences } from './composables/usePreferences.js'
import AppHeader from './components/AppHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import { updateReady } from './services/updates.js'

const { t, locale } = useI18n()
const route = useRoute()
const main = ref(null)
const offline = ref(!navigator.onLine)
// Pocket Mode keeps only the essentials on the Anchor (design §4.3): the
// header and its notices step aside; the support link stays on the page.
const { pocket } = usePreferences()
const pocketAnchor = computed(() => pocket.value && route.path === '/')
// The first view appears at once: someone opening Ishizue in a hard moment
// should not wait for a fade (design §1.4). Later navigations fade gently.
const fade = ref(false)
let firstNavigation = true
useRouter()
  .isReady()
  .then(() => requestAnimationFrame(() => requestAnimationFrame(() => (fade.value = true))))

function reload() { location.reload() }
function setOnline() { offline.value = false }
function setOffline() { offline.value = true }
onMounted(() => {
  addEventListener('online', setOnline)
  addEventListener('offline', setOffline)
})
onBeforeUnmount(() => {
  removeEventListener('online', setOnline)
  removeEventListener('offline', setOffline)
})

watch(
  [() => route.meta.title, () => route.path, locale],
  ([title, path]) => {
    if (path === '/') {
      document.title = t('meta.title')
      return
    }
    const brand = locale.value === 'ja' ? '礎' : 'Ishizue 礎'
    document.title = title ? `${t(title)} · ${brand}` : brand
  },
  { immediate: true },
)

// Move focus to the main region after navigation so screen readers announce it.
watch(
  () => route.fullPath,
  () => {
    if (firstNavigation) {
      firstNavigation = false
      return
    }
    requestAnimationFrame(() => main.value?.focus({ preventScroll: true }))
  },
)
</script>

<template>
  <a class="skip-link" href="#main" @click.prevent="main?.focus()">{{ t('common.skip') }}</a>
  <template v-if="!pocketAnchor">
    <AppHeader />
    <p v-if="offline" class="offline small muted" role="status">{{ t('common.offline') }}</p>
    <p v-if="updateReady" class="update small" role="status">
      {{ t('common.updateReady') }}
      <button type="button" class="quiet" @click="reload">{{ t('common.reload') }}</button>
    </p>
  </template>
  <main id="main" ref="main" tabindex="-1">
    <RouterView v-slot="{ Component }">
      <Transition :name="fade ? 'fade' : 'instant'" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </main>
  <SiteFooter v-if="!pocketAnchor" />
</template>

<style scoped>
main:focus { outline: none; }
.offline { text-align: center; margin: 0.5rem 0 0; }
.update { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; align-items: center; justify-content: center; margin: 0.5rem 1rem 0; }
</style>

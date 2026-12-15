<script setup>
// "Need a person?" (design §1.4, §2.3): verified helplines from a synced copy
// of Engawa's support.json. Shown even when the list cannot load.
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from '../i18n/index.js'
import { loadSupport, verifiedFor, REGIONS } from '../services/support.js'
import { formatLanguageList, formatLocalizedDate } from '../i18n/formatters.js'

const { t, locale } = useI18n()
const resources = shallowRef([])
const failed = ref(false)
const region = ref({ ja: 'JP', id: 'ID' }[locale.value] ?? 'ALL')

onMounted(async () => {
  try {
    resources.value = await loadSupport()
  } catch {
    failed.value = true
  }
})

const shown = computed(() => verifiedFor(resources.value, region.value))
const regionName = (code) =>
  code === 'ALL' ? t('support.allRegions') : new Intl.DisplayNames([locale.value], { type: 'region' }).of(code)
const languageNames = (codes) => formatLanguageList(codes, locale.value)
const dateText = (iso) => formatLocalizedDate(iso, locale.value)
const fieldLang = (value) => (value && typeof value === 'object' && value[locale.value] ? locale.value : 'en')
const field = (value) => (typeof value === 'string' ? value : value?.[locale.value] ?? value?.en ?? '')
</script>

<template>
  <div class="page stack">
    <h1>{{ t('support.title') }}</h1>
    <p class="emergency panel" role="note">{{ t('support.emergency') }}</p>
    <p>{{ t('support.notCrisis') }}</p>

    <section aria-labelledby="lines-title">
      <h2 id="lines-title">{{ t('support.linesTitle') }}</h2>
      <label class="small">
        {{ t('support.region') }}
        <select v-model="region">
          <option v-for="code in REGIONS" :key="code" :value="code">{{ regionName(code) }}</option>
        </select>
      </label>

      <p v-if="failed" class="muted pending">{{ t('support.loadFailed') }}</p>
      <p v-else-if="!shown.length" class="muted pending">{{ t('support.pending') }}</p>
      <ul v-else class="lines">
        <li v-for="item in shown" :key="item.id" class="panel">
          <h3 :lang="fieldLang(item.name)">{{ field(item.name) }}</h3>
          <dl>
            <template v-if="item.contact.phone">
              <dt>{{ t('support.phone') }}</dt>
              <dd>
                <a v-if="item.contact.dial" :href="`tel:${item.contact.dial}`">{{ item.contact.phone }}</a>
                <template v-else>{{ item.contact.phone }}</template>
              </dd>
            </template>
            <template v-if="item.contact.phones?.length">
              <dt>{{ t('support.phone') }}</dt>
              <dd>
                <ul class="phones">
                  <li v-for="number in item.contact.phones" :key="number.dial">
                    <a :href="`tel:${number.dial}`">{{ number.phone }}</a>
                    <span class="phone-label">{{ field(number.label) }}</span>
                    <span v-if="number.hours" class="muted small phone-hours">{{ field(number.hours) }}</span>
                  </li>
                </ul>
              </dd>
            </template>
            <template v-if="item.contact.web">
              <dt>{{ t('support.web') }}</dt>
              <dd><a :href="item.contact.web" rel="noopener noreferrer" target="_blank">{{ item.contact.web }}</a></dd>
            </template>
            <template v-if="item.hours">
              <dt>{{ t('support.hours') }}</dt>
              <dd>{{ field(item.hours) }}</dd>
            </template>
            <dt>{{ t('support.languages') }}</dt>
            <dd>{{ languageNames(item.languages) }}</dd>
          </dl>
          <p class="muted small">{{ t('support.verified', { date: dateText(item.last_verified) }) }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.emergency { border-left: 3px solid var(--accent); font-weight: 500; }
.pending { margin-top: 1rem; }
.lines { list-style: none; padding: 0; display: grid; gap: 1rem; margin-top: 1rem; }
dl { display: grid; grid-template-columns: auto 1fr; gap: 0.25rem 1rem; margin: 0 0 0.5rem; }
dt { color: var(--text-muted); }
dd { margin: 0; overflow-wrap: anywhere; }
.phones { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.6rem; }
.phone-label { margin-left: 0.5rem; }
.phone-hours { display: block; }
</style>

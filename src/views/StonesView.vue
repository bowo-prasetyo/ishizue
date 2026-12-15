<script setup>
// Personal Anchor Stones (design §3.1, §4.1): write, pin, edit, delete,
// back up, bring back, and clear everything Ishizue keeps on this device.
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from '../i18n/index.js'
import {
  MAX_STONE_LENGTH,
  StoneTextError,
  addStone,
  importStones,
  listStones,
  pinStone,
  removeStone,
  updateStone,
} from '../services/storage.js'
import {
  BackupError,
  backupFileName,
  downloadFile,
  parseBackup,
  toBackupJson,
  toTsugiteFragments,
  tsugiteFileName,
} from '../services/exporter.js'
import { clearAllIshizueData } from '../services/clear.js'
import { siblingUrl } from '../services/siblings.js'

const { t, locale } = useI18n()
const stones = shallowRef([])
const draft = ref('')
const pinNew = ref(true)
const message = ref('')
const error = ref('')
const editing = ref(null)
const editText = ref('')
const confirming = ref(null) // id of a stone about to be deleted
const confirmClear = ref(false)
const fileInput = ref(null)

async function refresh() {
  stones.value = await listStones()
}
onMounted(async () => {
  try {
    await refresh()
  } catch {
    stones.value = []
  }
})

const hasPinned = computed(() => stones.value.some((s) => s.pinned))
const count = computed(() => t('stones.count', { n: draft.value.trim().length, max: MAX_STONE_LENGTH }))

function say(text, isError = false) {
  message.value = isError ? '' : text
  error.value = isError ? text : ''
}

function textError(e) {
  if (e instanceof StoneTextError) return t(`stones.errors.${e.reason}`, { max: MAX_STONE_LENGTH })
  throw e
}

/** Ask once for persistent storage; the grant is origin-wide (About page). */
function askToPersist() {
  navigator.storage?.persist?.().catch(() => {})
}

async function save() {
  try {
    await addStone({ text: draft.value, locale: locale.value, pinned: pinNew.value || !hasPinned.value })
  } catch (e) {
    return say(textError(e), true)
  }
  draft.value = ''
  askToPersist()
  await refresh()
  say(t('stones.saved'))
}

function startEdit(stone) {
  editing.value = stone.id
  editText.value = stone.text
}

async function saveEdit(id) {
  try {
    await updateStone(id, editText.value)
  } catch (e) {
    return say(textError(e), true)
  }
  editing.value = null
  await refresh()
}

async function togglePin(stone) {
  await pinStone(stone.pinned ? null : stone.id)
  await refresh()
}

async function remove(id) {
  await removeStone(id)
  forTsugite.value = forTsugite.value.filter((chosen) => chosen !== id)
  confirming.value = null
  await refresh()
}

function exportBackup() {
  downloadFile(backupFileName(), toBackupJson(stones.value), 'application/json')
}

// For Tsugite (design §4.3): the visitor chooses which stones to send.
const forTsugite = ref([])
const chosenStones = computed(() => stones.value.filter((s) => forTsugite.value.includes(s.id)))

function exportForTsugite() {
  if (!chosenStones.value.length) return
  downloadFile(tsugiteFileName(), toTsugiteFragments(chosenStones.value), 'application/json')
  say(t('stones.tsugiteSaved', { n: chosenStones.value.length }))
}

async function importBackup(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  try {
    const result = await importStones(parseBackup(await file.text()))
    await refresh()
    say(t('stones.imported', result))
  } catch (e) {
    if (e instanceof BackupError) say(t(`stones.importErrors.${e.reason}`), true)
    else say(t('stones.importErrors.notJson'), true)
  }
}

async function clearAll() {
  const { storageBlocked } = await clearAllIshizueData()
  confirmClear.value = false
  stones.value = [] // listing again would recreate an empty database
  forTsugite.value = []
  say(storageBlocked ? t('stones.clearedBlocked') : t('stones.cleared'))
}
</script>

<template>
  <div class="page stack">
    <section>
      <h1>{{ t('stones.title') }}</h1>
      <p class="muted">{{ t('stones.intro') }}</p>
    </section>

    <form class="panel new" @submit.prevent="save">
      <label for="new-stone">{{ t('stones.newLabel') }}</label>
      <textarea
        id="new-stone"
        v-model="draft"
        :maxlength="MAX_STONE_LENGTH"
        :placeholder="t('stones.placeholder')"
        aria-describedby="new-stone-count"
      ></textarea>
      <div class="row">
        <label class="small check">
          <input v-model="pinNew" type="checkbox" />
          {{ t('stones.pinNew') }}
        </label>
        <span id="new-stone-count" class="muted small">{{ count }}</span>
      </div>
      <button type="submit" class="primary">{{ t('stones.save') }}</button>
    </form>

    <p v-if="message" class="notice" role="status">{{ message }}</p>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>

    <section aria-labelledby="list-title">
      <h2 id="list-title">{{ t('stones.listTitle') }}</h2>
      <p v-if="!stones.length" class="muted">{{ t('stones.empty') }}</p>
      <ul v-else class="list">
        <li v-for="stone in stones" :key="stone.id" class="panel" :class="{ pinned: stone.pinned }">
          <p v-if="stone.pinned" class="badge small">{{ t('stones.pinned') }}</p>
          <form v-if="editing === stone.id" @submit.prevent="saveEdit(stone.id)">
            <label :for="`edit-${stone.id}`" class="visually-hidden">{{ t('stones.editLabel') }}</label>
            <textarea :id="`edit-${stone.id}`" v-model="editText" :maxlength="MAX_STONE_LENGTH"></textarea>
            <div class="actions">
              <button type="submit" class="primary">{{ t('stones.saveEdit') }}</button>
              <button type="button" @click="editing = null">{{ t('stones.cancel') }}</button>
            </div>
          </form>
          <template v-else>
            <p class="text" :lang="stone.locale">{{ stone.text }}</p>
            <div v-if="confirming === stone.id" class="actions" role="group" :aria-label="t('stones.removeConfirm')">
              <p class="small confirm">{{ t('stones.removeConfirm') }}</p>
              <button type="button" class="danger" @click="remove(stone.id)">{{ t('stones.removeYes') }}</button>
              <button type="button" @click="confirming = null">{{ t('stones.cancel') }}</button>
            </div>
            <div v-else class="actions">
              <button type="button" @click="togglePin(stone)">{{ stone.pinned ? t('stones.unpin') : t('stones.pin') }}</button>
              <button type="button" @click="startEdit(stone)">{{ t('stones.edit') }}</button>
              <button type="button" class="quiet" @click="confirming = stone.id">{{ t('stones.remove') }}</button>
            </div>
          </template>
        </li>
      </ul>
    </section>

    <section aria-labelledby="backup-title">
      <h2 id="backup-title">{{ t('stones.backupTitle') }}</h2>
      <p class="muted small">{{ t('stones.backupIntro') }}</p>
      <div class="actions">
        <button type="button" :disabled="!stones.length" @click="exportBackup">{{ t('stones.export') }}</button>
        <button type="button" @click="fileInput?.click()">{{ t('stones.import') }}</button>
        <input ref="fileInput" class="visually-hidden" type="file" accept="application/json,.json" tabindex="-1" aria-hidden="true" @change="importBackup" />
      </div>
    </section>

    <section v-if="stones.length" aria-labelledby="tsugite-title">
      <h2 id="tsugite-title">{{ t('stones.tsugiteTitle') }}</h2>
      <p class="muted small">{{ t('stones.tsugiteIntro') }}</p>
      <fieldset class="tsugite">
        <legend class="small">{{ t('stones.tsugiteChoose') }}</legend>
        <label v-for="stone in stones" :key="stone.id" class="check small choose">
          <input v-model="forTsugite" type="checkbox" :value="stone.id" />
          <span :lang="stone.locale">{{ stone.text }}</span>
        </label>
      </fieldset>
      <div class="actions">
        <button type="button" :disabled="!chosenStones.length" @click="exportForTsugite">
          {{ t('stones.tsugiteExport', { n: chosenStones.length }) }}
        </button>
      </div>
      <p class="muted small">
        {{ t('stones.tsugiteHow') }}
        <a :href="siblingUrl('tsugite', locale)">{{ t('stones.tsugiteOpen') }}</a>
      </p>
    </section>

    <section aria-labelledby="clear-title">
      <h2 id="clear-title">{{ t('stones.clearTitle') }}</h2>
      <p class="muted small">{{ t('stones.clearIntro') }}</p>
      <div v-if="confirmClear" class="actions" role="group" :aria-label="t('stones.clearConfirm')">
        <p class="small confirm">{{ t('stones.clearConfirm') }}</p>
        <button type="button" class="danger" @click="clearAll">{{ t('stones.clearYes') }}</button>
        <button type="button" @click="confirmClear = false">{{ t('stones.cancel') }}</button>
      </div>
      <button v-else type="button" class="danger" @click="confirmClear = true">{{ t('stones.clear') }}</button>
    </section>
  </div>
</template>

<style scoped>
.new { display: grid; gap: 0.75rem; }
.row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem 1rem; align-items: center; }
.check { display: inline-flex; gap: 0.5rem; align-items: center; min-height: var(--touch); }
.check input { width: 1.2rem; height: 1.2rem; }
.list { list-style: none; padding: 0; margin: 0; display: grid; gap: 1rem; }
.list .pinned { border-color: var(--accent); }
.badge { color: var(--accent); margin: 0 0 0.25rem; }
.text { font-family: var(--font-serif); font-size: 1.1rem; overflow-wrap: anywhere; }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.confirm { width: 100%; margin: 0; }
.tsugite { border: 0; padding: 0; margin: 0 0 0.75rem; display: grid; gap: 0.25rem; }
.choose { align-items: flex-start; padding: 0.6rem 0; font-family: var(--font-serif); font-size: 1rem; }
.choose input { margin-top: 0.35rem; flex: none; }
.choose span { overflow-wrap: anywhere; }
.notice { border-left: 3px solid var(--accent); padding-left: 0.75rem; }
.notice.error { border-left-color: var(--danger); color: var(--danger); }
</style>

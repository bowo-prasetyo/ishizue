<script setup>
// The 3-2-1 grounding flow (design §4.2, docs/PHASE2.md §2): one card at a
// time, counting down from three things felt to one thing seen. It all lives
// in this component's memory; nothing is stored unless the visitor keeps a
// closing line as a stone.
import { computed, nextTick, onMounted, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { loadGrounding, noticed } from '../services/grounding.js'
import { localized } from '../services/data.js'
import { MAX_STONE_LENGTH, StoneTextError, addStone, getPinnedStone } from '../services/storage.js'

const { t, locale } = useI18n()
const data = shallowRef(null)
const failed = ref(false)
// -1: the introduction; 0..n-1: a step; n: the closing card.
const index = ref(-1)
const counts = ref([])
const heading = ref(null)
const choice = ref(null)
const line = ref('')
const kept = ref(false)
const error = ref('')

onMounted(async () => {
  try {
    data.value = await loadGrounding()
  } catch {
    failed.value = true
  }
})

const steps = computed(() => data.value?.steps ?? [])
const step = computed(() => steps.value[index.value] ?? null)
const closing = computed(() => data.value && index.value === steps.value.length)
const text = (field) => localized(field, locale.value)

async function go(next) {
  index.value = next
  if (closing.value && choice.value == null) pick(data.value.closings[0])
  await nextTick()
  heading.value?.focus()
}

function begin() {
  counts.value = steps.value.map(() => 0)
  kept.value = false
  error.value = ''
  choice.value = null
  go(0)
}

function mark() {
  const i = index.value
  counts.value[i] = noticed(counts.value[i] + 1, step.value.count)
}

function pick(closingLine) {
  choice.value = closingLine.id
  line.value = text(closingLine.text).text
}

async function keep() {
  error.value = ''
  try {
    const pinned = await getPinnedStone()
    await addStone({ text: line.value, locale: locale.value, pinned: !pinned })
    kept.value = true
  } catch (e) {
    error.value = e instanceof StoneTextError ? t(`stones.errors.${e.reason}`, { max: MAX_STONE_LENGTH }) : t('ground.loadFailed')
  }
}
</script>

<template>
  <div class="page ground">
    <p v-if="failed" class="muted">{{ t('ground.loadFailed') }} <RouterLink to="/">{{ t('ground.toAnchor') }}</RouterLink></p>

    <section v-else-if="index === -1" class="card intro" aria-labelledby="ground-title">
      <h1 id="ground-title">{{ t('ground.title') }}</h1>
      <p>{{ t('ground.intro') }}</p>
      <button type="button" class="primary big" :disabled="!data" @click="begin">{{ t('ground.begin') }}</button>
    </section>

    <section v-else-if="step" :key="step.id" class="card" aria-labelledby="step-title">
      <h1 class="visually-hidden">{{ t('ground.title') }}</h1>
      <p class="muted small progress">{{ t('ground.step', { n: index + 1, total: steps.length }) }}</p>
      <p class="count" aria-hidden="true">{{ step.count }}</p>
      <h2 id="step-title" ref="heading" tabindex="-1" :lang="text(step.prompt).lang">{{ text(step.prompt).text }}</h2>
      <p class="muted" :lang="text(step.hint).lang">{{ text(step.hint).text }}</p>

      <div class="notice">
        <span class="dots" aria-hidden="true">
          <span v-for="n in step.count" :key="n" class="dot" :class="{ on: n <= counts[index] }"></span>
        </span>
        <button type="button" :disabled="counts[index] >= step.count" @click="mark">{{ t('ground.mark') }}</button>
        <span class="visually-hidden" aria-live="polite">{{ t('ground.marked', { n: counts[index], count: step.count }) }}</span>
      </div>

      <div class="actions">
        <button type="button" class="quiet" @click="go(index - 1)">{{ t('ground.back') }}</button>
        <button type="button" class="primary" @click="go(index + 1)">
          {{ index === steps.length - 1 ? t('ground.finish') : t('ground.next') }}
        </button>
      </div>
    </section>

    <section v-else-if="closing" class="card" aria-labelledby="closing-title">
      <h1 id="closing-title" ref="heading" tabindex="-1">{{ t('ground.closingTitle') }}</h1>
      <template v-if="!kept">
        <p class="muted">{{ t('ground.closingIntro') }}</p>
        <fieldset class="lines">
          <legend class="small muted">{{ t('ground.choose') }}</legend>
          <label v-for="c in data.closings" :key="c.id" class="line-choice">
            <input type="radio" name="closing" :checked="choice === c.id" @change="pick(c)" />
            <span :lang="text(c.text).lang">{{ text(c.text).text }}</span>
          </label>
        </fieldset>
        <label for="closing-line" class="small">{{ t('ground.closingLabel') }}</label>
        <textarea id="closing-line" v-model="line" :maxlength="MAX_STONE_LENGTH" @input="choice = ''"></textarea>
        <p v-if="error" class="error small" role="alert">{{ error }}</p>
        <div class="actions">
          <button type="button" class="primary" @click="keep">{{ t('ground.keep') }}</button>
        </div>
      </template>
      <p v-else class="notice-kept" role="status">{{ t('ground.kept') }}</p>
      <div class="actions">
        <button type="button" @click="begin">{{ t('ground.again') }}</button>
        <RouterLink to="/" class="button">{{ t('ground.toAnchor') }}</RouterLink>
      </div>
    </section>

    <p class="person">
      <RouterLink to="/support">{{ t('nav.support') }}</RouterLink>
    </p>
  </div>
</template>

<style scoped>
.ground { display: flex; flex-direction: column; align-items: stretch; gap: 1.25rem; }
.card { display: flex; flex-direction: column; gap: 0.75rem; text-align: center; align-items: center; }
.card h1, .card h2 { font-size: clamp(1.3rem, 1.1rem + 1vw, 1.7rem); margin: 0; }
.card h2:focus, .card h1:focus { outline: none; }
.progress { margin: 0; }
.count {
  font-family: var(--font-serif);
  font-size: 4rem;
  line-height: 1;
  margin: 0.25rem 0 0;
  color: var(--accent);
}
.big { font-size: 1.15rem; min-width: 10rem; min-height: 3.5rem; }
.notice { display: flex; flex-direction: column; align-items: center; gap: 0.75rem; margin-top: 0.5rem; }
.dots { display: flex; gap: 0.75rem; }
.dot {
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
  border: 2px solid var(--accent);
  transition: background-color 600ms var(--ease);
}
.dot.on { background: var(--accent); }
.actions { display: flex; flex-wrap: wrap; gap: 0.75rem; justify-content: center; margin-top: 0.75rem; }
.lines { border: 0; padding: 0; margin: 0; display: grid; gap: 0.5rem; width: 100%; text-align: left; }
.line-choice {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  min-height: var(--touch);
  padding: 0.5rem 0.9rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
  font-family: var(--font-serif);
}
.line-choice input { width: 1.2rem; height: 1.2rem; flex: none; }
textarea { min-height: 5rem; }
.error { color: var(--danger); }
.notice-kept { border-left: 3px solid var(--accent); padding-left: 0.75rem; text-align: left; }
.person { text-align: center; margin: 0.5rem 0 0; }
.person a { display: inline-flex; align-items: center; min-height: var(--touch); padding: 0 1rem; }
</style>

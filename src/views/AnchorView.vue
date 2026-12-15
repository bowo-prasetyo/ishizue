<script setup>
// The Anchor (design §4.1): the pinned stone or a curated line, a focal stone
// and one Begin button. The first breath is one tap away.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { usePreferences } from '../composables/usePreferences.js'
import { sessionRunning } from '../composables/useSession.js'
import { PREFERENCES, readPreference, writePreference } from '../services/settings.js'
import { getPinnedStone } from '../services/storage.js'
import { loadAnchors, pickAnchor } from '../services/anchors.js'
import { localized } from '../services/data.js'
import {
  CADENCE_NAMES,
  DURATIONS,
  isStill,
  phaseAt,
  sessionLength,
  shouldAnnounce,
  skipForHold,
} from '../services/breath.js'

const { t, locale } = useI18n()
const { motion, MOTIONS, setMotion } = usePreferences()

// --- The steady line -------------------------------------------------------
const pinned = shallowRef(null)
const anchor = shallowRef(null)
onMounted(async () => {
  try {
    pinned.value = await getPinnedStone()
  } catch {
    pinned.value = null // storage blocked: fall back to a curated line
  }
  if (!pinned.value) {
    try {
      anchor.value = pickAnchor(await loadAnchors())
    } catch {
      anchor.value = null
    }
  }
})
const line = computed(() => {
  if (pinned.value) return { text: pinned.value.text, lang: pinned.value.locale, label: t('anchor.stoneLabel') }
  if (anchor.value) return { ...localized(anchor.value.text, locale.value), label: t('anchor.curatedLabel') }
  return null
})

// --- Preferences -----------------------------------------------------------
const cadence = ref(readPreference('cadence'))
const duration = ref(readPreference('duration'))
const announce = ref(readPreference('announce'))
watch(cadence, (value) => writePreference('cadence', value))
watch(duration, (value) => writePreference('duration', value))
watch(announce, (value) => writePreference('announce', value))
const cadenceKey = { 'extended-exhale': 'extendedExhale', box: 'box', 'slow-wave': 'slowWave' }

// --- The session -----------------------------------------------------------
// status: 'idle' before the first breath, 'running', then 'done' or 'stopped'.
const status = ref('idle')
const phase = ref('in')
const ring = ref(null)
const spoken = ref('')
const now = () => performance.now()
let startedAt = 0
let skipped = 0 // milliseconds of holds ended early
let total = Infinity
let frame = 0
let last = { cycle: -1, index: -1 }
let speakTimer = 0

function speak(text) {
  // Clear first, so the same words ("Breathe in") are announced again.
  spoken.value = ''
  clearTimeout(speakTimer)
  speakTimer = setTimeout(() => (spoken.value = text), 60)
}

function setLevel(level) {
  ring.value?.style.setProperty('--level', level.toFixed(3))
}

function tick() {
  const elapsed = now() - startedAt + skipped
  if (elapsed >= total) return finish('done')
  const at = phaseAt(cadence.value, elapsed)
  setLevel(at.level)
  if (at.cycle !== last.cycle || at.index !== last.index) {
    phase.value = at.phase
    if (last.cycle >= 0 && shouldAnnounce(announce.value, at.cycle, at.index)) speak(t(`anchor.phases.${at.phase}`))
    last = { cycle: at.cycle, index: at.index }
  }
  frame = requestAnimationFrame(tick)
}

function begin() {
  total = sessionLength(cadence.value, duration.value)
  startedAt = now()
  skipped = 0
  last = { cycle: -1, index: -1 }
  status.value = 'running'
  sessionRunning.value = true
  if (announce.value !== 'off') speak(t('anchor.started', { phase: t('anchor.phases.in') }))
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(tick)
}

function finish(how) {
  cancelAnimationFrame(frame)
  frame = 0
  status.value = how
  sessionRunning.value = false
  setLevel(0)
  if (announce.value !== 'off') speak(t(how === 'done' ? 'anchor.done' : 'anchor.stopped'))
}

const holding = computed(() => status.value === 'running' && isStill(phase.value))

/** A tap during a hold ends it (design §4.1). */
function endHold() {
  if (!holding.value) return
  skipped += skipForHold(cadence.value, now() - startedAt + skipped)
}

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(speakTimer)
  sessionRunning.value = false
})
</script>

<template>
  <div class="anchor page" :class="[`is-${status}`]">
    <h1 class="visually-hidden">{{ t('anchor.title') }}</h1>

    <figure v-if="line" class="line">
      <figcaption class="muted small">{{ line.label }}</figcaption>
      <blockquote :lang="line.lang">{{ line.text }}</blockquote>
    </figure>

    <div class="stage">
      <!-- The circle is a large touch target for ending a hold; keyboard and
           screen-reader users have the "End this hold" button below. -->
      <button
        type="button"
        class="focal"
        :class="{ holding }"
        :disabled="!holding"
        aria-hidden="true"
        tabindex="-1"
        @click="endHold"
      >
        <span ref="ring" class="ring"></span>
        <!-- The stone of the mark (docs/BRAND.md §2), with the current parting around it. -->
        <svg class="stone" viewBox="0 33 64 28" aria-hidden="true" focusable="false">
          <path d="M21 35H43L51 38.5L56 47L53 54H11L7.5 46.5L12.5 38.5Z" />
          <path class="current" d="M2 59H21M43 59H62" />
        </svg>
      </button>
      <p class="phase" aria-hidden="true">
        <template v-if="status === 'running'">{{ t(`anchor.phases.${phase}`) }}</template>
        <template v-else-if="status === 'done'">{{ t('anchor.done') }}</template>
        <template v-else-if="status === 'stopped'">{{ t('anchor.stopped') }}</template>
        <template v-else>&nbsp;</template>
      </p>
      <p class="visually-hidden" aria-live="polite" aria-atomic="true">{{ spoken }}</p>
    </div>

    <div class="controls">
      <button v-if="status !== 'running'" type="button" class="primary begin" @click="begin">
        {{ status === 'idle' ? t('anchor.begin') : t('anchor.again') }}
      </button>
      <template v-else>
        <button v-if="holding" type="button" @click="endHold">{{ t('anchor.endHold') }}</button>
        <button type="button" @click="finish('stopped')">{{ t('anchor.stop') }}</button>
      </template>
    </div>

    <div v-if="status !== 'running'" class="options">
      <fieldset class="choices">
        <legend>{{ t('anchor.rhythm') }}</legend>
        <label v-for="name in CADENCE_NAMES" :key="name" class="choice">
          <input v-model="cadence" type="radio" name="cadence" :value="name" />
          <span>
            {{ t(`anchor.cadences.${cadenceKey[name]}.name`) }}
            <small>{{ t(`anchor.cadences.${cadenceKey[name]}.detail`) }}</small>
          </span>
        </label>
      </fieldset>
      <p v-if="cadence === 'box'" class="muted small hint">{{ t('anchor.boxHint') }}</p>

      <fieldset class="choices">
        <legend>{{ t('anchor.length') }}</legend>
        <label v-for="name in DURATIONS" :key="name" class="choice">
          <input v-model="duration" type="radio" name="duration" :value="name" />
          <span>{{ t(`anchor.durations.${name}`) }}</span>
        </label>
      </fieldset>

      <details class="more">
        <summary>{{ t('anchor.settingsTitle') }}</summary>
        <label class="field">
          {{ t('anchor.announce') }}
          <select v-model="announce">
            <option v-for="mode in PREFERENCES.announce.values" :key="mode" :value="mode">
              {{ t(`anchor.announceModes.${mode}`) }}
            </option>
          </select>
        </label>
        <label class="field">
          {{ t('anchor.motion') }}
          <select :value="motion" @change="setMotion($event.target.value)">
            <option v-for="mode in MOTIONS" :key="mode" :value="mode">{{ t(`anchor.motionModes.${mode}`) }}</option>
          </select>
        </label>
        <p><RouterLink to="/stones">{{ t('anchor.writeOwn') }}</RouterLink></p>
      </details>
    </div>

    <p class="person">
      <RouterLink to="/support">{{ t('nav.support') }}</RouterLink>
    </p>
  </div>
</template>

<style scoped>
.anchor {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.25rem;
  padding-top: 1.5rem;
}
.line { margin: 0; max-width: 30rem; }
.line figcaption { margin-bottom: 0.25rem; }
.line blockquote {
  margin: 0;
  font-family: var(--font-serif);
  font-size: clamp(1.2rem, 1rem + 1vw, 1.5rem);
  line-height: 1.7;
}

.stage { display: flex; flex-direction: column; align-items: center; }
.focal {
  --size: min(64vw, 16rem);
  position: relative;
  width: var(--size);
  height: var(--size);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  display: grid;
  place-items: center;
  cursor: default;
}
.focal:disabled { opacity: 1; cursor: default; }
.focal.holding { cursor: pointer; }
.ring {
  --level: 0;
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid var(--accent);
  background: var(--accent-soft);
  transform: scale(calc(0.55 + 0.45 * var(--level)));
  opacity: calc(0.55 + 0.45 * var(--level));
  will-change: transform, opacity;
}
.stone {
  position: relative;
  width: 44%;
  margin-top: 14%; /* sits low in the circle, inside it even at its smallest */
}
.stone path { fill: var(--stone); }
.stone .current {
  fill: none;
  stroke: var(--text);
  stroke-width: 2.5;
  stroke-linecap: round;
  opacity: 0.75;
}

/* Reduced motion: the ring keeps its size and only its depth of colour
   changes; the phase label carries the rhythm (design §4.1). */
@media (prefers-reduced-motion: reduce) {
  .ring { transform: none; opacity: calc(0.25 + 0.75 * var(--level)); }
}
:root[data-motion='reduced'] .ring { transform: none; opacity: calc(0.25 + 0.75 * var(--level)); }

.phase {
  font-family: var(--font-serif);
  font-size: 1.5rem;
  min-height: 2.6rem;
  margin: 0.75rem 0 0;
}
.controls { display: flex; flex-wrap: wrap; gap: 0.75rem; justify-content: center; }
.begin { font-size: 1.2rem; min-width: 10rem; min-height: 3.5rem; }

.options {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}
.options .choices { justify-content: center; }
.options legend { width: 100%; text-align: center; }
.hint { max-width: 28rem; margin: -0.5rem 0 0; }
.more { width: 100%; max-width: 28rem; text-align: left; }
.more summary {
  cursor: pointer;
  color: var(--text-muted);
  min-height: var(--touch);
  display: flex;
  align-items: center;
  justify-content: center;
}
.field { display: grid; gap: 0.25rem; margin: 0.75rem 0; font-size: 0.9rem; }

/* Always in the same place, never moving or pulsing (design §4.1). */
.person { margin: 0.5rem 0 0; }
.person a {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch);
  padding: 0 1rem;
}
</style>

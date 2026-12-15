<script setup>
// The Anchor (design §4.1): the pinned stone or a curated line, a focal stone
// and one Begin button. The first breath is one tap away.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { usePreferences } from '../composables/usePreferences.js'
import { sessionRunning } from '../composables/useSession.js'
import { useSound } from '../composables/useSound.js'
import { PREFERENCES, readPreference, readSetting, writePreference, writeSetting } from '../services/settings.js'
import { LOOKAHEAD_MS, PRESETS, SCHEDULE_EVERY_MS, boundariesBetween } from '../services/audio.js'
import { hapticsSupported, pulseFor, stopHaptics } from '../services/haptics.js'
import { createWakeLock, wakeLockSupported } from '../services/wakeLock.js'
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
const { motion, MOTIONS, setMotion, pocket, setPocket } = usePreferences()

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

// In Pocket Mode the type is large, so a long stone steps down a size to
// leave the controls within reach of a thumb.
const lineSize = computed(() => {
  const length = line.value?.text.length ?? 0
  return length > 140 ? 'is-long' : length > 70 ? 'is-medium' : 'is-short'
})

// --- Preferences -----------------------------------------------------------
const cadence = ref(readPreference('cadence'))
const duration = ref(readPreference('duration'))
const announce = ref(readPreference('announce'))
watch(cadence, (value) => writePreference('cadence', value))
watch(duration, (value) => writePreference('duration', value))
watch(announce, (value) => writePreference('announce', value))
const cadenceKey = { 'extended-exhale': 'extendedExhale', box: 'box', 'slow-wave': 'slowWave' }

// --- Sound and touch (design §4.2) -----------------------------------------
const sound = useSound()
const haptics = ref(readPreference('haptics'))
watch(haptics, (value) => writePreference('haptics', value))
const canVibrate = hapticsSupported()
// The headphones hint shows the first time a sound is chosen, then not again.
const headphonesHint = ref(false)
function choosePreset(preset) {
  sound.setPreset(preset)
  if (preset !== 'silent' && !readSetting('headphonesHintSeen', false)) {
    headphonesHint.value = true
    writeSetting('headphonesHintSeen', true)
  }
}

// --- Pocket Mode (design §4.3, docs/PHASE3.md §2) ----------------------------
// One hand, large type, only the essentials; the screen kept awake while a
// session runs, where the browser allows it.
const wakeLock = createWakeLock()
const canKeepAwake = wakeLockSupported()
const beginButton = ref(null)
async function setPocketMode(on) {
  setPocket(on)
  await nextTick()
  globalThis.scrollTo?.(0, 0)
  beginButton.value?.focus()
}
watch(pocket, (on) => {
  if (on && status.value === 'running') wakeLock.acquire()
  else if (!on) wakeLock.release()
})

// --- The session -----------------------------------------------------------
// status: 'idle' before the first breath, 'running', then 'done' or 'stopped'.
const status = ref('idle')
const phase = ref('in')
const ring = ref(null)
const spoken = ref('')
const pageClock = () => performance.now()
const audioClock = () => sound.engine.now()
// While sound plays, the session runs on the audio clock, so the ring and
// the sound share one timeline; otherwise on the page clock.
let clock = pageClock
let startedAt = 0
let skipped = 0 // milliseconds of holds ended early
let total = Infinity
let frame = 0
let last = { cycle: -1, index: -1 }
let speakTimer = 0
let scheduler = 0
let scheduledTo = 0 // elapsed time up to which sound cues are scheduled

function elapsed() {
  return clock() - startedAt + skipped
}

/** Move the session onto another clock without a jump in elapsed time. */
function useClock(next) {
  const at = elapsed()
  clock = next
  startedAt = clock() + skipped - at
}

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
  const now = elapsed()
  if (now >= total) return finish('done')
  const at = phaseAt(cadence.value, now)
  setLevel(at.level)
  if (at.cycle !== last.cycle || at.index !== last.index) {
    phase.value = at.phase
    if (last.cycle >= 0 && shouldAnnounce(announce.value, at.cycle, at.index)) speak(t(`anchor.phases.${at.phase}`))
    // Vibration only works while the page is visible, which is when frames run.
    if (last.cycle >= 0 && haptics.value) pulseFor(at.phase)
    last = { cycle: at.cycle, index: at.index }
  }
  frame = requestAnimationFrame(tick)
}

/**
 * Top up the sound's schedule: every phase that starts in the next few
 * seconds is cued at its exact time on the audio clock. Runs on a timer,
 * not on frames, so sound keeps time with the screen off.
 */
function scheduleAhead() {
  if (!sound.state.playing || status.value !== 'running') return
  const now = elapsed()
  if (now >= total) return finish('done')
  const until = Math.min(now + LOOKAHEAD_MS, total)
  for (const boundary of boundariesBetween(cadence.value, scheduledTo, until, total)) {
    sound.engine.cue(boundary, (clock() + boundary.at - now) / 1000)
  }
  if (until === total && scheduledTo < total) sound.engine.fadeOutAt((clock() + total - now) / 1000)
  scheduledTo = until
}

/** Cue the phase already under way, from now to its end. */
function cueCurrent() {
  const now = elapsed()
  const at = phaseAt(cadence.value, now)
  sound.engine.cue({ phase: at.phase, ms: at.remaining }, clock() / 1000)
  scheduledTo = now + 1 // the next boundary onwards
}

async function startSound() {
  if (sound.state.preset === 'silent') return
  if (!(await sound.play()) || status.value !== 'running') return
  useClock(audioClock)
  cueCurrent()
  scheduleAhead()
  clearInterval(scheduler)
  scheduler = setInterval(scheduleAhead, SCHEDULE_EVERY_MS)
}

function stopSound() {
  clearInterval(scheduler)
  scheduler = 0
  if (clock === audioClock) useClock(pageClock)
  if (sound.state.playing) sound.stop()
}

function toggleSound() {
  if (sound.state.playing) stopSound()
  else startSound()
}

function begin() {
  total = sessionLength(cadence.value, duration.value)
  clock = pageClock
  skipped = 0
  startedAt = clock()
  last = { cycle: -1, index: -1 }
  status.value = 'running'
  sessionRunning.value = true
  if (announce.value !== 'off') speak(t('anchor.started', { phase: t('anchor.phases.in') }))
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(tick)
  if (haptics.value) pulseFor('in')
  if (pocket.value) wakeLock.acquire()
  startSound() // within the click, as browsers require
}

function finish(how) {
  cancelAnimationFrame(frame)
  frame = 0
  stopSound()
  stopHaptics()
  wakeLock.release()
  status.value = how
  sessionRunning.value = false
  setLevel(0)
  if (announce.value !== 'off') speak(t(how === 'done' ? 'anchor.done' : 'anchor.stopped'))
}

const holding = computed(() => status.value === 'running' && isStill(phase.value))

/** A tap during a hold ends it (design §4.1). */
function endHold() {
  if (!holding.value) return
  skipped += skipForHold(cadence.value, elapsed())
  if (sound.state.playing) {
    // What was scheduled assumed the hold would run its course.
    sound.engine.cancelAfter(clock() / 1000)
    cueCurrent()
    scheduleAhead()
  }
}

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(speakTimer)
  stopSound()
  stopHaptics()
  wakeLock.release()
  sessionRunning.value = false
})
</script>

<template>
  <div class="anchor page" :class="[`is-${status}`, { pocket }]">
    <h1 class="visually-hidden">{{ t('anchor.title') }}</h1>

    <figure v-if="line" class="line" :class="lineSize">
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
      <button v-if="status !== 'running'" ref="beginButton" type="button" class="primary begin" @click="begin">
        {{ status === 'idle' ? t('anchor.begin') : t('anchor.again') }}
      </button>
      <template v-else>
        <button v-if="holding" type="button" @click="endHold">{{ t('anchor.endHold') }}</button>
        <button
          v-if="sound.state.supported && sound.state.preset !== 'silent'"
          type="button"
          :aria-pressed="sound.state.playing ? 'true' : 'false'"
          @click="toggleSound"
        >
          {{ sound.state.playing ? t('anchor.soundOff') : t('anchor.soundOn') }}
        </button>
        <button type="button" @click="finish('stopped')">{{ t('anchor.stop') }}</button>
      </template>
    </div>

    <template v-if="pocket && status !== 'running'">
      <p class="small summary">
        {{ t(`anchor.cadences.${cadenceKey[cadence]}.name`) }} · {{ t(`anchor.durations.${duration}`) }}
      </p>
      <p v-if="!canKeepAwake" class="small summary">{{ t('anchor.pocket.mayDim') }}</p>
    </template>

    <div v-if="!pocket && status !== 'running'" class="options">
      <div class="pocket-entry">
        <button type="button" @click="setPocketMode(true)">{{ t('anchor.pocket.enter') }}</button>
        <p class="muted small">{{ t('anchor.pocket.hint') }}</p>
      </div>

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

      <fieldset v-if="sound.state.supported" class="choices">
        <legend>{{ t('anchor.sound') }}</legend>
        <label v-for="name in PRESETS" :key="name" class="choice">
          <input
            type="radio"
            name="sound"
            :value="name"
            :checked="sound.state.preset === name"
            @change="choosePreset(name)"
          />
          <span>
            {{ t(`anchor.sounds.${name}.name`) }}
            <small>{{ t(`anchor.sounds.${name}.detail`) }}</small>
          </span>
        </label>
      </fieldset>
      <p v-else class="muted small">{{ t('anchor.soundUnavailable') }}</p>
      <p v-if="headphonesHint && sound.state.preset !== 'silent'" class="muted small hint" role="status">
        {{ t('anchor.headphones') }}
      </p>
      <label v-if="sound.state.supported && sound.state.preset !== 'silent'" class="volume small">
        {{ t('anchor.volume') }}
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          :value="sound.state.volume"
          @input="sound.setVolume($event.target.value)"
        />
      </label>

      <p class="ground-link"><RouterLink to="/ground">{{ t('anchor.ground') }}</RouterLink></p>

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
        <template v-if="canVibrate">
          <label class="check small">
            <input v-model="haptics" type="checkbox" />
            {{ t('anchor.haptics') }}
          </label>
          <p class="muted small">{{ t('anchor.hapticsHint') }}</p>
        </template>
        <p v-else class="muted small">{{ t('anchor.hapticsUnsupported') }}</p>
        <p class="ground-link"><RouterLink to="/stones">{{ t('anchor.writeOwn') }}</RouterLink></p>
      </details>
    </div>

    <div class="bottom">
      <p class="person">
        <RouterLink to="/support">{{ t('nav.support') }}</RouterLink>
      </p>
      <button v-if="pocket && status !== 'running'" type="button" class="quiet leave" @click="setPocketMode(false)">
        {{ t('anchor.pocket.leave') }}
      </button>
    </div>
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
.check { display: flex; gap: 0.6rem; align-items: center; min-height: var(--touch); }
.check input { width: 1.25rem; height: 1.25rem; }
.volume { display: grid; gap: 0.25rem; width: 100%; max-width: 20rem; }
.volume input { min-height: var(--touch); }
.ground-link a { display: inline-flex; align-items: center; min-height: var(--touch); }

/* Always in the same place, never moving or pulsing (design §4.1). */
.person { margin: 0.5rem 0 0; }
.person a {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch);
  padding: 0 1rem;
}
.pocket-entry { display: grid; justify-items: center; gap: 0.25rem; max-width: 28rem; }
.pocket-entry p { margin: 0; }

/* Pocket Mode (design §4.3): high contrast, large type, one hand. The steady
   line stays at the top, the stone in the middle; every control sits in the
   lower half, where a thumb reaches, at least 56 px tall. */
.anchor.pocket {
  --text-muted: var(--text);
  --line: var(--stone);
  min-height: 100vh;
  min-height: 100dvh;
  max-width: 30rem;
  padding: 1.25rem 1rem calc(1rem + env(safe-area-inset-bottom));
  gap: 0.75rem;
  font-size: 1.125rem;
}
.pocket .line figcaption { margin-bottom: 0; }
.pocket .line blockquote { font-size: 1.75rem; font-weight: 600; line-height: 1.55; }
.pocket .line.is-medium blockquote { font-size: 1.4rem; }
.pocket .line.is-long blockquote { font-size: 1.15rem; }
.pocket .focal { --size: min(56vw, 26dvh); }
.pocket .ring { border-width: 3px; }
.pocket .stone .current { opacity: 1; }
.pocket .phase { font-size: 2rem; font-weight: 600; margin-top: 0.25rem; min-height: 0; line-height: 1.4; }
.pocket .stage { flex: 1 0 auto; justify-content: center; }
.pocket.is-done .phase,
.pocket.is-stopped .phase { font-size: 1.25rem; font-weight: 400; }
.pocket .controls { width: 100%; flex-direction: column; align-items: stretch; }
.pocket .controls button { min-height: 3.5rem; font-size: 1.2rem; border-width: 2px; }
.pocket .controls button:not(.primary) { border-color: var(--text); }
.pocket .summary { margin: 0; color: var(--text); }
.pocket .bottom { width: 100%; display: flex; gap: 0.75rem; }
.pocket .person { margin: 0; flex: 1 1 0; }
.pocket .person a { width: 100%; justify-content: center; min-height: 3.5rem; font-size: 1.15rem; font-weight: 600; padding: 0 0.5rem; line-height: 1.3; }
.pocket .leave { flex: 1 1 0; min-height: 3.5rem; font-size: 1rem; line-height: 1.3; }
/* Short screens (an iPhone SE): a smaller ring and closer spacing keep the
   controls on screen even under a long stone. */
@media (max-height: 640px) {
  .anchor.pocket { gap: 0.5rem; padding-top: 0.75rem; }
  .pocket .focal { --size: min(48vw, 20dvh); }
  .pocket .line.is-long blockquote { font-size: 1.05rem; line-height: 1.5; }
  .pocket.is-running .phase { font-size: 1.6rem; }
}
</style>

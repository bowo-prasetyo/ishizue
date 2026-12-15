<script setup>
// Ishizue's mark (docs/PHASE1.md §6): a timber pillar standing on a dressed
// foundation stone, moss on the stone's shoulder, the ground beneath. The same
// drawing as public/icon.svg.
defineProps({
  size: { type: Number, default: 32 },
})
</script>

<template>
  <svg class="brand-mark" :width="size" :height="size" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect x="23" y="7" width="18" height="34.5" rx="1" fill="currentColor" />
    <path class="stone" d="M8 53L11.5 45Q12.8 42 16 41.8L47.5 41.2Q51 41.3 52.3 44.2L56 53Z" />
    <path class="moss" d="M12.6 44.4Q14 42.2 17.5 41.9" />
    <rect x="4" y="53" width="56" height="4" rx="2" fill="currentColor" />
  </svg>
</template>

<style scoped>
.brand-mark {
  flex: none;
  color: var(--text);
}
.stone { fill: var(--stone); }
.moss {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2.5;
  stroke-linecap: round;
}
</style>

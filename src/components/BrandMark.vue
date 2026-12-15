<script setup>
// Ishizue's mark (docs/BRAND.md §2): a timber pillar resting on a
// moss-covered foundation stone, the current parting on either side. The same
// drawing as public/icon.svg. Pillar and current take the text colour (ink by
// day, Kinari by night); the stone is always moss, in the accent of the theme.
defineProps({
  size: { type: Number, default: 32 },
})
</script>

<template>
  <svg class="brand-mark" :width="size" :height="size" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect x="24" y="4" width="16" height="29" rx="1" fill="currentColor" />
    <path class="stone" d="M21 35H43L51 38.5L56 47L53 54H11L7.5 46.5L12.5 38.5Z" />
    <path class="current" d="M2 59H21M43 59H62" />
  </svg>
</template>

<style scoped>
.brand-mark {
  flex: none;
  color: var(--text);
}
.stone { fill: var(--accent); }
.current {
  fill: none;
  stroke: currentColor;
  stroke-width: 3;
  stroke-linecap: round;
}
</style>

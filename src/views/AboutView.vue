<script setup>
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
const { t } = useI18n()
</script>

<template>
  <div class="page stack">
    <h1>{{ t('about.title') }}</h1>
    <p>{{ t('about.intro') }}</p>

    <section aria-labelledby="not-medical-title" class="panel">
      <h2 id="not-medical-title">{{ t('about.notMedicalTitle') }}</h2>
      <p>{{ t('about.notMedical') }}</p>
      <p><RouterLink to="/support">{{ t('nav.support') }}</RouterLink></p>
    </section>

    <section aria-labelledby="privacy-title">
      <h2 id="privacy-title">{{ t('about.privacyTitle') }}</h2>
      <ul>
        <li v-for="(item, i) in t('about.privacy')" :key="i">{{ item }}</li>
      </ul>
    </section>

    <section aria-labelledby="neighbors-title">
      <h2 id="neighbors-title">{{ t('about.neighborsTitle') }}</h2>
      <p>{{ t('about.neighbors') }}</p>
    </section>

    <section aria-labelledby="inspiration-title">
      <h2 id="inspiration-title">{{ t('about.inspirationTitle') }}</h2>
      <p>{{ t('about.inspiration') }}</p>
    </section>

    <section aria-labelledby="source-title">
      <h2 id="source-title">{{ t('about.sourceTitle') }}</h2>
      <p>{{ t('about.source') }}</p>
    </section>
  </div>
</template>

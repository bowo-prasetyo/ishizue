<script setup>
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
const { t } = useI18n()
</script>

<template>
  <div class="page stack">
    <h1>{{ t('notFound.title') }}</h1>
    <RouterLink to="/" class="button">{{ t('notFound.back') }}</RouterLink>
  </div>
</template>

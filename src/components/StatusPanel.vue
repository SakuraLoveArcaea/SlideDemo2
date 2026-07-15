<script setup lang="ts">
import type { SlideEngine } from '@/composables/useSlideEngine'

defineProps<{ engine: SlideEngine; sensorLabel: string }>()
</script>

<template>
  <div class="panel">
    <label>狀態</label>
    <div class="status-line">{{ engine.infoText }}</div>
    <div class="status-line">感應區　<b>{{ sensorLabel }}</b></div>
    <div class="status-line">{{ engine.phaseText }}</div>
    <div class="verdict-box" :class="{ show: engine.verdictShow }" :style="{ color: engine.verdictColor }">{{ engine.verdictText }}</div>
  </div>
</template>

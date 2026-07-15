<script setup lang="ts">
import type { SlideEngine } from '@/composables/useSlideEngine'

defineProps<{ engine: SlideEngine }>()
</script>

<template>
  <div class="panel">
    <label>判定紀錄</label>
    <div class="log">
      <div v-for="(entry, i) in engine.log" :key="i" :style="entry.color ? { color: entry.color } : undefined">{{ entry.msg }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { JUDGE_R } from '@/core/slide-builder'
import type { SlideEngine } from '@/composables/useSlideEngine'

defineProps<{ engine: SlideEngine }>()
</script>

<template>
  <div class="panel">
    <label>設定</label>
    <div class="seg">
      <button type="button" :class="{ on: engine.mode === 'modern' }" @click="engine.mode = 'modern'">Modern 判定</button>
      <button type="button" :class="{ on: engine.mode === 'classic' }" @click="engine.mode = 'classic'">Classic 判定</button>
    </div>
    <div class="row">
      <span style="min-width:62px">對齊 4.8</span>
      <input v-model.number="engine.ppu" type="range" min="120" max="170" step="0.1">
      <span class="v">{{ (engine.ppu * JUDGE_R).toFixed(1) }} px</span>
    </div>
    <div class="row">
      <span style="min-width:62px">Speed</span>
      <input v-model.number="engine.speed" type="range" min="1" max="12" step="0.5">
      <span class="v">{{ engine.speed.toFixed(1) }}</span>
    </div>
    <label class="toggle"><input v-model="engine.showStar" type="checkbox"> 顯示星星頭</label>
    <label class="toggle"><input v-model="engine.followStar" type="checkbox"> 練習模式：星星跟隨進度</label>
    <label class="toggle"><input v-model="engine.showSensor" type="checkbox"> 顯示感應區底圖</label>
    <label class="toggle"><input v-model="engine.showId" type="checkbox"> 標出感應區代號</label>
  </div>
</template>

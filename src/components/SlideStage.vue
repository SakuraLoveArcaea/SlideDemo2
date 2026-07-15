<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCanvasRenderer } from '@/composables/useCanvasRenderer'
import { useSensorInput } from '@/composables/useSensorInput'
import type { SlideEngine } from '@/composables/useSlideEngine'

const props = defineProps<{ engine: SlideEngine }>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const sensors = useSensorInput(canvasRef)
useCanvasRenderer(canvasRef, props.engine, sensors)

const sensorLabel = computed(() => {
  const l = [...sensors.sensorOn.value]
  return l.length ? l.join(' ') : '—'
})

// 分支/段落、感應區、階段、判定結果這些文字都移到右邊的 StatusPanel 顯示，不再蓋在感應區上面；
// sensorLabel 是唯一 App.vue 拿不到的（sensors 是這個元件內部才有的 useSensorInput 實例），
// 用 defineExpose 讓 App.vue 透過 template ref 讀。
defineExpose({ sensorLabel })
</script>

<template>
  <div class="stage">
    <canvas ref="canvasRef"></canvas>
  </div>
</template>

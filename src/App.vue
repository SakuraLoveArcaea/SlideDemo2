<script setup lang="ts">
import { ref } from 'vue'
import JudgeQueuePanel from '@/components/JudgeQueuePanel.vue'
import LogPanel from '@/components/LogPanel.vue'
import NoteInput from '@/components/NoteInput.vue'
import SettingsPanel from '@/components/SettingsPanel.vue'
import SlideStage from '@/components/SlideStage.vue'
import StatusPanel from '@/components/StatusPanel.vue'
import { useSlideEngine } from '@/composables/useSlideEngine'

const engine = useSlideEngine()
engine.rebuild()

// sensorLabel 是 SlideStage 內部 useSensorInput 才有的狀態，透過 defineExpose + template ref 拿出來，
// 讓原本蓋在感應區上面的文字（分支/段落、感應區、階段、判定）能整組搬去右邊的 StatusPanel。
const slideStage = ref<InstanceType<typeof SlideStage> | null>(null)
</script>

<template>
  <header>
    <h1>SLIDE DEMO <small>POWERED BY MAJDATA</small></h1>
    <span class="sub">prefab 幾何 · SlideTables 判定佇列 · 同頭 / 拼接 slide</span>
  </header>

  <main>
    <section>
      <SlideStage ref="slideStage" :engine="engine" />
    </section>

    <aside>
      <StatusPanel :engine="engine" :sensor-label="slideStage?.sensorLabel ?? '—'" />
      <NoteInput :engine="engine" />
      <JudgeQueuePanel :engine="engine" />
      <SettingsPanel :engine="engine" />
      <LogPanel :engine="engine" />

      <div class="panel">
        <label>語法</label>
        <div class="legend">
          <code>(180)</code> BPM　<code>[8:1]</code> <code>[#2.0]</code> <code>[160#8:1]</code> <code>[3##1.5]</code>（可省略，預設 1 拍）<br>
          <code>*</code> 同頭 slide　<code>1-3-5</code> 拼接 slide　<code>/</code> EACH（同拍多個獨立頭）　<code>b</code> break<br>
          <code>-</code> <code>^</code> <code>&lt;</code> <code>&gt;</code> <code>v</code> <code>V</code> <code>p</code> <code>q</code> <code>pp</code> <code>qq</code> <code>s</code> <code>z</code> <code>w</code>（wifi）<br>
          容錯但沒效果：<code>x</code> <code>!</code> <code>?</code> <code>m</code> <code>c</code> <code>f</code> <code>$</code>
        </div>
      </div>
    </aside>
  </main>
</template>

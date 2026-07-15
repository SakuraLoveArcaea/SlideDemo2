<script setup lang="ts">
import { computed, ref } from 'vue'
import type { SlideEngine } from '@/composables/useSlideEngine'

const props = defineProps<{ engine: SlideEngine }>()

// 多條各自獨立的 simai 一起播放的時候，「播放」的節奏/計時要以哪一條為準並不清楚
// （每條可能不同 BPM、不同拍點），所以寫了不只一條（非空白）的時候先關掉「播放」，
// 只留練習模式（直接拖）可以用。
const multiNote = computed(() => props.engine.noteTexts.filter((t: string) => t.trim()).length > 1)

// 常用記譜 chips
const PRESETS = [
  // -
  '1-3[4:1]',
  '1-4[4:1]',
  '1-5[4:1]',
  '1-6[4:1]',
  '1-7[4:1]',
  // > < ^
  '1>2[4:1]',
  '1>3[4:1]',
  '1>4[4:1]',
  '1>5[4:1]',
  '1>6[4:1]',
  '1>7[4:1]',
  '1>8[4:1]',
  '1>1[4:1]',
  // v
  // '1v1[4:1]',
  '1v2[4:1]',
  '1v3[4:1]',
  '1v4[4:1]',
  '1v6[4:1]',
  '1v7[4:1]',
  '1v8[4:1]',
  // V
  '1V35[4:1]',
  '1V36[4:1]',
  '1V37[4:1]',
  '1V38[4:1]', // bug: 3 to 8 slide seg inverse
  // p q
  '1p1[4:1]',
  '1p2[4:1]',
  '1p3[4:1]',
  '1p4[4:1]',
  '1p5[4:1]',
  '1p6[4:1]',
  '1p7[4:1]',
  '1p8[4:1]',
  // pp qq
  '1pp1[4:1]',
  '1pp2[4:1]',
  '1pp3[4:1]',
  '1pp4[4:1]',
  '1pp5[4:1]',
  '1pp6[4:1]',
  '1pp7[4:1]',
  '1pp8[4:1]',
  // s z
  '1s5[4:1]',
  '1z5[4:1]',
  // w
  '1w5[4:1]', // wifi seg have not dev
  // / b（EACH／break，星星＋bar 換色）
  '1-5[4:1]/6-2[4:1]',
  '1-5b[4:1]',
  '1-5b[4:1]/6-2[4:1]',
  // raputa-half
  '3^2-5^4-7^6-1^8-3[1:7]', // both have not dev
  // raputa-full
  '3^2-5^4-7^6-1^8-3[1:7]/7-4^5-2^3-8^1-6^7[1:7]',
  // 有明
  '8qq6qq4qq2qq8pp2pp4pp6pp8[4:27]' // 透明度重疊不好看
]

// 多個輸入框各自獨立（不是用「/」接在同一條字串裡那種同拍 EACH）；預設 chip 填到「目前正在用」
// 的那一框（最後一個被 focus 的框，預設是第一框），不是固定填第一框。
const activeIndex = ref(0)
function usePreset(p: string) {
  props.engine.noteTexts[activeIndex.value] = p
  props.engine.rebuild()
}
</script>

<template>
  <div class="panel">
    <label>simai 記譜（可以加多框，輸入互不相關的多條 slide）</label>
    <div v-for="(_, i) in engine.noteTexts" :key="i" class="note-row">
      <input
        :id="i === 0 ? 'note' : undefined"
        v-model="engine.noteTexts[i]" type="text" spellcheck="false" autocomplete="off"
        :class="{ bad: engine.noteErrors[i] }"
        @focus="activeIndex = i"
        @input="engine.rebuild()"
      >
      <button
        v-if="engine.noteTexts.length > 1" type="button" class="chip note-remove"
        title="刪掉這一框" @click="engine.removeNoteInput(i)"
      >×</button>
      <div v-if="engine.noteErrors[i]" class="err">{{ engine.noteErrors[i] }}</div>
    </div>
    <button type="button" class="chip note-add" @click="engine.addNoteInput()">+ 加一框</button>
    <div class="chips">
      <button v-for="p in PRESETS" :key="p" type="button" class="chip" @click="usePreset(p)">{{ p }}</button>
    </div>
    <div class="btns">
      <button type="button" :disabled="multiNote" :title="multiNote ? '寫了多條 simai 時不能播放，只留練習模式' : undefined" @click="engine.play()">播放</button>
      <button type="button" class="primary" @click="engine.rebuild()">重置</button>
    </div>
  </div>
</template>

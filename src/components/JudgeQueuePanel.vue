<script setup lang="ts">
import type { SlideEngine } from '@/composables/useSlideEngine'
import type { JudgeArea } from '@/core/judge-area'
import type { SubSlide, WifiSubSlide } from '@/core/types'

defineProps<{ engine: SlideEngine }>()

interface Cell { label: string; cls: string; on: boolean }

function cellsOfLane(lane: JudgeArea[], fullLen: number): Cell[] {
  const done = fullLen - lane.length
  const cells: Cell[] = []
  for (let i = 0; i < fullLen; i++) {
    const live = i >= done ? lane[i - done] : null
    const cls = i < done ? 'done' : (i === done ? 'cur' : '')
    cells.push({ label: live ? live.types().join('/') : '✓', cls, on: !!(live && live.on) })
  }
  return cells
}

// renderQueue 的移植：改成 computed，不用手動比對 signature，Vue 的細粒度依賴追蹤會自己處理
const cellsOf = (s: SubSlide): Cell[] => cellsOfLane(s.queue, s.fullQueue)

const LANE_LABEL = ['L', 'C', 'R']
const wifiLanes = (s: WifiSubSlide) =>
  s.lanes.map((lane, i) => ({ label: LANE_LABEL[i], cells: cellsOfLane(lane, s.laneFullLengths[i]) }))
</script>

<template>
  <div class="panel">
    <label>判定佇列（SlideTables）</label>
    <div style="max-height:230px;overflow:auto">
      <template v-if="engine.note">
        <div v-for="(g, gi) in engine.note.groups" :key="gi" class="grp">
          <h4>分支 {{ gi + 1 }} <em>· {{ g.totalLen.toFixed(3) }}s · 等待 {{ g.wait.toFixed(3) }}s</em></h4>
          <div v-for="(s, si) in g.subs" :key="si" class="sub">
            <span class="tag">{{ s.content }}</span>
            <template v-if="s.kind === 'wifi'">
              <div v-for="lane in wifiLanes(s)" :key="lane.label" style="margin-top:2px">
                <span class="tag">{{ lane.label }}</span>
                <span v-for="(c, ci) in lane.cells" :key="ci" class="qa" :class="[c.cls, { on: c.on }]">{{ c.label }}</span>
              </div>
            </template>
            <template v-else>
              <span v-for="(c, ci) in cellsOf(s)" :key="ci" class="qa" :class="[c.cls, { on: c.on }]">{{ c.label }}</span>
            </template>
          </div>
        </div>
      </template>
      <template v-else>—</template>
    </div>
  </div>
</template>

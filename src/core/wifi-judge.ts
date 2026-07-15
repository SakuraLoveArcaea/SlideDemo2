// wifi slide 判定（WifiDrop.Check / CheckAll / GetIndex / TooLateJudge）
//
// 完成語意：L/C/R 三條都要各自清空才算完成（QueueRemaining = Max(3 條 lane 剩餘長度)，
// IsFinished 要求 Max===0，照抄 Unity 原始碼）。3 條 lane 除了共用起點感應器外互不相交，
// 代表玩家要嘛用多指同時拖三條，要嘛用單指快速掃過三個區域——這是刻意的難度設計，
// 不是可以用「任一 lane 完成」簡化掉的東西。
import { hideBar } from './slide-judge'
import type { JudgeArea } from './judge-area'
import type { JudgeMode, WifiSubSlide } from './types'

function consumeLane(lane: JudgeArea[], statusOf: (t: string) => 'on' | 'off'): JudgeArea[] {
  if (lane.length === 0) return lane
  const first = lane[0], second = lane.length >= 2 ? lane[1] : null
  for (const t of first.types()) first.judge(t, statusOf(t))

  if (second && (first.canSkip || first.on)) {
    for (const t of second.types()) second.judge(t, statusOf(t))
    if (second.isFinished) return lane.slice(2)
    if (second.on) return lane.slice(1)
  }
  if (first.isFinished) return lane.slice(1)
  return lane
}

export const isWifiFinished = (s: WifiSubSlide) => s.lanes.every(lane => lane.length === 0)
export const isWifiPending = (s: WifiSubSlide) => Math.max(...s.lanes.map(l => l.length)) === 1

// GetIndex()：挑剩最多（最沒進度）的 lane，用它下一個判定區的 slideIndex 保守地決定 hide 到哪
export function hideIndexForWifi(s: WifiSubSlide, mode: JudgeMode): number {
  if (mode === 'classic') {
    if (s.lanes.every(lane => lane.length <= 1)) return 8
  } else if (s.lanes[1].length === 0) {
    if (s.lanes[0].length <= 1 && s.lanes[2].length <= 1) return 9
  }
  const lens = s.lanes.map(l => l.length)
  const max = Math.max(...lens)
  const index = lens.findIndex(l => l === max)
  return s.lanes[index][0].slideIndex
}

export function checkWifi(s: WifiSubSlide, statusOf: (t: string) => 'on' | 'off', mode: JudgeMode) {
  if (!s.canCheck || isWifiFinished(s)) return
  s.lanes = s.lanes.map(lane => consumeLane(lane, statusOf))
  if (!isWifiFinished(s)) hideBar(s, hideIndexForWifi(s, mode))
  // isWifiFinished(s)===true 時不用另外 hideAll：三條 lane 都清空代表 GetIndex() 的
  // sentinel/一般路徑本來就會把 bar 逐步 hide 到底，跟一般 slide 一樣讓結算流程去處理。
}

export function tooLateJudgeWifi(s: WifiSubSlide): string {          // WifiDrop.TooLateJudge
  s.result = isWifiPending(s) ? 'LATE GOOD' : 'MISS'
  s.judged = true
  return s.result
}

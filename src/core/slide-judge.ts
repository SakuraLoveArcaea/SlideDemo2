// 判定（SlideDrop.Check / SlideBase.Judge）
import type { JudgeMode, SubSlide, WifiSubSlide } from './types'

// hideBar/hideAll/judge 只碰 SubSlide 跟 WifiSubSlide 共有的欄位（bars / timing / length / konst / ...），
// wifi-judge.ts 直接復用這幾個，不用另外寫一份。
export function hideBar(s: SubSlide | WifiSubSlide, endIndex: number) {
  const e = Math.min(endIndex - 1, s.bars.length - 1)
  for (let i = 0; i <= e; i++) s.bars[i].hidden = true
}
export const hideAll = (s: SubSlide | WifiSubSlide) => hideBar(s, Number.MAX_SAFE_INTEGER)
export const isFinished = (s: SubSlide) => s.queue.length === 0
export const isPending = (s: SubSlide) => s.queue.length === 1

export function forceFinish(s: SubSlide) {           // SlideBase.ForceFinish
  if (!s.isConn || s.isEnd) return
  hideAll(s)
  s.queue = []
}
export function setParentFinish(s: SubSlide) {       // SlideDrop.SetParentFinish
  if (s.parent && s.queue.length < s.fullQueue && !isFinished(s.parent)) forceFinish(s.parent)
}

export function check(s: SubSlide, statusOf: (type: string) => 'on' | 'off') {
  if (!s.canCheck || isFinished(s)) return
  const q = s.queue
  const first = q[0], second = q.length >= 2 ? q[1] : null
  for (const t of first.types()) first.judge(t, statusOf(t))

  if (second && (first.canSkip || first.on)) {
    for (const t of second.types()) second.judge(t, statusOf(t))
    if (second.isFinished) { hideBar(s, first.slideIndex); s.queue = q.slice(2); setParentFinish(s); return }
    if (second.on) { hideBar(s, first.slideIndex); s.queue = q.slice(1); setParentFinish(s); return }
  }
  if (first.isFinished) { hideBar(s, first.slideIndex); s.queue = q.slice(1); setParentFinish(s) }
}

export function judge(s: SubSlide | WifiSubSlide, now: number, mode: JudgeMode): string {          // SlideBase.Judge / Judge_Classic
  const judgeTiming = s.timing! + s.length * (1 - s.konst)
  const lastWait = s.length * s.konst
  let d = now - judgeTiming
  s.diffMs = d * 1000
  const fast = d < 0
  d = Math.abs(d)
  let perfect: number, w1: number, w2: number, w3: number
  if (mode === 'modern') {
    perfect = 0.2333333 + Math.min(lastWait / 4, 0.36666667)
    w1 = 0.35; w2 = 0.4166667; w3 = 0.4833333
  } else {
    perfect = 0.15; w1 = 0.2305557; w2 = 0.3111114; w3 = 0.3916672
  }
  let r: string
  if (d <= perfect) r = 'PERFECT'
  else if (d <= w1) r = (fast ? 'FAST' : 'LATE') + ' GREAT'
  else if (d <= w2) r = (fast ? 'FAST' : 'LATE') + ' GREAT 1'
  else if (d <= w3) r = (fast ? 'FAST' : 'LATE') + ' GREAT 2'
  else r = (fast ? 'FAST' : 'LATE') + ' GOOD'
  s.result = r; s.judged = true
  return r
}
export function tooLateJudge(s: SubSlide): string {          // SlideBase.TooLateJudge
  s.result = isPending(s) ? 'LATE GOOD' : 'MISS'
  s.judged = true
  return s.result
}

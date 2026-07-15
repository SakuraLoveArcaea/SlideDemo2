import { describe, expect, it } from 'vitest'
import { makeWifiSub } from '../wifi-builder'
import { checkWifi, hideIndexForWifi, isWifiFinished, isWifiPending, tooLateJudgeWifi } from '../wifi-judge'
import type { JudgeMode, WifiSubSlide } from '../types'

function freshSub(mode: JudgeMode = 'modern') {
  const s = makeWifiSub('1w5', mode)
  s.canCheck = true
  return s
}

// 模擬沿著某條 lane 的實體路徑一路拖過去：每個 tick 只有「當下」那個感應器是 on，
// 前一個自然放開（跟真的拖曳一樣同時只有一個點在動）。
function dragThroughLane(s: WifiSubSlide, path: string[], mode: JudgeMode) {
  for (const sensor of path) {
    const statusOf = (t: string) => (t === sensor ? 'on' as const : 'off' as const)
    checkWifi(s, statusOf, mode)
  }
}

describe('checkWifi — L/C/R 三條都要各自清空才算完成（QueueRemaining = Max()，照抄 WifiDrop.IsFinished）', () => {
  it('只拖過 L lane 的路徑，note 還沒完成（C/R 沒被實際碰到的部分不會自動清空）', () => {
    const s = freshSub('modern')
    dragThroughLane(s, ['A1', 'B8', 'B7', 'A6'], 'modern')
    expect(s.lanes[0]).toEqual([]) // L 走完了
    expect(isWifiFinished(s)).toBe(false) // 但 C/R 還沒，整個 note 不算完成
    expect(s.lanes[1].length).toBeGreaterThan(0)
    expect(s.lanes[2].length).toBeGreaterThan(0)
  })

  it('拖過 L 再接著拖完 C 跟 R（共用起點 A1 只要碰一次，3 條的第一步一起過），三條都清空才完成', () => {
    const s = freshSub('modern')
    dragThroughLane(s, ['A1', 'B8', 'B7', 'A6'], 'modern')  // L 全程
    dragThroughLane(s, ['B1', 'C', 'A5'], 'modern')          // 接著把 C 剩下的走完
    dragThroughLane(s, ['B2', 'B3', 'A4'], 'modern')         // 接著把 R 剩下的走完
    expect(isWifiFinished(s)).toBe(true)
    expect(s.lanes.every(lane => lane.length === 0)).toBe(true)
  })

  it('（直接操縱 lanes 驗證）即使某條 lane 已空，checkWifi 也不會去動另外兩條', () => {
    const s = freshSub('modern')
    s.lanes[1] = [] // 模擬 Center 已經清空
    checkWifi(s, () => 'off', 'modern')
    expect(s.lanes[0].length).toBeGreaterThan(0) // L 沒被動過
    expect(s.lanes[2].length).toBeGreaterThan(0) // R 沒被動過
    expect(isWifiFinished(s)).toBe(false)
  })
})

describe('isWifiPending', () => {
  it('三條 lane 都剩 ≤1、且最多的那條剛好剩 1 時為 true（QueueRemaining = Max() === 1）', () => {
    const s = freshSub('modern')
    s.lanes = s.lanes.map(lane => [lane[lane.length - 1]])
    expect(isWifiPending(s)).toBe(true)
  })
  it('只要有任一 lane 剩超過 1 個，就不是 pending', () => {
    const s = freshSub('modern')
    s.lanes = [[s.lanes[0][s.lanes[0].length - 1]], s.lanes[1], [s.lanes[2][s.lanes[2].length - 1]]]
    expect(isWifiPending(s)).toBe(false)
  })
})

describe('hideIndexForWifi — GetIndex() 的移植', () => {
  it('modern 模式下，Center 清空且 L/R 都剩 ≤1 時回傳 sentinel 9', () => {
    const s = freshSub('modern')
    s.lanes[1] = []
    s.lanes[0] = [s.lanes[0][s.lanes[0].length - 1]]
    s.lanes[2] = [s.lanes[2][s.lanes[2].length - 1]]
    expect(hideIndexForWifi(s, 'modern')).toBe(9)
  })
  it('classic 模式下，全部 lane 都剩 ≤1 時回傳 sentinel 8', () => {
    const s = freshSub('classic')
    s.lanes = s.lanes.map(lane => lane.length ? [lane[lane.length - 1]] : lane)
    expect(hideIndexForWifi(s, 'classic')).toBe(8)
  })
  it('一般情況下挑「剩最多」的 lane，回傳它下一個判定區的 slideIndex', () => {
    const s = freshSub('modern')
    dragThroughLane(s, ['A1'], 'modern') // 不會讓任何 lane pop，仍是 [4,4,4]
    const idx = hideIndexForWifi(s, 'modern')
    expect(idx).toBe(0)
  })
})

describe('tooLateJudgeWifi', () => {
  it('三條 lane 都剩 ≤1、最多的那條剛好剩 1 時給 LATE GOOD', () => {
    const s = freshSub('modern')
    s.lanes = s.lanes.map(lane => [lane[lane.length - 1]])
    expect(tooLateJudgeWifi(s)).toBe('LATE GOOD')
    expect(s.judged).toBe(true)
  })
  it('否則給 MISS', () => {
    const s = freshSub('modern')
    expect(tooLateJudgeWifi(s)).toBe('MISS')
  })
})

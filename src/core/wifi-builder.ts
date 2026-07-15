// wifi slide（WifiDrop.Initialize）— 3 條 lane（L/Center/R，跟 data/tables.json 的 wifi 佇列同順序）
import { PREFAB_OF } from '../data/prefab-map'
import { SLIDES } from '../data/slides'
import { WIFI_TABLES } from '../data/tables'
import { JudgeArea } from './judge-area'
import { sensorDiff } from './sensor-math'
import { buildBars, JUDGE_R, posFromDist } from './slide-builder'
import type { JudgeMode, JudgeQueueEntry, Vec2, WifiSubSlide } from './types'

const WIFI_KONST = 0.16287           // WifiDrop.Start 的 wifiConst（0.162870f）
const CLASSIC_R = 4.55               // WifiDrop.Initialize：classic 模式 L/R 起點半徑（modern 全部是 JUDGE_R）
const CLASSIC_R_OFFSET = 0.11        // classic 模式 R 起點角度偏移（+0.11）
const CLASSIC_L_OFFSET = 0.13        // classic 模式 L 起點角度偏移（-0.13）

const numOf = (label: string) => parseInt(label.slice(1), 10)

const buildLane = (entries: JudgeQueueEntry[]) => entries.map(a => new JudgeArea(a.s.slice(), a.i, a.skip, a.last))

export function makeWifiSub(content: string, mode: JudgeMode): WifiSubSlide {
  const startPos = parseInt(content[0], 10)
  const endPos = parseInt(content[content.length - 1], 10)

  const bars0 = SLIDES[PREFAB_OF['wifi']]
  if (!bars0) throw Error('找不到 prefab：wifi')
  const bars = buildBars(bars0, startPos, false)

  // 端點：R = endPos 順時針一格、Center = endPos、L = endPos 逆時針一格（sensorDiff 跟 Unity 的 SensorType.Diff().GetIndex() 同一套 mod-8 運算）
  const rPos = numOf(sensorDiff('A' + endPos, -1))
  const lPos = numOf(sensorDiff('A' + endPos, 1))

  const startL = mode === 'classic' ? posFromDist(CLASSIC_R, startPos - CLASSIC_L_OFFSET) : posFromDist(JUDGE_R, startPos)
  const startC = posFromDist(JUDGE_R, startPos)
  const startR = mode === 'classic' ? posFromDist(CLASSIC_R, startPos + CLASSIC_R_OFFSET) : posFromDist(JUDGE_R, startPos)

  const lanePaths: [Vec2, Vec2][] = [
    [startL, posFromDist(JUDGE_R, lPos)],   // L
    [startC, posFromDist(JUDGE_R, endPos)], // Center
    [startR, posFromDist(JUDGE_R, rPos)],   // R
  ]

  const lanes = WIFI_TABLES[mode].map(buildLane)
  if (startPos - 1) lanes.forEach(lane => lane.forEach(q => q.diff(startPos - 1)))
  const laneFullLengths = lanes.map(l => l.length)

  return {
    kind: 'wifi',
    content, shape: 'wifi', isMirror: false, startPos, endPos, bars, lanePaths,
    konst: WIFI_KONST,
    lanes, laneFullLengths, fullQueue: Math.max(...laneFullLengths),
    isConn: false, isHead: true, isEnd: true, parent: null,
    length: 0, offset: 0, totalJudgeQueueLen: 0,
    canCheck: false, judged: false, result: null, diffMs: 0,
  }
}

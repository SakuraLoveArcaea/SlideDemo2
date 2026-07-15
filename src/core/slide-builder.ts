// 單段 slide（SlideDrop.Initialize / LoadPath / GetSlideLength）
import { PREFAB_OF } from '../data/prefab-map'
import { SLIDES } from '../data/slides'
import { TABLES } from '../data/tables'
import { JudgeArea } from './judge-area'
import { detectShape } from './simai-parser'
import type { BarGeom, PrefabBar, SubSlide, Vec2 } from './types'

export const JUDGE_R = 4.8           // slide 起終點半徑
const D2R = Math.PI / 180

export const posFromDist = (d: number, pos: number): Vec2 => {
  const a = (pos * -2 + 5) * 0.125 * Math.PI
  return { x: d * Math.cos(a), y: d * Math.sin(a) }
}

// 世界矩陣 = Rz(root) · S(sx,1) · Rz(local)。wifi 的 bars（攤平單一陣列）走同一套旋轉，見 wifi-builder.ts。
export function buildBars(bars0: PrefabBar[], startPos: number, isMirror: boolean): BarGeom[] {
  const rootDeg = isMirror ? -45 * startPos : -45 * (startPos - 1)
  const sx = isMirror ? -1 : 1
  const c = Math.cos(rootDeg * D2R), s = Math.sin(rootDeg * D2R)
  return bars0.map((b): BarGeom => {
    const cl = Math.cos(b.r * D2R), sl = Math.sin(b.r * D2R)
    return {
      x: c * (sx * b.x) - s * b.y,
      y: s * (sx * b.x) + c * b.y,
      m: [c * sx * cl - s * sl, -c * sx * sl - s * cl,
          s * sx * cl + c * sl, -s * sx * sl + c * cl],
      hidden: false
    }
  })
}

const buildQueue = (name: string) => TABLES[name].queue.map(a => new JudgeArea(a.s.slice(), a.i, a.skip, a.last))

export function makeSub(content: string): SubSlide {
  const startPos = parseInt(content[0], 10)
  const endPos = parseInt(content[content.length - 1], 10)
  let shape = detectShape(content)
  const isMirror = shape.startsWith('-')
  if (isMirror) shape = shape.slice(1)
  const bars0 = SLIDES[PREFAB_OF[shape]]
  if (!bars0) throw Error('找不到 prefab：' + shape)

  const bars = buildBars(bars0, startPos, isMirror)

  const path: Vec2[] = [posFromDist(JUDGE_R, startPos), ...bars.map(b => ({ x: b.x, y: b.y })), posFromDist(JUDGE_R, endPos)]
  // GetSlideLength()：注意原作最後一段不計入
  let slideLen = 0
  for (let i = 0; i < path.length - 2; i++)
    slideLen += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y)

  const queue = buildQueue(shape)
  if (isMirror) queue.forEach(q => q.mirror())
  if (startPos - 1) queue.forEach(q => q.diff(startPos - 1))

  return {
    kind: 'slide',
    content, shape, isMirror, startPos, endPos, bars, path, slideLen,
    konst: TABLES[shape].const,
    queue, fullQueue: queue.length,
    isConn: false, isHead: true, isEnd: true, parent: null,
    length: 0, offset: 0, totalJudgeQueueLen: 0,
    canCheck: false, judged: false, result: null, diffMs: 0
  }
}

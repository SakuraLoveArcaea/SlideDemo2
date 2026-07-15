import type { JudgeArea } from './judge-area'

export interface Vec2 { x: number; y: number }

// data/slides.json 的原始 prefab 條目（Unity 局部座標，未套用世界旋轉矩陣）
export interface PrefabBar { n: string; x: number; y: number; r: number }
export type SlidesData = Record<string, PrefabBar[]>

// data/tables.json 的原始判定佇列條目（SlideTables.cs 的一筆 BuildJudgeArea）
export interface JudgeQueueEntry { s: string[]; i: number; skip: boolean; last: boolean }
export interface TableEntry { const: number; queue: JudgeQueueEntry[] }
export type TablesData = Record<string, TableEntry>

// data/tables.json 的 wifi 佇列（WIFISLIDE_JUDGE_QUEUE(_CLASSIC)，3 條 lane：R/Center/L）
export interface WifiTablesData {
  modern: JudgeQueueEntry[][]
  classic: JudgeQueueEntry[][]
}

export interface BarGeom {
  x: number; y: number
  m: [number, number, number, number]   // 2x2 世界旋轉矩陣（含鏡射）
  hidden: boolean
}

export interface AreaState {
  type: string        // 'A1' | 'B3' | 'C' | 'D2' | 'E7' ...
  isLast: boolean
  on: boolean
  off: boolean
}

export interface JudgeAreaState {
  areas: AreaState[]
  slideIndex: number
  canSkip: boolean
}

export interface SubSlide {
  kind: 'slide'
  content: string              // 例如 '1-3'
  shape: string                // 例如 'line3'
  isMirror: boolean
  startPos: number
  endPos: number
  bars: BarGeom[]
  path: Vec2[]
  slideLen: number
  konst: number
  queue: JudgeArea[]
  fullQueue: number
  isConn: boolean
  isHead: boolean
  isEnd: boolean
  parent: SubSlide | null
  length: number                // 分配到的移動時長（秒）
  offset: number                // 相對於分支起點的偏移（秒）
  totalJudgeQueueLen: number
  canCheck: boolean
  judged: boolean
  result: string | null
  diffMs: number
  // 執行期補上
  tapTiming?: number
  timing?: number
}

// wifi slide：3 條互不相交的判定 lane（L/Center/R），三條都要各自清空才算完成
// （QueueRemaining = Max(3 條 lane 剩餘長度)，照抄 WifiDrop 的 IsFinished）。
// bars 是攤平的單一陣列（11 根，WifiDrop._slideBars），不是 3 組；跟 lane 沒有 1:1 對應，
// hide 進度由 hideIndexForWifi()（core/wifi-judge.ts）依「剩最多」的 lane 決定。
export interface WifiSubSlide {
  kind: 'wifi'
  content: string
  shape: 'wifi'
  isMirror: false
  startPos: number
  endPos: number
  bars: BarGeom[]
  lanePaths: [Vec2, Vec2][]     // L/Center/R（跟 lanes 同順序），各自 [起點, 終點] 直線
  konst: number
  lanes: JudgeArea[][]          // L/Center/R，mode 於建構（rebuild）時凍結
  laneFullLengths: number[]     // 各 lane 建構時的原始長度（lanes[i].length 會隨判定消耗變短，UI 顯示進度要用這個）
  fullQueue: number             // Math.max(...laneFullLengths)，跟 SubSlide.fullQueue 用途一致（結算時顯示「剩幾格」）
  // isConn/isHead/isEnd/parent 的型別跟 SubSlide 一致（不用字面型別），
  // 因為 parseBranch() 的共用迴圈會不分 kind 統一賦值；wifi 實際上永遠是
  // isConn=false/isHead=true/isEnd=true/parent=null（wifi 不能參與拼接，見 parseBranch 的 guard）。
  isConn: boolean
  isHead: boolean
  isEnd: boolean
  parent: SubSlide | null
  length: number
  offset: number
  totalJudgeQueueLen: number
  canCheck: boolean
  judged: boolean
  result: string | null
  diffMs: number
  tapTiming?: number
  timing?: number
}

export interface SlideGroup {
  wait: number
  totalLen: number
  subs: (SubSlide | WifiSubSlide)[]
  isEach: boolean                // 「/」語法：這拍是不是有多個完全獨立的頭同時出現（simaiNoteList.Count>1）
  isBreak: boolean                // 「b」語法（簡化版，經使用者確認）：分支文字裡只要出現 b，整條分支就算 break
  startTiming?: number          // 執行期補上（ConnSlideInfo.StartTiming）
}

export interface ParsedNote {
  bpm: number
  startPos: number
  groups: SlideGroup[]          // 「*」同頭產生多個 group
}

export type JudgeMode = 'modern' | 'classic'

// simai 解析
import { MIRROR_KEY } from './sensor-math'
import { makeSub } from './slide-builder'
import { makeWifiSub } from './wifi-builder'
import type { JudgeMode, ParsedNote, SlideGroup, SubSlide, WifiSubSlide } from './types'

const relEnd = (s: number, e: number) => { let d = e - s; if (d < 0) d += 8; if (d > 8) d -= 8; return d + 1 }
const upperHalf = (k: number) => k === 7 || k === 8 || k === 1 || k === 2
const mk = (k: number) => MIRROR_KEY[k - 1]
const OPS = '-^<>vVpqszw'

// SimaiProcess.getSingleNote：這些修飾字元 Unity 都讀得懂，但對 slide note 本來就沒有實際效果——
// x（EX 光效，只影響星星頭的閃光子物件，不影響 slide 本體）、!／?（isSlideNoHead 無頭星，這個 demo
// 每條分支本來就都會判定，沒有「頭」這個獨立判定概念，實際沒差）、m（mine，Unity Play 版原始碼裡
// isMine/isSlideMine 從頭到尾沒被任何地方讀取，本身就是死代碼）、c（canSVAffect，同樣是死代碼）、
// f（isHanabi 煙火，只有 Touch/TouchHold 會讀，slide 不適用）、$／$$（force star，Unity 對「真正的
// slide note」一律寫死忽略）。全部一次從分支文字剝除，讓後面的 OPS tokenizer 不會被打斷；
// 使用者也不會因為手滑多打一個這種修飾字元就整條記譜解析失敗。
const NO_EFFECT_MODIFIERS = /[!?xmcf$]/g

// NoteLoader.detectShapeFromText
export function detectShape(c: string): string {
  const start = parseInt(c[0], 10)
  const g = (ch: string) => relEnd(start, parseInt(c[c.indexOf(ch) + 1], 10))
  if (c.includes('-')) { const e = g('-'); if (e < 3 || e > 7) throw Error('「-」星星至少隔開一鍵'); return 'line' + e }
  if (c.includes('>')) { const e = g('>'); return upperHalf(start) ? 'circle' + e : '-circle' + mk(e) }
  if (c.includes('<')) { const e = g('<'); return !upperHalf(start) ? 'circle' + e : '-circle' + mk(e) }
  if (c.includes('^')) { const e = g('^'); if (e === 1 || e === 5) throw Error('「^」星星不合法'); return e < 5 ? 'circle' + e : '-circle' + mk(e) }
  if (c.includes('v')) { const e = g('v'); if (e === 5) throw Error('「v」星星不合法'); return 'v' + e }
  if (c.includes('pp')) return 'ppqq' + relEnd(start, parseInt(c[c.indexOf('pp') + 2], 10))
  if (c.includes('qq')) return '-ppqq' + mk(relEnd(start, parseInt(c[c.indexOf('qq') + 2], 10)))
  if (c.includes('p')) return 'pq' + g('p')
  if (c.includes('q')) return '-pq' + mk(g('q'))
  if (c.includes('s')) { if (g('s') !== 5) throw Error('「s」星星尾部錯誤'); return 's' }
  if (c.includes('z')) { if (g('z') !== 5) throw Error('「z」星星尾部錯誤'); return '-s' }
  if (c.includes('V')) {
    const i = c.indexOf('V')
    const turn = relEnd(start, parseInt(c[i + 1], 10))
    const end = relEnd(start, parseInt(c[i + 2], 10))
    if (turn === 7) { if (end < 2 || end > 5) throw Error('「V」星星終點不合法'); return 'L' + end }
    if (turn === 3) { if (end < 5) throw Error('「V」星星終點不合法'); return '-L' + mk(end) }
    throw Error('「V」星星拐點只能隔開一鍵')
  }
  if (c.includes('w')) { if (g('w') !== 5) throw Error('wifi slide 終點必須是正對面（隔 4 鍵）'); return 'wifi' }
  throw Error('看不懂的 slide：' + c)
}

// wifi 沒有拼接/鏡射概念，直接用 makeWifiSub；其餘 shape 走 makeSub
function buildSub(content: string, mode: JudgeMode): SubSlide | WifiSubSlide {
  return detectShape(content) === 'wifi' ? makeWifiSub(content, mode) : makeSub(content)
}

// NoteLoader.getTimeFromBeats → {wait, move}
export function resolveTiming(t: string | null, bpm: number): { wait: number; move: number } {
  const beat = 60 / bpm, whole = 240 / bpm
  const secs = (x: string) => { const v = parseFloat(x); if (!isFinite(v) || v < 0) throw Error('秒數格式錯誤：' + x); return v }
  const ratio = (x: string, w: number) => {
    const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(x)
    if (!m || +m[1] === 0) throw Error('時值格式錯誤：' + x)
    return w * (+m[2] / +m[1])
  }
  let wait: number, move: number
  if (!t) { wait = beat; move = beat }
  else if (t.includes('##')) {
    const [l, r] = t.split('##')
    wait = l === '' ? beat : secs(l)
    move = r.includes(':') ? ratio(r, whole) : secs(r)
  } else if (t.startsWith('#')) { wait = beat; move = secs(t.slice(1)) }
  else if (t.includes('#')) {
    const [l, r] = t.split('#')
    const b2 = secs(l)
    if (!(b2 > 0)) throw Error('BPM 必須大於 0')
    wait = 60 / b2; move = ratio(r, 240 / b2)
  } else { wait = beat; move = ratio(t, whole) }
  if (!(move > 0)) throw Error('移動時間必須大於 0')
  return { wait, move }
}

// 拆一個分支（可能是拼接 slide）— NoteLoader.CreateSlideGroup 的移植
// isEach：這個分支所屬的「/」片段是否還有其他同拍片段（由 parseNote 算好傳進來，parseBranch 自己看不到別的片段）。
export function parseBranch(raw: string, bpm: number, mode: JudgeMode = 'modern', isEach = false): SlideGroup {
  // b（break）：使用者確認過用簡化規則——分支文字裡只要出現 b，整條分支（星星頭+軌跡）都算 break，
  // 不比照 Unity 原本「b 在 [ 前面或整段最後才算軌跡 break、其餘算星星頭 break」那套位置判斷。
  const isBreak = raw.includes('b')
  const c = raw.replace(NO_EFFECT_MODIFIERS, '').replace(/b/g, '')
  if (!/^[1-8]/.test(c)) throw Error('起點必須是 1–8')
  let start = parseInt(c[0], 10), ptr = 1
  const segs: { content: string; time: string | null }[] = []
  let specFlag = 0   // 0 未讀 / 1 讀到未指定時長 / 2 每段指定 / 3 整體指定（全部沒寫 [] 時 specFlag 停在 1，每段各自套 resolveTiming 的預設 1 拍，方便輸入）

  while (ptr < c.length) {
    let op = c[ptr++]
    if (!OPS.includes(op)) throw Error('不支援的符號：' + op)
    let content: string
    if (op === 'V') {
      const via = c[ptr++], end = c[ptr++]
      if (!/[1-8]/.test(via) || !/[1-8]/.test(end)) throw Error('V 需要兩個端點，例如 1V35')
      content = start + 'V' + via + end
      start = parseInt(end, 10)
    } else {
      if (c[ptr] === op && (op === 'p' || op === 'q')) op += c[ptr++]
      const end = c[ptr++]
      if (!/[1-8]/.test(end)) throw Error('「' + op + '」後面要接 1–8')
      content = start + op + end
      start = parseInt(end, 10)
    }
    let time: string | null = null
    if (c[ptr] === '[') {
      const rb = c.indexOf(']', ptr)
      if (rb < 0) throw Error('中括號沒有關起來')
      time = c.slice(ptr + 1, rb)
      ptr = rb + 1
      if (specFlag === 0) specFlag = 2
      else if (specFlag === 1) specFlag = 3
      else if (specFlag === 3) throw Error('拼接 slide 的時值指定方式不一致')
    } else {
      if (specFlag === 0) specFlag = 1
      else if (specFlag === 2 || specFlag === 3) throw Error('拼接 slide 的時值指定方式不一致')
    }
    segs.push({ content, time })
  }
  if (!segs.length) throw Error('請輸入完整的 slide，例如 1-5')

  // 建立每一段
  const subs = segs.map(sg => buildSub(sg.content, mode))

  // wifi 不能參與拼接 slide（NoteLoader.CreateSlideGroup 的例外：「不允許 Wifi Slide 作為 Connection Slide 的一部分」）
  if (subs.length > 1 && subs.some(s => s.kind === 'wifi')) throw Error('wifi slide 不能參與拼接')
  // 上面那行 throw 保證走到這裡時，subs.length>1（isConn）的情況下不可能有 wifi sub
  const linearSubs = subs as SubSlide[]

  // 時值：flag 3 = 整體指定（用最後一個中括號）；flag 2 = 每段各自指定；flag 1 = 全部沒寫 []，
  // 每段落到 resolveTiming(null, bpm) 的預設 1 拍（wait=move=60/bpm），不強制一定要寫時值。
  let wait: number, totalLen: number
  if (specFlag === 3) {
    const t = resolveTiming(segs[segs.length - 1].time, bpm)
    wait = t.wait; totalLen = t.move
  } else {
    const first = resolveTiming(segs[0].time, bpm)
    wait = first.wait
    totalLen = segs.reduce((a, sg) => a + resolveTiming(sg.time, bpm).move, 0)
  }

  // SlideDrop.Start：拼接 slide 的時長按「幾何長度」分配，起始時刻串接
  const isConn = subs.length > 1
  const totalSlideLen = isConn ? linearSubs.reduce((a, s) => a + s.slideLen, 0) : 0
  let acc = 0
  subs.forEach((s, i) => {
    s.isConn = isConn
    s.isHead = i === 0
    s.isEnd = i === subs.length - 1
    s.parent = isConn ? (i > 0 ? linearSubs[i - 1] : null) : null
    s.length = isConn && s.kind === 'slide' ? totalLen * s.slideLen / totalSlideLen : totalLen
    s.offset = acc                       // 相對於整組起點
    acc += s.length
  })
  // SlideDrop.Initialize：非結尾段的最後一個判定區不是 Last（只有一般 slide 會拼接，wifi 一定是單一 sub）
  if (isConn) {
    linearSubs.forEach(s => {
      const last = s.queue[s.queue.length - 1]
      if (s.isEnd) last.setIsLast(); else last.setNonLast()
    })
    // SlideBase.UpdateJudgeQueue
    const qLen = linearSubs.reduce((a, s, i) => a + s.queue.length - (i === linearSubs.length - 1 ? 0 : 1), 0)
    linearSubs.forEach(s => {
      s.totalJudgeQueueLen = qLen
      if (qLen < 4) {
        if (s.isHead && s.queue.length >= 2) { s.queue[0].canSkip = true; s.queue[1].canSkip = false }
        else if (s.isEnd && s.queue.length >= 2) { s.queue[0].canSkip = false; s.queue[1].canSkip = true }
      } else s.queue.forEach(q => q.canSkip = true)
    })
  }
  return { wait, totalLen, subs, isEach, isBreak }
}

export function parseNote(src: string, mode: JudgeMode = 'modern'): ParsedNote {
  let s = src.replace(/\s+/g, '')
  let bpm = 160
  const b = /^\((\d+(?:\.\d+)?)\)/.exec(s)
  if (b) { bpm = parseFloat(b[1]); s = s.slice(b[0].length) }
  if (!(bpm > 0)) throw Error('BPM 必須大於 0')
  if (!/^[1-8]/.test(s)) throw Error('起點必須是 1–8')
  const startPos = s[0]

  // 「/」EACH：同一拍好幾個完全獨立的 note（各自起點、各自頭），照抄 SimaiProcess 的判斷——
  // 整條記譜完全沒用「/」（純粹只有「*」同頭分支，或單一分支）時不算 each；一旦用了「/」，
  // 兩邊（不論每邊內部有沒有再用「*」）都算 each（Unity 的原始規則更細，會再比對 startPosition
  // 是否剛好落在同一個「*」群組內，但這個 demo 只有 slide 一種 note、沒有 tap/hold 混拍，
  // 「有沒有用 /」已經完全等價於 Unity 那個更細的規則，不需要照抄它的複雜度）。
  const pieces = s.split('/')
  const isEach = pieces.length > 1
  // 每個「/」片段各自獨立：自己的起點是「該片段第一個分支」的第一個字元，
  // 「*」同頭分支只在同一個片段內共用起點，不會跨「/」片段共用。
  const groups = pieces.flatMap(piece => {
    // 用第一個數字字元（不是單純 piece[0]）當共用起點：修飾字元（b／x／...）理論上可以出現在
    // 起點數字前面（Unity 的 IndexOf('b') 掃描不管位置），這樣才不會把修飾字元誤當成起點。
    const pieceStart = piece.match(/[1-8]/)?.[0] ?? piece[0]
    return piece.split('*').map((br, i) => parseBranch(i === 0 ? br : pieceStart + br, bpm, mode, isEach))
  })
  return { bpm, startPos: +startPos, groups }
}

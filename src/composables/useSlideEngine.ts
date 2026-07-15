import { computed, reactive, ref } from 'vue'
import { parseNote } from '@/core/simai-parser'
import type { JudgeMode, ParsedNote, SlideGroup, SubSlide, WifiSubSlide } from '@/core/types'

const LEAD = 1.4                     // 按下播放到 tap 時刻

export interface LogEntry { msg: string; color?: string }

// 唯一持有「時間 / 播放狀態」的地方；core/ 全部是無狀態純函式。
// 專案是單頁工具，一個 composable 就夠，不上狀態管理框架。
export function useSlideEngine() {
  // 多個輸入框，各自獨立的 simai 記譜（不是用「/」接在同一條字串裡那種同拍 EACH，
  // 是完全分開、各自可能不同 BPM/起點的多條 note，一起播放預覽）。noteErrors 跟 noteTexts
  // 一一對應，每個輸入框自己的錯誤訊息；某一框錯誤不會擋掉其他框正常渲染。
  const noteTexts = ref<string[]>(['(180) 1-3[1:1]*-4-6[1:1]'])
  const noteErrors = ref<string[]>([''])
  const note = ref<ParsedNote | null>(null)
  const playing = ref(false)
  const T0 = ref(0)

  // 判定 / 渲染設定（HTML 的設定面板）
  const mode = ref<JudgeMode>('modern')
  const ppu = ref(149.3)
  const speed = ref(7.5)
  const showStar = ref(true)
  const followStar = ref(true)
  const showSensor = ref(true)
  const showId = ref(false)

  const verdictText = ref('')
  const verdictColor = ref('')
  const verdictShow = ref(false)

  const log = ref<LogEntry[]>([
    { msg: '沿著 slide 拖過去。拼接 slide 要照順序走完前一段才會開判下一段。' },
  ])
  const phaseText = ref('練習')

  function allSubs(): (SubSlide | WifiSubSlide)[] {
    return note.value ? note.value.groups.flatMap(g => g.subs) : []
  }

  const infoText = computed(() => {
    if (!note.value) return '—'
    const subs = allSubs()
    return `分支 ${note.value.groups.length} · 段落 ${subs.length} · `
      + subs.map(s => `${s.isMirror ? '-' : ''}${s.shape}`).join(' → ')
  })

  function armTimings(tapTime: number) {
    if (!note.value) return
    for (const g of note.value.groups) {
      g.startTiming = tapTime + g.wait               // ConnSlideInfo.StartTiming
      for (const s of g.subs) {
        s.tapTiming = tapTime                          // SlideDrop._startTiming
        s.timing = g.startTiming + s.offset             // SlideDrop.Timing
      }
    }
  }

  // 每個輸入框各自呼叫 parseNote，成功的 groups 全部攤平合併成一個 ParsedNote 一起渲染/判定
  // （SlideGroup 本身就帶著自己的 wait/timing，跟「/」EACH 合併多個 group 是同一套機制，直接複用）；
  // bpm/startPos 這兩個欄位純顯示用（沿用「/」那邊已經確立的慣例），取第一個成功解析的框。
  function rebuild() {
    const groups: SlideGroup[] = []
    const errs: string[] = []
    let first: ParsedNote | null = null
    for (const text of noteTexts.value) {
      const trimmed = text.trim()
      if (!trimmed) { errs.push(''); continue }
      try {
        const parsed = parseNote(trimmed, mode.value)
        first ??= parsed
        groups.push(...parsed.groups)
        errs.push('')
      } catch (e) {
        errs.push((e as Error).message)
      }
    }
    noteErrors.value = errs
    note.value = first && groups.length ? { bpm: first.bpm, startPos: first.startPos, groups } : null
    playing.value = false
    armTimings(0)
    // 練習模式：頭段一開始就能判定
    for (const s of allSubs()) s.canCheck = s.isHead
    verdictShow.value = false
    phaseText.value = '練習'
  }

  function addNoteInput() {
    noteTexts.value.push('')
    noteErrors.value.push('')
  }
  function removeNoteInput(i: number) {
    if (noteTexts.value.length <= 1) return
    noteTexts.value.splice(i, 1)
    noteErrors.value.splice(i, 1)
    rebuild()
  }

  function play() {
    rebuild()
    if (!note.value) return
    armTimings(LEAD)
    for (const s of allSubs()) s.canCheck = false
    T0.value = performance.now() / 1000
    playing.value = true
    verdictShow.value = false
  }

  function showVerdict(text: string, color: string) {
    verdictText.value = text
    verdictColor.value = color
    verdictShow.value = true
  }

  function pushLog(msg: string, color?: string) {
    log.value = [{ msg, color }, ...log.value].slice(0, 15)
  }

  return reactive({
    noteTexts, noteErrors, note, playing, T0,
    mode, ppu, speed, showStar, followStar, showSensor, showId,
    verdictText, verdictColor, verdictShow,
    log, phaseText, infoText,
    allSubs, rebuild, play, showVerdict, pushLog, addNoteInput, removeNoteInput,
  })
}

export type SlideEngine = ReturnType<typeof useSlideEngine>

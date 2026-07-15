import { onMounted, onUnmounted, type Ref } from 'vue'
import barNormalPngUrl from '@/assets/slide_01.png'
import barEachPngUrl from '@/assets/slide_each.png'
import barBreakPngUrl from '@/assets/slide_break.png'
import starNormalPngUrl from '@/assets/star.png'
import starEachPngUrl from '@/assets/star_each.png'
import starBreakPngUrl from '@/assets/star_break.png'
import { check, hideAll, isFinished, isPending, judge, tooLateJudge } from '@/core/slide-judge'
import type { SlideGroup, SubSlide, Vec2, WifiSubSlide } from '@/core/types'
import { checkWifi, isWifiFinished, tooLateJudgeWifi } from '@/core/wifi-judge'
import type { SensorInput } from './useSensorInput'
import type { SlideEngine } from './useSlideEngine'

const SVG_SIZE = 1440, SVG_C = 720
const BAR_W = 0.70, BAR_H = 0.94       // slide_01.png 70×94 @ PPU100
const MAX_FADE_ALPHA = 0.5
const TOO_LATE = 0.6

// star.png/star_each.png/star_break.png 是 126×126 的正方形貼圖，尖角朝上（跟舊版向量星星
// k=0 時 t=-PI/2 朝正上方是同一個方向慣例，換貼圖不用額外轉角）。量出來尖角到圖片中心的距離
// 是 56px（圖片半邊長 63px），畫的時候要照這個比例換算成跟舊版向量星星視覺大小一致的邊長。
const STAR_TIP_FRAC = 56 / 63

// wifi 每根 bar 現在是玩家提供的 skin pack 裡個別的實體 PNG（src/assets/wifi/wifi[_each|_break]_{i}.png，
// i=0..10 直接對應 s.bars[i]，不像舊版 wifi.png 圖集那樣要另外查表對應打散的切片順序）。
// 用 import.meta.glob 一次撈進來，用檔名裡的數字排序成陣列。
const wifiModules = import.meta.glob<string>('@/assets/wifi/*.png', { eager: true, import: 'default' })
function loadWifiSet(re: RegExp): string[] {
  const arr: string[] = []
  for (const [path, url] of Object.entries(wifiModules)) {
    const m = re.exec(path)
    if (m) arr[+m[1]] = url
  }
  return arr
}
const WIFI_NORMAL_URLS = loadWifiSet(/\/wifi_(\d+)\.png$/)
const WIFI_EACH_URLS = loadWifiSet(/\/wifi_each_(\d+)\.png$/)
const WIFI_BREAK_URLS = loadWifiSet(/\/wifi_break_(\d+)\.png$/)
const loadImages = (urls: string[]) => urls.map(u => { const img = new Image(); img.src = u; return img })

// 每根 wifi bar 的世界座標尺寸（來源像素尺寸 ÷ PPU100），跟 skin pack 裡 wifi_{i}.png 的實際像素尺寸一致
// （111×68 一路到 653×313，隨 bar index 遞增），這幾個數字在舊版圖集切片時代就驗證過，貼圖來源換了但
// 尺寸沒變，直接沿用。
const WIFI_SIZES: { w: number; h: number }[] = [
  { w: 1.11, h: 0.68 }, { w: 1.60, h: 0.90 }, { w: 2.04, h: 1.10 }, { w: 2.53, h: 1.36 },
  { w: 2.98, h: 1.54 }, { w: 3.53, h: 1.79 }, { w: 4.10, h: 2.05 }, { w: 4.64, h: 2.26 },
  { w: 5.19, h: 2.51 }, { w: 5.71, h: 2.71 }, { w: 6.53, h: 3.13 },
]

const COLOR = (r: string) => r === 'PERFECT' ? '#FFCB47' : r === 'MISS' ? '#FF5B8A'
  : r.includes('GREAT') ? '#4FE0A0' : r === 'COMPLETE' ? '#4FE0A0' : '#5CC8FF'

const isSubFinished = (s: SubSlide | WifiSubSlide) => s.kind === 'wifi' ? isWifiFinished(s) : isFinished(s)

// drawBars / drawStar / tintBar / fit / u2s + 主迴圈裡的分支判定邏輯（呼叫 core/slide-judge）
export function useCanvasRenderer(canvasRef: Ref<HTMLCanvasElement | null>, engine: SlideEngine, sensors: SensorInput) {
  let ctx: CanvasRenderingContext2D
  let barNormalImg: HTMLImageElement   // slide_01.png，直接畫、不做任何染色/透明度處理
  let barEachImg: HTMLImageElement     // slide_each.png（真實素材，黃→橘漸層）
  let barBreakImg: HTMLImageElement    // slide_break.png（真實素材）
  let starNormalImg: HTMLImageElement  // star.png
  let starEachImg: HTMLImageElement    // star_each.png
  let starBreakImg: HTMLImageElement   // star_break.png
  let wifiNormalImgs: HTMLImageElement[]   // wifi_{0..10}.png
  let wifiEachImgs: HTMLImageElement[]     // wifi_each_{0..10}.png
  let wifiBreakImgs: HTMLImageElement[]    // wifi_break_{0..10}.png
  let bgImg: HTMLImageElement
  let K = 1, DPR = 1
  let rafId = 0
  let resetTimer: ReturnType<typeof setTimeout> | null = null   // 練習模式 COMPLETE 3 秒後自動重置
  let lastNote: SlideEngine['note'] | undefined                  // 偵測 rebuild() 換了新 note 物件

  function fit() {
    const cv = canvasRef.value
    if (!cv) return
    DPR = Math.min(window.devicePixelRatio || 1, 2)
    const box = cv.getBoundingClientRect()
    cv.width = box.width * DPR; cv.height = box.height * DPR
    K = box.width / SVG_SIZE
  }

  const u2s = (p: Vec2) => ({ x: SVG_C + p.x * engine.ppu, y: SVG_C - p.y * engine.ppu })

  const barImgFor = (g: SlideGroup) => g.isBreak ? barBreakImg : g.isEach ? barEachImg : barNormalImg
  const starImgFor = (g: SlideGroup) => g.isBreak ? starBreakImg : g.isEach ? starEachImg : starNormalImg

  function drawSlideBars(s: SubSlide, alpha: number, img: HTMLImageElement) {
    ctx.globalAlpha = alpha
    for (const b of s.bars) {
      if (b.hidden) continue
      const p = u2s(b)
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.transform(b.m[0] * engine.ppu, -b.m[2] * engine.ppu, -b.m[1] * engine.ppu, b.m[3] * engine.ppu, 0, 0)  // F·L·F
      // slide_01/each/break.png 從 70×94 的來源尺寸被放大貼上去，瀏覽器預設的雙線性平滑取樣
      // 會在放大時把邊緣重新模糊出一圈柔邊，即使來源檔案本身的 alpha 已經是硬邊也一樣；
      // 關掉平滑取樣，改成最近鄰取樣，邊緣才會真的是硬邊、沒有光暈感。
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(img, -BAR_W / 2, -BAR_H / 2, BAR_W, BAR_H)
      ctx.restore()
    }
    ctx.globalAlpha = 1
  }

  const wifiImgsFor = (g: SlideGroup) => g.isBreak ? wifiBreakImgs : g.isEach ? wifiEachImgs : wifiNormalImgs

  // 每根 wifi bar 都是獨立的實體 PNG（wifi_{i}.png，i=0..10 直接對應 s.bars[i]），置中貼在錨點上——
  // Play 版透過 SpriteLoader.Load 載入這些檔案，pivot 一律是 (0.5,0.5)，跟一般 slide bar 同一套置中
  // 貼法；三叉扇形的視覺完全來自貼圖本身的彎曲外形，bar 錨點（s.bars[i].x/y）幾乎是一直線。
  function drawWifiBars(s: WifiSubSlide, alpha: number, imgs: HTMLImageElement[]) {
    ctx.globalAlpha = alpha
    s.bars.forEach((b, i) => {
      if (b.hidden) return
      const { w, h } = WIFI_SIZES[i]
      const p = u2s(b)
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.transform(b.m[0] * engine.ppu, -b.m[2] * engine.ppu, -b.m[1] * engine.ppu, b.m[3] * engine.ppu, 0, 0)  // F·L·F
      ctx.scale(-1, 1)   // 每根 wifi bar 在 prefab 裡 m_LocalScale.x=-1（水平鏡射），data/slides.json 沒收這欄，要另外補
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(imgs[i], -w / 2, -h / 2, w, h)
      ctx.restore()
    })
    ctx.globalAlpha = 1
  }

  const drawBars = (s: SubSlide | WifiSubSlide, alpha: number, g: SlideGroup) =>
    s.kind === 'wifi' ? drawWifiBars(s, alpha, wifiImgsFor(g)) : drawSlideBars(s, alpha, barImgFor(g))

  // 星星頭改貼真實貼圖（star/star_each/star_break.png），依 note 類型（break/each/normal）決定
  // 用哪張；貼圖尖角朝上，跟舊版向量星星同一個方向慣例。R1 是舊版向量星星「尖角到中心」的半徑，
  // 換算成貼圖畫的邊長時要除以 STAR_TIP_FRAC，讓貼圖尖角的視覺長度跟舊版一致。
  function drawStar(path: Vec2[], process: number, alpha: number, scale: number, img: HTMLImageElement) {
    const n = path.length - 1
    const ip = n * Math.max(0, Math.min(process, 1))
    const i = Math.min(Math.floor(ip), n - 1)
    const f = ip - i
    const a = path[i], b = path[i + 1]
    const pos = u2s({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f })
    const ang = Math.atan2(-(b.y - a.y), b.x - a.x)
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(pos.x, pos.y)
    ctx.rotate(ang + Math.PI / 2)
    ctx.imageSmoothingEnabled = false
    const R1 = 0.62 * engine.ppu * scale
    const size = (R1 / STAR_TIP_FRAC) * 2
    ctx.drawImage(img, -size / 2, -size / 2, size, size)
    ctx.restore()
  }

  // wifi 一次畫 3 顆星（各自走自己的 lanePath），一般 slide 畫 1 顆（走 path）
  function drawSubStar(s: SubSlide | WifiSubSlide, process: number, alpha: number, scale: number, g: SlideGroup) {
    const img = starImgFor(g)
    if (s.kind === 'wifi') for (const path of s.lanePaths) drawStar(path, process, alpha, scale, img)
    else drawStar(s.path, process, alpha, scale, img)
  }

  function loop() {
    rafId = requestAnimationFrame(loop)
    const cv = canvasRef.value
    if (!cv) return
    ctx.setTransform(DPR * K, 0, 0, DPR * K, 0, 0)
    ctx.clearRect(0, 0, SVG_SIZE, SVG_SIZE)

    if (engine.showSensor && bgImg.complete) {
      ctx.globalAlpha = 0.55
      ctx.drawImage(bgImg, 0, 0, SVG_SIZE, SVG_SIZE)
      ctx.globalAlpha = 1
    }
    for (const id of sensors.sensorOn.value) {
      const p = sensors.SENSOR_PATHS.get(id)
      if (!p) continue
      ctx.fillStyle = 'rgba(255,49,79,.34)'
      ctx.fill(p)
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,72,96,.95)'; ctx.stroke(p)
    }
    if (engine.showId) {
      ctx.font = '500 22px ui-monospace, monospace'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillStyle = 'rgba(230,235,242,.45)'
      for (const [id, c] of sensors.SENSOR_CENTER) ctx.fillText(id, c.x, c.y)
    }

    const note = engine.note
    // rebuild() 每次都會換一個新的 note 物件（不管是使用者手動按重置、編輯輸入框、還是這裡自己排的
    // 自動重置計時器觸發）：一偵測到物件換了，先把還沒觸發的自動重置計時器清掉，不然使用者已經手動
    // 重置過了，3 秒後舊計時器還是會補打一次 rebuild()。
    if (note !== lastNote) {
      lastNote = note
      if (resetTimer !== null) { clearTimeout(resetTimer); resetTimer = null }
    }
    if (!note) return
    const now = engine.playing ? performance.now() / 1000 - engine.T0 : 0

    for (const g of note.groups) {
      // 淡入（FadeIn）
      let alpha = 1
      if (engine.playing) {
        const head = g.subs[0]
        const fadeIn = head.tapTiming! - 3.926913 / engine.speed
        const full = head.tapTiming! - 0.05
        if (now < fadeIn) alpha = 0
        else if (now < full) alpha = MAX_FADE_ALPHA * Math.min(1, (now - fadeIn) / Math.max(1e-4, Math.min(0.2, full - fadeIn)))
        else alpha = 1
      }

      for (const s of g.subs) {
        // canCheck（SlideDrop.FixedUpdate）
        if (!s.canCheck) {
          if (!s.isConn || s.isHead) {
            if (!engine.playing || now >= s.tapTiming! - 0.05) s.canCheck = true
          } else if (isFinished(s.parent!) || isPending(s.parent!)) s.canCheck = true
        }
        if (s.kind === 'wifi') checkWifi(s, sensors.statusOf, engine.mode)
        else check(s, sensors.statusOf)
        drawBars(s, alpha, g)
      }

      // ── 星星 ──
      if (engine.showStar && alpha > 0) {
        if (!engine.playing) {
          // 練習：畫在目前還沒完成的那一段上
          const act = g.subs.find(s => !isSubFinished(s)) || g.subs[g.subs.length - 1]
          const hid = act.bars.filter(b => b.hidden).length
          const pr = engine.followStar && act.bars.length ? hid / act.bars.length : 0
          drawSubStar(act, isSubFinished(act) && act.isEnd ? 1 : pr, 1, 1, g)
        } else if (now < g.startTiming!) {
          const head = g.subs[0]
          const k = Math.max(0, Math.min(1, 1 - (g.startTiming! - now) / Math.max(1e-4, g.wait)))
          drawSubStar(head, 0, k, k + 0.5, g)
        } else {
          const act = g.subs.find(s => now < s.timing! + s.length) || g.subs[g.subs.length - 1]
          const pr = Math.min(1, Math.max(0, (now - act.timing!) / act.length))
          if (!(act.isEnd && act.judged)) drawSubStar(act, pr, 1, 1, g)
        }
      }

      // ── 結算（只有結尾段會判定） ──
      if (engine.playing) {
        const end = g.subs[g.subs.length - 1]
        if (!end.judged) {
          if (isSubFinished(end)) {
            g.subs.forEach(hideAll)
            const r = judge(end, now, engine.mode)
            engine.showVerdict(r, COLOR(r))
            engine.pushLog(`${r}  ${end.diffMs >= 0 ? '+' : ''}${end.diffMs.toFixed(0)} ms`, COLOR(r))
          } else if (now > end.timing! + end.length + TOO_LATE) {
            const r = end.kind === 'wifi' ? tooLateJudgeWifi(end) : tooLateJudge(end)
            const remaining = end.kind === 'wifi' ? Math.max(...end.lanes.map(l => l.length)) : end.queue.length
            engine.showVerdict(r, COLOR(r))
            engine.pushLog(`${r} — 佇列剩 ${remaining}/${end.fullQueue}`, COLOR(r))
          }
        }
      } else {
        const end = g.subs[g.subs.length - 1]
        if (isSubFinished(end) && !end.judged) {
          end.judged = true
          g.subs.forEach(hideAll)
          engine.showVerdict('COMPLETE', COLOR('COMPLETE'))
          engine.pushLog('練習：判定佇列全部通過 ✓', COLOR('COMPLETE'))
        }
      }
    }

    if (engine.playing) {
      const g0 = note.groups[0]
      engine.phaseText = now < g0.subs[0].tapTiming! ? '出現'
        : now < g0.startTiming! ? `等待 ${(g0.startTiming! - now).toFixed(2)}s`
        : note.groups.every(g => g.subs[g.subs.length - 1].judged) ? '結算'
        : `移動 ${(Math.min(1, (now - g0.startTiming!) / g0.totalLen) * 100).toFixed(0)}%`
    } else {
      const total = engine.allSubs().reduce((a: number, s) => a + s.fullQueue, 0)
      const left = engine.allSubs().reduce((a: number, s) => a + (s.kind === 'wifi' ? Math.max(...s.lanes.map(l => l.length)) : s.queue.length), 0)
      engine.phaseText = `練習 ${total - left}/${total}`
      // 練習模式全部 COMPLETE（所有 group 都判定過）之後 1.5 秒自動 rebuild() 重來一次，
      // 不用每次都手動按重置；resetTimer 只排一次（見上面 note!==lastNote 那段清掉舊計時器的邏輯）。
      const allComplete = note.groups.length > 0 && note.groups.every(g => g.subs[g.subs.length - 1].judged)
      if (allComplete && resetTimer === null) {
        resetTimer = setTimeout(() => { resetTimer = null; engine.rebuild() }, 1500)
      }
    }
  }

  onMounted(() => {
    ctx = canvasRef.value!.getContext('2d')!
    barNormalImg = new Image(); barNormalImg.src = barNormalPngUrl
    barEachImg = new Image(); barEachImg.src = barEachPngUrl
    barBreakImg = new Image(); barBreakImg.src = barBreakPngUrl
    starNormalImg = new Image(); starNormalImg.src = starNormalPngUrl
    starEachImg = new Image(); starEachImg.src = starEachPngUrl
    starBreakImg = new Image(); starBreakImg.src = starBreakPngUrl
    wifiNormalImgs = loadImages(WIFI_NORMAL_URLS)
    wifiEachImgs = loadImages(WIFI_EACH_URLS)
    wifiBreakImgs = loadImages(WIFI_BREAK_URLS)
    bgImg = new Image()
    bgImg.src = `${import.meta.env.BASE_URL}maimaiSensor.svg`
    fit()
    window.addEventListener('resize', fit)
    loop()
  })
  onUnmounted(() => {
    cancelAnimationFrame(rafId)
    window.removeEventListener('resize', fit)
    if (resetTimer !== null) clearTimeout(resetTimer)
  })

  return { fit }
}

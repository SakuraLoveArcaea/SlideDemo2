import { onMounted, onUnmounted, ref, type Ref } from 'vue'

const SVG_SIZE = 1440

export interface SensorPoint { x: number; y: number }

// 感應器（SVG；D↔E 依 MajdataPlay 定義對調）
export function useSensorInput(canvasRef: Ref<HTMLCanvasElement | null>) {
  const SENSOR_PATHS = new Map<string, Path2D>()
  const SENSOR_CENTER = new Map<string, SensorPoint>()
  const ready = ref(false)
  const sensorOn = ref<Set<string>>(new Set())

  const hitCv = document.createElement('canvas')
  hitCv.width = hitCv.height = SVG_SIZE
  const hitCtx = hitCv.getContext('2d')!

  const pointers = new Map<number, SensorPoint>()

  async function loadSensors() {
    const res = await fetch(`${import.meta.env.BASE_URL}maimaiSensor.svg`)
    const svgSrc = await res.text()
    const doc = new DOMParser().parseFromString(svgSrc, 'image/svg+xml')
    for (const el of doc.querySelectorAll('path[id]')) {
      const raw = el.id
      if (raw === 'background') continue
      let id = raw
      if (raw[0] === 'D') id = 'E' + raw.slice(1)        // SVG 的 D（中圈）＝ MajdataPlay 的 E
      else if (raw[0] === 'E') id = 'D' + raw.slice(1)   // SVG 的 E（外圈）＝ MajdataPlay 的 D
      else if (raw[0] === 'C') id = 'C'

      const tr = /translate\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(el.getAttribute('transform') || '')
      const ox = tr ? +tr[1] : 0, oy = tr ? +tr[2] : 0
      const p = new Path2D()
      p.addPath(new Path2D(el.getAttribute('d')!), new DOMMatrix().translate(ox, oy))
      if (SENSOR_PATHS.has(id)) {
        const m = new Path2D()
        m.addPath(SENSOR_PATHS.get(id)!); m.addPath(p)
        SENSOR_PATHS.set(id, m)
      } else SENSOR_PATHS.set(id, p)

      const nums = (el.getAttribute('d')!.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)
      let cx = 0, cy = 0, k = 0
      for (let i = 0; i + 1 < nums.length; i += 2) { cx += nums[i] + ox; cy += nums[i + 1] + oy; k++ }
      if (k && !SENSOR_CENTER.has(id)) SENSOR_CENTER.set(id, { x: cx / k, y: cy / k })
    }
    ready.value = true
  }

  const sensorAt = (x: number, y: number): string | null => {
    for (const [id, p] of SENSOR_PATHS) if (hitCtx.isPointInPath(p, x, y)) return id
    return null
  }
  const statusOf = (t: string): 'on' | 'off' => sensorOn.value.has(t) ? 'on' : 'off'

  function toSvg(ev: PointerEvent): SensorPoint {
    const box = canvasRef.value!.getBoundingClientRect()
    return { x: (ev.clientX - box.left) / box.width * SVG_SIZE, y: (ev.clientY - box.top) / box.height * SVG_SIZE }
  }
  function refreshSensors() {
    const s = new Set<string>()
    for (const p of pointers.values()) {
      const id = sensorAt(p.x, p.y)
      if (id) s.add(id)
    }
    sensorOn.value = s
  }

  // iOS 長按預設會跳文字選取/callout 選單，CSS 的 touch-action/user-select 不一定每個瀏覽器都擋得住
  // （尤其是手指按住不放但還沒移動的那個瞬間），pointerdown 時機最早，這裡額外 preventDefault 保底。
  const onPointerDown = (e: PointerEvent) => {
    e.preventDefault()
    canvasRef.value!.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, toSvg(e))
    refreshSensors()
  }
  const onPointerMove = (e: PointerEvent) => {
    if (pointers.has(e.pointerId)) { e.preventDefault(); pointers.set(e.pointerId, toSvg(e)); refreshSensors() }
  }
  const onPointerUp = (e: PointerEvent) => { pointers.delete(e.pointerId); refreshSensors() }
  // 部分 Android 瀏覽器長按 canvas 會跳系統選單（另存圖片之類），跟 iOS 的 callout 是不同機制，一併擋掉。
  const onContextMenu = (e: Event) => e.preventDefault()

  onMounted(() => {
    loadSensors()
    const cv = canvasRef.value
    if (!cv) return
    cv.addEventListener('pointerdown', onPointerDown)
    cv.addEventListener('pointermove', onPointerMove)
    cv.addEventListener('pointerup', onPointerUp)
    cv.addEventListener('pointercancel', onPointerUp)
    cv.addEventListener('contextmenu', onContextMenu)
  })
  onUnmounted(() => {
    const cv = canvasRef.value
    if (!cv) return
    cv.removeEventListener('pointerdown', onPointerDown)
    cv.removeEventListener('pointermove', onPointerMove)
    cv.removeEventListener('pointerup', onPointerUp)
    cv.removeEventListener('pointercancel', onPointerUp)
    cv.removeEventListener('contextmenu', onContextMenu)
  })

  return { SENSOR_PATHS, SENSOR_CENTER, sensorOn, statusOf, sensorAt, ready }
}

export type SensorInput = ReturnType<typeof useSensorInput>

// Area / JudgeArea（Types/Area.cs, Types/JudgeArea.cs）
import { sensorDiff, sensorMirrorA1 } from './sensor-math'
import type { AreaState, JudgeAreaState } from './types'

export class Area implements AreaState {
  type: string
  isLast: boolean
  on = false
  off = false
  constructor(t: string, last: boolean) { this.type = t; this.isLast = last }
  get isFinished() { return this.isLast ? this.on : (this.on && this.off) }
  judge(st: 'on' | 'off') { if (st === 'off') { if (this.on) this.off = true } else this.on = true }
}

export class JudgeArea implements JudgeAreaState {
  areas: Area[]
  slideIndex: number
  canSkip: boolean
  constructor(sensors: string[], barIndex: number, canSkip: boolean, isLast: boolean) {
    this.areas = sensors.map(t => new Area(t, isLast))
    this.slideIndex = barIndex
    this.canSkip = canSkip
  }
  get on() { return this.areas.some(a => a.on) }
  get isFinished() { return this.areas.length > 0 && this.areas.some(a => a.isFinished) }
  types() { return this.areas.map(a => a.type) }
  judge(t: string, st: 'on' | 'off') { const a = this.areas.find(x => x.type === t); if (a) a.judge(st) }
  mirror() { this.areas.forEach(a => a.type = sensorMirrorA1(a.type)) }
  diff(d: number) { this.areas.forEach(a => a.type = sensorDiff(a.type, d)) }
  setIsLast() { this.areas.forEach(a => a.isLast = true) }
  setNonLast() { this.areas.forEach(a => a.isLast = false) }
}

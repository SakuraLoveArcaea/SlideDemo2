import { describe, expect, it } from 'vitest'
import { MIRROR_KEY, sensorDiff, sensorMirrorA1 } from '../sensor-math'

describe('sensorDiff', () => {
  it('passes C through unchanged', () => {
    expect(sensorDiff('C', 3)).toBe('C')
  })
  it('shifts within the same group, wrapping 1..8', () => {
    expect(sensorDiff('A1', 3)).toBe('A4')
    expect(sensorDiff('A6', 3)).toBe('A1')
    expect(sensorDiff('B2', 2)).toBe('B4')
  })
  it('normalizes negative and >8 diffs', () => {
    expect(sensorDiff('A1', -1)).toBe(sensorDiff('A1', 7))
    expect(sensorDiff('A1', 9)).toBe(sensorDiff('A1', 1))
  })
})

describe('sensorMirrorA1', () => {
  it('passes C through unchanged', () => {
    expect(sensorMirrorA1('C')).toBe('C')
  })
  it('mirrors A/B groups through MIRROR_KEY', () => {
    for (let i = 1; i <= 8; i++) {
      expect(sensorMirrorA1('A' + i)).toBe('A' + MIRROR_KEY[i - 1])
      expect(sensorMirrorA1('B' + i)).toBe('B' + MIRROR_KEY[i - 1])
    }
  })
  it('mirrors D/E groups across the A1 axis (involution: mirroring twice is identity)', () => {
    for (let i = 1; i <= 8; i++) {
      const once = sensorMirrorA1('D' + i)
      expect(sensorMirrorA1(once)).toBe('D' + i)
    }
    expect(sensorMirrorA1('D1')).toBe('D2')
    expect(sensorMirrorA1('D3')).toBe('D8')
    expect(sensorMirrorA1('E5')).toBe('E6')
  })
})

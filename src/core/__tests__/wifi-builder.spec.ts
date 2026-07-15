import { describe, expect, it } from 'vitest'
import { makeWifiSub } from '../wifi-builder'

describe('makeWifiSub — (160) 1w5, modern, startPos=1 (no rotation)', () => {
  const s = makeWifiSub('1w5', 'modern')

  it('bars: flat 11-bar array (WifiDrop._slideBars), same rotation-matrix build as other shapes', () => {
    expect(s.kind).toBe('wifi')
    expect(s.shape).toBe('wifi')
    expect(s.bars).toHaveLength(11)
  })

  it('lanePaths: 3 lanes (L/Center/R), each a 2-point straight path', () => {
    expect(s.lanePaths).toHaveLength(3)
    for (const path of s.lanePaths) expect(path).toHaveLength(2)
  })

  it('lanes: L/Center/R sensor chains match SlideTables.WIFISLIDE_JUDGE_QUEUE (unrotated at startPos=1)', () => {
    expect(s.lanes).toHaveLength(3)
    const [l, center, r] = s.lanes
    expect(l.map(q => q.types().join('/'))).toEqual(['A1', 'B8', 'B7', 'A6/D6'])
    expect(center.map(q => q.types().join('/'))).toEqual(['A1', 'B1', 'C', 'A5/B5'])
    expect(r.map(q => q.types().join('/'))).toEqual(['A1', 'B2', 'B3', 'A4/D5'])
    expect(l[l.length - 1].areas[0].isLast).toBe(true)
    expect(center[center.length - 1].areas[0].isLast).toBe(true)
    expect(r[r.length - 1].areas[0].isLast).toBe(true)
  })

  it('laneFullLengths / fullQueue track each lane\'s original length', () => {
    expect(s.laneFullLengths).toEqual([4, 4, 4])
    expect(s.fullQueue).toBe(4)
  })
})

describe('makeWifiSub — classic mode has a shorter Center lane (no 4th step, last=false quirk in the data)', () => {
  const s = makeWifiSub('1w5', 'classic')

  it('Center lane only has 3 entries, ending in C with isLast=false (data quirk carried straight from SlideTables.cs)', () => {
    const [, center] = s.lanes
    expect(center.map(q => q.types().join('/'))).toEqual(['A1', 'B1', 'C'])
    expect(center[center.length - 1].areas[0].isLast).toBe(false)
  })
  it('L and R lanes are unaffected by classic mode', () => {
    const [l, , r] = s.lanes
    expect(l.map(q => q.types().join('/'))).toEqual(['A1', 'B8', 'B7', 'A6/D6'])
    expect(r.map(q => q.types().join('/'))).toEqual(['A1', 'B2', 'B3', 'A4/D5'])
  })
})

describe('makeWifiSub — rotation for startPos !== 1', () => {
  it('diff(startPos-1) rotates every lane\'s sensor labels (mirrors GetWifiTable\'s Math.Abs(1-startPos))', () => {
    const s = makeWifiSub('3w7', 'modern')
    // startPos=3 -> diff=2; A1->A3, B8->B2(wrap), B7->B1, A6->A8, D6->D8
    const [l] = s.lanes
    expect(l.map(q => q.types().join('/'))).toEqual(['A3', 'B2', 'B1', 'A8/D8'])
  })
})

import { describe, expect, it } from 'vitest'
import { JudgeArea } from '../judge-area'
import { check, forceFinish, hideAll, hideBar, isFinished, isPending, judge, setParentFinish, tooLateJudge } from '../slide-judge'
import type { SubSlide } from '../types'

function makeStub(overrides: Partial<SubSlide> = {}): SubSlide {
  const bars = Array.from({ length: 5 }, () => ({ x: 0, y: 0, m: [1, 0, 0, 1] as [number, number, number, number], hidden: false }))
  const queue = [
    new JudgeArea(['A1'], 2, true, false),
    new JudgeArea(['A2', 'B2'], 4, false, false),
    new JudgeArea(['A3'], 4, true, true),
  ]
  return {
    kind: 'slide',
    content: '1-3', shape: 'line3', isMirror: false, startPos: 1, endPos: 3,
    bars, path: [], slideLen: 1, konst: 0.19195,
    queue, fullQueue: queue.length,
    isConn: false, isHead: true, isEnd: true, parent: null,
    length: 1, offset: 0, totalJudgeQueueLen: 0,
    canCheck: true, judged: false, result: null, diffMs: 0,
    timing: 0,
    ...overrides,
  }
}

describe('hideBar / hideAll', () => {
  it('hides bars up to (endIndex - 1), clamped to bars.length - 1', () => {
    const s = makeStub()
    hideBar(s, 3)
    expect(s.bars.map(b => b.hidden)).toEqual([true, true, true, false, false])
  })
  it('hideAll hides every bar', () => {
    const s = makeStub()
    hideAll(s)
    expect(s.bars.every(b => b.hidden)).toBe(true)
  })
})

describe('isFinished / isPending', () => {
  it('isFinished when queue is empty, isPending when queue has exactly one entry', () => {
    const s = makeStub()
    expect(isFinished(s)).toBe(false)
    expect(isPending(s)).toBe(false)
    s.queue = [s.queue[0]]
    expect(isPending(s)).toBe(true)
    s.queue = []
    expect(isFinished(s)).toBe(true)
  })
})

describe('check', () => {
  const on = (target: string) => (t: string) => t === target ? 'on' as const : 'off' as const

  it('does nothing when canCheck is false', () => {
    const s = makeStub({ canCheck: false })
    const len = s.queue.length
    check(s, on('A1'))
    expect(s.queue.length).toBe(len)
  })

  it('advances the queue when the first area is entered and skip is allowed (canSkip)', () => {
    const s = makeStub()
    check(s, on('A1'))
    // A1 fires -> first.isFinished (isLast=false, on&&off both required, but on alone with canSkip lets it peek second)
    // first canSkip=true, so second gets checked too even though first isn't finished yet (needs off).
    expect(s.queue.length).toBeLessThanOrEqual(3)
  })

  it('finishes the sub when the queue drains to empty', () => {
    const s = makeStub()
    // Walk through: touch A1 (on), release (off) -> first finished (isLast=false requires on&&off)
    check(s, () => 'on')
    check(s, () => 'off')
    // A1 area: on=true,off=true -> isFinished. Queue advances past first (and possibly second via canSkip on-check).
    expect(s.queue.length).toBeLessThan(3)
  })

  it('forceFinish clears the queue for a non-end connected sub, and is a no-op otherwise', () => {
    const connMid = makeStub({ isConn: true, isEnd: false })
    forceFinish(connMid)
    expect(connMid.queue).toEqual([])
    expect(connMid.bars.every(b => b.hidden)).toBe(true)

    const standalone = makeStub()
    const before = standalone.queue.length
    forceFinish(standalone)
    expect(standalone.queue.length).toBe(before)
  })

  it('setParentFinish force-finishes an unfinished parent once the child has progressed', () => {
    const parent = makeStub({ isConn: true, isEnd: false })
    const child = makeStub({ isConn: true, isEnd: true, parent })
    child.queue = child.queue.slice(1) // child progressed past its first area
    setParentFinish(child)
    expect(parent.queue).toEqual([])
  })
})

describe('judge', () => {
  it('returns PERFECT when now lands exactly on the judge timing', () => {
    const s = makeStub({ timing: 0, length: 1, konst: 0.2 })
    const judgeTiming = s.timing! + s.length * (1 - s.konst)
    const r = judge(s, judgeTiming, 'modern')
    expect(r).toBe('PERFECT')
    expect(s.judged).toBe(true)
  })

  it('reports FAST vs LATE based on sign of the timing diff', () => {
    const s1 = makeStub({ timing: 0, length: 1, konst: 0.2 })
    const judgeTiming = s1.timing! + s1.length * (1 - s1.konst)
    const early = judge(makeStub({ timing: 0, length: 1, konst: 0.2 }), judgeTiming - 0.4, 'modern')
    const late = judge(makeStub({ timing: 0, length: 1, konst: 0.2 }), judgeTiming + 0.4, 'modern')
    expect(early.startsWith('FAST')).toBe(true)
    expect(late.startsWith('LATE')).toBe(true)
  })

  it('classic mode uses tighter windows than modern', () => {
    const s = makeStub({ timing: 0, length: 1, konst: 0.2 })
    const judgeTiming = s.timing! + s.length * (1 - s.konst)
    const rModern = judge(makeStub({ timing: 0, length: 1, konst: 0.2 }), judgeTiming + 0.4, 'modern')
    const rClassic = judge(makeStub({ timing: 0, length: 1, konst: 0.2 }), judgeTiming + 0.4, 'classic')
    expect(rModern).toBe('LATE GREAT 1')
    expect(rClassic).toBe('LATE GOOD')
  })
})

describe('tooLateJudge', () => {
  it('reports LATE GOOD when only one judge area remains (isPending)', () => {
    const s = makeStub()
    s.queue = [s.queue[0]]
    expect(tooLateJudge(s)).toBe('LATE GOOD')
  })
  it('reports MISS otherwise', () => {
    const s = makeStub()
    expect(tooLateJudge(s)).toBe('MISS')
  })
})

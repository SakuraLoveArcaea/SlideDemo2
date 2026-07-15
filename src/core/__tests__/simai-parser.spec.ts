import { describe, expect, it } from 'vitest'
import { detectShape, parseNote, resolveTiming } from '../simai-parser'
import type { SubSlide, WifiSubSlide } from '../types'

// 這份測試檔只驗證一般 slide（非 wifi），parseBranch 回傳的 subs 型別是 (SubSlide|WifiSubSlide)[]；
// 用這個小 helper 明確斷言/窄化，wifi 誤入時測試會直接爆炸而不是型別靜默通過。
function asSlide(s: SubSlide | WifiSubSlide): SubSlide {
  if (s.kind !== 'slide') throw new Error('expected a regular slide sub, got wifi')
  return s
}

describe('detectShape', () => {
  it('parses a straight line shape', () => {
    expect(detectShape('1-3')).toBe('line3')
  })
  it('rejects "-" spans shorter than 3 or longer than 7', () => {
    expect(() => detectShape('1-2')).toThrow()
    expect(() => detectShape('1-8')).toThrow()
  })
  it('parses a V shape (turn=7 -> L, turn=3 -> mirrored L)', () => {
    expect(detectShape('5V31')).toBe('L5')
  })
  it('parses a wifi slide (end must be directly opposite, relEnd===5)', () => {
    expect(detectShape('1w5')).toBe('wifi')
  })
  it('rejects wifi slides whose end is not directly opposite', () => {
    expect(() => detectShape('1w3')).toThrow()
    expect(() => detectShape('1w4')).toThrow()
  })
})

describe('resolveTiming', () => {
  it('defaults to one beat wait/move when no time spec is given', () => {
    const { wait, move } = resolveTiming(null, 180)
    expect(wait).toBeCloseTo(60 / 180, 6)
    expect(move).toBeCloseTo(60 / 180, 6)
  })
  it('parses a plain ratio like "1:1" against a whole note at the branch BPM', () => {
    const { wait, move } = resolveTiming('1:1', 180)
    expect(wait).toBeCloseTo(60 / 180, 6)
    expect(move).toBeCloseTo(240 / 180, 6)
  })
})

describe('parseNote — (180) 1-3[1:1]*-4-6[1:1]', () => {
  const note = parseNote('(180) 1-3[1:1]*-4-6[1:1]')

  it('splits into 2 branches sharing the same head (start=1)', () => {
    expect(note.bpm).toBe(180)
    expect(note.startPos).toBe(1)
    expect(note.groups).toHaveLength(2)
  })

  it('branch 1: single sub 1-3 (line3), wait=0.333s total=1.333s, queue=[A1, A2/B2, A3] last=true', () => {
    const g = note.groups[0]
    expect(g.wait).toBeCloseTo(0.3333, 3)
    expect(g.totalLen).toBeCloseTo(1.3333, 3)
    expect(g.subs).toHaveLength(1)
    const s = asSlide(g.subs[0])
    expect(s.shape).toBe('line3')
    expect(s.queue.map(q => q.types().join('/'))).toEqual(['A1', 'A2/B2', 'A3'])
    expect(s.queue[s.queue.length - 1].areas[0].isLast).toBe(true)
  })

  it('branch 2: 1-4 (line4) -> 4-6 (line3), offsets t=0 -> ~0.771 -> 1.333', () => {
    const g = note.groups[1]
    expect(g.subs).toHaveLength(2)
    const [a, b] = g.subs.map(asSlide)
    expect(a.shape).toBe('line4')
    expect(b.shape).toBe('line3')

    expect(a.offset).toBeCloseTo(0, 6)
    expect(a.offset + a.length).toBeCloseTo(0.771, 2)
    expect(b.offset).toBeCloseTo(a.offset + a.length, 6)
    expect(b.offset + b.length).toBeCloseTo(1.3333, 3)
  })

  it('branch 2 seg 1 (1-4): queue=[A1, B2, B3, A4], last=false (non-end sub in a connected slide)', () => {
    const [a] = note.groups[1].subs.map(asSlide)
    expect(a.queue.map(q => q.types().join('/'))).toEqual(['A1', 'B2', 'B3', 'A4'])
    expect(a.queue[a.queue.length - 1].areas[0].isLast).toBe(false)
  })

  it('branch 2 seg 2 (4-6): queue=[A4, A5/B5, A6] (shifted by diff(3)), last=true (end of connected slide)', () => {
    const [, b] = note.groups[1].subs.map(asSlide)
    expect(b.queue.map(q => q.types().join('/'))).toEqual(['A4', 'A5/B5', 'A6'])
    expect(b.queue[b.queue.length - 1].areas[0].isLast).toBe(true)
  })
})

describe('parseNote — (180) 1-3-5[4:1]', () => {
  const note = parseNote('(180) 1-3-5[4:1]')

  it('is a single connected branch: 1-3 t=0->0.167 last=false; 3-5 t=0.167->0.333 last=true', () => {
    expect(note.groups).toHaveLength(1)
    const [a, b] = note.groups[0].subs.map(asSlide)
    expect(a.shape).toBe('line3')
    expect(b.shape).toBe('line3')

    expect(a.offset).toBeCloseTo(0, 6)
    expect(a.offset + a.length).toBeCloseTo(0.1667, 3)
    expect(b.offset).toBeCloseTo(0.1667, 3)
    expect(b.offset + b.length).toBeCloseTo(0.3333, 3)

    expect(a.queue[a.queue.length - 1].areas[0].isLast).toBe(false)
    expect(b.queue[b.queue.length - 1].areas[0].isLast).toBe(true)
  })
})

describe('parseNote — (160) 5V31[4:1]*-1[4:1]', () => {
  const note = parseNote('(160) 5V31[4:1]*-1[4:1]')

  it('branch 1: 5V31 -> shape L5, 28 bars', () => {
    const [s] = note.groups[0].subs
    expect(s.shape).toBe('L5')
    expect(s.bars).toHaveLength(28)
  })

  it('branch 2: 5-1 -> shape line5, 19 bars', () => {
    const [s] = note.groups[1].subs
    expect(s.shape).toBe('line5')
    expect(s.bars).toHaveLength(19)
  })
})

describe('parseNote — 省略 []（每段落到 resolveTiming(null, bpm) 的預設 1 拍）', () => {
  it('單段不寫 []：wait/totalLen 都是 1 拍（60/bpm）', () => {
    const note = parseNote('(180) 1-5')
    expect(note.groups).toHaveLength(1)
    const [s] = note.groups[0].subs.map(asSlide)
    expect(note.groups[0].wait).toBeCloseTo(60 / 180, 6)
    expect(note.groups[0].totalLen).toBeCloseTo(60 / 180, 6)
    expect(s.length).toBeCloseTo(60 / 180, 6)
  })

  it('拼接 slide 全部不寫 []：每段各自預設 1 拍，totalLen 是段數 × 1 拍', () => {
    const note = parseNote('(180) 1-3-5')
    expect(note.groups[0].totalLen).toBeCloseTo(2 * (60 / 180), 6)
    const [a, b] = note.groups[0].subs.map(asSlide)
    expect(a.length).toBeCloseTo(60 / 180, 6)
    expect(b.length).toBeCloseTo(60 / 180, 6)
  })

  it('wifi 不寫 [] 也可以', () => {
    const note = parseNote('(180) 1w5')
    expect(note.groups[0].subs[0].kind).toBe('wifi')
    expect(note.groups[0].totalLen).toBeCloseTo(60 / 180, 6)
  })

  it('拼接 slide 只有部分段落寫 []（不是全部也不是只有最後一個）依然視為不一致，要丟錯', () => {
    expect(() => parseNote('(180) 1-3[4:1]-5')).toThrow(/不一致/)
  })
})

describe('parseNote — 「/」（EACH：同拍多個完全獨立的頭）', () => {
  it('沒有用「/」：不管有沒有「*」，isEach 都是 false', () => {
    const note1 = parseNote('(180) 1-5[4:1]')
    expect(note1.groups[0].isEach).toBe(false)
    const note2 = parseNote('(180) 1-3[4:1]*-4-6[4:1]')
    expect(note2.groups.every(g => !g.isEach)).toBe(true)
  })

  it('用了「/」：兩個片段的所有 group 都是 isEach=true，各自起點各自獨立', () => {
    const note = parseNote('(180) 1-5[4:1]/6-2[4:1]')
    expect(note.groups).toHaveLength(2)
    expect(note.groups.every(g => g.isEach)).toBe(true)
    const [a] = note.groups[0].subs.map(asSlide)
    const [b] = note.groups[1].subs.map(asSlide)
    expect(a.startPos).toBe(1)
    expect(b.startPos).toBe(6)
  })

  it('「/」片段內部還可以再用「*」（兩者可以合併），該片段裡所有分支共用同一個起點、都是 isEach=true', () => {
    const note = parseNote('(180) 1-3[4:1]*-4-6[4:1]/8-2[4:1]')
    expect(note.groups).toHaveLength(3)
    expect(note.groups.every(g => g.isEach)).toBe(true)
    const [a] = note.groups[0].subs.map(asSlide)
    const [b1] = note.groups[1].subs.map(asSlide)
    expect(a.startPos).toBe(1)
    expect(b1.startPos).toBe(1)          // 第一個「/」片段內的「*」分支共用起點 1
    const [c] = note.groups[2].subs.map(asSlide)
    expect(c.startPos).toBe(8)           // 第二個「/」片段是完全獨立的起點
  })
})

describe('parseNote — 「b」（break，簡化規則：分支文字裡出現 b 就整條算 break）', () => {
  it('b 在分支中間：整條分支 isBreak=true，b 會被剝除、不影響形狀判斷', () => {
    const note = parseNote('(180) 1b-5[4:1]')
    expect(note.groups[0].isBreak).toBe(true)
    const [s] = note.groups[0].subs.map(asSlide)
    expect(s.shape).toBe('line5')
  })

  it('b 在分支最後（緊跟在 [ 前面）：一樣整條算 break，不區分頭跟身體', () => {
    const note = parseNote('(180) 1-5b[4:1]')
    expect(note.groups[0].isBreak).toBe(true)
  })

  it('沒有 b：isBreak=false', () => {
    const note = parseNote('(180) 1-5[4:1]')
    expect(note.groups[0].isBreak).toBe(false)
  })

  it('拼接 slide 的 b 對整條分支（所有段落）都生效，不是只有寫 b 的那一段', () => {
    const note = parseNote('(180) 1-3b-5[4:1]')
    expect(note.groups[0].isBreak).toBe(true)
    expect(note.groups[0].subs).toHaveLength(2)
  })

  it('同一分支可以同時是 each 又是 break（兩個 flag 互相獨立）', () => {
    const note = parseNote('(180) 1-5b[4:1]/6-2[4:1]')
    expect(note.groups[0].isBreak).toBe(true)
    expect(note.groups[0].isEach).toBe(true)
    expect(note.groups[1].isBreak).toBe(false)
    expect(note.groups[1].isEach).toBe(true)
  })
})

describe('parseNote — 容錯但沒效果的修飾字元（x／!／?／m／c／f／$）', () => {
  it('x（EX 光效）夾在記譜中間，解析器讀得懂但不影響任何行為', () => {
    const note = parseNote('(180) 1x-5[4:1]')
    expect(note.groups[0].subs).toHaveLength(1)
    const [s] = note.groups[0].subs.map(asSlide)
    expect(s.shape).toBe('line5')
  })

  it('!／?（無頭星）、m（mine）、c（canSVAffect）、f（煙火）、$／$$（force star）全部可以容錯', () => {
    for (const mod of ['!', '?', 'm', 'c', 'f', '$', '$$']) {
      expect(() => parseNote(`(180) 1-5${mod}[4:1]`)).not.toThrow()
    }
  })

  it('真正認不得的符號（不在容錯清單裡）還是要丟錯，不是全部字元都容錯', () => {
    expect(() => parseNote('(180) 1@5[4:1]')).toThrow()
  })
})

describe('parseNote — wifi', () => {
  it('1w5*-3: wifi as one of several same-head branches is legal (Unity only forbids wifi inside a spliced chain, not across "*" branches)', () => {
    const note = parseNote('(160) 1w5[4:1]*-3[4:1]')
    expect(note.groups).toHaveLength(2)
    expect(note.groups[0].subs).toHaveLength(1)
    expect(note.groups[0].subs[0].kind).toBe('wifi')
    expect(note.groups[1].subs).toHaveLength(1)
    expect(note.groups[1].subs[0].kind).toBe('slide')
  })

  it('1w5-3: wifi cannot participate in a spliced (connection) slide', () => {
    expect(() => parseNote('(160) 1w5-3[4:1]')).toThrow(/拼接/)
  })

  it('a standalone wifi sub is standalone (isConn=false, isHead=isEnd=true, parent=null)', () => {
    const note = parseNote('(160) 1w5[4:1]')
    const [s] = note.groups[0].subs
    expect(s.isConn).toBe(false)
    expect(s.isHead).toBe(true)
    expect(s.isEnd).toBe(true)
    expect(s.parent).toBeNull()
  })
})

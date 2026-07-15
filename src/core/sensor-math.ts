// SensorType（Extensions.cs 的 Diff / Mirror）
export const MIRROR_KEY = [1, 8, 7, 6, 5, 4, 3, 2]
const idxOf = (s: string) => parseInt(s.slice(1), 10)

export function sensorDiff(s: string, d: number): string {
  if (s === 'C') return 'C'
  d = ((d % 8) + 8) % 8
  return s[0] + (((idxOf(s) - 1 + d) % 8) + 1)
}

export function sensorMirrorA1(s: string): string {
  if (s === 'C') return 'C'
  const g = s[0], i = idxOf(s)
  if (g === 'A' || g === 'B') return g + MIRROR_KEY[i - 1]
  return g + ((((2 - i) % 8) + 8) % 8 + 1)   // D/E 在對角線上，以 A1 軸鏡射
}

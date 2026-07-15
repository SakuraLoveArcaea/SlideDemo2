// simai shape 名稱 → prefab 檔名（例如 line3 → Star_Line_3、circle2 → Star_Circle_2）
export const PREFAB_OF: Record<string, string> = (() => {
  const m: Record<string, string> = { s: 'Star_S', wifi: 'Slide_Wifi' }
  for (let i = 1; i <= 8; i++) {
    m['circle' + i] = 'Star_Circle_' + i
    m['ppqq' + i] = 'Star_ppqq_' + i
    m['pq' + i] = 'Star_pq_' + i
    if (i >= 3 && i <= 7) m['line' + i] = 'Star_Line_' + i
    if (i !== 5) m['v' + i] = 'Star_V_' + i
    if (i >= 2 && i <= 5) m['L' + i] = 'Star_L_' + i
  }
  return m
})()

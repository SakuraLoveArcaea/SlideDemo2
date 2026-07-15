#!/usr/bin/env python3
"""把 MajdataMine_Play 的 slide prefab 烘焙成 JSON。
每個 prefab 的子物件 = slide bar（最後一個子物件是 SlideOK，排除）。
輸出 Unity 座標（y 向上）與 z 軸旋轉角（逆時針為正）。"""
import os, re, json, math, glob, sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "../repo/Assets/Prefab/Game/Slides"
OUT = sys.argv[2] if len(sys.argv) > 2 else "slides.json"

def parse(path):
    txt = open(path, encoding='utf-8-sig').read()
    blocks = re.split(r'^--- !u!(\d+) &(\d+)(.*)$', txt, flags=re.M)
    gos, trs, order = {}, {}, []
    for i in range(1, len(blocks), 4):
        cls, fid, tail, body = blocks[i], blocks[i+1], blocks[i+2], blocks[i+3]
        if 'stripped' in tail:
            trs[fid] = None                      # 巢狀 prefab（SlideOK）
            continue
        if cls == '1':
            m = re.search(r'm_Name:\s*(.+)', body)
            gos[fid] = m.group(1).strip() if m else ''
        elif cls == '4':
            gm = re.search(r'm_GameObject:\s*\{fileID:\s*(\d+)\}', body)
            fm = re.search(r'm_Father:\s*\{fileID:\s*(\d+)\}', body)
            cm = re.search(r'm_Children:(.*?)m_Father', body, re.S)
            if not (gm and fm and cm):
                continue
            def vec(key):
                m = re.search(key + r':\s*\{(.+?)\}', body)
                return {k: float(v) for k, v in re.findall(r'([xyzw]):\s*([-\d.eE]+)', m.group(1))} if m else {}
            trs[fid] = dict(go=gm.group(1), father=fm.group(1),
                            children=re.findall(r'-\s*\{fileID:\s*(\d+)\}', cm.group(1)),
                            pos=vec('m_LocalPosition'), rot=vec('m_LocalRotation'),
                            scale=vec('m_LocalScale'))
    root = next(f for f, t in trs.items() if t and t['father'] == '0')
    kids = trs[root]['children'][:-1]            # 最後一個是 SlideOK
    bars = []
    for k in kids:
        t = trs.get(k)
        if not t:                                 # stripped → SlideOK 已在別處
            continue
        q = t['rot']
        deg = math.degrees(2 * math.atan2(q.get('z', 0.0), q.get('w', 1.0))) % 360
        bars.append(dict(n=gos.get(t['go'], ''),
                         x=round(t['pos'].get('x', 0.0), 5),
                         y=round(t['pos'].get('y', 0.0), 5),
                         r=round(deg, 3)))
    return bars

res = {}
for p in sorted(glob.glob(os.path.join(SRC, "*.prefab"))):
    res[os.path.basename(p)[:-7]] = parse(p)

json.dump(res, open(OUT, 'w'), separators=(',', ':'))
for k, v in res.items():
    print(f"{k:16s} bars={len(v):3d}")
print(f"\n→ {OUT}  ({os.path.getsize(OUT)/1024:.1f} KB)")

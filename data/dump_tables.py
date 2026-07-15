#!/usr/bin/env python3
"""把 SlideTables.cs 的判定佇列抽成 JSON。"""
import re, json, os, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else "../repo/Assets/Script/Utils/SlideTables.cs"
OUT = sys.argv[2] if len(sys.argv) > 2 else "tables.json"
src = open(SRC, encoding='utf-8-sig').read()

BJA = re.compile(r'BuildJudgeArea\(\s*(?:new\s+SensorType\[\]\s*\{([^}]*)\}|SensorType\.(\w+))\s*,\s*(\d+)\s*(?:,\s*(true|false))?\s*(?:,\s*(true|false))?\s*\)')

def areas(block):
    out = []
    for m in BJA.finditer(block):
        if m.group(1):
            sensors = re.findall(r'SensorType\.(\w+)', m.group(1))
        else:
            sensors = [m.group(2)]
        out.append(dict(s=sensors, i=int(m.group(3)),
                        skip=(m.group(4) != 'false'),      # 預設 true
                        last=(m.group(5) == 'true')))      # 預設 false
    return out

tables = {}
for m in re.finditer(r'Name\s*=\s*"([^"]+)"\s*,\s*JudgeQueue\s*=\s*new JudgeArea\[\]\s*\{(.*?)\},\s*Const\s*=\s*([\d.]+)f', src, re.S):
    tables[m.group(1)] = dict(const=float(m.group(3)), queue=areas(m.group(2)))

def wifi(name):
    m = re.search(name + r'\s*=>\s*new JudgeArea\[\]\[\]\s*\{(.*?)\n        \};', src, re.S)
    body = m.group(1)
    lanes = re.findall(r'new JudgeArea\[\]\s*//[^\n]*\n\s*\{(.*?)\n            \}', body, re.S)
    return [areas(l) for l in lanes]

out = dict(tables=tables,
           wifi=dict(modern=wifi('WIFISLIDE_JUDGE_QUEUE'), classic=wifi('WIFISLIDE_JUDGE_QUEUE_CLASSIC')))
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print(f"tables={len(tables)}  wifi lanes: modern={len(out['wifi']['modern'])} classic={len(out['wifi']['classic'])}")
for k in ['circle2', 'line3', 's', 'pq8']:
    t = tables[k]
    print(f"  {k:8s} const={t['const']:<9} queue={[(a['s'][0], a['i']) for a in t['queue']]}")
print(f"→ {OUT} ({os.path.getsize(OUT)/1024:.1f} KB)")

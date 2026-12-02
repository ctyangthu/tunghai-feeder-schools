"""各高中日間部畢業生數 → grads.js（網站用）與 build/moe/grads.csv（精簡留存），以及 Data 報告用的 grads_report.json。

用法：python3 -I build/build_grads.py <教育部 base2.csv>   （在 tunghai-feeder-schools 資料夾執行）

資料：教育部統計處《高級中等學校科別資料》（data.gov.tw 資料集 9617，https://stats.moe.gov.tw/files/opendata/base2.csv），
每學年度 9/30 的在學學生數與「上學年畢業生數」，逐校逐科。

- 畢業生＝日間部（不含附設國中部、進修部、夜間實用技能學程）；學術類＝普通科＋綜合高中。
- 東海 N 學年新生對照 N 學年度資料列的「上學年畢業生」（N-1 學年度畢業、N 學年上大學）。
- 115 學年教育部尚未發布，用 114 學年度三年級學生數 × 該校 111–113 學年度「隔年畢業生 ÷ 三年級學生」的平均比例估計。
- 東海來源學校用《高中縣市對照.csv》的學校代碼對到；人工比對而沒有代碼的，用名錄校名在教育部資料裡找同縣市的同名學校。
"""
import collections, csv, json, os, re, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1]
rows = list(csv.DictReader(open(src, encoding='utf-8-sig')))
YEARS = ['111', '112', '113', '114']
g = lambda r: int(r['上學年畢業生數男'] or 0) + int(r['上學年畢業生數女'] or 0)
g3 = lambda r: int(r['三年級男學生數'] or 0) + int(r['三年級女學生數'] or 0)

grads, acad, grade3 = (collections.defaultdict(collections.Counter) for _ in range(3))
info = {}
for r in rows:
    y = r['學年度']
    if y not in ('111', '112', '113', '114'): continue
    c = r['學校代碼']
    info[c] = (r['學校名稱'], r['縣市名稱'])
    if r['日夜別'] == 'D' and r['等級別'] != 'J':
        grads[y][c] += g(r)
        grade3[y][c] += g3(r)
        if r['等級別'] in ('A', 'O'): acad[y][c] += g(r)


def est115(c, src):
    ratios = [src[str(int(y) + 1)][c] / grade3[y][c] for y in ('111', '112', '113') if grade3[y][c] and src[str(int(y) + 1)][c]]
    ratio = sum(ratios) / len(ratios) if ratios else 0.937
    return round(grade3['114'][c] * min(1.0, ratio))


# 東海來源學校 → 學校代碼
by_name = collections.defaultdict(list)
for c, (n, county) in info.items(): by_name[n].append((c, county))
thu_code, unmatched = {}, []
for r in csv.DictReader(open(os.path.join(root, '高中縣市對照.csv'), encoding='utf-8-sig')):
    c = r['學校代碼']
    if not c:
        m = re.sub(r'（.*?）', '', (r['教育部名錄校名'] or r['候選縣市或說明']).replace('名錄：', '')).strip()
        cands = [(cc, cty) for n, lst in by_name.items() if m and (n == m or n in m) for cc, cty in lst]
        pick = sorted({cc for cc, cty in cands if cty == r['縣市']} or {cc for cc, _ in cands})
        c = pick[0] if len(pick) == 1 else ''
    if c and c in info: thu_code[r['高中']] = c
    else: unmatched.append(r['高中'])

out_rows = []
for c, (name, county) in sorted(info.items()):
    gy = [grads[y][c] for y in YEARS] + [est115(c, grads)]
    ay = [acad[y][c] for y in YEARS] + [est115(c, acad) if acad['114'][c] else 0]
    if sum(gy[1:4]) == 0: continue
    out_rows.append([c, name, county, gy, ay])

# 精簡留存的 CSV
with open(os.path.join(root, 'build', 'moe', 'grads.csv'), 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f)
    w.writerow(['學校代碼', '學校名稱', '縣市', *[f'{y}學年新生對應畢業生' for y in YEARS], '115學年估計畢業生', *[f'{y}學術類畢業生' for y in YEARS], '115學術類估計'])
    for c, name, county, gy, ay in out_rows: w.writerow([c, name, county, *gy, *ay])

data = {
    'source': '教育部統計處《高級中等學校科別資料》103–114 學年度（data.gov.tw 資料集 9617）',
    'note': '日間部畢業生，不含附設國中部與進修部；學術類＝普通科＋綜合高中；115 學年為估計。',
    'schools': out_rows, 'thuCode': thu_code, 'unmatched': unmatched,
}
with open(os.path.join(root, 'grads.js'), 'w', encoding='utf-8') as f:
    f.write('window.THU_GRADS = ')
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')
print(len(out_rows), 'MOE schools；東海來源對到', len(thu_code), '個名稱；未對到', len(unmatched), '：', '、'.join(unmatched[:12]), '…')

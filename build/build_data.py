"""把招生分析 Excel（目前用《所有高中招生分析報告V2.xlsx》）的各校工作表整理成網站用的 data.js。

用法：python3 build/build_data.py <Excel 檔路徑> <輸出資料夾>
先跑 build/build_geo.py 產生《高中縣市對照.csv》。
"""
import sys, os, json, datetime, openpyxl

src, outdir = sys.argv[1], sys.argv[2]
YEARS = ['111', '112', '113', '114', '115']
CHANNELS = ['個申', '考分', '繁星', '特選', '四技甄選', '四技技優', '四技特選']
COLLEGES = ['管理學院', '工學院', '社科院', '文學院', '農健學院', '理學院', '創意學院', '法律學院', '國際學院']

wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
depts = []          # [學系, 學院索引]
dept_idx = {}
schools = []        # [校名, [5 年人數], {管道索引: [5 年]}, {學系索引: [5 年]}, [縣市, 地區, 判定方式, 說明, 學校代碼, 名錄校名或依據]]
for name in wb.sheetnames:
    if name in ('目錄索引', '所有高中總覽'):
        continue
    rows = [r for r in wb[name].iter_rows(values_only=True)]
    sch = rows[1][1]
    yearly = [int(rows[3 + k][1]) for k in range(5)]
    ch, dp, sec = {}, {}, None
    for r in rows:
        head = str(r[0]) if r[0] is not None else ''
        if head.startswith('一、'): sec = 'dept'; continue
        if head.startswith('二、'): sec = 'chan'; continue
        if head in ('學院', '管道', ''): continue
        if sec == 'dept':
            key = (r[0], r[1])
            if key not in dept_idx:
                dept_idx[key] = len(depts)
                depts.append([r[1], COLLEGES.index(r[0])])
            v = [int(x) for x in r[2:7]]
            if sum(v): dp[dept_idx[key]] = v
        elif sec == 'chan' and head != '年度總計':
            v = [int(x) for x in r[1:6]]
            if sum(v): ch[CHANNELS.index(r[0])] = v
    # 檢查：學系與管道的小計都要等於各學年總數
    for k in range(5):
        assert sum(v[k] for v in dp.values()) == yearly[k], (sch, 'dept', k)
        assert sum(v[k] for v in ch.values()) == yearly[k], (sch, 'chan', k)
    schools.append([sch, yearly, ch, dp])

# 縣市與地區：讀 build/build_geo.py 產生的《高中縣市對照.csv》
import csv
geo_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '高中縣市對照.csv')
geo = {}
with open(geo_path, encoding='utf-8-sig') as f:
    for r in csv.DictReader(f):
        geo[r['高中']] = [r['縣市'], r['地區'], r['判定方式'], r['候選縣市或說明'], r['學校代碼'], r['教育部名錄校名']]
missing = [s[0] for s in schools if s[0] not in geo]
assert not missing, f'縣市對照缺少：{missing}，請先跑 build/build_geo.py'
for s in schools:
    s.append(geo[s[0]])

data = {
    'built': datetime.date.today().isoformat(),
    'source': os.path.basename(src),
    'years': YEARS, 'channels': CHANNELS, 'colleges': COLLEGES,
    'depts': depts, 'schools': schools,
    'geoSource': '教育部統計處《一般高級中等學校名錄》110–115 學年（data.gov.tw 資料集 6089）',
}
out = os.path.join(outdir, 'data.js')
with open(out, 'w', encoding='utf-8') as f:
    f.write('window.THU_DATA = ')
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')
print(len(schools), 'schools,', len(depts), 'depts,', sum(sum(s[1]) for s in schools), 'students,', os.path.getsize(out), 'bytes')

"""把東海新生資料整理成網站用的 data.js。

資料可以是逐筆資料（目前用《111-115_整理後資料7.xlsx》）或各校工作表的 Excel，見 build/source.py。
用法：python3 build/build_data.py <Excel 檔路徑> <輸出資料夾>
先跑 build/build_geo.py 產生《高中縣市對照.csv》。
"""
import sys, os, json, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import source

src, outdir = sys.argv[1], sys.argv[2]
YEARS = ['111', '112', '113', '114', '115']
CHANNELS = ['個申', '考分', '繁星', '特選', '四技甄選', '四技技優', '四技特選']
COLLEGES = ['管理學院', '工學院', '社科院', '文學院', '農健學院', '理學院', '創意學院', '法律學院', '國際學院']

depts = []          # [學系, 學院索引]
dept_idx = {}
schools = []        # [校名, [5 年人數], {管道索引: [5 年]}, {學系索引: [5 年]}, [縣市, 地區, 判定方式, 說明, 學校代碼, 名錄校名或依據]]
for s in source.load(src):   # 讀取時已檢查學系與管道小計等於各學年總數
    ch, dp = {}, {}
    for college, dept, v in s['dp']:
        key = (college, dept)
        if key not in dept_idx:
            dept_idx[key] = len(depts)
            depts.append([dept, COLLEGES.index(college)])
        if sum(v): dp[dept_idx[key]] = v
    for c, v in s['ch'].items():
        if sum(v): ch[CHANNELS.index(c)] = v
    schools.append([s['name'], s['yearly'], ch, dp])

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

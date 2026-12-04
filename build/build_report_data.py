"""產生《東海新生來源高中》網頁報告（Data 類型 Artifact）用的三份資料：
schools.json（各校各學年人數）、channels.json（各校各管道人數）、depts.json（各校各學系人數）。
channels 與 depts 省略五年皆為 0 的列。

用法：python3 build/build_report_data.py <Excel 檔路徑> <輸出資料夾>
目前用逐筆資料《111-115_整理後資料7.xlsx》（14,929 筆）；各校工作表格式的 Excel 也可以，見 build/source.py。
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import source

src, outdir = sys.argv[1], sys.argv[2]
code = open(os.path.abspath(__file__), encoding='utf-8').read()
YRS = ['111學年', '112學年', '113學年', '114學年', '115學年']
schools, channels, depts = [], [], []
for s in source.load(src):   # 讀取時已檢查學系與管道小計等於各學年總數
    sch, yearly = s['name'], s['yearly']
    schools.append({'高中': sch, **dict(zip(YRS, yearly)), '五年合計': sum(yearly)})
    for college, dept, v in s['dp']:
        if sum(v): depts.append({'高中': sch, '學院': college, '學系': dept, **dict(zip(YRS, v)), '五年合計': sum(v)})
    for c, v in s['ch'].items():
        if sum(v): channels.append({'高中': sch, '管道': c, **dict(zip(YRS, v)), '五年合計': sum(v)})
meta = [{'label': 'build_report_data.py', 'value': code, 'type': 'code', 'lang': 'python'},
        {'label': 'Input', 'value': f'{os.path.basename(src)}（{len(schools)} 個來源，{sum(r["五年合計"] for r in schools):,} 名新生）'},
        {'label': 'Loader', 'value': open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'source.py'), encoding='utf-8').read(), 'type': 'code', 'lang': 'python'}]
for fname, rows in [('schools.json', schools), ('channels.json', channels), ('depts.json', depts)]:
    with open(os.path.join(outdir, fname), 'w', encoding='utf-8') as f:
        json.dump({'rows': rows, 'meta': meta}, f, ensure_ascii=False, separators=(',', ':'))
    print(fname, len(rows), sum(r['五年合計'] for r in rows))

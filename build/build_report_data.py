"""產生《東海新生來源高中》網頁報告（Data 類型 Artifact）用的三份資料：
schools.json（各校各學年人數）、channels.json（各校各管道人數）、depts.json（各校各學系人數）。
channels 與 depts 省略五年皆為 0 的列。

用法：python3 build/build_report_data.py <Excel 檔路徑> <輸出資料夾>
目前用《所有高中招生分析報告V2.xlsx》：同名學校已依縣市拆開，校名為「--」的一筆（111 學年 2 人）也有工作表，一併列入。
"""
import sys, os, json, openpyxl

src, outdir = sys.argv[1], sys.argv[2]
code = open(os.path.abspath(__file__), encoding='utf-8').read()
YRS = ['111學年', '112學年', '113學年', '114學年', '115學年']
wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
schools, channels, depts = [], [], []
for name in wb.sheetnames:
    if name in ('目錄索引', '所有高中總覽'):
        continue
    rows = [r for r in wb[name].iter_rows(values_only=True)]
    sch = rows[1][1]
    yearly = [int(rows[3 + k][1]) for k in range(5)]
    schools.append({'高中': sch, **dict(zip(YRS, yearly)), '五年合計': sum(yearly)})
    sec = None
    dsum, csum = [0] * 5, [0] * 5
    for r in rows:
        head = str(r[0]) if r[0] is not None else ''
        if head.startswith('一、'): sec = 'dept'; continue
        if head.startswith('二、'): sec = 'chan'; continue
        if head in ('學院', '管道', ''): continue
        if sec == 'dept':
            v = [int(x) for x in r[2:7]]
            dsum = [a + b for a, b in zip(dsum, v)]
            if sum(v): depts.append({'高中': sch, '學院': r[0], '學系': r[1], **dict(zip(YRS, v)), '五年合計': sum(v)})
        elif sec == 'chan' and head != '年度總計':
            v = [int(x) for x in r[1:6]]
            csum = [a + b for a, b in zip(csum, v)]
            if sum(v): channels.append({'高中': sch, '管道': r[0], **dict(zip(YRS, v)), '五年合計': sum(v)})
    # 檢查：學系與管道的小計都要等於各學年總數
    assert dsum == yearly and csum == yearly, (sch, yearly, dsum, csum)
meta = [{'label': 'build_report_data.py', 'value': code, 'type': 'code', 'lang': 'python'},
        {'label': 'Input', 'value': f'{os.path.basename(src)}（各校工作表，共 {len(schools)} 個）'}]
for fname, rows in [('schools.json', schools), ('channels.json', channels), ('depts.json', depts)]:
    with open(os.path.join(outdir, fname), 'w', encoding='utf-8') as f:
        json.dump({'rows': rows, 'meta': meta}, f, ensure_ascii=False, separators=(',', ':'))
    print(fname, len(rows), sum(r['五年合計'] for r in rows))

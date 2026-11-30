"""把《高中縣市對照.csv》轉成網頁報告（Data 類型 Artifact）用的 geo.json。

用法：python3 build/build_report_geo.py <輸出資料夾>   （先跑 build/build_geo.py）
"""
import sys, os, csv, json

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
code = open(os.path.abspath(__file__), encoding='utf-8').read()
with open(os.path.join(root, '高中縣市對照.csv'), encoding='utf-8-sig') as f:
    rows = [{'高中': r['高中'], '縣市': r['縣市'], '地區': r['地區'], '判定方式': r['判定方式']} for r in csv.DictReader(f)]
meta = [{'label': 'build_report_geo.py', 'value': code, 'type': 'code', 'lang': 'python'},
        {'label': 'Input', 'value': '高中縣市對照.csv（build/build_geo.py 依教育部《一般高級中等學校名錄》110–115 學年產生）'}]
with open(os.path.join(sys.argv[1], 'geo.json'), 'w', encoding='utf-8') as f:
    json.dump({'rows': rows, 'meta': meta}, f, ensure_ascii=False, separators=(',', ':'))
print('geo.json', len(rows), 'rows')

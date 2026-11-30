"""把 build/tw_counties.json（build/simplify_counties.py 產生的縣市界線）包成網站用的 twmap.js。

用法：python3 build/build_twmap.py   （在 tunghai-feeder-schools 資料夾執行）
"""
import os

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
geo = open(os.path.join(root, 'build', 'tw_counties.json'), encoding='utf-8').read().strip()
js = ('// 臺灣縣市界線：內政部國土測繪中心《直轄市、縣市界線（TWD97 經緯度）》1140318 版，\n'
      '// 依政府資料開放授權條款使用；簡化至約 400 公尺精度，略去面積小於約 4 平方公里的島嶼。\n'
      'window.TW_MAP = ' + geo + ';\n')
open(os.path.join(root, 'twmap.js'), 'w', encoding='utf-8').write(js)
print('twmap.js', len(js.encode()), 'bytes')

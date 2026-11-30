"""把 Artifact 用的 page.html 包成完整的 index.html，方便在本機開啟或放到網站主機。

用法：python3 build/make_local.py   （在 tunghai-feeder-schools 資料夾執行）
"""
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
page = open(os.path.join(root, 'page.html'), encoding='utf-8').read()
cut = page.index('</style>') + len('</style>')
head, body = page[:cut], page[cut:]
html = ('<!doctype html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        + head + '\n</head>\n<body>' + body + '</body>\n</html>\n')
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8').write(html)
print('index.html', len(html.encode()), 'bytes')

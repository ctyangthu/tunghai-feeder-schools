"""讀東海新生資料，供 build_data.py、build_geo.py、build_report_data.py 共用。

支援兩種格式：
1. 逐筆資料（目前用《111-115_整理後資料7.xlsx》）：一列一位新生，欄位有年度、管道、學系、學院、畢業高中_整理等。
2. 各校工作表（《所有高中招生分析報告V2.xlsx》等）：每校一個工作表，含各學年、各學系與各入學管道人數。

回傳 [{'name': 校名, 'yearly': [5 學年], 'ch': {管道: [5]}, 'dp': [(學院, 學系, [5]), ...]}]。
逐筆資料的學系依 DEPTS 的順序（和網站 dept-N 路由一致），校名沿用 V2 的寫法（ALIAS），
「健運學程」計入健運系、「國經學院」計入國際學院（原檔兩種寫法並存）。
"""
import openpyxl

YEARS = [111, 112, 113, 114, 115]
CHANNELS = ['個申', '考分', '繁星', '特選', '四技甄選', '四技技優', '四技特選']
DEPTS = [('文學院', '外文系'), ('文學院', '中文系'), ('文學院', '日文系'), ('文學院', '哲學系'), ('文學院', '歷史系'),
         ('理學院', '化學系'), ('理學院', '生科系'), ('理學院', '應物系'), ('理學院', '應數系'),
         ('工學院', '環工系'), ('工學院', '工工系'), ('工學院', '資工系'), ('工學院', '化材系'), ('工學院', '電機系'),
         ('管理學院', '會計系'), ('管理學院', '財金系'), ('管理學院', '統計系'), ('管理學院', '企管系'), ('管理學院', '國貿系'), ('管理學院', '資管系'),
         ('社科院', '經濟系'), ('社科院', '社工系'), ('社科院', '社會系'), ('社科院', '政治系'), ('社科院', '行政系'),
         ('農健學院', '餐旅系'), ('農健學院', '畜產系'), ('農健學院', '食科系'), ('農健學院', '健運系'),
         ('創意學院', '景觀系'), ('創意學院', '美術系'), ('創意學院', '音樂系'), ('創意學院', '工設系'), ('創意學院', '建築系'),
         ('法律學院', '法律系'), ('國際學院', '國經學程'), ('國際學院', '永續經營')]
DEPT_NAME = {'健運學程': '健運系'}
COLLEGE_NAME = {'國經學院': '國際學院'}
# 逐筆資料的「畢業高中_整理」→ 網站沿用的校名（V2 起把同名學校依縣市拆開時的寫法）
# 「新興高中」只有 1 筆（115 學年資工系、四技甄選），公私立欄為私立、住址桃園市；同校其他紀錄
# （畢業高中寫「私立新興高中」）都整理成「桃園市新興高中」，高雄市立新興高中是公立，所以併入桃園市新興高中。
ALIAS = {'臺中市立清水高中': '台中市清水高中', '臺中市立東山高中': '東山高中', '新興高中': '桃園市新興高中'}
MERGED_NOTE = '逐筆資料有 1 筆畢業高中只寫「新興高中」（私立、住址桃園市），併入桃園市新興高中。'


def is_records(wb):
    return wb.sheetnames == ['Sheet1'] and next(wb['Sheet1'].iter_rows(max_row=1, values_only=True))[0] == '年度'


def load_records(wb):
    rows = wb['Sheet1'].iter_rows(values_only=True)
    head = list(next(rows))
    col = {k: head.index(k) for k in ('年度', '管道', '學系', '學院', '畢業高中_整理')}
    dept_of = {d: c for c, d in DEPTS}
    out = {}
    for r in rows:
        if r[col['年度']] is None:
            continue
        k = YEARS.index(int(r[col['年度']]))
        name = ALIAS.get(r[col['畢業高中_整理']], r[col['畢業高中_整理']])
        ch = r[col['管道']]
        dept = DEPT_NAME.get(r[col['學系']], r[col['學系']])
        college = COLLEGE_NAME.get(r[col['學院']], r[col['學院']])
        assert ch in CHANNELS, ch
        assert dept_of.get(dept) == college, (dept, college)
        s = out.setdefault(name, {'name': name, 'yearly': [0] * 5, 'ch': {c: [0] * 5 for c in CHANNELS}, 'dpd': {d: [0] * 5 for d in DEPTS}})
        s['yearly'][k] += 1
        s['ch'][ch][k] += 1
        s['dpd'][(college, dept)][k] += 1
    schools = sorted(out.values(), key=lambda s: (-sum(s['yearly']), s['name']))
    for s in schools:
        s['dp'] = [(c, d, s['dpd'][(c, d)]) for c, d in DEPTS]
        del s['dpd']
    return schools


def load_sheets(wb):
    schools = []
    for name in wb.sheetnames:
        if name in ('目錄索引', '所有高中總覽'):
            continue
        rows = [r for r in wb[name].iter_rows(values_only=True)]
        s = {'name': rows[1][1], 'yearly': [int(rows[3 + k][1]) for k in range(5)], 'ch': {}, 'dp': []}
        sec = None
        for r in rows:
            head = str(r[0]) if r[0] is not None else ''
            if head.startswith('一、'): sec = 'dept'; continue
            if head.startswith('二、'): sec = 'chan'; continue
            if head in ('學院', '管道', ''): continue
            if sec == 'dept':
                s['dp'].append((r[0], r[1], [int(x) for x in r[2:7]]))
            elif sec == 'chan' and head != '年度總計':
                s['ch'][r[0]] = [int(x) for x in r[1:6]]
        schools.append(s)
    return schools


def load(path):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    schools = load_records(wb) if is_records(wb) else load_sheets(wb)
    # 檢查：學系與管道的小計都要等於各學年總數
    for s in schools:
        for k in range(5):
            assert sum(v[k] for _, _, v in s['dp']) == s['yearly'][k], (s['name'], 'dept', k)
            assert sum(v[k] for v in s['ch'].values()) == s['yearly'][k], (s['name'], 'chan', k)
    return schools

"""替每所來源學校標上縣市與地區，輸出《高中縣市對照.csv》。

用法：python3 build/build_geo.py <Excel 檔路徑>   （在 tunghai-feeder-schools 資料夾執行；逐筆資料或各校工作表皆可，見 build/source.py）

做法：
1. 讀教育部統計處《一般高級中等學校名錄》110–115 學年（build/moe/high*.csv，
   來源 https://data.gov.tw/dataset/6089），把正式校名縮成原檔的寫法後比對。
2. 校名開頭就寫了縣市的（V2 起把同名學校拆成「台中市清水高中」「新北市立清水高中」等），
   直接採用該縣市，並檢查名錄裡該縣市確實有這所學校。
3. 名錄比不到的，用下方 MANUAL 表人工對照（附依據）；INFER 表處理「另一所已單獨列出、其餘推定」的情形。
4. 名錄裡同名學校分在不同縣市、原檔又沒寫縣市的，標為「同名待確認」，列出候選縣市。
   如果知道實際是哪一所，把校名加進 OVERRIDE 表（附依據）後重跑即可。

地區採國家發展委員會的區域劃分：北部、中部、南部、東部、金馬。
"""
import csv, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import source

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGION = {
    '臺北市': '北部', '新北市': '北部', '基隆市': '北部', '桃園市': '北部', '新竹市': '北部', '新竹縣': '北部', '宜蘭縣': '北部',
    '苗栗縣': '中部', '臺中市': '中部', '彰化縣': '中部', '南投縣': '中部', '雲林縣': '中部',
    '嘉義市': '南部', '嘉義縣': '南部', '臺南市': '南部', '高雄市': '南部', '屏東縣': '南部', '澎湖縣': '南部',
    '花蓮縣': '東部', '臺東縣': '東部',
    '金門縣': '金馬', '連江縣': '金馬',
}
COUNTIES = list(REGION)

# 名錄比不到的學校：校名 → (縣市, 依據)
MANUAL = {
    '道明高中': ('高雄市', '名錄：天主教道明中學'),
    '東海大學附中': ('臺中市', '名錄：私立東大附中'),
    '中山大學附中': ('高雄市', '名錄：國立中山大學附屬國光高中'),
    '高雄高中': ('高雄市', '名錄：市立高雄中學'),
    '中科實驗高中': ('臺中市', '名錄：國立中科實驗高級中學'),
    '和美實驗學校': ('彰化縣', '國立和美實驗學校位於彰化縣和美鎮'),
    '高雄師大附中': ('高雄市', '名錄：國立高師大附中'),
    '華興高中': ('臺北市', '名錄：私立華興中學'),
    '崇光中學': ('新北市', '名錄：新北市崇光高中'),
    '中正預校': ('高雄市', '中正國防幹部預備學校位於高雄市鳳山區'),
    '再興高中': ('臺北市', '名錄：私立再興中學'),
    '第一女中': ('臺北市', '名錄：市立北一女中'),
    '延平高中': ('臺北市', '名錄：私立延平中學'),
    '建國高中': ('臺北市', '名錄：市立建國中學'),
    '方濟高中': ('臺北市', '名錄：私立方濟中學'),
    '普門高中': ('高雄市', '名錄：財團法人普門中學'),
    '古坑華德福實驗高中': ('雲林縣', '名錄：縣立古坑華德福實驗高級中學'),
    '慈心華德福實驗高中': ('宜蘭縣', '名錄：縣立慈心華德福實中'),
    '華德福大地實驗教育學校': ('臺中市', '名錄：華德福大地實驗學校（臺中市烏日區）'),
    '光禾華德福實驗教育學校': ('高雄市', '名錄：光禾華德福實驗學校'),
    '南華高中職業進修學校': ('臺北市', '名錄：私立南華高中進修學校'),
    '志仁高中職業進修學校': ('臺北市', '名錄：私立志仁中學進修學校'),
    '強恕高中': ('臺北市', '名錄：私立強恕中學'),
    '開南中學': ('臺北市', '名錄：臺北市開南高中'),
    '海大附中': ('基隆市', '名錄：國立海洋大學附屬基隆海事'),
    '陽明交大附屬竹北高中': ('新竹縣', '名錄：國立陽明交大附中'),
    '科學工業園區實驗高中': ('新竹市', '名錄：國立竹科實驗高級中等學校'),
    '神岡工業高中': ('臺中市', '名錄：市立神岡高工'),
    '秀水高工進修學校': ('彰化縣', '名錄：國立秀水高工'),
    '臺中高農': ('臺中市', '名錄：國立興大附農（舊名臺中高農）'),
    '高餐大附屬餐旅高中': ('高雄市', '名錄：國立高餐大附屬餐旅中學'),
    '臺南應用科技大學': ('臺南市', '大學（五專部），位於臺南市'),
    '臺南藝術大學': ('臺南市', '大學（附設高中部或五專），位於臺南市'),
}
# 同名但已知是哪一所時，在這裡指定：校名 → (縣市, 依據)
OVERRIDE = {}
# 同名學校中另一所已在原檔單獨列出時，其餘人數推定為剩下那一所：校名 → (縣市, 已單獨列出的工作表, 依據)
INFER = {
    '東山高中': ('臺中市', '臺北市私立東山高中', '原檔已另列臺北市私立東山高中，其餘應為臺中市私立東山高中'),
}
OVERSEAS = {'大陸臺商子弟學校', '東莞臺商子弟學校', '華東臺商子女學校', '上海臺商子女學校', '越南胡志明市臺灣學校', '海外臺灣學校'}
OTHER = {'非學校型態實驗教育', '五年制專科學校', '其他', '國外學校', '外國高中', '七年一貫制學校', '大陸及港澳地區學校', '學力鑑定考試及格', '進修學校(補校)或夜間部', '--'}
# 名稱太籠統、或多校區，無法判定
UNKNOWN = {
    '華德福實驗教育學校': '名稱籠統，臺中、高雄、桃園、宜蘭、雲林都有華德福學校',
    '華德福實驗高中': '名稱籠統，臺中、高雄、桃園、宜蘭、雲林都有華德福學校',
    '康寧大學': '大學有臺北與臺南校區',
}


def norm(t):
    t = t.replace('台', '臺').replace(' ', '').replace('　', '')
    t = re.sub('^(' + '|'.join(c[:-1] for c in COUNTIES) + ')[市縣]立', '', t)
    t = re.sub('^(' + '|'.join(COUNTIES) + ')', '', t)
    t = re.sub(r'^(國立|私立|市立|縣立|財團法人|天主教|基督教)+', '', t)
    t = re.sub(r'第([一二三四五六七八九十])(高級中等學校|高級中學|高中)', r'\1中', t)
    t = re.sub(r'女子高級中學|女子高中|女高', '女中', t)
    t = re.sub(r'附屬高級中學|附屬高中|附屬中學', '附中', t)
    t = t.replace('實驗高級中學', '實中')
    for a, b in [('家事商業職業學校', '家商'), ('工業職業學校', '高工'), ('商業職業學校', '高商'), ('農工職業學校', '農工'),
                 ('工商職業學校', '工商'), ('農業職業學校', '高農'), ('海事水產職業學校', '海事'), ('藝術職業學校', '藝校')]:
        t = re.sub('(高級)?' + a, b, t)
    return re.sub(r'高級中等學校|高級中學', '高中', t)


def load_directory():
    idx = {}
    for fn in sorted(os.listdir(os.path.join(ROOT, 'build', 'moe'))):
        with open(os.path.join(ROOT, 'build', 'moe', fn), encoding='utf-8-sig') as f:
            for r in csv.DictReader(f):
                if not r.get('學校名稱') or not r.get('縣市名稱'):
                    continue
                name = r['學校名稱'].strip()
                county = re.sub(r'^\[\d+\]', '', r['縣市名稱']).strip().replace('台', '臺')
                lst = idx.setdefault(norm(name), {}).setdefault(county, [])
                code = r['代碼'].strip().zfill(6)
                if all(c != code for _, c in lst):
                    lst.append((name, code))
    return idx


def pick(lst, src):
    """同縣市有兩所同名學校（例如臺北市立大同高中與私立大同高中）時，依原檔校名的公私立挑選。"""
    if len(lst) > 1:
        private = '私立' in src
        same = [x for x in lst if (('私立' in x[0] or '財團法人' in x[0]) == private)]
        if same:
            return same[0]
    return lst[0]


def main(xlsx):
    idx = load_directory()
    schools = source.load(xlsx)
    names = {s['name'] for s in schools}
    prefix = re.compile('^(' + '|'.join(COUNTIES) + ')')
    rows = []
    for s in schools:
        name = s['name']
        total = sum(s['yearly'])
        county = region = official = code = cands = ''
        m = prefix.match(name.replace('台', '臺'))
        if name in OVERRIDE:
            county, how, cands = OVERRIDE[name][0], '人工指定', OVERRIDE[name][1]
            hit = idx.get(norm(name), {})
            if county in hit:
                official, code = pick(hit[county], name)
        elif m:
            county, how = m.group(1), '校名含縣市'
            hit = idx.get(norm(name), {})
            if county not in hit:
                raise SystemExit(f'名錄裡 {county} 沒有這所學校，請檢查：{name}')
            official, code = pick(hit[county], name)
        elif name in INFER and INFER[name][1] in names:
            county, how, official = INFER[name][0], '推定', INFER[name][2]
            hit = idx.get(norm(name), {})
            if county in hit:
                code = pick(hit[county], name)[1]
        elif name in OVERSEAS:
            region, how = '境外臺校', '境外臺校'
        elif name in OTHER:
            region, how = '其他類別', '非學校類別'
        elif name in UNKNOWN:
            region, how, cands = '無法判定', '無法判定', UNKNOWN[name]
        elif name in MANUAL:
            county, how = MANUAL[name][0], '人工比對'
            official = MANUAL[name][1]
        else:
            hit = idx.get(norm(name))
            if not hit:
                raise SystemExit(f'名錄比不到，請加進 MANUAL：{name}')
            if len(hit) == 1:
                county = next(iter(hit))
                official, code = pick(hit[county], name)
                how = '名錄比對'
            else:
                how = '同名待確認'
                cs = sorted(hit, key=COUNTIES.index)
                cands = '、'.join(cs)
                regs = {REGION[c] for c in cs}
                region = regs.pop() if len(regs) == 1 else '待確認'
                official = '；'.join(f'{x[0]}（{c}）' for c in cs for x in hit[c])
        if county:
            region = REGION[county]
        rows.append({'高中': name, '五年合計': total, '縣市': county or ('待確認' if how == '同名待確認' else ''),
                     '地區': region, '判定方式': how, '教育部名錄校名': official, '學校代碼': code, '候選縣市或說明': cands})
    rows.sort(key=lambda r: -r['五年合計'])
    out = os.path.join(ROOT, '高中縣市對照.csv')
    with open(out, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    from collections import Counter
    print(len(rows), 'schools →', out)
    print(Counter(r['判定方式'] for r in rows))
    print({k: sum(r['五年合計'] for r in rows if r['判定方式'] == k) for k in Counter(r['判定方式'] for r in rows)})


if __name__ == '__main__':
    main(sys.argv[1])

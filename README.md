# 東海生源高中查詢

東海大學 111–115 學年新生的來源高中：各校人數、入學管道、進入的學院與學系、縣市與地區分布。

網站：https://ctyangthu.github.io/tunghai-feeder-schools/

## 檔案

- `index.html`、`app.js`、`data.js`、`twmap.js`：網站本身（純靜態，d3 由 cdnjs 載入）。
- `page.html`：同一個網站的 Artifact 版原始檔；`build/make_local.py` 由它產生 `index.html`。
- `build/source.py`：讀新生資料，支援逐筆資料（《111-115_整理後資料7.xlsx》）與各校工作表的 Excel。
- `build/build_data.py <xlsx> <資料夾>`：重建 `data.js`。
- `build/build_geo.py <xlsx>`：用 `build/moe/` 的教育部《一般高級中等學校名錄》判定各校縣市，輸出 `高中縣市對照.csv`。
- `build/build_twmap.py`：把 `build/tw_counties.json` 包成 `twmap.js`。

## 更新

```bash
python3 build/build_geo.py 111-115_整理後資料7.xlsx
python3 build/build_data.py 111-115_整理後資料7.xlsx .
python3 -I build/build_grads.py base2.csv   # 教育部《高級中等學校科別資料》
python3 build/make_local.py
```

## 資料來源

- 新生人數：東海大學《111-115_整理後資料7.xlsx》逐筆新生資料（14,929 人）。
- 學校縣市：教育部《一般高級中等學校名錄》110–115 學年（政府資料開放平臺）。
- 縣市界線：內政部國土測繪中心《直轄市、縣市界線（TWD97 經緯度）》1140318 版，依政府資料開放授權條款使用。

(() => {
  'use strict';
  const app = document.getElementById('app');
  const D = window.THU_DATA;
  if (!D || !window.d3) {
    app.replaceChildren(Object.assign(document.createElement('p'), { className: 'meta', textContent: '資料或圖表程式沒有載入。請確認網路連線後重新整理頁面。' }));
    return;
  }

  // ───────── 常數與格式 ─────────
  const Y = D.years;                                   // ['111', …, '115']
  const YL = Y.map((y) => y + ' 學年');
  // 管道用正式招生管道名稱；原檔的簡稱（個申、考分、繁星、特選、四技甄選／技優／特選）在這裡對照
  const GROUPS = ['申請入學', '分發入學', '繁星推薦', '特殊選才', '四技二專'];
  const RAW_GROUP = { 個申: '申請入學', 考分: '分發入學', 繁星: '繁星推薦', 特選: '特殊選才' };
  const GROUP_OF = D.channels.map((c) => (c.startsWith('四技') ? '四技二專' : RAW_GROUP[c] || c));
  const GROUP_COLOR = { 申請入學: 'var(--s-green)', 分發入學: 'var(--s-amber)', 繁星推薦: 'var(--s-blue)', 特殊選才: 'var(--s-rose)', 四技二專: 'var(--s-gray)' };
  const CH_STACK = ['繁星推薦', '申請入學', '分發入學', '特殊選才', '四技二專'];   // 堆疊由下往上；相鄰兩色已用色盲模擬檢查
  const GROUP_NOTE = { 申請入學: '個人申請（原檔「個申」）', 分發入學: '考試入學，依分科測驗成績登記分發（原檔「考分」）', 繁星推薦: '高中推薦（原檔「繁星」）', 特殊選才: '原檔「特選」', 四技二專: '甄選入學、技優入學、特殊選才（原檔「四技甄選」「四技技優」「四技特選」）' };
  // 人數定義（依招生單位意見）：原檔沒有區分量內與外加名額
  const COUNT_DEF = '人數是各學年經各入學管道實際入學的新生，包含外加名額；原檔沒有區分量內與外加名額。近年本校量內名額皆已招滿，各學年人數的增減可能來自外加名額或各管道名額分配的調整，不宜直接解讀為招生缺額。';
  // 115 學年四技二專：早期版本的原檔（V2）三個管道都是 0，逐筆資料已補上
  const TECH_115_NOTE = '115 學年四技二專在早期版本的原檔都是 0，逐筆資料已補上（甄選 13、技優 2、特選 3 人）。';
  const COL = D.colleges;
  const COL_SHORT = { 管理學院: '管理', 工學院: '工', 社科院: '社科', 文學院: '文', 農健學院: '農健', 理學院: '理', 創意學院: '創意', 法律學院: '法律', 國際學院: '國際' };
  // 縣市與地區（國家發展委員會區域劃分）
  const COUNTY_REGION = {
    臺北市: '北部', 新北市: '北部', 基隆市: '北部', 桃園市: '北部', 新竹市: '北部', 新竹縣: '北部', 宜蘭縣: '北部',
    苗栗縣: '中部', 臺中市: '中部', 彰化縣: '中部', 南投縣: '中部', 雲林縣: '中部',
    嘉義市: '南部', 嘉義縣: '南部', 臺南市: '南部', 高雄市: '南部', 屏東縣: '南部', 澎湖縣: '南部',
    花蓮縣: '東部', 臺東縣: '東部', 金門縣: '金馬', 連江縣: '金馬',
  };
  const COUNTY_ORDER = Object.keys(COUNTY_REGION);
  const REGIONS = ['北部', '中部', '南部', '東部', '金馬'];
  const REGION_EXTRA = ['待確認', '境外臺校', '其他類別', '無法判定'];
  const REGION_COLOR = { 北部: 'var(--s-blue)', 中部: 'var(--s-green)', 南部: 'var(--s-amber)', 東部: 'var(--s-rose)', 金馬: 'var(--s-gray)' };
  const OTHER_COLOR = 'color-mix(in srgb, var(--muted) 40%, var(--surface))';   // 境外臺校、非學校類別與無法判定
  // 臺灣地圖：縣市名稱標在境內的位置（經度, 緯度）；太小的縣市拉線把標籤放到海上（縣市位置, 標籤位置）
  const ISLES = ['連江縣', '金門縣'];
  const MAP_LABEL = {
    新北市: [121.66, 24.93], 桃園市: [121.22, 24.88], 新竹縣: [121.27, 24.63], 宜蘭縣: [121.62, 24.58], 苗栗縣: [120.93, 24.47],
    臺中市: [120.92, 24.2], 彰化縣: [120.47, 23.98], 南投縣: [120.98, 23.84], 雲林縣: [120.38, 23.7], 嘉義縣: [120.62, 23.43],
    臺南市: [120.3, 23.13], 高雄市: [120.62, 23.02], 屏東縣: [120.64, 22.5], 花蓮縣: [121.38, 23.7], 臺東縣: [121.02, 22.82],
    澎湖縣: [119.58, 23.9],
  };
  const MAP_CALLOUT = {
    臺北市: [[121.56, 25.06], [121.3, 25.42]], 基隆市: [[121.73, 25.12], [121.98, 25.44]],
    新竹市: [[120.95, 24.8], [120.55, 24.95]], 嘉義市: [[120.45, 23.48], [120.02, 23.28]],
  };
  const shortCounty = (c) => (/^(新竹|嘉義)/.test(c) ? c : c.replace(/[市縣]$/, ''));
  const LEAD_MIN = 50;      // 管道比例排行的門檻（五年合計人數）
  const HEAT_N = 25;        // 學院比例表列出的學校數
  const SPIKE_MIN = 8;      // 單一學年特別多：當年至少幾人
  const SPIKE_RATIO = 3;    // 單一學年特別多：是其他學年平均的幾倍
  const STREAK_MIN = 30;    // 連續增減清單的門檻

  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const int = (n) => Math.round(n).toLocaleString('en-US');
  const f1 = (n) => n.toFixed(1);
  const sgn = (n, d = 2) => (n > 0.00001 ? '+' : n < -0.00001 ? '−' : '±') + Math.abs(n).toFixed(d);
  const sgnInt = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + int(Math.abs(n));
  const tone = (n, eps = 0) => (n > eps ? 'up' : n < -eps ? 'down' : null);
  const moved = (a, b, up = '增加到', down = '降到') => (b > a ? up : b < a ? down : '維持在');

  // ───────── 資料整理 ─────────
  const depts = D.depts.map(([name, ci], i) => ({ i, name, ci, college: COL[ci], y: [0, 0, 0, 0, 0], feeders: [] }));
  const schools = D.schools.map(([name, y, ch, dp, geo], i) => {
    const [county, region, how, note, code, basis] = geo || ['', '無法判定', '無法判定', '', '', ''];
    const s = { i, name, y, total: sum(y), ch: {}, dp: [], county, region, how, note, code, basis };
    for (const g of GROUPS) s.ch[g] = [0, 0, 0, 0, 0];
    for (const [k, v] of Object.entries(ch)) v.forEach((n, j) => { s.ch[GROUP_OF[+k]][j] += n; });
    for (const [k, v] of Object.entries(dp)) {
      const d = depts[+k];
      const row = { s, d, y: v, total: sum(v) };
      s.dp.push(row);
      d.feeders.push(row);
      v.forEach((n, j) => { d.y[j] += n; });
    }
    return s;
  });
  const yearTot = Y.map((_, k) => sum(schools.map((s) => s.y[k])));
  const grand = sum(yearTot);
  const byTotal = schools.slice().sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'zh-Hant'));
  byTotal.forEach((s, i) => { s.order = i; s.rank = i > 0 && byTotal[i - 1].total === s.total ? byTotal[i - 1].rank : i + 1; });
  for (const s of schools) {
    s.dp.sort((a, b) => b.total - a.total || a.d.i - b.d.i);
    s.share = s.y.map((n, k) => n / yearTot[k] * 100);
    s.early = (s.share[0] + s.share[1]) / 2;
    s.late = (s.share[3] + s.share[4]) / 2;
    s.dsh = s.late - s.early;
    s.earlyN = (s.y[0] + s.y[1]) / 2;
    s.lateN = (s.y[3] + s.y[4]) / 2;
    s.chTot = {};
    s.pct = {};
    for (const g of GROUPS) { s.chTot[g] = sum(s.ch[g]); s.pct[g] = s.total ? s.chTot[g] / s.total * 100 : 0; }
    s.col = COL.map((c) => sum(s.dp.filter((x) => x.d.college === c).map((x) => x.total)));
    s.years = s.y.filter((n) => n > 0).length;
  }
  for (const d of depts) {
    d.total = sum(d.y);
    // 同數時依 115、114 學年人數再依校名，和 Data 報告的「各系來源」一致
    d.feeders.sort((a, b) => b.total - a.total || b.y[4] - a.y[4] || b.y[3] - a.y[3] || a.s.name.localeCompare(b.s.name, 'zh-Hant'));
    d.top10 = d.total ? sum(d.feeders.slice(0, 10).map((f) => f.total)) / d.total * 100 : 0;
  }
  const deptsBySize = depts.slice().sort((a, b) => b.total - a.total);
  const chYear = {};
  const chTotal = {};
  for (const g of GROUPS) { chYear[g] = Y.map((_, k) => sum(schools.map((s) => s.ch[g][k]))); chTotal[g] = sum(chYear[g]); }
  const colTot = COL.map((_, ci) => sum(schools.map((s) => s.col[ci])));
  const colYear = COL.map((c) => Y.map((_, k) => sum(depts.filter((d) => d.college === c).map((d) => d.y[k]))));
  const topShare = (n, key = (s) => s.total) => { const v = schools.map(key).sort((a, b) => b - a); return sum(v.slice(0, n)) / sum(v) * 100; };
  const allFive = schools.filter((s) => s.years === 5);
  const spikes = [];
  for (const s of schools) for (const x of s.dp) {
    let bi = 0;
    x.y.forEach((n, k) => { if (n > x.y[bi]) bi = k; });
    const avg = sum(x.y.filter((_, k) => k !== bi)) / 4;
    if (x.y[bi] >= SPIKE_MIN && x.y[bi] >= SPIKE_RATIO * avg) spikes.push({ s, d: x.d, k: bi, n: x.y[bi], avg });
  }
  spikes.sort((a, b) => b.n - a.n);
  // 縣市與地區彙總
  const groupOf = (list) => {
    const y = Y.map((_, k) => sum(list.map((s) => s.y[k])));
    const share = y.map((n, k) => n / yearTot[k] * 100);
    return { list, y, total: sum(y), share, dsh: (share[3] + share[4]) / 2 - (share[0] + share[1]) / 2 };
  };
  const counties = COUNTY_ORDER.map((name, ci) => ({ ci, name, region: COUNTY_REGION[name], ...groupOf(byTotal.filter((s) => s.county === name)) }));
  const countyByName = Object.fromEntries(counties.map((c) => [c.name, c]));
  counties.slice().sort((a, b) => b.total - a.total).forEach((c, i) => { c.rank = i + 1; });
  const regionRows = [...REGIONS, ...REGION_EXTRA].map((name) => ({ name, ...groupOf(byTotal.filter((s) => s.region === name)) })).filter((r) => r.list.length);
  const regionByName = Object.fromEntries(regionRows.map((r) => [r.name, r]));
  const pending = byTotal.filter((s) => s.how === '同名待確認');
  const pendingTotal = sum(pending.map((s) => s.total));
  // 教育部名錄學校代碼相同的不同校名＝同一所學校改名，原檔分成兩筆；依學生集中的學年排出舊名→新名
  const yearCenter = (s) => sum(s.y.map((n, k) => n * k)) / (s.total || 1);
  const renames = Object.values(schools.reduce((m, s) => { if (s.code) (m[s.code] = m[s.code] || []).push(s); return m; }, {}))
    .filter((g) => g.length > 1).map((g) => g.slice().sort((a, b) => yearCenter(a) - yearCenter(b)));
  const renameText = renames.map((g) => g.map((s) => s.name).join('→')).join('、');
  const knownCountyTotal = sum(counties.map((c) => c.total));
  const countyLabel = (s) => (countyByName[s.county] ? s.county : s.how === '同名待確認' ? '待確認' : '—');
  const countyCell = (s) => (countyByName[s.county]
    ? h('td', null, h('a', { class: 'link', href: '#county-' + countyByName[s.county].ci }, s.county))
    : h('td', { class: 'muted', title: s.note || null }, countyLabel(s)));
  const geoTag = (s) => h('span', { class: 'geo' }, countyByName[s.county] ? shortCounty(s.county) : s.how === '同名待確認' ? '縣市待確認' : s.region);
  const withGeo = (s) => h('td', null, schoolLink(s), geoTag(s));
  // 搜尋用的校名正規化：台→臺、去空白、全形轉半形，並把正式校名縮成資料裡的寫法
  const norm = (t) => String(t).normalize('NFKC').replace(/台/g, '臺').replace(/\s+/g, '')
    .replace(/國立|市立|縣立|私立/g, '')
    .replace(/第([一二三四五六七八九十])(高級中等學校|高級中學|高中)/g, '$1中')
    .replace(/女子高級中學|女子高中|女高/g, '女中')
    .replace(/附屬高級中學|附屬高中|附屬中學/g, '附中')
    .replace(/實驗高級中學/g, '實中')
    .replace(/(高級)?家事商業職業學校/g, '家商')
    .replace(/(高級)?工業職業學校/g, '高工')
    .replace(/(高級)?商業職業學校/g, '高商')
    .replace(/(高級)?農工職業學校/g, '農工')
    .replace(/(高級)?工商職業學校/g, '工商')
    .replace(/高級中等學校|高級中學/g, '高中');
  const isSubseq = (a, b) => { let i = 0; for (const ch of b) if (ch === a[i]) i++; return i === a.length; };
  for (const s of schools) s.key = norm(s.name);
  // 先找包含查詢字的校名；查詢比校名長時（例如輸入完整校名），也接受校名被包含在查詢裡；都沒有才找字序相同的相近校名
  function searchSchools(q) {
    const k = norm(q);
    if (!k) return { list: schools, near: false };
    const hit = schools.filter((s) => s.key.includes(k) || (k.length >= 4 && s.key.length >= 3 && k.includes(s.key)));
    if (hit.length) return { list: hit, near: false };
    // 相近：查詢字依序出現在校名裡（東海附中→東海大學附中），或簡稱依序出現在查詢的正式校名裡（彰化師範大學附屬高工→彰師附工）
    return { list: schools.filter((s) => isSubseq(k, s.key) || (s.key.length >= 3 && k.length > s.key.length && isSubseq(s.key, k))), near: true };
  }
  const movers = (min) => {
    const pool = schools.filter((s) => s.total >= min);
    return {
      pool,
      up: pool.filter((s) => s.dsh > 0).sort((a, b) => b.dsh - a.dsh),
      down: pool.filter((s) => s.dsh < 0).sort((a, b) => a.dsh - b.dsh),
    };
  };

  // ───────── DOM 小工具 ─────────
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.append(c instanceof Node ? c : String(c)); }
    return el;
  }
  const schoolLink = (s) => h('a', { class: 'link', href: '#school-' + s.i }, s.name);
  const deptLink = (d) => h('a', { class: 'link', href: '#dept-' + d.i }, d.name);
  const td = (v, cls) => h('td', { class: cls }, v);
  const th = (v, cls) => h('th', { class: cls, scope: 'col' }, v);
  const table = (heads, rows, cls) => h('div', { class: 'tw' }, h('table', { class: cls }, h('thead', null, h('tr', null, heads)), h('tbody', null, rows)));
  const sec = (title, intro, ...body) => h('section', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', null, title), intro ? h('p', { class: 'text' }, intro) : null), body);
  const sub = (title, ...body) => h('div', { class: 'stack' }, h('h3', null, title), body);
  const kpi = (label, value, unit, subline, visual) => h('div', { class: 'kpi' }, h('span', { class: 'kpi-label' }, label), h('span', { class: 'kpi-value' }, value, unit ? h('small', null, unit) : null), subline ? h('span', { class: 'kpi-sub' }, subline) : null, visual || null);
  const signed = (n, d = 2, eps = 0.05) => h('span', { class: tone(n, eps) }, sgn(n, d));
  function barCell(text, frac, color, markFrac) {
    const tr = h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${Math.max(0, Math.min(1, frac)) * 100}%;background:${color}` }));
    if (markFrac != null) tr.append(h('div', { class: 'mark', style: `left:${Math.max(0, Math.min(1, markFrac)) * 100}%` }));
    return h('td', { class: 'num' }, h('div', { class: 'barcell' }, tr, h('span', null, text)));
  }
  function spark(vals, color = 'var(--accent)') {
    const w = 96, ht = 28, mx = Math.max(...vals, 1);
    const xs = d3.scaleLinear().domain([0, vals.length - 1]).range([3, w - 4]);
    const ys = d3.scaleLinear().domain([0, mx]).range([ht - 3, 3]);
    const svg = d3.create('svg').attr('class', 'spark').attr('width', w).attr('height', ht).attr('viewBox', `0 0 ${w} ${ht}`)
      .attr('role', 'img').attr('aria-label', '111–115 學年人數：' + vals.join('、'));
    svg.append('path').attr('d', d3.area().x((_, i) => xs(i)).y0(ht - 3).y1((v) => ys(v))(vals)).style('fill', color).style('opacity', 0.12);
    svg.append('path').attr('d', d3.line().x((_, i) => xs(i)).y((v) => ys(v))(vals)).style('fill', 'none').style('stroke', color).style('stroke-width', 2).style('stroke-linejoin', 'round');
    svg.append('circle').attr('cx', xs(vals.length - 1)).attr('cy', ys(vals[vals.length - 1])).attr('r', 3).style('fill', color);
    return svg.node();
  }

  // 圖表要等元素放進頁面後才量得到寬度
  let mountQ = [];
  const chart = (draw, cls) => {
    const el = h('div', { class: 'chart' + (cls ? ' ' + cls : '') });
    el._redraw = () => { el.replaceChildren(); draw(el); };
    mountQ.push(el._redraw);
    return el;
  };
  function tip(host) {
    const t = h('div', { class: 'tip', role: 'status' });
    t.hidden = true;
    host.append(t);
    return {
      show(lines, x, y) {
        t.replaceChildren(...lines.map((s, i) => h('div', { class: i ? null : 'tip-h' }, s)));
        t.hidden = false;
        const hw = host.clientWidth, tw = t.offsetWidth, tht = t.offsetHeight;
        let l = x + 14; if (l + tw > hw) l = x - tw - 14; if (l < 0) l = Math.max(0, hw - tw);
        let tp = y - tht - 10; if (tp < 0) tp = y + 16;
        t.style.left = l + 'px'; t.style.top = tp + 'px';
      },
      hide() { t.hidden = true; },
    };
  }
  const measure = (svg, text, cls) => { const n = svg.append('text').attr('class', cls || null).text(text); const w = n.node().getComputedTextLength(); n.remove(); return w; };
  const makeSvg = (el, W, H, aria) => d3.select(el).append('svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', aria);

  // 折線圖：每個學年一點，末端標名稱與 115 學年數值
  function lineChart(el, series, { height = 260, aria = '', fmt = int } = {}) {
    const W = Math.max(280, el.clientWidth), H = height;
    const svg = makeSvg(el, W, H, aria);
    const y0 = d3.scaleLinear().domain([0, d3.max(series, (s) => d3.max(s.values)) || 1]).nice();
    const ticks = y0.ticks(5);
    const tickW = d3.max(ticks, (t) => measure(svg, fmt(t))) || 24;
    const ends = series.map((s) => `${s.name} ${fmt(s.values[s.values.length - 1])}`);
    const endW = d3.max(ends, (t) => measure(svg, t, 'strong')) || 40;
    const m = { t: 12, r: endW + 18, b: 30, l: tickW + 10 };
    const y = y0.range([H - m.b, m.t]);
    const x = d3.scalePoint().domain(Y).range([m.l + 14, W - m.r]);
    for (const t of ticks) {
      svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', W - m.r + 6).attr('y1', y(t)).attr('y2', y(t));
      svg.append('text').attr('x', m.l - 6).attr('y', y(t)).attr('dy', '0.32em').attr('text-anchor', 'end').text(fmt(t));
    }
    const wide = W > 480;
    Y.forEach((yy, k) => svg.append('text').attr('x', x(yy)).attr('y', H - 8).attr('text-anchor', 'middle').text(wide ? YL[k] : yy));
    for (const s of series) {
      const pts = s.values.map((v, k) => [x(Y[k]), y(v)]);
      svg.append('path').attr('d', d3.line()(pts)).style('fill', 'none').style('stroke', s.color).style('stroke-width', 2.2);
      for (const p of pts) svg.append('circle').attr('cx', p[0]).attr('cy', p[1]).attr('r', 4).style('fill', s.color).style('stroke', 'var(--surface)').style('stroke-width', 2);
    }
    const lab = series.map((s, i) => ({ text: ends[i], color: s.color, y: y(s.values[s.values.length - 1]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < 18) lab[i].y = lab[i - 1].y + 18;
    const over = lab.length ? lab[lab.length - 1].y - (H - m.b) : 0;
    if (over > 0) lab.forEach((l) => { l.y -= over; });
    for (const l of lab) svg.append('text').attr('class', 'strong').attr('x', W - m.r + 12).attr('y', l.y).attr('dy', '0.32em').text(l.text);
    const guide = svg.append('line').attr('class', 'ref').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
    const tp = tip(el);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r + 12).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev, svg.node());
        let k = 0;
        Y.forEach((yy, j) => { if (Math.abs(x(yy) - px) < Math.abs(x(Y[k]) - px)) k = j; });
        guide.attr('x1', x(Y[k])).attr('x2', x(Y[k])).style('display', null);
        const [hx, hy] = d3.pointer(ev, el);
        tp.show([YL[k], ...series.map((s) => `${s.name}：${fmt(s.values[k])}`)], hx, hy);
      })
      .on('pointerleave', () => { guide.style('display', 'none'); tp.hide(); });
  }

  // 直條圖：五個學年，柱上標人數，柱下可加一行說明
  function columnChart(el, values, { sublabels, aria = '', color = 'var(--accent)', height = 220 } = {}) {
    const W = Math.max(260, el.clientWidth), H = height;
    const svg = makeSvg(el, W, H, aria);
    const m = { t: 28, r: 8, b: sublabels ? 54 : 32, l: 8 };
    const x = d3.scalePoint().domain(Y).range([m.l, W - m.r]).padding(0.5);
    const bw = Math.min(64, (W - m.l - m.r) / Y.length * 0.56);
    const y = d3.scaleLinear().domain([0, Math.max(...values, 1)]).range([H - m.b, m.t]);
    svg.append('line').attr('class', 'base').attr('x1', m.l).attr('x2', W - m.r).attr('y1', H - m.b).attr('y2', H - m.b);
    const wide = W > 420;
    values.forEach((v, k) => {
      const cx = x(Y[k]);
      svg.append('rect').attr('x', cx - bw / 2).attr('width', bw).attr('y', y(v)).attr('height', Math.max(0, H - m.b - y(v))).attr('rx', 2).style('fill', color).style('opacity', k === values.length - 1 ? 1 : 0.72);
      svg.append('text').attr('class', 'strong').attr('x', cx).attr('y', y(v) - 6).attr('text-anchor', 'middle').text(int(v));
      svg.append('text').attr('x', cx).attr('y', H - m.b + 19).attr('text-anchor', 'middle').text(wide ? YL[k] : Y[k]);
      if (sublabels) svg.append('text').attr('x', cx).attr('y', H - m.b + 39).attr('text-anchor', 'middle').text(sublabels[k]);
    });
  }

  // 累計占比曲線
  function paretoChart(el) {
    const rows = byTotal;
    let c = 0;
    const cum = rows.map((s) => (c += s.total) / grand * 100);
    const W = Math.max(280, el.clientWidth), H = 250;
    const svg = makeSvg(el, W, H, '來源學校依五年人數排序後的累計占比曲線');
    const m = { t: 10, r: 14, b: 40, l: measure(svg, '100%') + 10 };
    const x = d3.scaleLinear().domain([1, rows.length]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, 100]).range([H - m.b, m.t]);
    for (const t of [0, 25, 50, 75, 100]) {
      svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t));
      svg.append('text').attr('x', m.l - 6).attr('y', y(t)).attr('dy', '0.32em').attr('text-anchor', 'end').text(t + '%');
    }
    for (const t of [1, 100, 200, 300, 400].filter((v) => v <= rows.length)) svg.append('text').attr('x', x(t)).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text(t);
    svg.append('text').attr('x', W - m.r).attr('y', H - 2).attr('text-anchor', 'end').text('學校名次（依五年人數）');
    const pts = cum.map((v, i) => [x(i + 1), y(v)]);
    svg.append('path').attr('d', d3.area().x((p) => p[0]).y0(y(0)).y1((p) => p[1])(pts)).style('fill', 'var(--accent)').style('opacity', 0.12);
    svg.append('path').attr('d', d3.line()(pts)).style('fill', 'none').style('stroke', 'var(--accent)').style('stroke-width', 2.2);
    for (const n of [10, 20, 50, 100, 200]) {
      if (n > rows.length) continue;
      svg.append('circle').attr('cx', x(n)).attr('cy', y(cum[n - 1])).attr('r', 3.8).style('fill', 'var(--accent)').style('stroke', 'var(--surface)').style('stroke-width', 1.5);
      svg.append('text').attr('class', 'strong').attr('x', x(n) + 8).attr('y', y(cum[n - 1]) + 14).text(`前 ${n} 所 ${f1(cum[n - 1])}%`);
    }
    const guide = svg.append('line').attr('class', 'ref').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
    const dot = svg.append('circle').attr('r', 4.5).style('fill', 'var(--accent)').style('display', 'none');
    const tp = tip(el);
    let cur = null;
    const onMove = (ev) => {
      const [px] = d3.pointer(ev, svg.node());
      const i = Math.max(0, Math.min(rows.length - 1, Math.round(x.invert(px)) - 1));
      cur = rows[i];
      guide.attr('x1', x(i + 1)).attr('x2', x(i + 1)).style('display', null);
      dot.attr('cx', x(i + 1)).attr('cy', y(cum[i])).style('display', null);
      const [hx, hy] = d3.pointer(ev, el);
      tp.show([`第 ${cur.rank} 名　${cur.name}`, `五年 ${int(cur.total)} 人`, `累計 ${f1(cum[i])}%`, '點一下看這所學校'], hx, hy);
    };
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent').style('cursor', 'pointer')
      .on('pointermove', onMove)
      .on('pointerdown', onMove)
      .on('pointerleave', () => { guide.style('display', 'none'); dot.style('display', 'none'); tp.hide(); })
      .on('click', () => { if (cur) location.hash = 'school-' + cur.i; });
  }

  // 散布圖：分發入學比例 × 申請入學比例，點越大人數越多
  function mixScatter(el, pts) {
    const W = Math.max(280, el.clientWidth), H = 340;
    const svg = makeSvg(el, W, H, `五年合計 ${LEAD_MIN} 人以上學校的分發入學比例與申請入學比例散布圖`);
    const xMax = Math.ceil(d3.max(pts, (s) => s.pct.分發入學) / 10) * 10;
    const yMin = Math.floor(d3.min(pts, (s) => s.pct.申請入學) / 10) * 10;
    const yMax = Math.ceil(d3.max(pts, (s) => s.pct.申請入學) / 10) * 10;
    const m = { t: 22, r: 14, b: 40, l: measure(svg, '100') + 12 };
    const x = d3.scaleLinear().domain([0, xMax]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([yMin, yMax]).range([H - m.b, m.t]);
    const r = d3.scaleSqrt().domain([LEAD_MIN, d3.max(pts, (s) => s.total)]).range([3, 11]);
    for (const t of x.ticks(6)) {
      svg.append('line').attr('class', 'grid').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b);
      svg.append('text').attr('x', x(t)).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text(t);
    }
    for (const t of y.ticks(6)) {
      svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t));
      svg.append('text').attr('x', m.l - 6).attr('y', y(t)).attr('dy', '0.32em').attr('text-anchor', 'end').text(t);
    }
    svg.append('text').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text('分發入學比例 (%) →');
    svg.append('text').attr('x', m.l).attr('y', 10).text('↑ 申請入學比例 (%)');
    // 分發入學 + 申請入學 = 100% 的參考線：越往左下，繁星推薦與特殊選才越多
    const x1 = Math.max(0, 100 - yMax), x2 = Math.min(xMax, 100 - yMin);
    if (x2 > x1) {
      svg.append('line').attr('class', 'ref').attr('x1', x(x1)).attr('y1', y(100 - x1)).attr('x2', x(x2)).attr('y2', y(100 - x2));
      svg.append('text').attr('x', x(x1) + 6).attr('y', y(100 - x1) + 14).text('分發入學＋申請入學＝100%');
    }
    const tp = tip(el);
    svg.append('g').selectAll('circle').data(pts.slice().sort((a, b) => b.total - a.total)).join('circle')
      .attr('class', 'dot').attr('cx', (s) => x(s.pct.分發入學)).attr('cy', (s) => y(s.pct.申請入學)).attr('r', (s) => r(s.total))
      .style('fill', 'var(--accent)').style('fill-opacity', 0.35).style('stroke', 'var(--accent)').style('stroke-width', 1)
      .on('pointerenter', function (ev, s) {
        d3.select(this).style('fill-opacity', 0.9);
        const [hx, hy] = d3.pointer(ev, el);
        tp.show([s.name, `五年 ${int(s.total)} 人`, `申請入學 ${f1(s.pct.申請入學)}%・分發入學 ${f1(s.pct.分發入學)}%・繁星推薦 ${f1(s.pct.繁星推薦)}%`, '點一下看這所學校'], hx, hy);
      })
      .on('pointerleave', function () { d3.select(this).style('fill-opacity', 0.35); tp.hide(); })
      .on('click', (ev, s) => { location.hash = 'school-' + s.i; });
  }

  // ───────── 更多圖表 ─────────
  // 長條形狀：資料端 4px 圓角、基線端方角
  function barD(x, y, w, hh, side, r = 4) {
    if (!(w > 0 && hh > 0)) return '';
    if (side === 'top') { r = Math.min(r, w / 2, hh); return `M${x},${y + hh}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hh}Z`; }
    r = Math.min(r, hh / 2, w);
    if (side === 'right') return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hh - r}Q${x + w},${y + hh} ${x + w - r},${y + hh}H${x}Z`;
    return `M${x + w},${y}H${x + r}Q${x},${y} ${x},${y + r}V${y + hh - r}Q${x},${y + hh} ${x + r},${y + hh}H${x + w}Z`;
  }
  // 名稱太長就截短加「…」，完整名稱在提示框裡
  const fitText = (svg, text, maxW, cls) => {
    if (measure(svg, text, cls) <= maxW) return text;
    let t = text;
    while (t.length > 1 && measure(svg, t + '…', cls) > maxW) t = t.slice(0, -1);
    return t + '…';
  };
  // 色塊上的字：依底色亮度選白字或黑字
  const inkOn = (c) => {
    const m = /var\((--[\w-]+)\)/.exec(c);
    const hex = (m ? getComputedStyle(document.documentElement).getPropertyValue(m[1]) : c).trim();
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return '#ffffff';
    const n = parseInt(hex.slice(1), 16);
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return L > 0.179 ? '#10170f' : '#ffffff';
  };
  const keyRow = (items) => h('div', { class: 'legend' }, items.map((it) => h('span', null, h('i', { style: `background:${it.color}` }), it.name)));
  const chGroups = (byGroup, keep = () => true) => CH_STACK.filter(keep).map((g) => ({ key: g, name: g, color: GROUP_COLOR[g], values: byGroup[g] }));
  const regionParts = () => [...REGIONS.map((r) => ({ key: r, name: r, color: REGION_COLOR[r] })), { key: '其他', name: '境外與其他', color: OTHER_COLOR }];
  const regionKey = (s) => (REGIONS.includes(s.region) ? s.region : '其他');

  // 重點數字裡的小直條：前幾年淡色，最後一年用主色
  function miniCols(vals, label) {
    const w = 110, ht = 34, n = vals.length, gap = 6, bw = (w - gap * (n - 1)) / n;
    const mx = Math.max(...vals, 1);
    const svg = d3.create('svg').attr('class', 'mini').attr('width', w).attr('height', ht).attr('viewBox', `0 0 ${w} ${ht}`).attr('role', 'img').attr('aria-label', label);
    vals.forEach((v, i) => {
      const hh = Math.max(2, v / mx * ht);
      svg.append('path').attr('d', barD(i * (bw + gap), ht - hh, bw, hh, 'top', 3))
        .style('fill', i === n - 1 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 30%, var(--surface))');
    });
    return svg.node();
  }

  // 橫條圖：左邊名稱、條尾數值；有 href 時點一下打開對應頁面
  function hbars(el, rows, { value, label, valueText = (r) => int(value(r)), color = () => 'var(--accent)', href = null, tipLines = null, aria = '' }) {
    if (!rows.length) return;
    const W = Math.max(280, el.clientWidth), rowH = 32, bh = 18;
    const svg = makeSvg(el, W, rows.length * rowH, aria);
    const labW = Math.min(Math.min(W * 0.42, 240), d3.max(rows, (r) => measure(svg, label(r))) || 40) + 12;
    const valW = (d3.max(rows, (r) => measure(svg, valueText(r), 'strong')) || 30) + 10;
    const x = d3.scaleLinear().domain([0, d3.max(rows, value) || 1]).range([0, Math.max(40, W - labW - valW)]);
    const tp = tip(el);
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', `translate(0,${i * rowH})`);
      const bg = g.append('rect').attr('class', 'hover-bg').attr('x', 0).attr('y', 1).attr('width', W).attr('height', rowH - 2).attr('rx', 4);
      g.append('text').attr('class', 'ink').attr('x', labW - 12).attr('y', rowH / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text(fitText(svg, label(r), labW - 12));
      const w = Math.max(2, x(value(r)));
      g.append('path').attr('d', barD(labW, (rowH - bh) / 2, w, bh, 'right')).style('fill', color(r));
      g.append('text').attr('class', 'strong').attr('x', labW + w + 6).attr('y', rowH / 2).attr('dy', '0.35em').text(valueText(r));
      g.on('pointerenter pointermove pointerdown', (ev) => {
        bg.classed('on', true);
        if (tipLines) { const [hx, hy] = d3.pointer(ev, el); tp.show(tipLines(r), hx, hy); }
      }).on('pointerleave', () => { bg.classed('on', false); tp.hide(); });
      if (href) g.style('cursor', 'pointer').on('click', () => { location.hash = href(r); });
    });
  }

  // 堆疊直條：每學年一柱，groups 由下往上疊，段與段之間留 2px；percent 時每柱是 100%
  function stackCols(el, groups, { percent = false, height = 300, aria = '', sublabels = null } = {}) {
    const W = Math.max(280, el.clientWidth), H = height;
    const svg = makeSvg(el, W, H, aria);
    const tot = Y.map((_, k) => sum(groups.map((g) => g.values[k])));
    const val = (g, k) => (percent ? (tot[k] ? g.values[k] / tot[k] * 100 : 0) : g.values[k]);
    const tf = percent ? (t) => t + '%' : int;
    const y0 = d3.scaleLinear().domain([0, percent ? 100 : d3.max(tot) || 1]).nice();
    const ticks = y0.ticks(4);
    const tickW = d3.max(ticks, (t) => measure(svg, tf(t))) || 24;
    const last = Y.length - 1;
    const ends = groups.map((g) => `${g.name} ${percent ? Math.round(val(g, last)) + '%' : int(g.values[last])}`);
    const endW = d3.max(ends, (t) => measure(svg, t, 'strong')) || 40;
    const m = { t: percent ? 10 : 28, r: endW + 16, b: sublabels ? 54 : 32, l: tickW + 10 };
    const y = y0.range([H - m.b, m.t]);
    const x = d3.scaleBand().domain(Y).range([m.l, W - m.r]).paddingInner(0.4).paddingOuter(0.25);
    const bw = Math.min(x.bandwidth(), 46);
    const cx = (k) => x(Y[k]) + x.bandwidth() / 2;
    for (const t of ticks) {
      svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t));
      svg.append('text').attr('x', m.l - 6).attr('y', y(t)).attr('dy', '0.32em').attr('text-anchor', 'end').text(tf(t));
    }
    const wide = W > 560;
    const mids = [];
    Y.forEach((yy, k) => {
      let acc = 0;
      const top = groups.reduce((t, g, gi) => (val(g, k) > 0 ? gi : t), -1);
      groups.forEach((g, gi) => {
        const v = val(g, k);
        if (!(v > 0)) return;
        const y1 = y(acc + v), y2 = y(acc) - (acc > 0 ? 2 : 0);
        if (y2 - y1 > 0.4) svg.append('path').style('fill', g.color)
          .attr('d', gi === top ? barD(cx(k) - bw / 2, y1, bw, y2 - y1, 'top') : `M${cx(k) - bw / 2},${y1}h${bw}V${y2}h${-bw}Z`);
        if (k === last) mids.push({ gi, y: (y1 + y2) / 2, hgt: y2 - y1 });
        acc += v;
      });
      if (!percent) svg.append('text').attr('class', 'strong').attr('x', cx(k)).attr('y', y(acc) - 8).attr('text-anchor', 'middle').text(int(tot[k]));
      svg.append('text').attr('x', cx(k)).attr('y', H - m.b + 19).attr('text-anchor', 'middle').text(wide ? YL[k] : yy);
      if (sublabels) svg.append('text').attr('x', cx(k)).attr('y', H - m.b + 39).attr('text-anchor', 'middle').text(sublabels[k]);
    });
    // 最後一柱右邊直接標名稱與數值；太薄或會和下面的標籤重疊就略過，圖例與提示框仍有完整數字
    let prevY = Infinity;
    for (const md of mids) {
      if (md.hgt < 10 || prevY - md.y < 18) continue;
      svg.append('text').attr('class', 'strong').attr('x', cx(last) + bw / 2 + 8).attr('y', md.y).attr('dy', '0.35em').text(ends[md.gi]);
      prevY = md.y;
    }
    const tp = tip(el);
    const hl = svg.append('rect').attr('class', 'hover-bg').attr('y', m.t - 4).attr('height', H - m.b - m.t + 4).attr('rx', 4).lower();
    Y.forEach((yy, k) => svg.append('rect').attr('x', x(yy) - x.step() * 0.2).attr('width', x.bandwidth() + x.step() * 0.4).attr('y', 0).attr('height', H).style('fill', 'transparent')
      .on('pointerenter pointermove pointerdown', (ev) => {
        hl.attr('x', cx(k) - bw / 2 - 8).attr('width', bw + 16).classed('on', true);
        const [hx, hy] = d3.pointer(ev, el);
        tp.show([`${YL[k]}・共 ${int(tot[k])} 人`, ...groups.slice().reverse().filter((g) => g.values[k] > 0).map((g) => `${g.name}：${int(g.values[k])} 人（${f1(g.values[k] / (tot[k] || 1) * 100)}%）`)], hx, hy);
      })
      .on('pointerleave', () => { hl.classed('on', false); tp.hide(); }));
  }

  // 分段長條：每列是一個整體，各段寬度是占比；段內放得下才印百分比，其餘看圖例與提示框
  function segBars(el, rows, parts, { aria = '' } = {}) {
    const W = Math.max(280, el.clientWidth), rowH = 46, bh = 28;
    const svg = makeSvg(el, W, rows.length * rowH, aria);
    const labW = (d3.max(rows, (r) => measure(svg, r.label)) || 40) + 14;
    const span = W - labW;
    const tp = tip(el);
    rows.forEach((r, i) => {
      const y0 = i * rowH + (rowH - bh) / 2;
      svg.append('text').attr('class', 'ink').attr('x', labW - 14).attr('y', y0 + bh / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text(r.label);
      const tot = sum(parts.map((p) => r.values[p.key] || 0)) || 1;
      let x0 = labW;
      for (const p of parts) {
        const v = r.values[p.key] || 0;
        if (!v) continue;
        const w = v / tot * span, pct = v / tot * 100;
        const seg = svg.append('rect').attr('x', x0 + 1).attr('y', y0).attr('width', Math.max(0.5, w - 2)).attr('height', bh).attr('rx', Math.max(0, Math.min(4, (w - 2) / 2))).style('fill', p.color);
        const t = (pct >= 9.5 ? Math.round(pct) : f1(pct)) + '%';
        if (measure(svg, t, 'seglabel') + 14 <= w) svg.append('text').attr('class', 'seglabel').attr('x', x0 + 8).attr('y', y0 + bh / 2).attr('dy', '0.35em').style('fill', inkOn(p.color)).style('pointer-events', 'none').text(t);
        seg.on('pointerenter pointermove pointerdown', (ev) => { const [hx, hy] = d3.pointer(ev, el); tp.show([`${r.label}・${p.name}`, `${int(v)} 人，占 ${f1(pct)}%`], hx, hy); })
          .on('pointerleave', () => tp.hide());
        x0 += w;
      }
    });
  }
  const segFigure = (rows, parts, aria) => {
    const used = parts.filter((p) => rows.some((r) => r.values[p.key] > 0));
    return h('div', { class: 'stack' }, keyRow(used), chart((el) => segBars(el, rows, used, { aria })));
  };

  // 占比變化：上升往右、下降往左，校名放在零線的另一側
  function divergeBars(el, up, down, { aria = '' } = {}) {
    const rows = [...up, ...down.slice().reverse()];
    if (!rows.length) return;
    const W = Math.max(300, el.clientWidth), rowH = 30, bh = 16, gap = up.length && down.length ? 16 : 0;
    const svg = makeSvg(el, W, rows.length * rowH + gap, aria);
    const mx = d3.max(rows, (s) => Math.abs(s.dsh)) || 0.01;
    const valW = (d3.max(rows, (s) => measure(svg, sgn(s.dsh), 'strong')) || 30) + 10;
    const x = d3.scaleLinear().domain([-mx, mx]).range([valW, W - valW]);
    const z = x(0);
    svg.append('line').attr('class', 'base').attr('x1', z).attr('x2', z).attr('y1', 0).attr('y2', rows.length * rowH + gap);
    const tp = tip(el);
    rows.forEach((s, i) => {
      const isUp = s.dsh > 0;
      const g = svg.append('g').attr('transform', `translate(0,${i * rowH + (i >= up.length ? gap : 0)})`).style('cursor', 'pointer');
      const bg = g.append('rect').attr('class', 'hover-bg').attr('x', 0).attr('y', 1).attr('width', W).attr('height', rowH - 2).attr('rx', 4);
      const w = Math.max(2, Math.abs(x(s.dsh) - z));
      g.append('path').attr('d', isUp ? barD(z, (rowH - bh) / 2, w, bh, 'right') : barD(z - w, (rowH - bh) / 2, w, bh, 'left')).style('fill', isUp ? 'var(--up)' : 'var(--down)');
      g.append('text').attr('class', 'ink').attr('x', isUp ? z - 8 : z + 8).attr('y', rowH / 2).attr('dy', '0.35em').attr('text-anchor', isUp ? 'end' : 'start')
        .text(fitText(svg, s.name, (isUp ? z : W - z) - 14));
      g.append('text').attr('class', 'strong').attr('x', isUp ? z + w + 6 : z - w - 6).attr('y', rowH / 2).attr('dy', '0.35em').attr('text-anchor', isUp ? 'start' : 'end').text(sgn(s.dsh));
      g.on('pointerenter pointermove pointerdown', (ev) => {
        bg.classed('on', true);
        const [hx, hy] = d3.pointer(ev, el);
        tp.show([s.name, `每學年平均 ${f1(s.earlyN)} → ${f1(s.lateN)} 人`, `占比 ${s.early.toFixed(2)}% → ${s.late.toFixed(2)}%（${sgn(s.dsh)} 個百分點）`, '點一下看這所學校'], hx, hy);
      }).on('pointerleave', () => { bg.classed('on', false); tp.hide(); })
        .on('click', () => { location.hash = 'school-' + s.i; });
    });
  }
  const schoolTip = (s) => [`第 ${s.rank} 名　${s.name}`, `${countyLabel(s)}・五年 ${int(s.total)} 人`, `111–115 學年：${s.y.join('、')} 人`, '點一下看這所學校'];
  const countyTip = (c) => [`${c.name}（${c.region}）`, `五年 ${int(c.total)} 人，占 ${f1(c.total / grand * 100)}%`, `占比變化 ${sgn(c.dsh)} 個百分點`, `最大來源 ${c.list[0].name}`, '點一下看這個縣市'];

  // ───────── 共用表格列 ─────────
  const yearHeads = () => YL.map((y) => th(y.replace(' 學年', ''), 'num'));
  const yearCells = (vals) => vals.map((v) => td(int(v), 'num'));

  // ───────── 各頁 ─────────
  function pageOverview() {
    const mv = movers(40);
    const top3up = mv.up.slice(0, 3), top3down = mv.down.slice(0, 3);
    const dMin = d3.min(depts, (d) => d.feeders.length), dMax = d3.max(depts, (d) => d.feeders.length);
    const pMin = d3.min(depts, (d) => d.top10), pMax = d3.max(depts, (d) => d.top10);
    const ex112 = chYear.分發入學[1], ex115 = chYear.分發入學[4], ap112 = chYear.申請入學[1], ap115 = chYear.申請入學[4];
    const d115 = yearTot[4] - yearTot[3];
    const join = (arr) => arr.flatMap((s, i) => (i ? ['、', schoolLink(s)] : [schoolLink(s)]));
    const topCounties = counties.filter((c) => c.total).sort((a, b) => b.total - a.total).slice(0, 10);
    const top20 = byTotal.slice(0, 20);
    const srcYear = Y.map((_, k) => schools.filter((s) => s.y[k] > 0).length);
    return [
      h('header', { class: 'page-head' },
        h('p', { class: 'eyebrow' }, '111–115 學年・依逐筆新生資料統計'),
        h('h1', null, '東海新生來源高中'),
        h('p', { class: 'lede' }, `111–115 學年共有 ${int(grand)} 名新生，來自 ${int(schools.length)} 所高中與其他來源。前 50 所高中只占 ${f1(topShare(50))}%，生源相當分散；分發入學人數從 112 學年的 ${int(ex112)} 人${moved(ex112, ex115)} 115 學年的 ${int(ex115)} 人。`),
        h('p', { class: 'note def' }, h('b', null, '人數定義　'), COUNT_DEF, ' ', h('a', { class: 'link', href: '#notes' }, '資料說明'))),
      h('div', { class: 'kpis' },
        kpi('五年新生人數', int(grand), '人', '111–115 學年合計', miniCols(yearTot, '111–115 學年新生人數：' + yearTot.map(int).join('、'))),
        kpi('115 學年新生', int(yearTot[4]), '人', h('span', null, '比 114 學年 ', h('span', { class: tone(d115) }, sgnInt(d115)), ' 人')),
        kpi('來源學校與類別', int(schools.length), '所', `5 年都有學生的 ${int(allFive.length)} 所，占新生 ${f1(sum(allFive.map((s) => s.total)) / grand * 100)}%`, miniCols(srcYear, '111–115 學年各有新生的來源數：' + srcYear.join('、'))),
        kpi('前 50 所高中占比', f1(topShare(50)), '%', `單一學年：111 學年 ${f1(topShare(50, (s) => s.y[0]))}%，115 學年 ${f1(topShare(50, (s) => s.y[4]))}%`)),
      sec('重點發現', null,
        h('ul', { class: 'findings' },
          h('li', null, h('span', { class: 'tag' }, '生源分散'), h('span', null, `前 10 所高中占 ${f1(topShare(10))}%，前 20 所 ${f1(topShare(20))}%，要到前 100 所才達 ${f1(topShare(100))}%。沒有少數幾所學校能決定招生結果。`)),
          h('li', null, h('span', { class: 'tag' }, '各地區都有'), h('span', null,
            REGIONS.filter((r) => regionByName[r]).map((r) => `${r} ${f1(regionByName[r].total / grand * 100)}%`).join('、'),
            `。人數最多的縣市是 ${counties.slice().sort((a, b) => b.total - a.total).slice(0, 3).map((c) => `${c.name}（${f1(c.total / grand * 100)}%）`).join('、')}${pending.length ? `；另有 ${f1(pendingTotal / grand * 100)}% 來自同名學校，縣市待確認。` : '。'}`,
            h('a', { href: '#regions' }, '看地區分布'))),
          h('li', null, h('span', { class: 'tag' }, '管道移向申請入學'), h('span', null, `申請入學從 112 學年的 ${int(ap112)} 人${moved(ap112, ap115)} 115 學年的 ${int(ap115)} 人；分發入學從 ${int(ex112)} 人${moved(ex112, ex115)} ${int(ex115)} 人。`, h('a', { href: '#channels' }, '看入學管道'))),
          h('li', null, h('span', { class: 'tag' }, '占比上升'), h('span', null, '五年 40 人以上的學校中，占比上升最多的是 ', join(top3up), '。', h('a', { href: '#trends' }, '看成長與衰退'))),
          h('li', null, h('span', { class: 'tag' }, '占比下降'), h('span', null, '下降最多的是 ', join(top3down), '，值得優先聯繫。')),
          h('li', null, h('span', { class: 'tag' }, '學系來源廣'), h('span', null, `每個學系的新生來自 ${dMin}–${dMax} 所高中，前 10 所來源只占 ${f1(pMin)}%–${f1(pMax)}%。`, h('a', { href: '#colleges' }, '看學院與學系'))))),
      sec('每學年新生與入學管道', '柱高是每學年新生人數，依入學管道分段。指到柱子可看各管道人數。',
        h('div', { class: 'cols' },
          h('div', { class: 'stack' }, keyRow(chGroups(chYear).reverse()),
            chart((el) => stackCols(el, chGroups(chYear), { aria: '111 到 115 學年新生人數，依入學管道分段' }))),
          h('div', { class: 'stack' },
            h('h3', null, '五年新生的組成'),
            h('p', { class: 'note' }, '每一條都是五年全部新生。段內放得下才標百分比，指到色塊可看人數。'),
            segFigure([{ label: '地區', values: Object.fromEntries(regionParts().map((p) => [p.key, p.key === '其他' ? sum(regionRows.filter((r) => !REGIONS.includes(r.name)).map((r) => r.total)) : (regionByName[p.key] || { total: 0 }).total])) }], regionParts(), '五年新生依地區的組成'),
            segFigure([{ label: '管道', values: chTotal }], chGroups(chTotal), '五年新生依入學管道的組成')))),
      sec('新生來自哪些縣市', '顏色越深，五年新生越多。指到縣市可看人數，點一下打開該縣市的頁面。',
        h('div', { class: 'cols map-cols' },
          chart((el) => twMap(el, { mode: 'total' }), 'twmap'),
          h('div', { class: 'stack' },
            h('h3', null, '人數最多的 10 個縣市'),
            keyRow(REGIONS.filter((r) => topCounties.some((c) => c.region === r)).map((r) => ({ name: r, color: REGION_COLOR[r] }))),
            chart((el) => hbars(el, topCounties, { value: (c) => c.total, label: (c) => c.name, valueText: (c) => `${int(c.total)}（${f1(c.total / grand * 100)}%）`, color: (c) => REGION_COLOR[c.region], href: (c) => 'county-' + c.ci, tipLines: countyTip, aria: '五年新生人數最多的 10 個縣市' })),
            h('p', { class: 'note' }, h('a', { href: '#regions' }, '看全部縣市與地區'))))),
      sec('前 20 大來源高中', '條的顏色是學校所在的地區。指到條可看各學年人數，點一下打開該校頁面。',
        keyRow([...REGIONS.filter((r) => top20.some((s) => s.region === r)).map((r) => ({ name: r, color: REGION_COLOR[r] })), ...(top20.some((s) => !REGIONS.includes(s.region)) ? [{ name: '境外與其他', color: OTHER_COLOR }] : [])]),
        chart((el) => hbars(el, top20, { value: (s) => s.total, label: (s) => s.name, color: (s) => REGION_COLOR[s.region] || OTHER_COLOR, href: (s) => 'school-' + s.i, tipLines: schoolTip, aria: '五年新生人數最多的 20 所高中' }), 'cap'),
        h('p', { class: 'note' }, h('a', { href: '#schools' }, `查詢全部 ${int(schools.length)} 所學校`))),
      sec('生源集中度', '橫軸是依五年人數排序的學校名次，縱軸是累計占全部新生的比例。指到曲線上可看是哪所學校，點一下打開該校頁面。',
        h('div', { class: 'cols' },
          chart(paretoChart),
          sub('依五年人數分級', tiersTable()))),
    ];
  }

  function tiersTable() {
    const bins = [[100, Infinity, '100 人以上'], [50, 99, '50–99 人'], [25, 49, '25–49 人'], [10, 24, '10–24 人'], [5, 9, '5–9 人'], [1, 4, '1–4 人']];
    const rows = bins.map(([lo, hi, label]) => { const g = schools.filter((s) => s.total >= lo && s.total <= hi); return { label, n: g.length, stu: sum(g.map((s) => s.total)) }; });
    const mx = Math.max(...rows.map((r) => r.stu));
    return table([th('五年人數'), th('學校數', 'num'), th('學生數', 'num'), th('占全部新生 (%)', 'num')],
      rows.map((r) => h('tr', null, td(r.label), td(int(r.n), 'num'), td(int(r.stu), 'num'), barCell(f1(r.stu / grand * 100), r.stu / mx, 'var(--accent)'))));
  }

  function schoolRow(s) {
    return h('tr', null, td(s.rank, 'num rank'), h('td', null, schoolLink(s)), countyCell(s), td(s.region, REGIONS.includes(s.region) ? null : 'muted'), yearCells(s.y), td(int(s.total), 'num total'), h('td', null, spark(s.y)),
      h('td', { class: 'num' }, signed(s.dsh)), td(Math.round(s.pct.申請入學), 'num'), td(Math.round(s.pct.分發入學), 'num'), td(Math.round(s.pct.繁星推薦), 'num'));
  }
  const schoolHeads = () => [th('名次', 'num'), th('高中'), th('縣市'), th('地區'), yearHeads(), th('五年合計', 'num'), th('趨勢'), th('占比變化', 'num'), th('申請入學 %', 'num'), th('分發入學 %', 'num'), th('繁星推薦 %', 'num')];
  const schoolsTable = (list) => table(schoolHeads(), list.map(schoolRow));

  const state = { q: '', sort: 'total', min: 0, trendMin: 40, region: '', county: '', mapMode: 'total' };
  const SORTS = {
    total: ['五年合計', (s) => s.total],
    y115: ['115 學年人數', (s) => s.y[4]],
    dsh: ['占比變化', (s) => s.dsh],
    申請入學: ['申請入學比例', (s) => s.pct.申請入學],
    分發入學: ['分發入學比例', (s) => s.pct.分發入學],
    繁星推薦: ['繁星推薦比例', (s) => s.pct.繁星推薦],
  };

  function pageSchools() {
    const body = h('tbody');
    const count = h('span', { class: 'count', 'aria-live': 'polite' });
    const hint = h('p', { class: 'search-hint' });
    hint.hidden = true;
    let current = [];
    const fill = () => {
      const key = SORTS[state.sort][1];
      const { list: found, near } = searchSchools(state.q);
      const inPlace = (s) => (!state.region || s.region === state.region) && (!state.county || countyLabel(s) === state.county);
      const hidden = found.filter((s) => s.total < state.min || !inPlace(s));
      current = found.filter((s) => s.total >= state.min && inPlace(s)).sort((a, b) => key(b) - key(a) || a.order - b.order);
      const shown = state.q.trim() ? `「${state.q.trim()}」` : '';
      body.replaceChildren(...(current.length ? current.map(schoolRow)
        : [h('tr', null, h('td', { colspan: 16 }, `找不到符合${shown}的學校。試試只輸入校名的一部分，例如「清水」或「臺中」，或把篩選改回「全部」。`))]));
      count.textContent = `列出 ${int(current.length)} 所`;
      const parts = [];
      if (near && current.length) parts.push(`沒有校名完全包含${shown}，以下是字序相近的學校。`);
      if (hidden.length && (state.q.trim() || current.length === 0)) parts.push(h('span', null, `另有 ${int(hidden.length)} 所符合，但被人數、地區或縣市篩選擋住。`, h('button', { type: 'button', class: 'linkbtn', onclick: () => { state.min = 0; state.region = ''; state.county = ''; minSel.value = '0'; regionSel.value = ''; countySel.value = ''; fill(); } }, '清除篩選')));
      hint.replaceChildren(...parts);
      hint.hidden = parts.length === 0;
    };
    // 注音、倉頡等輸入法選字時不要提早篩選，選完字再更新
    let composing = false;
    const q = h('input', { id: 'school-q', type: 'search', placeholder: '輸入校名，例如 清水、台中二中', autocomplete: 'off', enterkeyhint: 'search', value: state.q });
    q.addEventListener('compositionstart', () => { composing = true; });
    q.addEventListener('compositionend', () => { composing = false; state.q = q.value; fill(); });
    q.addEventListener('input', (e) => { if (e.isComposing || composing) return; state.q = q.value; fill(); });
    q.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || composing) return;
      e.preventDefault();
      if (current.length === 1) location.hash = 'school-' + current[0].i;
    });
    const sortSel = h('select', { id: 'school-sort', onchange: (e) => { state.sort = e.target.value; fill(); } }, Object.entries(SORTS).map(([k, [label]]) => h('option', { value: k, selected: k === state.sort }, label)));
    const minSel = h('select', { id: 'school-min', onchange: (e) => { state.min = +e.target.value; fill(); } }, [[0, '全部'], [10, '10 人以上'], [50, '50 人以上'], [100, '100 人以上']].map(([v, label]) => h('option', { value: v, selected: v === state.min }, label)));
    const regionSel = h('select', { id: 'school-region', onchange: (e) => { state.region = e.target.value; fill(); } },
      h('option', { value: '' }, '全部地區'), regionRows.map((r) => h('option', { value: r.name, selected: r.name === state.region }, r.name)));
    const countySel = h('select', { id: 'school-county', onchange: (e) => { state.county = e.target.value; fill(); } },
      h('option', { value: '' }, '全部縣市'), counties.filter((c) => c.list.length).map((c) => h('option', { value: c.name, selected: c.name === state.county }, c.name)),
      pending.length ? h('option', { value: '待確認', selected: state.county === '待確認' }, '縣市待確認') : null);
    fill();
    return [
      h('header', { class: 'page-head' },
        h('h1', null, '學校查詢'),
        h('p', { class: 'lede' }, `${int(schools.length)} 所高中與其他來源的五年入學人數。點校名可看該校進了哪些學系、走哪些管道。`)),
      h('section', { class: 'sec' },
        h('div', { class: 'controls' },
          h('label', { class: 'field', for: 'school-q' }, '搜尋', q),
          h('label', { class: 'field', for: 'school-sort' }, '排序', sortSel),
          h('label', { class: 'field', for: 'school-min' }, '五年人數', minSel),
          h('label', { class: 'field', for: 'school-region' }, '地區', regionSel),
          h('label', { class: 'field', for: 'school-county' }, '縣市', countySel),
          count),
        hint,
        h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, schoolHeads())), body)),
        h('p', { class: 'note' }, '搜尋不分「台」「臺」，也可以輸入完整校名；只找到一所時按 Enter 會直接打開該校頁面。各學年欄是當年入學人數。占比變化是 114–115 學年平均占比減去 111–112 學年平均占比（百分點），小學校的變化容易受一兩個人影響。管道比例以五年合計計算。')),
    ];
  }

  function pageSchool(s) {
    const prev = byTotal[s.order - 1], next = byTotal[s.order + 1];
    const d115 = s.y[4] - s.y[3];
    const ci = s.col.indexOf(Math.max(...s.col));
    const chRows = GROUPS.filter((g) => s.chTot[g] > 0);
    const colMax = Math.max(...COL.map((_, k) => Math.max(s.total ? s.col[k] / s.total : 0, colTot[k] / grand)));
    return [
      h('header', { class: 'page-head' },
        h('p', { class: 'crumb' }, h('a', { href: '#schools' }, '← 學校查詢')),
        h('h1', null, s.name),
        h('p', { class: 'meta' },
          countyByName[s.county]
            ? [h('a', { href: '#county-' + countyByName[s.county].ci }, s.county), `・${s.region}・`]
            : s.how === '同名待確認' ? `縣市待確認（${s.note}）・` : `${s.region}・`,
          `五年第 ${s.rank} 名（共 ${int(schools.length)} 所）・五年合計 ${int(s.total)} 人・占全部新生 ${f1(s.total / grand * 100)}%`,
          s.gcode && gByCode[s.gcode] ? ['・', h('a', { href: '#share' }, `占該校畢業生 ${f1(gByCode[s.gcode].share3)}%`), '（112–114 學年）'] : null)),
      s.how === '同名待確認'
        ? h('p', { class: 'callout' }, `教育部高級中等學校名錄裡，${s.note}都有「${s.name}」。原檔沒有學校代碼可以分辨，這裡的人數可能是這幾所合併計算。向招生組取得學校代碼後就能拆開。`)
        : s.how === '無法判定' ? h('p', { class: 'callout' }, `無法判定縣市：${s.note}。`)
        : s.how === '推定' ? h('p', { class: 'callout' }, `縣市為推定：${s.basis}。`) : null,
      h('div', { class: 'kpis' },
        kpi('115 學年新生', int(s.y[4]), '人', h('span', null, '比 114 學年 ', h('span', { class: tone(d115) }, sgnInt(d115)), ' 人')),
        kpi('每學年平均人數', `${f1(s.earlyN)} → ${f1(s.lateN)}`, '人', '111–112 學年 → 114–115 學年'),
        kpi('占全部新生', `${s.early.toFixed(2)} → ${s.late.toFixed(2)}`, '%', h('span', null, '占比變化 ', signed(s.dsh), ' 個百分點')),
        kpi('最多人進的學院', s.total ? COL[ci] : '—', null, s.total ? `${f1(s.col[ci] / s.total * 100)}%，全體新生是 ${f1(colTot[ci] / grand * 100)}%` : null)),
      sec('各學年入學人數', '柱高是當年入學人數，依入學管道分段；柱下的百分比是占當年全部新生的比例。指到柱子可看各管道人數。',
        keyRow(chGroups(s.ch, (g) => s.chTot[g] > 0).reverse()),
        chart((el) => stackCols(el, chGroups(s.ch, (g) => s.chTot[g] > 0), { sublabels: s.share.map((v) => `${v.toFixed(2)}%`), aria: `${s.name} 111 到 115 學年入學人數，依入學管道分段` }))),
      sec('入學管道', '上條是這所學校，下條是全體新生，可以比較管道組成的差別。',
          segFigure([{ label: '該校', values: s.chTot }, { label: '全體新生', values: chTotal }], chGroups(chTotal), `${s.name}與全體新生的入學管道組成`),
          table([th('管道'), yearHeads(), th('合計', 'num'), th('該校 %', 'num'), th('全體 %', 'num')],
            chRows.map((g) => h('tr', null, h('td', null, h('span', { style: `display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:8px;background:${GROUP_COLOR[g]}` }), g), yearCells(s.ch[g]), td(int(s.chTot[g]), 'num total'), td(f1(s.pct[g]), 'num'), td(f1(chTotal[g] / grand * 100), 'num muted'))))),
      sec('進入的學院', '綠條是這所學校的新生進入各學院的比例，直線是全體新生的比例。',
          h('div', { class: 'legend' }, h('span', null, h('i', { style: 'background:var(--accent)' }), '該校'), h('span', null, h('i', { class: 'tick' }), '全體新生')),
          h('div', { class: 'bars', style: 'max-width:760px' }, COL.map((c, k) => {
            const p = s.total ? s.col[k] / s.total : 0, o = colTot[k] / grand;
            return h('div', { class: 'bars-row' },
              h('span', null, c),
              h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${p / colMax * 100}%;background:var(--accent)` }), h('div', { class: 'mark', style: `left:${o / colMax * 100}%` })),
              h('span', { class: 'val' }, h('b', null, f1(p * 100) + '%'), `（${f1(o * 100)}%）`));
          }))),
      sec('學系明細', `${s.name}的新生進入了 ${s.dp.length} 個學系或學程。點學系名稱可看該系的其他來源高中。`,
        s.dp.length > 1 ? sub(s.dp.length > 12 ? '人數最多的 12 個學系' : '各學系人數',
          chart((el) => hbars(el, s.dp.slice(0, 12), { value: (x) => x.total, label: (x) => x.d.name, href: (x) => 'dept-' + x.d.i,
            tipLines: (x) => [`${x.d.name}（${x.d.college}）`, `五年 ${int(x.total)} 人，占該系新生 ${f1(x.total / x.d.total * 100)}%`, `111–115 學年：${x.y.join('、')} 人`, '點一下看這個學系'], aria: `${s.name}新生人數最多的學系` }), 'cap')) : null,
        table([th('學院'), th('學系'), yearHeads(), th('五年合計', 'num'), th('占該系新生 %', 'num')],
          s.dp.map((x) => h('tr', null, td(x.d.college), h('td', null, deptLink(x.d)), yearCells(x.y), td(int(x.total), 'num total'), td(f1(x.total / x.d.total * 100), 'num'))))),
      h('nav', { class: 'pager', 'aria-label': '依名次切換學校' },
        prev ? h('a', { href: '#school-' + prev.i }, `← 第 ${prev.rank} 名 ${prev.name}`) : h('span'),
        next ? h('a', { href: '#school-' + next.i }, `第 ${next.rank} 名 ${next.name} →`) : h('span')),
    ];
  }

  function pageTrends() {
    const body = h('div', { class: 'cols' });
    const intro = h('p', { class: 'text' });
    const divBox = chart((el) => { const mv = movers(state.trendMin); divergeBars(el, mv.up.slice(0, 12), mv.down.slice(0, 12), { aria: `五年 ${state.trendMin} 人以上學校中，占比上升與下降最多的各 12 所` }); });
    let mounted = false;
    const fill = () => {
      if (mounted) divBox._redraw();
      mounted = true;
      const mv = movers(state.trendMin);
      intro.textContent = `比較 111–112 學年與 114–115 學年的平均占比。只看五年合計 ${state.trendMin} 人以上的 ${mv.pool.length} 所學校。用占比而不用人數，是因為 111 學年分發入學只有 ${int(chYear.分發入學[0])} 人，當年總人數特別少。`;
      const mx = Math.max(...mv.pool.map((s) => Math.abs(s.dsh)), 0.01);
      const tbl = (list, color) => table([th('高中'), th('111–112 平均', 'num'), th('114–115 平均', 'num'), th('趨勢'), th('占比變化', 'num')],
        list.slice(0, 15).map((s) => h('tr', null, withGeo(s), td(f1(s.earlyN), 'num'), td(f1(s.lateN), 'num'), h('td', null, spark(s.y, color)), barCell(sgn(s.dsh), Math.abs(s.dsh) / mx, color))));
      body.replaceChildren(sub('占比上升最多', tbl(mv.up, 'var(--up)')), sub('占比下降最多', tbl(mv.down, 'var(--down)')));
    };
    const sel = h('select', { id: 'trend-min', onchange: (e) => { state.trendMin = +e.target.value; fill(); } }, [20, 40, 80].map((v) => h('option', { value: v, selected: v === state.trendMin }, `${v} 人以上`)));
    fill();
    const inc = byTotal.filter((s) => s.total >= STREAK_MIN && s.y[1] < s.y[2] && s.y[2] < s.y[3] && s.y[3] < s.y[4]);
    const dec = byTotal.filter((s) => s.total >= STREAK_MIN && s.y[1] > s.y[2] && s.y[2] > s.y[3] && s.y[3] > s.y[4]);
    const fresh = byTotal.filter((s) => s.y[0] === 0 && s.y[1] === 0 && s.y[3] + s.y[4] >= 4);
    const gone = byTotal.filter((s) => s.y[3] === 0 && s.y[4] === 0 && s.y[0] + s.y[1] >= 4);
    const plain = (list) => (list.length
      ? table([th('高中'), yearHeads(), th('五年合計', 'num')], list.map((s) => h('tr', null, withGeo(s), yearCells(s.y), td(int(s.total), 'num total'))))
      : h('p', { class: 'note' }, '沒有符合的學校。'));
    return [
      h('header', { class: 'page-head' },
        h('h1', null, '成長與衰退'),
        h('p', { class: 'lede' }, '哪些學校的學生愈來愈常選東海，哪些愈來愈少。')),
      h('section', { class: 'sec' },
        intro,
        h('div', { class: 'controls' }, h('label', { class: 'field', for: 'trend-min' }, '五年人數', sel)),
        h('h3', null, '占比上升與下降最多的各 12 所'),
        keyRow([{ name: '占比上升', color: 'var(--up)' }, { name: '占比下降', color: 'var(--down)' }]),
        divBox,
        body,
        h('p', { class: 'note' }, '平均是每學年平均入學人數。占比變化以百分點表示，例如 +0.48 代表從占全部新生的 0.27% 升到 0.75%。')),
      h('div', { class: 'cols' },
        sec('連續三年增加', `112→113→114→115 學年每年都比前一年多，五年合計 ${STREAK_MIN} 人以上。`, plain(inc)),
        sec('連續三年減少', `112→113→114→115 學年每年都比前一年少，五年合計 ${STREAK_MIN} 人以上。`, plain(dec))),
      h('div', { class: 'cols' },
        sec('近兩年才出現的來源', '111、112 學年沒有學生，114–115 學年合計 4 人以上。', plain(fresh)),
        sec('近兩年消失的來源', '114、115 學年沒有學生，111–112 學年合計 4 人以上。', plain(gone))),
      renames.length ? h('p', { class: 'callout' }, `改名的學校在原檔裡是分開的兩筆，會同時出現在「才出現」與「消失」（依教育部名錄的學校代碼判斷）：${renameText}。`) : null,
    ];
  }

  function pageChannels() {
    const shares = GROUPS.map((g) => `${g} ${f1(chTotal[g] / grand * 100)}%`).join('、');
    const lead = schools.filter((s) => s.total >= LEAD_MIN);
    const leaders = (g) => table([th('高中'), th(g + ' %', 'num')],
      lead.slice().sort((a, b) => b.pct[g] - a.pct[g] || b.total - a.total).slice(0, 10)
        .map((s) => h('tr', null, withGeo(s), barCell(Math.round(s.pct[g]), s.pct[g] / 100, GROUP_COLOR[g]))));
    return [
      h('header', { class: 'page-head' },
        h('h1', null, '入學管道'),
        h('p', { class: 'lede' }, `五年合計：${shares}。申請入學從 112 學年的 ${int(chYear.申請入學[1])} 人${moved(chYear.申請入學[1], chYear.申請入學[4])} 115 學年的 ${int(chYear.申請入學[4])} 人，分發入學從 ${int(chYear.分發入學[1])} 人${moved(chYear.分發入學[1], chYear.分發入學[4])} ${int(chYear.分發入學[4])} 人。`),
        h('p', { class: 'note def' }, h('b', null, '人數定義　'), COUNT_DEF)),
      sec('各管道每學年人數', `四技二專每學年 ${int(Math.max(...chYear.四技二專))} 人以下，圖中省略。111 學年分發入學只有 ${int(chYear.分發入學[0])} 人，是當年總人數偏低的原因。`,
        h('div', { class: 'cols' },
          sub('人數', chart((el) => lineChart(el, GROUPS.filter((g) => g !== '四技二專').map((g) => ({ name: g, color: GROUP_COLOR[g], values: chYear[g] })), { aria: '111 到 115 學年各入學管道人數折線圖' }))),
          sub('占當年新生的比例', keyRow(chGroups(chYear).reverse()),
            chart((el) => stackCols(el, chGroups(chYear), { percent: true, height: 280, aria: '111 到 115 學年各入學管道占當年新生的比例' })))),
        table([th('管道'), th('說明'), yearHeads(), th('五年合計', 'num'), th('占比 %', 'num')],
          GROUPS.map((g) => h('tr', null, td(g), td(GROUP_NOTE[g]), yearCells(chYear[g]), td(int(chTotal[g]), 'num total'), td(f1(chTotal[g] / grand * 100), 'num'))))),
      sec('各校的管道組成', `五年合計 ${LEAD_MIN} 人以上的 ${lead.length} 所學校。點越大代表人數越多；越靠右下，分發入學越多；越靠左上，申請入學越多；離虛線越遠，繁星推薦與特殊選才越多。點一下打開該校頁面。`,
        chart((el) => mixScatter(el, lead))),
      sec('各管道比例最高的學校', `五年合計 ${LEAD_MIN} 人以上。分發入學比例高的學校，學生多在分科測驗放榜後才選東海；申請入學比例高，靠的是平時與高中端的關係；繁星推薦比例高，代表該校推薦的學生多。`,
        h('div', { class: 'cols3' }, sub('分發入學', leaders('分發入學')), sub('申請入學', leaders('申請入學')), sub('繁星推薦', leaders('繁星推薦')))),
    ];
  }

  function pageColleges() {
    const heatRows = [{ name: '全體新生', total: grand, col: colTot, base: true }, ...byTotal.slice(0, HEAT_N)];
    const heatCell = (r, k) => {
      const p = r.total ? r.col[k] / r.total : 0;
      const ratio = p / (colTot[k] / grand);
      const cell = td(Math.round(p * 100), 'num cell');
      if (!r.base && ratio >= 1.2) {
        const a = Math.round(12 + Math.min(1, (ratio - 1.2) / 1.3) * 43);
        cell.style.background = `color-mix(in srgb, var(--accent) ${a}%, transparent)`;
        cell.classList.add('hot');
      }
      return cell;
    };
    const tmax = Math.max(...depts.map((d) => d.top10));
    return [
      h('header', { class: 'page-head' },
        h('h1', null, '學院與學系'),
        h('p', { class: 'lede' }, `各學院每年的新生人數很穩定，但每所高中送來的學生偏向不同的學院。每個學系的新生來自 ${d3.min(depts, (d) => d.feeders.length)}–${d3.max(depts, (d) => d.feeders.length)} 所高中。`)),
      sec('各學院每學年新生', '指到條可看各學年人數。',
        chart((el) => hbars(el, COL.map((c, k) => k).sort((a, b) => colTot[b] - colTot[a]), { value: (k) => colTot[k], label: (k) => COL[k],
          valueText: (k) => `${int(colTot[k])}（${f1(colTot[k] / grand * 100)}%）`, tipLines: (k) => [COL[k], `五年 ${int(colTot[k])} 人，占 ${f1(colTot[k] / grand * 100)}%`, `111–115 學年：${colYear[k].map(int).join('、')} 人`], aria: '各學院五年新生人數' }), 'cap'),
        table([th('學院'), yearHeads(), th('五年合計', 'num'), th('占比 %', 'num')],
          COL.map((c, k) => h('tr', null, td(c), yearCells(colYear[k]), td(int(colTot[k]), 'num total'), td(f1(colTot[k] / grand * 100), 'num'))))),
      sec(`前 ${HEAT_N} 所高中進入各學院的比例`, '數字是該校新生進入該學院的百分比，第一列是全體新生。底色越深，表示比全體高越多；沒有底色表示不到全體的 1.2 倍。',
        table([th('高中'), th('五年人數', 'num'), COL.map((c) => th(COL_SHORT[c], 'num'))],
          heatRows.map((r) => h('tr', { class: r.base ? 'base' : null }, h('td', null, r.base ? r.name : schoolLink(r)), td(int(r.total), 'num'), COL.map((_, k) => heatCell(r, k)))), 'heat')),
      sec('各學系的來源廣度', '點學系名稱可看該系的來源高中排名。',
        table([th('學院'), th('學系'), th('五年人數', 'num'), th('來源學校數', 'num'), th('最大來源高中'), th('人數', 'num'), th('前 10 所占比 (%)', 'num')],
          deptsBySize.map((d) => h('tr', null, td(d.college), h('td', null, deptLink(d)), td(int(d.total), 'num total'), td(int(d.feeders.length), 'num'),
            h('td', null, schoolLink(d.feeders[0].s)), td(int(d.feeders[0].total), 'num'), barCell(f1(d.top10), d.top10 / tmax, 'var(--accent)')))),
        h('p', { class: 'note' }, '最大來源高中若有兩所以上同數，依 115、114 學年人數只列一所。各系前 10 大來源的比較在', h('a', { class: 'link', href: '#depttop' }, '各系來源'), '頁。')),
      sec('單一學年特別多的校系', `某校進某學系的人數，有一個學年在 ${SPIKE_MIN} 人以上，而且是其他四個學年平均的 ${SPIKE_RATIO} 倍以上。可以問系上那一年是否和該校有特別的合作或活動。`,
        table([th('高中'), th('學系'), th('學年'), th('當年人數', 'num'), th('其他學年平均', 'num')],
          spikes.map((x) => h('tr', null, withGeo(x.s), h('td', null, deptLink(x.d)), td(YL[x.k]), td(int(x.n), 'num total'), td(f1(x.avg), 'num'))))),
    ];
  }

  function pageDept(d) {
    const sameCol = depts.filter((x) => x.college === d.college && x !== d);
    const shown = d.feeders.slice(0, 30);
    const rest = d.feeders.slice(30);
    return [
      h('header', { class: 'page-head' },
        h('p', { class: 'crumb' }, h('a', { href: '#colleges' }, '← 學院與學系')),
        h('h1', null, d.name),
        h('p', { class: 'meta' }, `${d.college}・五年 ${int(d.total)} 人・來自 ${int(d.feeders.length)} 所高中・前 10 所占 ${f1(d.top10)}%`)),
      sec('各學年新生', '柱下的百分比是占當年全校新生的比例。',
        chart((el) => columnChart(el, d.y, { sublabels: d.y.map((v, k) => `${f1(v / yearTot[k] * 100)}%`), aria: `${d.name} 111 到 115 學年新生人數` }))),
      h('div', { class: 'cols' },
        sub(`人數最多的 ${Math.min(15, d.feeders.length)} 所來源高中`,
          keyRow([...REGIONS.filter((r) => d.feeders.slice(0, 15).some((f) => f.s.region === r)).map((r) => ({ name: r, color: REGION_COLOR[r] })), ...(d.feeders.slice(0, 15).some((f) => !REGIONS.includes(f.s.region)) ? [{ name: '境外與其他', color: OTHER_COLOR }] : [])]),
          chart((el) => hbars(el, d.feeders.slice(0, 15), { value: (f) => f.total, label: (f) => f.s.name, color: (f) => REGION_COLOR[f.s.region] || OTHER_COLOR, href: (f) => 'school-' + f.s.i,
            tipLines: (f) => [f.s.name, `${countyLabel(f.s)}・進${d.name} ${int(f.total)} 人，占該系 ${f1(f.total / d.total * 100)}%`, `111–115 學年：${f.y.join('、')} 人`, '點一下看這所學校'], aria: `${d.name}人數最多的來源高中` }))),
        sub('來源地區組成', h('p', { class: 'note' }, '上條是本系，下條是全體新生。'),
          segFigure([{ label: '本系', values: d.feeders.reduce((m, f) => { const k = regionKey(f.s); m[k] = (m[k] || 0) + f.total; return m; }, {}) },
            { label: '全體新生', values: schools.reduce((m, s) => { const k = regionKey(s); m[k] = (m[k] || 0) + s.total; return m; }, {}) }], regionParts(), `${d.name}與全體新生的來源地區組成`))),
      sec(`來源高中前 ${shown.length} 名`, rest.length ? `其餘 ${int(rest.length)} 所共 ${int(sum(rest.map((f) => f.total)))} 人。` : null,
        table([th('名次', 'num'), th('高中'), yearHeads(), th('五年合計', 'num'), th('占該系 %', 'num')],
          shown.map((f, i) => h('tr', null, td(i > 0 && shown[i - 1].total === f.total ? '' : i + 1, 'num rank'), withGeo(f.s), yearCells(f.y), td(int(f.total), 'num total'), td(f1(f.total / d.total * 100), 'num'))))),
      sameCol.length ? h('p', { class: 'note' }, `${d.college}的其他學系：`, sameCol.flatMap((x, i) => (i ? ['、', deptLink(x)] : [deptLink(x)]))) : null,
    ];
  }

  // 臺灣縣市地圖。mode：total 依五年人數上色、change 依占比變化上色、locate 只標出 highlight 那個縣市
  function twMap(el, { mode = 'total', highlight = null, small = false } = {}) {
    const geo = window.TW_MAP;
    if (!geo || !geo.features) { el.append(h('p', { class: 'note' }, '地圖資料沒有載入，請重新整理頁面。')); return; }
    const W = Math.max(small ? 150 : 280, Math.min(small ? 220 : 520, el.clientWidth || 480));
    // 手機上本島用滿整個寬度、金門連江的小框疊在西北角的海上，縣市標籤才不會擠在一起
    const narrow = !small && W < 440;
    const H = Math.round(W * (narrow ? 1.5 : 1.2) + (narrow ? 26 : 0));
    const aria = mode === 'locate' ? `${highlight} 在臺灣的位置` : mode === 'total' ? '臺灣各縣市五年新生人數地圖，顏色越深人數越多'
      : mode === 'share' ? '臺灣各縣市東海市占地圖，顏色越深市占越高' : '臺灣各縣市新生占比變化地圖，綠色上升、紅色下降';
    const svg = makeSvg(el, W, H, aria).style('max-width', W + 'px').classed('narrow', narrow);
    const main = { type: 'FeatureCollection', features: geo.features.filter((f) => !ISLES.includes(f.properties.name)) };
    const left = narrow ? 0 : Math.round(W * 0.26);
    const proj = d3.geoMercator().fitExtent([[left, small ? 6 : narrow ? 38 : 30], [W - (small ? 6 : 12), H - (small ? 6 : 52)]], main);
    const known = counties.filter((c) => c.total);
    const maxT = Math.max(...known.map((c) => c.total), 1);
    const maxC = Math.max(...known.map((c) => Math.abs(c.dsh)), 0.01);
    const empty = 'color-mix(in srgb, var(--line) 70%, var(--surface))';
    const totalFill = (v) => (v ? `color-mix(in srgb, var(--accent) ${Math.round(10 + Math.sqrt(v / maxT) * 80)}%, var(--surface))` : empty);
    const maxS = Math.max(...counties.map((c) => c.mshare || 0), 0.1);
    const shareFill = (v) => (v ? `color-mix(in srgb, var(--accent) ${Math.round(10 + Math.min(1, v / maxS) * 80)}%, var(--surface))` : empty);
    const changeFill = (d) => (Math.abs(d) < 0.05 ? empty : `color-mix(in srgb, ${d > 0 ? 'var(--up)' : 'var(--down)'} ${Math.round(15 + Math.min(1, Math.abs(d) / maxC) * 70)}%, var(--surface))`);
    const fill = (name) => {
      const c = countyByName[name];
      if (mode === 'locate') return name === highlight ? 'var(--accent)' : empty;
      if (mode === 'share') return c && c.g3 ? shareFill(c.mshare) : empty;
      if (!c || !c.total) return empty;
      return mode === 'total' ? totalFill(c.total) : changeFill(c.dsh);
    };
    const valText = (name) => {
      const c = countyByName[name];
      if (mode === 'share') return c && c.g3 ? f1(c.mshare) + '%' : '—';
      if (!c || !c.total) return mode === 'total' ? '0' : '—';
      return mode === 'total' ? int(c.total) : sgn(c.dsh);
    };
    const tp = small ? null : tip(el);
    const show = (ev, name) => {
      if (!tp) return;
      const c = countyByName[name];
      const [hx, hy] = d3.pointer(ev, el);
      if (mode === 'share') { tp.show(c && c.g3 ? [`${name}（${c.region}）`, `東海市占 ${f1(c.mshare)}%（112–114 學年）`, `每年畢業生約 ${int(c.g3 / 3)} 人，東海三年 ${int(c.t3)} 人`, '點一下看這個縣市'] : [name, '沒有畢業生資料'], hx, hy); return; }
      tp.show(c && c.total ? [`${name}（${c.region}）`, `五年 ${int(c.total)} 人，占 ${f1(c.total / grand * 100)}%`, `占比變化 ${sgn(c.dsh)} 個百分點`, `${c.list.length} 所學校，最大來源 ${c.list[0].name}`, '點一下看這個縣市']
        : [name, '五年內沒有可判定的新生'], hx, hy);
    };
    const drawSet = (g, features, pth) => g.selectAll('path').data(features).join('path')
      .attr('d', pth).style('fill', (f) => fill(f.properties.name)).style('stroke', 'var(--bg)').style('stroke-width', small ? 0.6 : 0.8)
      .style('cursor', small ? null : 'pointer')
      .on('pointerenter', function () { if (!small) d3.select(this).raise().style('stroke', 'var(--ink)').style('stroke-width', 1.4); })
      .on('pointermove pointerdown', (ev, f) => show(ev, f.properties.name))
      .on('pointerleave', function () { d3.select(this).style('stroke', 'var(--bg)').style('stroke-width', small ? 0.6 : 0.8); if (tp) tp.hide(); })
      .on('click', (ev, f) => { if (!small && countyByName[f.properties.name]) location.hash = 'county-' + countyByName[f.properties.name].ci; });
    drawSet(svg.append('g'), main.features, d3.geoPath(proj));
    // 金門、連江放在左上角的小框
    const boxW = narrow ? Math.round(W * 0.19) : left - (small ? 10 : 20), boxH = Math.round(boxW * 0.7);
    ISLES.forEach((name, i) => {
      const f = geo.features.find((x) => x.properties.name === name);
      if (!f) return;
      const x0 = small ? 3 : 8, y0 = (small ? 6 : 12) + i * (boxH + (small ? 8 : 30));
      const g = svg.append('g');
      g.append('rect').attr('x', x0).attr('y', y0).attr('width', boxW).attr('height', boxH).attr('rx', 3).style('fill', 'none').style('stroke', name === highlight ? 'var(--accent)' : 'var(--line)');
      drawSet(g.append('g'), [f], d3.geoPath(d3.geoMercator().fitExtent([[x0 + 5, y0 + 5], [x0 + boxW - 5, y0 + boxH - 5]], f)));
      if (!small) g.append('text').attr('class', 'maplabel').attr('x', x0 + 2).attr('y', y0 + boxH + 15).text(`${shortCounty(name)} ${valText(name)}`);
    });
    if (small) return;
    const lab = svg.append('g').style('pointer-events', 'none');
    for (const [name, at] of Object.entries(MAP_LABEL)) {
      const [x, y] = proj(at);
      const t = lab.append('text').attr('class', 'maplabel').attr('x', x).attr('y', y).attr('text-anchor', 'middle');
      t.append('tspan').attr('x', x).attr('dy', '-0.15em').text(shortCounty(name));
      t.append('tspan').attr('class', 'mapval').attr('x', x).attr('dy', '1.15em').text(valText(name));
    }
    for (const [name, [from, to]] of Object.entries(MAP_CALLOUT)) {
      const [x1, y1] = proj(from), [x2, y2] = proj(to);
      lab.append('line').attr('class', 'leader').attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2);
      lab.append('circle').attr('cx', x1).attr('cy', y1).attr('r', 1.6).style('fill', 'var(--muted)');
      const tx = lab.append('text').attr('class', 'maplabel').attr('y', y2).attr('dy', '0.32em').text(`${shortCounty(name)} ${valText(name)}`);
      // 標籤放在拉線末端的左或右，超出地圖邊界就換邊
      const len = tx.node().getComputedTextLength() || 0;
      let west = x2 < x1;
      if (!west && x2 + 3 + len > W - 4) west = true;
      if (west && x2 - 3 - len < 4) west = false;
      tx.attr('text-anchor', west ? 'end' : 'start').attr('x', x2 + (west ? -3 : 3));
    }
    // 圖例
    const lg = svg.append('g').attr('transform', `translate(10, ${H - 34})`);
    const sw = 20;
    const steps = mode === 'change' ? [-1, -0.5, -0.15, 0, 0.15, 0.5, 1] : [0.03, 0.12, 0.3, 0.6, 1];
    lg.append('text').attr('x', 0).attr('y', 0).text(mode === 'total' ? '五年人數' : mode === 'share' ? '東海市占' : '占比變化（百分點）');
    steps.forEach((v, i) => lg.append('rect').attr('x', i * sw).attr('y', 8).attr('width', sw - 2).attr('height', 10)
      .style('fill', mode === 'total' ? totalFill(v * maxT) : mode === 'share' ? shareFill(v * maxS) : changeFill(v * maxC)));
    lg.append('text').attr('x', 0).attr('y', 32).text(mode === 'total' ? '少' : mode === 'share' ? '低' : sgn(-maxC));
    lg.append('text').attr('x', steps.length * sw - 2).attr('y', 32).attr('text-anchor', 'end').text(mode === 'total' ? `${int(maxT)} 人` : mode === 'share' ? f1(maxS) + '%' : sgn(maxC));
  }

  function mapBlock() {
    const modes = [['total', '五年人數'], ['change', '占比變化'], ...(GR ? [['share', '東海市占']] : [])];
    const buttons = modes.map(([v, label]) => h('button', { type: 'button', class: 'segbtn', id: 'map-mode-' + v, 'aria-pressed': String(state.mapMode === v) }, label));
    const box = chart((el) => twMap(el, { mode: state.mapMode }), 'twmap');
    buttons.forEach((b, i) => b.addEventListener('click', () => {
      state.mapMode = modes[i][0];
      buttons.forEach((x, j) => x.setAttribute('aria-pressed', String(j === i)));
      box._redraw();
    }));
    return h('div', { class: 'stack' }, h('div', { class: 'seg', role: 'group', 'aria-label': '地圖顏色' }, h('span', null, '地圖顏色'), buttons), box,
      h('p', { class: 'note' }, '地圖：內政部國土測繪中心《直轄市、縣市界線》。'));
  }

  function pageRegions() {
    const main = regionRows.filter((r) => REGIONS.includes(r.name));
    const rest = regionRows.filter((r) => !REGIONS.includes(r.name));
    const sharesText = main.map((r) => `${r.name} ${f1(r.total / grand * 100)}%`).join('、');
    const ranked = counties.filter((c) => c.total).sort((a, b) => b.total - a.total);
    const cmax = Math.max(...ranked.map((c) => c.total), 1);
    const regionTable = (rows) => table([th('地區'), th('學校數', 'num'), yearHeads(), th('五年合計', 'num'), th('占比 %', 'num'), th('占比變化', 'num')],
      rows.map((r) => h('tr', null,
        h('td', null, REGION_COLOR[r.name] ? h('span', { class: 'swatch', style: `background:${REGION_COLOR[r.name]}` }) : null, r.name),
        td(int(r.list.length), 'num'), yearCells(r.y), td(int(r.total), 'num total'), td(f1(r.total / grand * 100), 'num'), h('td', { class: 'num' }, signed(r.dsh)))));
    return [
      h('header', { class: 'page-head' },
        h('h1', null, '地區分布'),
        h('p', { class: 'lede' }, `五年新生依畢業高中所在地區：${sharesText}。` + (pending.length ? `另有 ${pending.length} 個校名在不同縣市都有學校，共 ${int(pendingTotal)} 人，縣市待確認。` : `${int(knownCountyTotal)} 人（${f1(knownCountyTotal / grand * 100)}%）可判定縣市，其餘是境外臺校、非學校類別與無法判定的來源。`))),
      sec('各地區每學年新生', `地區採國家發展委員會的區域劃分。占比變化是 114–115 學年平均占比減去 111–112 學年平均占比（百分點）。` + (pending.some((s) => s.region === '北部') ? `北部包含 ${pending.filter((s) => s.region === '北部').map((s) => s.name).join('、')}：這幾所同名學校的候選縣市都在北部。` : ''),
        h('div', { class: 'cols' },
          sub('人數', chart((el) => lineChart(el, main.filter((r) => r.name !== '金馬').map((r) => ({ name: r.name, color: REGION_COLOR[r.name], values: r.y })), { aria: '111 到 115 學年各地區新生人數折線圖' }))),
          sub('占當年新生的比例', keyRow(regionParts().reverse()),
            chart((el) => stackCols(el, regionParts().map((p) => ({ name: p.name, color: p.color, values: p.key === '其他' ? Y.map((_, k) => sum(rest.map((r) => r.y[k]))) : (regionByName[p.key] || { y: [0, 0, 0, 0, 0] }).y })),
              { percent: true, height: 280, aria: '111 到 115 學年各地區占當年新生的比例' })))),
        regionTable(main),
        rest.length ? sub('無法歸入地區的來源', regionTable(rest)) : null),
      sec('各縣市', '指到縣市可看人數與最大來源高中，點一下打開該縣市的頁面。金門與連江畫在左上角的小框裡。' + (pending.length ? '縣市待確認的學校不計入任何縣市。' : ''),
        h('div', { class: 'cols map-cols' },
          mapBlock(),
          table([th('名次', 'num'), th('縣市'), th('地區'), th('學校數', 'num'), th('五年合計', 'num'), th('占全部新生 (%)', 'num')],
            ranked.map((c) => h('tr', null, td(c.rank, 'num rank'), h('td', null, h('a', { class: 'link', href: '#county-' + c.ci }, c.name)), td(c.region), td(int(c.list.length), 'num'),
              td(int(c.total), 'num total'), barCell(f1(c.total / grand * 100), c.total / cmax, REGION_COLOR[c.region])))))),
      sec('各縣市每學年新生', null,
        table([th('縣市'), yearHeads(), th('五年合計', 'num'), th('占比變化', 'num'), th('最大來源高中')],
          ranked.map((c) => h('tr', null, h('td', null, h('a', { class: 'link', href: '#county-' + c.ci }, c.name)), yearCells(c.y), td(int(c.total), 'num total'), h('td', { class: 'num' }, signed(c.dsh)), h('td', null, schoolLink(c.list[0])))))),
      !pending.length ? null : sec('縣市待確認的學校', '教育部高級中等學校名錄裡，這些校名在兩個以上縣市都有學校。原檔沒有學校代碼，人數可能是同名學校合併計算。向招生組取得學校代碼後就能拆開。',
        table([th('高中'), th('候選縣市'), th('地區'), th('五年合計', 'num'), th('占全部新生 (%)', 'num')],
          pending.map((s) => h('tr', null, h('td', null, schoolLink(s)), td(s.note), td(s.region, REGIONS.includes(s.region) ? null : 'muted'), td(int(s.total), 'num total'), td(f1(s.total / grand * 100), 'num'))))),
    ];
  }

  function pageCounty(c) {
    const maybe = pending.filter((s) => s.note.split('、').includes(c.name));
    const d115 = c.y[4] - c.y[3];
    const top = c.list[0];
    const cch = Object.fromEntries(GROUPS.map((g) => [g, Y.map((_, k) => sum(c.list.map((s) => s.ch[g][k])))]));
    return [
      h('div', { class: 'county-head' },
        h('header', { class: 'page-head' },
          h('p', { class: 'crumb' }, h('a', { href: '#regions' }, '← 地區分布')),
          h('h1', null, c.name),
          h('p', { class: 'meta' }, `${c.region}・${c.list.length} 所學校・五年合計 ${int(c.total)} 人・占全部新生 ${f1(c.total / grand * 100)}%・縣市第 ${c.rank} 名`)),
        chart((el) => twMap(el, { mode: 'locate', highlight: c.name, small: true }), 'locator')),
      c.total ? h('div', { class: 'kpis' },
        kpi('115 學年新生', int(c.y[4]), '人', h('span', null, '比 114 學年 ', h('span', { class: tone(d115) }, sgnInt(d115)), ' 人')),
        kpi('占全部新生', `${((c.share[0] + c.share[1]) / 2).toFixed(2)} → ${((c.share[3] + c.share[4]) / 2).toFixed(2)}`, '%', h('span', null, '占比變化 ', signed(c.dsh), ' 個百分點')),
        kpi('學校數', int(c.list.length), '所', `5 年都有學生的 ${c.list.filter((s) => s.years === 5).length} 所`),
        kpi('最大來源', top.name, null, `五年 ${int(top.total)} 人，占本縣市 ${f1(top.total / c.total * 100)}%`)) : null,
      c.total ? sec('各學年新生', '柱高是當年新生人數，依入學管道分段；柱下的百分比是占當年全部新生的比例。',
        keyRow(chGroups(cch, (g) => sum(cch[g]) > 0).reverse()),
        chart((el) => stackCols(el, chGroups(cch, (g) => sum(cch[g]) > 0), { sublabels: c.share.map((v) => `${f1(v)}%`), aria: `${c.name} 111 到 115 學年新生人數，依入學管道分段` }))) : null,
      c.total ? h('div', { class: 'cols' },
        sub(`人數最多的 ${Math.min(15, c.list.length)} 所學校`,
          chart((el) => hbars(el, c.list.slice(0, 15), { value: (s) => s.total, label: (s) => s.name, color: () => REGION_COLOR[c.region], href: (s) => 'school-' + s.i, tipLines: schoolTip, aria: `${c.name}新生人數最多的學校` }))),
        sub('入學管道組成', h('p', { class: 'note' }, '上條是本縣市，下條是全體新生。'),
          segFigure([{ label: '本縣市', values: Object.fromEntries(GROUPS.map((g) => [g, sum(cch[g])])) }, { label: '全體新生', values: chTotal }], chGroups(chTotal), `${c.name}與全體新生的入學管道組成`))) : null,
      sec(`${c.name}的學校`, c.list.length ? null : '這個縣市五年內沒有可判定的來源學校。', c.list.length ? schoolsTable(c.list) : null),
      maybe.length ? h('p', { class: 'callout' }, '另有同名學校可能在本縣市，未計入上面的數字：', maybe.flatMap((s, i) => [i ? '、' : '', schoolLink(s), `（${int(s.total)} 人，候選：${s.note}）`])) : null,
    ];
  }

  function pageNotes() {
    return [
      h('header', { class: 'page-head' }, h('h1', null, '資料說明'), h('p', { class: 'lede' }, '這個網站的數字怎麼來、哪些地方要小心解讀。')),
      sec('資料來源', null, h('ul', { class: 'list' },
        h('li', null, `《${D.source}》的 ${int(grand)} 筆逐筆新生資料（一列一位新生），依畢業高中整理成 ${int(schools.length)} 個來源，每個來源有 111–115 學年各學系與各入學管道的人數。資料整理日期 ${D.built}。`),
        h('li', null, '每所學校的學系小計與管道小計，都和該校各學年總數一致。'),
        h('li', null, '原始資料把健運寫成「健運學程」，這裡沿用「健運系」；國經學程與永續經營在原始資料有的列在國經學院、有的列在國際學院，這裡都歸國際學院。'),
        h('li', null, TECH_115_NOTE),
        h('li', null, '逐筆資料有 1 筆畢業高中只寫「新興高中」（私立、住址桃園市），同校其他紀錄都整理成桃園市新興高中，所以併入該校。'),
        (() => { const s = schools.find((x) => x.name === '--'); return s ? h('li', null, `畢業高中為「--」的 ${int(s.total)} 人沒有校名，歸在「其他類別」。`) : null; })(),
        h('li', null, '來源包含非一般高中的類別，例如非學校型態實驗教育、五年制專科學校、國外學校、學力鑑定考試及格。'))),
      sec('名詞與算法', null, h('ul', { class: 'list' },
        h('li', null, '管道採正式招生管道名稱：申請入學（原檔「個申」）、分發入學（原檔「考分」，依分科測驗成績登記分發）、繁星推薦（原檔「繁星」）、特殊選才（原檔「特選」）；四技二專合併了甄選入學、技優入學與特殊選才。'),
        h('li', null, COUNT_DEF + '要區分量內、外加與實際入學人數，需要各學年各管道的量內名額、外加名額與實際入學人數。'),
        h('li', null, '占比是某校某學年人數占當年全部新生的百分比。占比變化是 114–115 學年的平均占比減去 111–112 學年的平均占比，以百分點表示。'),
        h('li', null, `名次依五年合計排序，同數同名次。共有 ${int(byTotal.filter((s, i) => i > 0 && byTotal[i - 1].total === s.total).length)} 所學校與前一名同數。`))),
      sec('縣市與地區怎麼判定', null, h('ul', { class: 'list' },
        h('li', null, `原檔多數校名沒有縣市。這裡用${D.geoSource || '教育部高級中等學校名錄'}，把正式校名縮成原檔的寫法（例如「臺中市立臺中第二高級中等學校」→「臺中二中」）後比對。`),
        h('li', null, `比對結果：名錄比對 ${schools.filter((s) => s.how === '名錄比對').length} 所、人工比對 ${schools.filter((s) => s.how === '人工比對').length} 所（例如道明高中＝高雄市天主教道明中學、東海大學附中＝臺中市東大附中）、校名已含縣市 ${schools.filter((s) => s.how === '校名含縣市').length} 所、推定 ${schools.filter((s) => s.how === '推定').length} 所${schools.some((s) => s.how === '人工指定') ? `、人工指定 ${schools.filter((s) => s.how === '人工指定').length} 所` : ''}${pending.length ? `、同名待確認 ${pending.length} 所` : ''}、境外臺校 ${schools.filter((s) => s.how === '境外臺校').length} 類、非學校類別 ${schools.filter((s) => s.how === '非學校類別').length} 類、無法判定 ${schools.filter((s) => s.how === '無法判定').length} 類。`),
        h('li', null, '在不同縣市都有學校的校名，原檔已依縣市拆開（例如台中市清水高中、新北市立清水高中）。這些直接採用校名裡的縣市，並確認教育部名錄裡該縣市確實有這所學校。'),
        schools.filter((s) => s.how === '推定').map((s) => h('li', null, `${s.name}的縣市是推定的：${s.basis}。`)),
        schools.filter((s) => s.how === '人工指定').map((s) => h('li', null, `${s.name}（${int(s.total)} 人）在不同縣市都有同名學校，歸到${s.county}：${s.note}。`)),
        pending.length ? h('li', null, `同名待確認：${pending.map((s) => `${s.name}（${s.note}）`).join('、')}。原檔沒有學校代碼，無法分辨是哪一所，人數可能是合併計算；共 ${int(pendingTotal)} 人，占 ${f1(pendingTotal / grand * 100)}%。`) : null,
        h('li', null, '地區採國家發展委員會的區域劃分：北部（臺北、新北、基隆、桃園、新竹市、新竹縣、宜蘭）、中部（苗栗、臺中、彰化、南投、雲林）、南部（嘉義市、嘉義縣、臺南、高雄、屏東、澎湖）、東部（花蓮、臺東）、金馬（金門、連江）。'),
        h('li', null, '完整對照表在網站資料夾的《高中縣市對照.csv》，可以用 Excel 開啟；修改後重新產生網站資料即可更新。'),
        h('li', null, '地圖用內政部國土測繪中心《直轄市、縣市界線（TWD97 經緯度）》114 年 3 月版，依政府資料開放授權條款使用，簡化至約 400 公尺精度，並略去面積小於約 4 平方公里的島嶼（例如東沙、望安）。'))),
      sec('限制', null, h('ul', { class: 'list' },
        pending.length ? h('li', null, '縣市待確認的學校不計入任何縣市，所以各縣市的人數會比實際略少。') : null,
        renames.length ? h('li', null, `改名的學校在資料中是分開的兩筆（依教育部名錄的學校代碼判斷）：${renameText}。`) : null,
        h('li', null, '境外臺校、非學校類別與無法判定的來源不屬於任何縣市。'))),
    ];
  }

  // ───────── 高中市占：東海新生 ÷ 該校日間部畢業生 ─────────
  // 近三年＝112–114 學年（教育部實際畢業生數）；115 學年畢業生是估計，只用在市占變化
  const GR = window.THU_GRADS || null;
  const CORE_MIN = 45, GROWTH_MIN = 9, GROWTH_PP = 1, DEV_ACAD = 600, DEV_SHARE = 2, SIZE_MIN = 300;
  const GROUP_LABEL = { core: '核心生源', growth: '成長潛力', develop: '值得開發' };
  const GROUP_SWATCH = { core: 'var(--s-green)', growth: 'var(--s-amber)', develop: 'var(--s-blue)' };
  const shortMoe = (n) => n.replace(/^(國立|市立|縣立|私立|財團法人)/, '');
  let gschools = [], gByCode = {}, gNation = null;
  if (GR) {
    const thuBy = {};
    for (const s of schools) { const c = GR.thuCode[s.name]; if (c) { s.gcode = c; (thuBy[c] = thuBy[c] || []).push(s); } }
    gschools = GR.schools.map(([code, moeName, county, grads, acadG]) => {
      const list = (thuBy[code] || []).slice().sort((a, b) => yearCenter(b) - yearCenter(a) || b.total - a.total);   // 改名的取新校名
      const y = Y.map((_, k) => sum(list.map((s) => s.y[k])));
      const share = grads.map((g, k) => (g ? y[k] / g * 100 : null));
      const avg = (ks) => { const v = ks.map((k) => share[k]).filter((v) => v != null); return v.length ? sum(v) / v.length : 0; };
      const g3 = sum(grads.slice(1, 4)), t3 = sum(y.slice(1, 4));
      return { code, moeName, name: list[0] ? list[0].name : shortMoe(moeName), main: list[0] || null, list, county, region: COUNTY_REGION[county] || '',
        grads, acadG, y, share, g3, t3, share3: g3 ? t3 / g3 * 100 : 0, acad3: sum(acadG.slice(1, 4)), dsh: avg([3, 4]) - avg([1, 2]) };
    });
    for (const g of gschools) {
      g.group = g.g3 < SIZE_MIN ? null : g.t3 >= CORE_MIN ? 'core' : g.t3 >= GROWTH_MIN && g.dsh >= GROWTH_PP ? 'growth'
        : g.acad3 >= DEV_ACAD && g.share3 < DEV_SHARE ? 'develop' : null;
      gByCode[g.code] = g;
    }
    for (const c of counties) {
      const list = gschools.filter((g) => g.county === c.name);
      c.g3 = sum(list.map((g) => g.g3)); c.t3 = sum(list.map((g) => g.t3));
      c.mshare = c.g3 ? c.t3 / c.g3 * 100 : 0;
    }
    const g3 = sum(gschools.map((g) => g.g3)), t3 = sum(gschools.map((g) => g.t3));
    gNation = { g3, t3, share: t3 / g3 * 100 };
  }
  const regionShare = (r) => { const cs = counties.filter((c) => c.region === r && c.g3); const g3 = sum(cs.map((c) => c.g3)); return g3 ? sum(cs.map((c) => c.t3)) / g3 * 100 : 0; };

  // 市占 × 學校規模：每點一所高中，顏色是分組
  function shareScatter(el, pts) {
    const W = Math.max(280, el.clientWidth), H = 360;
    const svg = makeSvg(el, W, H, '各高中畢業生人數與東海市占散布圖，顏色是分組');
    const m = { t: 22, r: 14, b: 40, l: measure(svg, '10%') + 12 };
    const x = d3.scaleLog().domain([100, Math.max(1000, d3.max(pts, (g) => g.g3 / 3))]).range([m.l, W - m.r]).nice();
    const y = d3.scaleLinear().domain([0, Math.ceil(d3.max(pts, (g) => g.share3) / 2) * 2]).range([H - m.b, m.t]);
    const r = d3.scaleSqrt().domain([0, d3.max(pts, (g) => g.t3) || 1]).range([2.5, 10]);
    for (const t of [100, 200, 500, 1000, 2000].filter((t) => t >= x.domain()[0] && t <= x.domain()[1])) {
      svg.append('line').attr('class', 'grid').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t).attr('y2', H - m.b);
      svg.append('text').attr('x', x(t)).attr('y', H - m.b + 16).attr('text-anchor', 'middle').text(int(t));
    }
    for (const t of y.ticks(5)) {
      svg.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t));
      svg.append('text').attr('x', m.l - 6).attr('y', y(t)).attr('dy', '0.32em').attr('text-anchor', 'end').text(t + '%');
    }
    if (gNation) {
      svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(gNation.share)).attr('y2', y(gNation.share));
      svg.append('text').attr('x', W - m.r).attr('y', y(gNation.share) - 5).attr('text-anchor', 'end').text(`全國 ${f1(gNation.share)}%`);
    }
    svg.append('text').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text('每年畢業生（人，對數尺度）→');
    svg.append('text').attr('x', m.l).attr('y', 10).text('↑ 東海市占（112–114 學年）');
    const tp = tip(el);
    const color = (g) => GROUP_SWATCH[g.group] || OTHER_COLOR;
    svg.append('g').selectAll('circle').data(pts.slice().sort((a, b) => (a.group ? 1 : 0) - (b.group ? 1 : 0) || b.t3 - a.t3)).join('circle')
      .attr('cx', (g) => x(Math.max(100, g.g3 / 3))).attr('cy', (g) => y(g.share3)).attr('r', (g) => r(g.t3))
      .style('fill', color).style('fill-opacity', (g) => (g.group ? 0.75 : 0.35)).style('stroke', 'var(--surface)').style('stroke-width', 1)
      .style('cursor', (g) => (g.main ? 'pointer' : null))
      .on('pointerenter pointermove', function (ev, g) {
        d3.select(this).style('fill-opacity', 1);
        const [hx, hy] = d3.pointer(ev, el);
        tp.show([`${g.name}（${shortCounty(g.county)}）`, `每年畢業生約 ${int(g.g3 / 3)} 人，東海近三年 ${int(g.t3)} 人`, `東海市占 ${f1(g.share3)}%，市占變化 ${sgn(g.dsh, 1)} 個百分點`,
          g.group ? GROUP_LABEL[g.group] + '高中' : '未分組', g.main ? '點一下看這所學校' : '五年內沒有學生進東海'].filter(Boolean), hx, hy);
      })
      .on('pointerleave', function (ev, g) { d3.select(this).style('fill-opacity', g.group ? 0.75 : 0.35); tp.hide(); })
      .on('click', (ev, g) => { if (g.main) location.hash = 'school-' + g.main.i; });
  }

  function pageShare() {
    if (!GR) return [h('header', { class: 'page-head' }, h('h1', null, '高中市占'), h('p', { class: 'lede' }, '畢業生資料沒有載入，請重新整理頁面。'))];
    const groups = (k) => gschools.filter((g) => g.group === k);
    const core = groups('core').sort((a, b) => b.t3 - a.t3);
    const growth = groups('growth').sort((a, b) => b.dsh - a.dsh);
    const develop = groups('develop').sort((a, b) => b.acad3 - a.acad3);
    const tc = counties.find((c) => c.name === '臺中市');
    const nameCell = (g) => (g.main ? withGeo(g.main) : h('td', null, g.name, h('span', { class: 'geo' }, shortCounty(g.county))));
    const sparkShare = (g) => h('td', null, spark(g.share.map((v) => v || 0), GROUP_SWATCH[g.group] || 'var(--accent)'));
    const heads = () => [th('高中'), th('每年畢業生', 'num'), th('東海 112–114', 'num'), th('市占 %', 'num'), th('115 估計 %', 'num'), th('市占變化', 'num'), th('111–115 市占')];
    const row = (g) => h('tr', null, nameCell(g), td(int(g.g3 / 3), 'num'), td(int(g.t3), 'num total'), td(f1(g.share3), 'num'),
      td(g.share[4] == null ? '—' : f1(g.share[4]), 'num muted'), h('td', { class: 'num' }, signed(g.dsh, 1, 0.3)), sparkShare(g));
    // 值得開發：可依地區篩選
    const devState = { region: '' };
    const devBody = h('tbody');
    const fillDev = () => devBody.replaceChildren(...develop.filter((g) => !devState.region || g.region === devState.region).map((g) =>
      h('tr', null, nameCell(g), td(g.region), td(int(g.acad3 / 3), 'num'), td(int(g.t3), 'num total'), td(f1(g.share3), 'num'), h('td', { class: 'num' }, signed(g.dsh, 1, 0.3)))));
    fillDev();
    const devSel = h('select', { id: 'dev-region', onchange: (e) => { devState.region = e.target.value; fillDev(); } },
      h('option', { value: '' }, `全部（${develop.length} 所）`), REGIONS.filter((r) => develop.some((g) => g.region === r)).map((r) => h('option', { value: r }, `${r}（${develop.filter((g) => g.region === r).length} 所）`)));
    const countyRows = counties.filter((c) => c.g3).sort((a, b) => b.mshare - a.mshare);
    return [
      h('header', { class: 'page-head' },
        h('h1', null, '高中市占'),
        h('p', { class: 'lede' }, `112–114 學年，東海新生約占全國高中日間部畢業生的 ${f1(gNation.share)}%；中部是 ${f1(regionShare('中部'))}%，${tc ? `臺中市 ${f1(tc.mshare)}%，` : ''}北部只有 ${f1(regionShare('北部'))}%。依東海人數、市占與學校規模，分出 ${core.length} 所核心生源高中、${growth.length} 所成長潛力高中與 ${develop.length} 所值得開發的高中。`),
        h('p', { class: 'note def' }, h('b', null, '市占定義　'), `東海某學年新生中來自該校的人數 ÷ 該校前一學年度的日間部畢業生（不含附設國中部與進修部）。畢業生取自${GR.source}。115 學年的畢業生教育部尚未發布，用 114 學年度三年級學生數估計，所以「近三年」用 112–114 學年。東海人數包含外加名額，重考生也算在原畢業高中。`)),
      sec('各縣市的東海市占', '顏色越深，東海在該縣市高中畢業生中的占比越高。',
        h('div', { class: 'cols' },
          chart((el) => twMap(el, { mode: 'share' }), 'twmap'),
          sub('依市占排序', chart((el) => hbars(el, countyRows, { value: (c) => c.mshare, label: (c) => c.name, valueText: (c) => f1(c.mshare) + '%',
            color: (c) => REGION_COLOR[c.region] || OTHER_COLOR, href: (c) => 'county-' + c.ci,
            tipLines: (c) => [`${c.name}（${c.region}）`, `每年畢業生約 ${int(c.g3 / 3)} 人`, `東海 112–114 學年 ${int(c.t3)} 人，市占 ${f1(c.mshare)}%`, '點一下看這個縣市'], aria: '各縣市東海市占' }))))),
      sec('市占與學校規模', `每點一所高中（每年畢業生 ${SIZE_MIN / 3} 人以上），點越大表示 112–114 學年進東海的人越多。虛線是全國平均。`,
        keyRow([...Object.keys(GROUP_LABEL).map((k) => ({ name: GROUP_LABEL[k], color: GROUP_SWATCH[k] })), { name: '其他', color: OTHER_COLOR }]),
        chart((el) => shareScatter(el, gschools.filter((g) => g.g3 >= SIZE_MIN)))),
      sec(`核心生源高中（${core.length} 所）`, `112–114 學年進東海 ${CORE_MIN} 人以上（平均每年 ${CORE_MIN / 3} 人以上）。依東海人數排序。`,
        table(heads(), core.map(row))),
      sec(`成長潛力高中（${growth.length} 所）`, `不屬於核心，112–114 學年進東海 ${GROWTH_MIN} 人以上，而且 114–115 學年的平均市占比 112–113 學年高 ${GROWTH_PP} 個百分點以上。115 學年市占是估計值，一兩人的變動就會影響小校，宜搭配各學年人數判斷。`,
        table(heads(), growth.map(row))),
      sec(`值得開發的高中（${develop.length} 所）`, `普通科與綜合高中畢業生平均每年 ${DEV_ACAD / 3} 人以上，但東海市占不到 ${DEV_SHARE}%。其中有些是頂尖公立高中，學生多以國立大學為目標，宜評估經營的可行性；中部的大型高中幾乎都已是核心或成長潛力高中。`,
        h('div', { class: 'controls' }, h('label', { class: 'field', for: 'dev-region' }, '地區', devSel)),
        h('div', { class: 'tw' }, h('table', null, h('thead', null, h('tr', null, th('高中'), th('地區'), th('學術類畢業生／年', 'num'), th('東海 112–114', 'num'), th('市占 %', 'num'), th('市占變化', 'num'))), devBody))),
      sec('說明', null, h('ul', { class: 'list' },
        h('li', null, `東海來源學校以教育部學校代碼對到畢業生資料；改名的學校（例如竹北高中→陽明交大附中）合併計算。境外臺校、非學校類別、中正預校等 ${GR.unmatched.length} 個來源沒有對應的畢業生資料，不列入市占。`),
        h('li', null, '市占變化是 114–115 學年平均市占減去 112–113 學年平均市占（百分點）；115 學年用估計的畢業生數。'),
        h('li', null, '學術類畢業生是普通科與綜合高中的畢業生；專業群科（高職）畢業生多升讀科技大學，所以判斷「值得開發」時只看學術類的規模。'),
        h('li', null, '未來若加入申請入學第一階段報名但未通過篩選的考生，可以看出各高中對東海有興趣、但還沒有轉成入學的潛在生源。'))),
    ];
  }

  // ───────── 各學系前 10 大來源 ─────────
  // 特色來源：在該系前 10 名、進該系 SPECIAL_MIN 人以上，相對全校倍數（四捨五入一位）SPECIAL_LIFT 以上
  const SPECIAL_MIN = 5, SPECIAL_LIFT = 3;
  function pageDeptTop() {
    const r1 = (x) => Math.round(x * 10) / 10;
    const lift = (f, d) => (f.total / d.total) / (f.s.total / grand);
    const top20 = new Set(byTotal.slice(0, 20));
    const info = depts.map((d) => {
      const top = d.feeders.slice(0, 10);
      const tenth = top[top.length - 1].total;
      return {
        d, top, tenth,
        firstShare: top[0].total / d.total * 100,
        central: top.filter((f) => f.s.region === '中部').length,
        inTop20: top.filter((f) => top20.has(f.s)).length,
        leftOut: d.feeders.filter((f) => f.total === tenth).length - top.filter((f) => f.total === tenth).length,
      };
    });
    const appear = new Map();
    for (const x of info) x.top.forEach((f, i) => {
      const a = appear.get(f.s) || { s: f.s, depts: [], firsts: [] };
      a.depts.push(x.d);
      if (i === 0) a.firsts.push(x.d);
      appear.set(f.s, a);
    });
    const common = [...appear.values()].sort((a, b) => b.depts.length - a.depts.length || b.s.total - a.s.total);
    const special = info.flatMap((x) => x.top.map((f) => ({ d: x.d, f, share: f.total / x.d.total * 100, lift: r1(lift(f, x.d)), inDept: f.total / f.s.total * 100 })))
      .filter((z) => z.f.total >= SPECIAL_MIN && z.lift >= SPECIAL_LIFT).sort((a, b) => b.lift - a.lift);
    const firstShares = info.map((x) => x.firstShare);
    const named = (n) => info.find((x) => x.d.name === n);
    const chunk = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n).join('、')); return out; };
    const regKey = keyRow(regionParts());

    // 看一個學系：選單、摘要句、前 10 名橫條
    const byCollege = COL.map((c) => ({ c, list: info.filter((x) => x.d.college === c).sort((a, b) => b.d.total - a.d.total) })).filter((g) => g.list.length);
    let cur = byCollege[0].list[0];
    const line = h('p', { class: 'text' });
    const fillLine = () => line.replaceChildren(
      `${cur.d.name}五年 `, h('b', null, int(cur.d.total)), ' 人，來自 ', h('b', null, int(cur.d.feeders.length)), ' 所高中與其他來源；前 10 所占 ', h('b', null, f1(cur.d.top10)), '%，其中 ',
      h('b', null, cur.central), ' 所在中部、', h('b', null, cur.inTop20), ' 所是全校前 20 大來源。',
      cur.leftOut > 0 ? `另有 ${cur.leftOut} 所學校也是 ${cur.tenth} 人，和第 10 名同數，依 115、114 學年人數排序後未列入。` : '',
      ' ', h('a', { class: 'link', href: '#dept-' + cur.d.i }, `看${cur.d.name}完整排名 →`));
    fillLine();
    const one = chart((el) => hbars(el, cur.top, {
      value: (f) => f.total, label: (f) => f.s.name, valueText: (f) => `${int(f.total)}（${f1(f.total / cur.d.total * 100)}%）`,
      color: (f) => REGION_COLOR[f.s.region] || OTHER_COLOR, href: (f) => 'school-' + f.s.i,
      tipLines: (f) => [`第 ${cur.top.indexOf(f) + 1} 名　${f.s.name}`, `${countyLabel(f.s)}・進${cur.d.name} ${int(f.total)} 人，占本系 ${f1(f.total / cur.d.total * 100)}%`,
        `111–115 學年：${f.y.join('、')} 人`, `相對全校倍數 ${f1(lift(f, cur.d))}；該校 ${f1(f.total / f.s.total * 100)}% 的東海新生進本系`, '點一下看這所學校'],
      aria: `${cur.d.name}人數最多的 10 所來源高中，顏色是所在地區`,
    }), 'cap');
    const pick = h('select', { id: 'dept-pick', onchange: (e) => { cur = info[+e.target.value]; fillLine(); one._redraw(); } },
      byCollege.map((g) => h('optgroup', { label: g.c }, g.list.map((x) => h('option', { value: x.d.i, selected: x === cur }, x.d.name)))));

    const arch = named('建築系'), music = named('音樂系');
    return [
      h('header', { class: 'page-head' },
        h('h1', null, '各學系的前 10 大來源'),
        h('p', { class: 'lede' }, `各系的第 1 名來源只占該系新生的 ${f1(d3.min(firstShares))}%–${f1(d3.max(firstShares))}%，沒有一個學系倚重少數幾所高中。出現在最多學系前 10 名的是${common[0].s.name}（${common[0].depts.length} 個學系）與${common[1].s.name}（${common[1].depts.length} 個學系）`
          + (arch && music ? `；建築系的前 10 所中只有 ${arch.inTop20} 所、音樂系只有 ${music.inTop20} 所屬於全校前 20 大來源，這些系要經營的是另一群學校。` : '。'))),
      sec('看一個學系', null,
        h('div', { class: 'controls' }, h('label', { class: 'field', for: 'dept-pick' }, '學系', pick)),
        line, regKey, one,
        h('p', { class: 'note' }, '長條是五年進本系的人數，括號是占本系新生的比例，顏色是學校所在地區。名次同數時依 115、114 學年人數再依校名排序。各校多半只有 5–20 人，名次容易因一兩人而變動。')),
      sec('各學系前 10 所占該系新生的比例', '比例越低，表示該系的新生來源越分散。指到長條可看第 1 名來源；點一下看該系完整排名。',
        chart((el) => hbars(el, info.slice().sort((a, b) => b.d.top10 - a.d.top10), {
          value: (x) => x.d.top10, label: (x) => x.d.name, valueText: (x) => f1(x.d.top10) + '%', href: (x) => 'dept-' + x.d.i,
          tipLines: (x) => [`${x.d.name}（${x.d.college}）`, `五年 ${int(x.d.total)} 人，來自 ${int(x.d.feeders.length)} 所高中`,
            `前 10 所占 ${f1(x.d.top10)}%；第 1 名 ${x.top[0].s.name} ${int(x.top[0].total)} 人（${f1(x.firstShare)}%）`,
            `前 10 中 ${x.central} 所在中部、${x.inTop20} 所是全校前 20 大來源`, '點一下看這個學系'],
          aria: '各學系前 10 大來源占該系新生的比例',
        }), 'cap')),
      sec('出現在最多學系前 10 名的高中', `數字是該校進入前 10 名的學系數（共 ${depts.length} 個學系與學程）。指到長條可看是哪些學系。`,
        regKey.cloneNode(true),
        chart((el) => hbars(el, common.slice(0, 15), {
          value: (a) => a.depts.length, label: (a) => a.s.name, valueText: (a) => `${a.depts.length} 系`,
          color: (a) => REGION_COLOR[a.s.region] || OTHER_COLOR, href: (a) => 'school-' + a.s.i,
          tipLines: (a) => [`${a.s.name}（${countyLabel(a.s)}）`, `五年進東海 ${int(a.s.total)} 人，在 ${a.depts.length} 個學系的前 10 名`,
            ...(a.firsts.length ? [`第 1 名：${a.firsts.map((d) => d.name).join('、')}`] : []), ...chunk(a.depts.map((d) => d.name), 7), '點一下看這所學校'],
          aria: '進入最多學系前 10 名的 15 所高中，顏色是所在地區',
        }), 'cap')),
      sec('特別集中進某個系的學校', `在該系前 10 名、進該系 ${SPECIAL_MIN} 人以上，而且占該系的比例是該校在全校比重的 ${SPECIAL_LIFT} 倍以上，共 ${special.length} 組。相對全校倍數 1 表示該校在這個系的比重和在全校一樣；該校進本系 % 是該校五年進東海的新生中進這個系的比例。可以問系上這些學校是否有合作、推薦管道或特定老師。`,
        table([th('學系'), th('高中'), th('進本系人數', 'num'), th('占該系 %', 'num'), th('相對全校倍數', 'num'), th('該校進本系 %', 'num')],
          special.map((z) => h('tr', null, h('td', null, deptLink(z.d)), withGeo(z.f.s), td(int(z.f.total), 'num'), td(f1(z.share), 'num'), td(f1(z.lift), 'num total'), td(f1(z.inDept), 'num'))))),
    ];
  }

  // ───────── 路由 ─────────
  const PAGES = { overview: pageOverview, schools: pageSchools, regions: pageRegions, trends: pageTrends, channels: pageChannels, colleges: pageColleges, depttop: pageDeptTop, share: pageShare, notes: pageNotes };
  let lastKey = null;
  function render(scroll) {
    const key = location.hash.slice(1) || 'overview';
    let content, nav = key, m;
    if ((m = key.match(/^school-(\d+)$/)) && schools[+m[1]]) { content = pageSchool(schools[+m[1]]); nav = 'schools'; }
    else if ((m = key.match(/^dept-(\d+)$/)) && depts[+m[1]]) { content = pageDept(depts[+m[1]]); nav = 'colleges'; }
    else if ((m = key.match(/^county-(\d+)$/)) && counties[+m[1]]) { content = pageCounty(counties[+m[1]]); nav = 'regions'; }
    else if (PAGES[key]) content = PAGES[key]();
    else { content = pageOverview(); nav = 'overview'; }
    const q = mountQ;
    mountQ = [];
    app.replaceChildren(...[content].flat(Infinity).filter(Boolean));
    for (const fn of q) fn();
    document.querySelectorAll('.nav a').forEach((a) => { if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (scroll && key !== lastKey) { window.scrollTo(0, 0); app.focus({ preventScroll: true }); }
    lastKey = key;
  }
  // 頁面寬度改變時重畫圖表
  let resizeTimer = null, lastW = app.clientWidth;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (Math.abs(app.clientWidth - lastW) < 8) return;
      lastW = app.clientWidth;
      document.querySelectorAll('.chart').forEach((el) => { if (el._redraw) el._redraw(); });
    }, 160);
  });
  const dark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  if (dark && dark.addEventListener) dark.addEventListener('change', () => document.querySelectorAll('.chart').forEach((el) => { if (el._redraw) el._redraw(); }));
  window.addEventListener('hashchange', () => render(true));
  document.getElementById('foot').textContent = `資料來源：${D.source}（${int(grand)} 名新生、${int(schools.length)} 個來源）・整理日期 ${D.built}`;
  render(false);
})();

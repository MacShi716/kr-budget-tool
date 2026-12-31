(function () {
'use strict';

/* ---------- 常量 ---------- */
var CURS = ['KRW', 'CNY', 'USD'];
var SYM = { KRW: '₩', CNY: '¥', USD: '$' };
var ICONS = {
  '食堂': '<path d="M6 3v6a2 2 0 0 0 4 0V3M8 3v18M17 21V3c-2 1-3.5 3.5-3.5 7 0 2 1 3 3.5 3"/>',
  '咖啡': '<path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M7 3v2M10 3v2M13 3v2"/>',
  '交通': '<path d="M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9H4zM4 11h16M7 16v3M17 16v3"/><circle cx="8" cy="13.5" r=".6"/><circle cx="16" cy="13.5" r=".6"/>',
  '房租': '<path d="M3 11l9-8 9 8M5 9.5V20h14V9.5M10 20v-6h4v6"/>',
  '话费': '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
  '网购': '<path d="M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8"/>',
  '其他': '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>'
};
var CATS = ['食堂', '咖啡', '交通', '房租', '话费', '网购', '其他'];
var LS_DATA = 'krb.data.v1', LS_THEME = 'krb.theme', LS_CHART = 'krb.chart';
var DEFAULT_RATES = { CNY: 190, USD: 1400 };
var DEFAULT_BUDGET_KRW = 1000000;

function catIdx(c) { var i = CATS.indexOf(c); return i < 0 ? 6 : i; }
function icon(cat, size) {
  size = size || 18;
  return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[cat] + '</svg>';
}
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function $(id) { return document.getElementById(id); }

/* ---------- 存储（localStorage，不可用时退回内存） ---------- */
var mem = {};
var store = (function () {
  try { localStorage.setItem('__krb', '1'); localStorage.removeItem('__krb'); return localStorage; }
  catch (e) { return { getItem: function (k) { return k in mem ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); }, removeItem: function (k) { delete mem[k]; } }; }
})();

/* ---------- 日期工具 ---------- */
function pad(n) { return (n < 10 ? '0' : '') + n; }
function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function dim(y, m) { return new Date(y, m, 0).getDate(); } // m: 1-12
function validDate(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false;
  var y = +m[1], mo = +m[2], d = +m[3];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= dim(y, mo) && y >= 1990 && y <= 2100;
}
function normDate(s) {
  s = String(s || '').trim();
  var m = /^(\d{4})[-\/.年](\d{1,2})[-\/.月](\d{1,2})日?(?:[ T].*)?$/.exec(s);
  if (!m) return null;
  var out = m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
  return validDate(out) ? out : null;
}

/* ---------- 状态 ---------- */
var state, view;

function defaultSettings() {
  return { base: 'KRW', rates: { CNY: DEFAULT_RATES.CNY, USD: DEFAULT_RATES.USD }, budgetKRW: DEFAULT_BUDGET_KRW, catBudgetKRW: {} };
}
var uid = (function () { var n = 0; return function () { n++; return 'e' + Date.now().toString(36) + n.toString(36) + Math.random().toString(36).slice(2, 6); }; })();

function sampleEntries() {
  var T = [
    [0, '食堂', 4500, 'KRW', '学生食堂午餐'], [0, '咖啡', 4800, 'KRW', '美式咖啡'],
    [1, '交通', 1550, 'KRW', '地铁'], [1, '食堂', 6500, 'KRW', '晚餐 韩式拌饭'],
    [2, '网购', 38, 'CNY', '拼多多 收纳盒'], [2, '咖啡', 5200, 'KRW', '拿铁'],
    [3, '食堂', 4500, 'KRW', '学生食堂午餐'], [3, '交通', 2800, 'KRW', '公交换乘'],
    [4, '食堂', 8900, 'KRW', '外卖 炸鸡'], [5, '咖啡', 4300, 'KRW', '图书馆旁咖啡'],
    [6, '话费', 33000, 'KRW', '本月手机话费'], [7, '网购', 12.99, 'USD', '数据线'],
    [8, '食堂', 5000, 'KRW', '午餐'], [9, '交通', 1400, 'KRW', '地铁'],
    [10, '咖啡', 5500, 'KRW', '下午茶'], [11, '房租', 350000, 'KRW', '月租（示例）'],
    [12, '网购', -52, 'CNY', '拼多多 退款'], [14, '食堂', 7000, 'KRW', '聚餐'],
    [16, '交通', 20000, 'KRW', '交通卡充值'], [18, '咖啡', 4800, 'KRW', '美式'],
    [21, '食堂', 4500, 'KRW', '午餐'], [24, '话费', 33000, 'KRW', '上月话费'],
    [27, '房租', 350000, 'KRW', '上月月租（示例）'], [31, '网购', 89, 'CNY', '拼多多 生活用品'],
    [35, '其他', 15000, 'KRW', '复印打印']
  ];
  var now = new Date();
  return T.map(function (t) {
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - t[0]);
    return { id: uid(), date: dateStr(d), cat: t[1], amount: t[2], cur: t[3], note: t[4], sample: true };
  });
}

function load() {
  var raw = store.getItem(LS_DATA);
  if (raw) {
    try {
      var o = JSON.parse(raw);
      if (o && Array.isArray(o.entries) && o.settings) {
        var s = defaultSettings(), os = o.settings;
        if (CURS.indexOf(os.base) >= 0) s.base = os.base;
        if (os.rates && os.rates.CNY > 0) s.rates.CNY = +os.rates.CNY;
        if (os.rates && os.rates.USD > 0) s.rates.USD = +os.rates.USD;
        if (os.budgetKRW >= 0) s.budgetKRW = +os.budgetKRW;
        if (os.catBudgetKRW && typeof os.catBudgetKRW === 'object') {
          CATS.forEach(function (c) { if (os.catBudgetKRW[c] > 0) s.catBudgetKRW[c] = +os.catBudgetKRW[c]; });
        }
        var es = []; o.entries.forEach(function (e) { var r = sanitize(e); if (r.entry) { r.entry.id = e.id || r.entry.id; r.entry.sample = !!e.sample; es.push(r.entry); } });
        return { entries: es, settings: s };
      }
    } catch (e) { /* fall through */ }
  }
  return { entries: sampleEntries(), settings: defaultSettings() };
}
function save() {
  try { store.setItem(LS_DATA, JSON.stringify({ version: 1, entries: state.entries, settings: state.settings })); } catch (e) { /* 配额满等 */ }
}

function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return { error: '不是有效记录' };
  var date = normDate(raw.date);
  if (!date) return { error: '日期无效' };
  var cur = String(raw.cur || '').toUpperCase();
  if (CURS.indexOf(cur) < 0) return { error: '币种无效' };
  var amount = typeof raw.amount === 'number' ? raw.amount : parseFloat(String(raw.amount).replace(/[,，\s]/g, '').replace(/^[¥₩$]/, ''));
  if (!isFinite(amount) || amount === 0 || Math.abs(amount) > 1e12) return { error: '金额无效' };
  amount = Math.round(amount * 100) / 100;
  var cat = CATS.indexOf(raw.cat) >= 0 ? raw.cat : '其他';
  var note = String(raw.note == null ? '' : raw.note).slice(0, 80);
  return { entry: { id: uid(), date: date, cat: cat, amount: amount, cur: cur, note: note, sample: !!raw.sample } };
}

/* ---------- 汇率与格式化 ---------- */
function toKRW(cur) { return cur === 'KRW' ? 1 : state.settings.rates[cur]; }
function conv(v, from, to) { return v * toKRW(from) / toKRW(to); }
function fmt(v, cur, opt) {
  opt = opt || {};
  var neg = v < 0, a = Math.abs(v), s;
  if (cur === 'KRW') { a = Math.round(a); s = a.toLocaleString('en-US'); }
  else s = a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (neg && (cur === 'KRW' ? a === 0 : a < 0.005)) neg = false;
  return (neg ? '-' : (opt.plus && v > 0 ? '+' : '')) + SYM[cur] + s;
}
/* 金额显示规则（只改显示，不改存储：支出存正数、收入/退款存负数）
   支出 / 净支出不带符号（₩4,500），收入 / 净收入带 +（+¥52.00）。
   用于明细、Toast、3D 明细卡合计与分类、日历读屏标签、趋势图提示、3D 悬停提示、分类图例、本月已花。 */
function fmtEntry(v, cur) {
  var t = fmt(Math.abs(v), cur);
  return v < 0 ? '+' + t : t;
}
function compact(v, cur) {
  var a = Math.abs(v), s;
  if (cur === 'KRW') {
    if (a >= 10000) { s = (a / 10000).toFixed(a >= 100000 ? 0 : 1).replace(/\.0$/, '') + '万'; }
    else s = String(Math.round(a));
  } else {
    if (a >= 1000) s = (a / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    else s = a >= 10 ? String(Math.round(a)) : a.toFixed(1).replace(/\.0$/, '');
  }
  return s;
}
function base() { return state.settings.base; }
function inBase(e) { return conv(e.amount, e.cur, base()); }
function numStr(v, cur) { return cur === 'KRW' ? String(Math.round(v)) : String(Math.round(v * 100) / 100); }

/* ---------- 统计 ---------- */
function ymOf(date) { return date.slice(0, 7); }
function monthStats() {
  var ym = view.ym, y = +ym.slice(0, 4), m = +ym.slice(5, 7), n = dim(y, m);
  var days = [], dcat = [], dcnt = [], cats = {}, total = 0, count = 0, i;
  for (i = 0; i <= n; i++) { days.push(0); dcat.push([0, 0, 0, 0, 0, 0, 0]); dcnt.push(0); }
  CATS.forEach(function (c) { cats[c] = 0; });
  state.entries.forEach(function (e) {
    if (ymOf(e.date) !== ym) return;
    var v = inBase(e);
    var di = +e.date.slice(8, 10); days[di] += v; dcat[di][catIdx(e.cat)] += v; dcnt[di]++; cats[e.cat] += v; total += v; count++;
  });
  return { y: y, m: m, n: n, days: days, dcat: dcat, dcnt: dcnt, cats: cats, total: total, count: count };
}

/* ---------- 渲染 ---------- */
var stats, flashId = null, toastTimer = 0;
function dismissToast() {
  var host = $('toastHost');
  clearTimeout(toastTimer);
  host.innerHTML = '';
}
function toast(text, opt) {
  opt = opt || {};
  var host = $('toastHost'); clearTimeout(toastTimer);
  host.innerHTML = '';
  var el = document.createElement('div'); el.className = 'toast' + (opt.kind ? ' ' + opt.kind : '');
  var sp = document.createElement('span'); sp.className = 'toast-text'; sp.textContent = text; el.appendChild(sp);
  if (opt.action) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'toast-act'; b.textContent = opt.action.label;
    b.addEventListener('click', function () { dismissToast(); opt.action.fn(); });
    el.appendChild(b);
  }
  var exitBtn = document.createElement('button');
  exitBtn.type = 'button'; exitBtn.className = 'btn-exit'; exitBtn.textContent = '退出';
  exitBtn.setAttribute('aria-keyshortcuts', 'Escape');
  exitBtn.setAttribute('title', '退出提示（Esc）');
  exitBtn.addEventListener('click', function () { dismissToast(); });
  el.appendChild(exitBtn);
  host.appendChild(el);
  toastTimer = setTimeout(function () {
    el.classList.add('out');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 200);
  }, opt.ms || 3200);
}
function entryLabel(e) { return e.cat + ' ' + fmtEntry(e.amount, e.cur) + (e.note ? ' · ' + e.note : ''); }
function renderAll() { stats = monthStats(); renderTop(); renderBudget(); renderCal(); renderCharts(); renderList(); renderSample(); renderConv(); render3D(); }

function renderTop() {
  $('monthLabel').textContent = stats.y + ' 年 ' + stats.m + ' 月';
  var b = base();
  Array.prototype.forEach.call($('baseSeg').querySelectorAll('button'), function (btn) { btn.setAttribute('aria-pressed', String(btn.getAttribute('data-base') === b)); });
  $('budUnit').textContent = b;
}

function budState(pct) { return pct > 100 ? 'over' : pct > 80 ? 'warn' : 'safe'; }
function renderBudget() {
  var b = base(), spent = stats.total, bud = state.settings.budgetKRW / toKRW(b);
  var bar = $('budBar'), fill = $('budFill'), pill = $('budPill');
  $('budSpent').textContent = fmtEntry(spent, b);
  if (!(bud > 0)) {
    $('budOf').textContent = '尚未设置本月总预算';
    bar.setAttribute('data-state', 'safe'); bar.setAttribute('aria-valuenow', '0'); fill.style.width = '0%';
    pill.textContent = '未设预算'; pill.setAttribute('data-state', 'none');
    $('budDaily').textContent = '在下方填写总预算后显示进度和每日可花额度。';
    renderCatBudHints();
    return;
  }
  var pct = Math.max(0, spent / bud * 100), st = budState(pct);
  $('budOf').textContent = '预算 ' + fmt(bud, b) + ' · 剩余 ' + fmt(bud - spent, b);
  bar.setAttribute('data-state', st);
  bar.setAttribute('aria-valuenow', String(Math.min(100, Math.round(pct))));
  fill.style.width = Math.min(100, pct) + '%';
  pill.setAttribute('data-state', st);
  pill.textContent = (pct > 100 ? '超支 ' : '已用 ') + Math.round(pct) + '%' + (st === 'warn' ? ' · 注意' : '');
  var now = new Date(), cur = now.getFullYear() * 12 + now.getMonth(), vw = stats.y * 12 + stats.m - 1;
  var left = bud - spent, txt;
  if (vw < cur) txt = '该月已结束，' + (left >= 0 ? '结余 ' + fmt(left, b) : '超支 ' + fmt(-left, b)) + '。';
  else {
    var daysLeft = vw === cur ? stats.n - now.getDate() + 1 : stats.n;
    if (left <= 0) txt = '已超支 ' + fmt(-left, b) + '，本月剩余 ' + daysLeft + ' 天建议不再支出。';
    else txt = '剩余 ' + daysLeft + ' 天，平均每天最多可花 ' + fmt(left / daysLeft, b) + '。';
  }
  $('budDaily').textContent = txt;
  renderCatBudHints();
}
function renderCatBudHints() { /* 分类预算进度在图例中展示 */ }

function renderCal() {
  var y = stats.y, m = stats.m, first = new Date(y, m - 1, 1).getDay(); // 0=日
  var lead = (first + 6) % 7, today = todayStr(), html = '', i, b = base();
  for (i = 0; i < lead; i++) html += '<div class="cal-cell empty" aria-hidden="true"></div>';
  for (var d = 1; d <= stats.n; d++) {
    var ds = y + '-' + pad(m) + '-' + pad(d), v = stats.days[d];
    var has = state.entries.some(function (e) { return e.date === ds; });
    var cls = 'cal-cell' + (ds === today ? ' today' : '') + (view.day === ds ? ' sel' : '') + (ds > today ? ' future' : '');
    var badge = '';
    if (has) {
      var bc = v < 0 ? 'badge inc' : (v < (b === 'KRW' ? 10000 : conv(10000, 'KRW', b)) ? 'badge low' : 'badge');
      badge = '<span class="' + bc + '">' + (v < 0 ? '+' : '') + compact(v, b) + '</span>';
    }
    html += '<button type="button" class="' + cls + '" data-day="' + ds + '" aria-pressed="' + (view.day === ds) + '" aria-label="' + m + '月' + d + '日' + (has ? (v < 0 ? '，净收入 ' : '，支出 ') + fmtEntry(v, b) : '，无记录') + '"><span class="dn">' + d + '</span>' + badge + '</button>';
  }
  $('calGrid').innerHTML = html;
}

function renderCharts() {
  var b = base(), R = 70, C = 2 * Math.PI * R, parts = [], sum = 0;
  CATS.forEach(function (c) { if (stats.cats[c] > 0) { parts.push({ c: c, v: stats.cats[c] }); sum += stats.cats[c]; } });
  var svg = '<circle class="donut-ring donut-bg" cx="100" cy="100" r="' + R + '"/>', off = 0;
  parts.forEach(function (p) {
    var len = p.v / sum * C;
    svg += '<circle class="donut-ring donut-seg cat-' + catIdx(p.c) + '" cx="100" cy="100" r="' + R + '" stroke-dasharray="' + Math.max(0, len - (parts.length > 1 ? 2 : 0)).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 100 100)"><title>' + p.c + ' ' + fmt(p.v, b) + '</title></circle>';
    off += len;
  });
  svg += '<text class="donut-t1" x="100" y="94">本月支出</text><text class="donut-t2" x="100" y="114">' + (sum > 0 ? fmt(sum, b) : '—') + '</text>';
  $('donut').innerHTML = svg;

  var lg = '';
  CATS.forEach(function (c) {
    var v = stats.cats[c], cb = state.settings.catBudgetKRW[c] ? state.settings.catBudgetKRW[c] / toKRW(b) : 0;
    if (v === 0 && !cb) return;
    var share = sum > 0 && v > 0 ? Math.round(v / sum * 100) : 0, bar = '', tag = '';
    if (cb > 0) {
      var pc = Math.max(0, v / cb * 100);
      bar = '<div class="mini' + (pc > 100 ? ' over' : '') + '"><i data-w="' + Math.min(100, pc).toFixed(1) + '"></i></div>';
      tag = '<div class="tg">目标 ' + fmt(cb, b) + ' · 已用 ' + Math.round(pc) + '%' + (pc > 100 ? '（超出）' : '') + '</div>';
    } else if (sum > 0 && v > 0) {
      bar = '<div class="mini"><i data-w="' + share + '"></i></div>';
    }
    lg += '<li class="cat-' + catIdx(c) + '"><span class="ic">' + icon(c, 16) + '</span><span class="nm">' + c + '<small>' + (v > 0 ? share + '%' : '') + '</small></span><span class="am">' + fmtEntry(v, b) + '</span>' + bar + tag + '</li>';
  });
  if (!lg) lg = '<li class="empty">本月还没有记录，记一笔就能看到分类占比。</li>';
  var ul = $('legend'); ul.innerHTML = lg;
  Array.prototype.forEach.call(ul.querySelectorAll('i[data-w]'), function (el) { el.style.width = el.getAttribute('data-w') + '%'; });

  // 每日趋势柱状图
  var W = Math.max(300, Math.min(640, Math.round($('trend').parentNode.clientWidth || 640))), H = 190, L = 40, Rr = 8, T = 14, B = 24, n = stats.n, max = 0, d;
  for (d = 1; d <= n; d++) if (stats.days[d] > max) max = stats.days[d];
  if (max <= 0) max = b === 'KRW' ? 10000 : 10;
  max = niceMax(max);
  var bw = (W - L - Rr) / n, ch = H - T - B, t = '', today = todayStr(), tot = 0, active = 0;
  for (var g = 0; g <= 2; g++) {
    var yy = T + ch - ch * g / 2;
    t += '<line class="tr-grid" x1="' + L + '" x2="' + (W - Rr) + '" y1="' + yy + '" y2="' + yy + '"/><text class="tr-txt" x="' + (L - 6) + '" y="' + (yy + 3) + '" text-anchor="end">' + compact(max * g / 2, b) + '</text>';
  }
  for (d = 1; d <= n; d++) {
    var ds = stats.y + '-' + pad(stats.m) + '-' + pad(d), v = Math.max(0, stats.days[d]), h = v / max * ch, x = L + (d - 1) * bw;
    if (v > 0) { tot += v; }
    if (ds <= today) active++;
    t += '<rect class="tr-bar' + (view.day === ds ? ' sel' : '') + (ds > today ? ' future' : '') + '" data-day="' + ds + '" x="' + (x + bw * 0.15).toFixed(2) + '" y="' + (T + ch - Math.max(h, v > 0 ? 1.5 : 0)).toFixed(2) + '" width="' + (bw * 0.7).toFixed(2) + '" height="' + Math.max(h, v > 0 ? 1.5 : 0).toFixed(2) + '" rx="2"><title>' + stats.m + '月' + d + '日 ' + fmtEntry(stats.days[d], b) + '</title></rect>';
    if (d === 1 || d % 5 === 0 || (d === n && n % 5 >= 3)) t += '<text class="tr-txt" x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle">' + d + '</text>';
  }
  var avgDen = (stats.y === new Date().getFullYear() && stats.m === new Date().getMonth() + 1) ? Math.max(1, new Date().getDate()) : n;
  if (tot > 0) {
    var ay = T + ch - (tot / avgDen) / max * ch;
    t += '<line class="tr-avg" x1="' + L + '" x2="' + (W - Rr) + '" y1="' + ay.toFixed(1) + '" y2="' + ay.toFixed(1) + '"/><text class="tr-txt" x="' + (W - Rr) + '" y="' + (ay - 4).toFixed(1) + '" text-anchor="end">日均 ' + compact(tot / avgDen, b) + '</text>';
  }
  $('trend').setAttribute('viewBox', '0 0 ' + W + ' ' + H); $('trend').innerHTML = t;
}
function niceMax(v) {
  var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
  var nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * p;
}

function renderList() {
  var b = base(), list = state.entries.filter(function (e) { return view.day ? e.date === view.day : ymOf(e.date) === view.ym; });
  list.sort(function (a, c) { return a.date < c.date ? 1 : a.date > c.date ? -1 : 0; });
  var chip = $('filterChip');
  if (view.day) { chip.hidden = false; $('filterText').textContent = '仅显示 ' + view.day + ' 的记录'; } else chip.hidden = true;
  $('listCount').textContent = list.length + ' 条' + (view.day ? '' : ' · 本月');
  if (!list.length) { $('entryList').innerHTML = '<li class="empty-tip">' + (view.day ? '这天没有记录' : '本月还没有记录') + '</li>'; return; }
  $('entryList').innerHTML = list.map(function (e) {
    var inc = e.amount < 0, orig = fmtEntry(e.amount, e.cur), second = e.cur !== b ? '<small>≈ ' + fmtEntry(inBase(e), b) + '</small>' : '';
    return '<li class="cat-' + catIdx(e.cat) + (e.id === flashId ? ' row-new' : '') + '" data-id="' + esc(e.id) + '"><span class="ic">' + icon(e.cat, 18) + '</span><div><div class="t"><span class="tt">' + esc(e.cat) + (e.note ? ' · ' + esc(e.note) : '') + '</span>' + (e.sample ? '<span class="tag">示例</span>' : '') + '</div><div class="d">' + e.date + (inc ? ' · 收入/退款' : '') + '</div></div><div class="a' + (inc ? ' inc' : '') + '">' + orig + second + '</div><button type="button" class="del" data-del="' + e.id + '" aria-label="删除这条记录">×</button></li>';
  }).join('');
}

function renderSample() {
  var n = state.entries.filter(function (e) { return e.sample; }).length;
  $('sampleText').textContent = n ? '当前含 ' + n + ' 条「示例数据」（虚构，非真实账单），可一键清除。' : '示例数据已清除。想看看效果可以随时恢复。';
  $('btnClearSample').disabled = !n;
}

function renderConv() {
  var amt = parseFloat($('cvAmount').value), from = $('cvFrom').value;
  if (!isFinite(amt)) { $('cvOut').innerHTML = '<li>请输入金额</li>'; return; }
  $('cvOut').innerHTML = CURS.map(function (c) { return '<li class="' + (c === from ? 'src' : '') + '"><small>' + c + '</small>' + fmt(conv(amt, from, c), c) + '</li>'; }).join('');
}

/* ---------- 输入同步 ---------- */
function syncInputs() {
  var b = base();
  $('rateCNY').value = state.settings.rates.CNY; $('rateUSD').value = state.settings.rates.USD;
  $('budTotal').value = state.settings.budgetKRW > 0 ? numStr(state.settings.budgetKRW / toKRW(b), b) : '';
  CATS.forEach(function (c) {
    var el = $('cb-' + catIdx(c)), v = state.settings.catBudgetKRW[c];
    el.value = v ? numStr(v / toKRW(b), b) : '';
  });
}

/* ---------- v2：3D 立体月历地形 ---------- */
var chartMode = '2d', terrain = null, t3State = 'idle', closedDay = null, WD = ['日', '一', '二', '三', '四', '五', '六'];
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function terrainColors() {
  var cats = [], i; for (i = 0; i < 7; i++) cats.push(cssVar('--c' + i));
  var th = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  return { theme: th, cats: cats, income: cssVar('--income'), primary: cssVar('--primary'), sky: cssVar('--t-sky'), plinth: cssVar('--t-plinth'), tile: cssVar('--t-tile'), grid: cssVar('--t-grid'),
    label: cssVar('--t-label'), labelDim: cssVar('--t-label-dim'), beacon: cssVar('--t-beacon'), todayBg: cssVar('--t-today') };
}
function terrainData() {
  var b = base(), n = stats.n, bud = state.settings.budgetKRW / toKRW(b), per = bud > 0 ? bud / n : 0, days = [null], d, i;
  for (d = 1; d <= n; d++) {
    var ds = stats.y + '-' + pad(stats.m) + '-' + pad(d), v = stats.days[d], best = -1, bv = 0;
    for (i = 0; i < 7; i++) if (stats.dcat[d][i] > bv + 1e-9) { bv = stats.dcat[d][i]; best = i; }
    days.push({ ds: ds, v: v, cat: v > 0 ? best : -1, count: stats.dcnt[d], over: per > 0 && v > per, total: fmtEntry(v, b), catName: v > 0 && best >= 0 ? CATS[best] : '',
      title: stats.m + '月' + d + '日 周' + WD[new Date(stats.y, stats.m - 1, d).getDay()] });
  }
  return { y: stats.y, m: stats.m, n: n, lead: (new Date(stats.y, stats.m - 1, 1).getDay() + 6) % 7, today: todayStr(), sel: view.day, perDay: per, perDayText: per > 0 ? fmt(per, b) : '', days: days, colors: terrainColors() };
}
function setT3(st) { t3State = st; $('pane3d').setAttribute('data-state', st); }
function loadTerrain(cb) {
  if (window.KRTerrain) { cb(); return; }
  var s = document.createElement('script'); s.src = './terrain.js';
  s.onload = function () { cb(); }; s.onerror = function () { cb(new Error('load')); };
  document.head.appendChild(s);
}
function ensureTerrain() {
  if (terrain || t3State === 'loading') return;
  if (t3State === 'fallback') { return; }
  setT3('loading');
  loadTerrain(function (err) {
    var t = null;
    if (!err && window.KRTerrain) {
      try { t = window.KRTerrain.create($('stage3d'), { onPick: pick3D, onCamera: syncPresetBtns, onLost: function () { setT3('fallback'); $('fallback3d').hidden = false; $('stage3d').hidden = true; }, onRestored: function () { setT3('ready'); $('fallback3d').hidden = true; $('stage3d').hidden = false; render3D(); } }); } catch (e) { t = null; }
    }
    if (!t) { setT3('fallback'); $('stage3d').hidden = true; $('fallback3d').hidden = false; $('legend3d').innerHTML = ''; return; }
    terrain = t; $('load3d').hidden = true; setT3('ready'); window.__krb3d = { state: function () { return terrain.getState(); }, project: function (ds) { return terrain.project(ds); } };
    terrain.setActive(chartMode === '3d'); render3D();
  });
}
function pick3D(ds) { view.day = view.day === ds ? null : ds; renderAll(); }
function syncPresetBtns(p) {
  Array.prototype.forEach.call($('presetSeg').querySelectorAll('button'), function (bt) { bt.setAttribute('aria-pressed', String(bt.getAttribute('data-preset') === p)); });
}
function setChartMode(mode, persist) {
  chartMode = mode;
  Array.prototype.forEach.call($('chartSeg').querySelectorAll('button'), function (bt) { bt.setAttribute('aria-pressed', String(bt.getAttribute('data-mode') === mode)); });
  $('pane2d').hidden = mode !== '2d'; $('pane3d').hidden = mode !== '3d';
  if (persist) { try { store.setItem(LS_CHART, mode); } catch (e) {} }
  if (mode === '3d') { ensureTerrain(); if (terrain) terrain.setActive(true); render3D(); }
  else { if (terrain) terrain.setActive(false); if (stats) renderCharts(); }
}
function exit3DView() {
  if (chartMode !== '3d') return false;
  setChartMode('2d', true);
  toast('已退出 3D 立体月历地形', { kind: 'ok' });
  return true;
}
function render3D() {
  if (chartMode !== '3d' || !stats) return;
  var dt = terrainData(), over = 0, i, lg = '', b = base();
  for (i = 1; i <= dt.n; i++) if (dt.days[i].over) over++;
  CATS.forEach(function (c, k) { lg += '<li class="cat-' + k + '"><i></i>' + c + '</li>'; });
  lg += '<li class="warn"><i></i>红色顶灯 = 超过日均预算' + (dt.perDay > 0 ? ' ' + fmt(dt.perDay, b) : '（未设预算）') + '</li>';
  $('legend3d').innerHTML = lg;
  $('note3d').textContent = '柱高 = 当天净支出（按平方根缩放，便于小额也看得见）· 颜色 = 当天支出最多的分类 · 本月 ' + over + ' 天超过日均预算。';
  $('empty3d').hidden = stats.count > 0;
  if (terrain) { terrain.update(dt); var cv = $('stage3d').querySelector('canvas'); if (cv) cv.setAttribute('aria-label', '3D 立体月历地形：' + stats.y + '年' + stats.m + '月，共 ' + over + ' 天超过日均预算'); }
  renderDayCard();
}
function renderDayCard() {
  var card = $('dayCard'), d = view.day;
  if (!d) closedDay = null;
  if (chartMode !== '3d' || !d || d === closedDay || ymOf(d) !== view.ym) { card.hidden = true; return; }
  var b = base(), list = state.entries.filter(function (e) { return e.date === d; }), cats = [0, 0, 0, 0, 0, 0, 0], tot = 0;
  list.forEach(function (e) { var v = inBase(e); cats[catIdx(e.cat)] += v; tot += v; });
  var dn = +d.slice(8, 10), per = state.settings.budgetKRW > 0 ? state.settings.budgetKRW / toKRW(b) / stats.n : 0;
  $('dcTitle').textContent = stats.m + '月' + dn + '日 周' + WD[new Date(stats.y, stats.m - 1, dn).getDay()];
  $('dcOver').hidden = !(per > 0 && tot > per);
  $('dcTotal').textContent = fmtEntry(tot, b);
  $('dcCats').innerHTML = cats.map(function (v, i) { return v !== 0 ? '<li class="cat-' + i + '"><i></i>' + CATS[i] + ' ' + fmtEntry(v, b) + '</li>' : ''; }).join('');
  $('dcList').innerHTML = list.length ? list.map(function (e) { return '<li class="cat-' + catIdx(e.cat) + '"><span>' + esc(e.cat) + (e.note ? ' · ' + esc(e.note) : '') + '</span><span>' + fmtEntry(e.amount, e.cur) + '</span></li>'; }).join('') : '<li><span class="none">这天没有记录</span></li>';
  card.hidden = false;
}

/* ---------- 动作 ---------- */
function setMsg(el, text, kind) { el.textContent = text; el.className = 'msg' + (kind ? ' ' + kind : ''); }
function commit(flash) { flashId = flash || null; save(); renderAll(); flashId = null; }

var confirmWait = null, confirmPrevFocus = null, appExited = false;
function isOpen(el) { return el && !el.hidden; }
function closeDayCard() {
  if ($('dayCard').hidden) return false;
  closedDay = view.day; renderDayCard();
  toast('已退出当天明细', { kind: 'ok' });
  return true;
}
function clearDayFilter(feedback) {
  if (!view.day) return false;
  view.day = null; closedDay = null; renderAll();
  if (feedback !== false) toast('已退出当天筛选', { kind: 'ok' });
  return true;
}
function closeCatBud() {
  var d = $('catBudDetails');
  if (!d.open) return false;
  d.open = false;
  toast('已退出分类预算', { kind: 'ok' });
  return true;
}
function openConfirm(text, onOk) {
  confirmWait = onOk;
  confirmPrevFocus = document.activeElement;
  $('confirmText').textContent = text;
  $('confirmDlg').hidden = false;
  $('confirmExit').focus();
}
function closeConfirm(ok) {
  if ($('confirmDlg').hidden) return false;
  $('confirmDlg').hidden = true;
  var fn = confirmWait; confirmWait = null;
  if (confirmPrevFocus && confirmPrevFocus.focus) { try { confirmPrevFocus.focus(); } catch (e) {} }
  confirmPrevFocus = null;
  if (ok && fn) fn();
  else toast('已退出确认操作', { kind: 'ok' });
  return true;
}
function showExited() {
  appExited = true;
  document.body.classList.add('is-exited');
  $('exitedScreen').hidden = false;
  document.title = '已退出 · 留学记账本';
  $('btnReenter').focus();
}
function exitApp() {
  save();
  try { window.close(); } catch (e) {}
  if (window.closed) return;
  showExited();
}
function reenterApp() {
  appExited = false;
  document.body.classList.remove('is-exited');
  $('exitedScreen').hidden = true;
  document.title = '留学记账本 · 中韩多币种记账与预算';
  toast('已重新进入留学记账本', { kind: 'ok' });
  $('btnExit').focus();
}
function handleEscape(ev) {
  if (ev.key !== 'Escape') return;
  if (appExited) { ev.preventDefault(); return; }
  if (isOpen($('confirmDlg'))) { ev.preventDefault(); closeConfirm(false); return; }
  if ($('toastHost').children.length) { ev.preventDefault(); dismissToast(); return; }
  if (isOpen($('dayCard'))) { ev.preventDefault(); closeDayCard(); return; }
  if (view.day) { ev.preventDefault(); clearDayFilter(); return; }
  if ($('catBudDetails').open) { ev.preventDefault(); closeCatBud(); return; }
  if (chartMode === '3d') { ev.preventDefault(); exit3DView(); return; }
  var ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT' || ae.tagName === 'TEXTAREA')) {
    ev.preventDefault(); ae.blur(); return;
  }
  ev.preventDefault();
  exitApp();
}

function addEntry(ev) {
  ev.preventDefault();
  var amt = parseFloat($('fAmount').value), msg = $('fMsg');
  if (!isFinite(amt) || amt <= 0) { setMsg(msg, '请输入大于 0 的金额（收入/退款用下面的开关）。', 'err'); $('fAmount').focus(); return; }
  var date = $('fDate').value;
  if (!validDate(date)) { setMsg(msg, '请选择有效日期。', 'err'); return; }
  var cat = (document.querySelector('input[name="fcat"]:checked') || {}).value || '其他';
  var inc = $('fIncome').checked;
  var r = sanitize({ date: date, cat: cat, amount: inc ? -amt : amt, cur: $('fCur').value, note: $('fNote').value.trim() });
  if (r.error) { setMsg(msg, r.error, 'err'); return; }
  state.entries.push(r.entry);
  view.ym = ymOf(date); view.day = null;
  $('fAmount').value = ''; $('fNote').value = ''; $('fIncome').checked = false;
  commit(r.entry.id);
  toast('已记一笔 · ' + entryLabel(r.entry), { kind: 'ok' });
  setMsg(msg, '已添加：' + cat + ' ' + fmtEntry(r.entry.amount, r.entry.cur) + '（' + date + '）', 'ok');
  $('fAmount').focus();
}

function download(name, text, mime) {
  var blob = new Blob([text], { type: mime }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function stamp() { return todayStr().replace(/-/g, ''); }

function exportJson() {
  var o = { app: 'kr-budget-tool', version: 1, exportedAt: new Date().toISOString(), settings: state.settings, entries: state.entries };
  download('留学记账_备份_' + stamp() + '.json', JSON.stringify(o, null, 2), 'application/json');
  setMsg($('importMsg'), '已导出 JSON 备份：' + state.entries.length + ' 条记录 + 汇率/预算设置。', 'ok');
}
function csvCell(v) {
  v = String(v);
  if (/^[=+@]/.test(v)) v = "'" + v;
  return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
function exportCsv() {
  var rows = [['日期', '分类', '金额', '币种', '类型', '备注', '折合韩元', '来源']];
  state.entries.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function (e) {
    rows.push([e.date, e.cat, e.amount, e.cur, e.amount < 0 ? '收入/退款' : '支出', e.note, Math.round(conv(e.amount, e.cur, 'KRW')), e.sample ? '示例' : '自己']);
  });
  var text = '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  download('留学记账_明细_' + stamp() + '.csv', text, 'text/csv;charset=utf-8');
  setMsg($('importMsg'), '已导出 CSV：' + state.entries.length + ' 条记录（UTF-8 带 BOM，Excel 可直接打开）。', 'ok');
}

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  var rows = [], row = [], cell = '', q = false, i, c;
  for (i = 0; i < text.length; i++) {
    c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
}
var HEAD = { date: ['日期', 'date'], cat: ['分类', '类别', 'category', 'cat'], amount: ['金额', 'amount'], cur: ['币种', '货币', 'currency', 'cur'], type: ['类型', 'type'], note: ['备注', 'note', 'memo'], src: ['来源', 'source'] };
function csvToRaw(rows) {
  if (rows.length < 2) return { error: 'CSV 里没有数据行' };
  var head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); }), idx = {};
  Object.keys(HEAD).forEach(function (k) { idx[k] = -1; HEAD[k].forEach(function (nme) { var j = head.indexOf(nme); if (j >= 0 && idx[k] < 0) idx[k] = j; }); });
  if (idx.date < 0 || idx.amount < 0) return { error: 'CSV 缺少「日期」或「金额」列（需要表头）' };
  var out = rows.slice(1).map(function (r) {
    var amount = parseFloat(String(r[idx.amount] || '').replace(/[,，\s]/g, '').replace(/^[¥₩$]/, ''));
    var type = idx.type >= 0 ? String(r[idx.type] || '') : '';
    if (isFinite(amount) && amount > 0 && /收入|退款|income|refund/i.test(type)) amount = -amount;
    var note = idx.note >= 0 ? String(r[idx.note] || '') : '';
    if (/^'[=+@]/.test(note)) note = note.slice(1);
    return { date: r[idx.date], cat: idx.cat >= 0 ? String(r[idx.cat] || '').trim() : '其他', amount: isNaN(amount) ? NaN : amount, cur: idx.cur >= 0 ? String(r[idx.cur] || 'KRW').trim() || 'KRW' : 'KRW', note: note, sample: idx.src >= 0 && String(r[idx.src]).trim() === '示例' };
  });
  return { raw: out };
}
function key(e) { return [e.date, e.cur, e.amount, e.cat, e.note].join('|'); }

function importText(name, text) {
  var raw, settings = null, errs = [], isJson = /\.json$/i.test(name) || /^\s*[\[{]/.test(text);
  if (isJson) {
    var o;
    try { o = JSON.parse(text); } catch (e) { return fail('JSON 解析失败：文件不是有效的 JSON。'); }
    if (Array.isArray(o)) raw = o;
    else if (o && Array.isArray(o.entries)) { raw = o.entries; if (o.settings && typeof o.settings === 'object') settings = o.settings; }
    else return fail('JSON 里没有找到 entries 记录数组。');
  } else {
    var r = csvToRaw(parseCsv(text));
    if (r.error) return fail(r.error);
    raw = r.raw;
  }
  var have = {}; state.entries.forEach(function (e) { var k = key(e); have[k] = (have[k] || 0) + 1; });
  var added = 0, dup = 0, bad = 0, firstBad = '';
  raw.forEach(function (x, i) {
    var r = sanitize(x);
    if (r.error) { bad++; if (!firstBad) firstBad = '第 ' + (i + 1) + ' 条：' + r.error; return; }
    var k = key(r.entry);
    if (have[k] > 0) { have[k]--; dup++; return; }
    state.entries.push(r.entry); added++;
  });
  var setNote = '';
  if (settings) {
    var s = state.settings;
    if (settings.rates && settings.rates.CNY > 0) s.rates.CNY = +settings.rates.CNY;
    if (settings.rates && settings.rates.USD > 0) s.rates.USD = +settings.rates.USD;
    if (settings.budgetKRW >= 0 && isFinite(+settings.budgetKRW)) s.budgetKRW = +settings.budgetKRW;
    if (settings.catBudgetKRW && typeof settings.catBudgetKRW === 'object') { s.catBudgetKRW = {}; CATS.forEach(function (c) { if (settings.catBudgetKRW[c] > 0) s.catBudgetKRW[c] = +settings.catBudgetKRW[c]; }); }
    setNote = '，并同步了汇率与预算设置';
  }
  save(); syncInputs(); renderAll();
  var msg = '导入完成：新增 ' + added + ' 条，跳过重复 ' + dup + ' 条，无效 ' + bad + ' 条' + setNote + '。' + (firstBad ? '（' + firstBad + '）' : '');
  setMsg($('importMsg'), msg, added || dup ? 'ok' : 'err');
  return null;
  function fail(m) { setMsg($('importMsg'), '导入失败：' + m, 'err'); return null; }
}

/* ---------- 事件 ---------- */
function shiftMonth(delta) {
  var d = new Date(stats.y, stats.m - 1 + delta, 1);
  view.ym = d.getFullYear() + '-' + pad(d.getMonth() + 1); view.day = null; renderAll();
}
function setTheme(t) { document.documentElement.setAttribute('data-theme', t); try { store.setItem(LS_THEME, t); } catch (e) {} render3D(); }
function bindNumber(el, apply) {
  el.addEventListener('input', function () { var v = parseFloat(el.value); apply(isFinite(v) && v >= 0 ? v : null); });
}

function init() {
  // 分类 chips
  $('fCats').innerHTML = CATS.map(function (c, i) { return '<label class="chip cat-' + i + '"><input type="radio" name="fcat" value="' + c + '"' + (i === 0 ? ' checked' : '') + '><span>' + icon(c, 16) + c + '</span></label>'; }).join('');
  $('catBudGrid').innerHTML = CATS.map(function (c, i) { return '<label class="cat-' + i + '"><b>' + icon(c, 14) + c + '</b><input type="number" min="0" step="any" inputmode="decimal" id="cb-' + i + '" placeholder="不限"></label>'; }).join('');

  state = load(); save();
  var today = todayStr(); view = { ym: ymOf(today), day: null };
  $('fDate').value = today;
  stats = monthStats(); syncInputs(); renderAll();

  $('entryForm').addEventListener('submit', addEntry);
  $('baseSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-base]'); if (!b) return;
    state.settings.base = b.getAttribute('data-base'); save(); syncInputs(); renderAll();
  });
  $('themeToggle').addEventListener('click', function () { setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); });
  $('prevMonth').addEventListener('click', function () { shiftMonth(-1); });
  $('nextMonth').addEventListener('click', function () { shiftMonth(1); });
  $('thisMonth').addEventListener('click', function () { view.ym = ymOf(todayStr()); view.day = null; renderAll(); });
  function pickDay(e) {
    var t = e.target.closest('[data-day]'); if (!t) return;
    var d = t.getAttribute('data-day'); view.day = view.day === d ? null : d; renderAll();
  }
  $('calGrid').addEventListener('click', pickDay);
  $('trend').addEventListener('click', pickDay);
  $('filterClear').addEventListener('click', function () { clearDayFilter(false); });
  $('filterExit').addEventListener('click', function () { clearDayFilter(); });
  $('chartSeg').addEventListener('click', function (e) { var bt = e.target.closest('button[data-mode]'); if (bt) setChartMode(bt.getAttribute('data-mode'), true); });
  $('presetSeg').addEventListener('click', function (e) { var bt = e.target.closest('button[data-preset]'); if (!bt || !terrain) return; syncPresetBtns(bt.getAttribute('data-preset')); terrain.goPreset(bt.getAttribute('data-preset')); });
  $('dcClose').addEventListener('click', function () { closeDayCard(); });
  $('dcClear').addEventListener('click', function () { view.day = null; closedDay = null; renderAll(); });
  $('exit3d').addEventListener('click', exit3DView);
  $('fallback3dExit').addEventListener('click', exit3DView);
  $('catBudExit').addEventListener('click', closeCatBud);
  $('btnExit').addEventListener('click', exitApp);
  $('btnExitFoot').addEventListener('click', exitApp);
  $('btnReenter').addEventListener('click', reenterApp);
  $('confirmExit').addEventListener('click', function () { closeConfirm(false); });
  $('confirmCancel').addEventListener('click', function () { closeConfirm(false); });
  $('confirmOk').addEventListener('click', function () { closeConfirm(true); });
  $('confirmDlg').addEventListener('click', function (e) { if (e.target === $('confirmDlg')) closeConfirm(false); });
  document.addEventListener('keydown', handleEscape);
  $('entryList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-del]'); if (!b) return;
    var id = b.getAttribute('data-del'), idx = -1;
    for (var i = 0; i < state.entries.length; i++) if (state.entries[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var removed = state.entries.splice(idx, 1)[0], snap = JSON.parse(JSON.stringify(removed));
    commit();
    toast('已删除 · ' + entryLabel(snap), { ms: 6000, action: { label: '撤销', fn: function () {
      if (state.entries.some(function (x) { return x.id === snap.id; })) return;
      state.entries.splice(Math.min(idx, state.entries.length), 0, snap);
      commit(snap.id);
      toast('已恢复 · ' + entryLabel(snap), { kind: 'ok' });
    } } });
  });

  bindNumber($('rateCNY'), function (v) { if (v > 0) { state.settings.rates.CNY = v; save(); renderAll(); } });
  bindNumber($('rateUSD'), function (v) { if (v > 0) { state.settings.rates.USD = v; save(); renderAll(); } });
  $('rateReset').addEventListener('click', function () { state.settings.rates = { CNY: DEFAULT_RATES.CNY, USD: DEFAULT_RATES.USD }; save(); syncInputs(); renderAll(); });
  var lastW = window.innerWidth, rz = 0;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (window.innerWidth !== lastW) { lastW = window.innerWidth; renderCharts(); } }, 150); });
  setChartMode(store.getItem(LS_CHART) === '3d' ? '3d' : '2d', false);
  $('cvAmount').addEventListener('input', renderConv); $('cvFrom').addEventListener('change', renderConv);

  bindNumber($('budTotal'), function (v) { state.settings.budgetKRW = v == null ? 0 : v * toKRW(base()); save(); renderAll(); });
  CATS.forEach(function (c) {
    bindNumber($('cb-' + catIdx(c)), function (v) { if (v > 0) state.settings.catBudgetKRW[c] = v * toKRW(base()); else delete state.settings.catBudgetKRW[c]; save(); renderAll(); });
  });

  $('btnClearSample').addEventListener('click', function () { state.entries = state.entries.filter(function (e) { return !e.sample; }); view.day = null; commit(); });
  $('btnRestoreSample').addEventListener('click', function () {
    state.entries = state.entries.filter(function (e) { return !e.sample; }).concat(sampleEntries()); view.ym = ymOf(todayStr()); view.day = null; commit();
  });
  $('btnWipe').addEventListener('click', function () {
    openConfirm('确定清空全部记录吗？汇率和预算设置会保留。建议先导出备份。点「退出」可取消。', function () {
      state.entries = []; view.day = null; commit();
      setMsg($('importMsg'), '已清空全部记录。', 'ok');
      toast('已清空全部记录', { kind: 'ok' });
    });
  });
  $('btnExportJson').addEventListener('click', exportJson);
  $('btnExportCsv').addEventListener('click', exportCsv);
  $('fileImport').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { setMsg($('importMsg'), '导入失败：文件超过 5MB。', 'err'); e.target.value = ''; return; }
    var rd = new FileReader();
    rd.onload = function () { importText(f.name, String(rd.result)); e.target.value = ''; };
    rd.onerror = function () { setMsg($('importMsg'), '导入失败：读取文件出错。', 'err'); e.target.value = ''; };
    rd.readAsText(f, 'utf-8');
  });
}
init();
})();

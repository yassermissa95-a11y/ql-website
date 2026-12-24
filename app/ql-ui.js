/* QL System UI: shell, Master Details menu and every screen. */
(function () {
'use strict';
const QL = window.QL, N = QL.N, num = QL.num, uid = QL.uid;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const T = (s, v) => window.QLI18N ? window.QLI18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => v && v[k] != null ? v[k] : m);
const m2 = v => v == null || v === '' || !isFinite(v) ? '–' : (+v).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const m4 = v => v == null || v === '' || !isFinite(v) ? '–' : (+v).toFixed(4);
const q2 = v => v == null || v === '' || !isFinite(v) ? '–' : (Math.round(v * 100) / 100).toLocaleString('en-US');
const pc = v => v == null || v === '' || !isFinite(v) ? '–' : (v * 100).toFixed(1) + '%';
const kg = v => v == null || !isFinite(v) ? '–' : (v / 1000).toFixed(3);

let ctx = null, W = null, E = null, cur = 'dashboard', ui = {};
const C = () => W.settings.currency || 'USD';
const role = () => ctx ? ctx.u.role : 'owner';
const can = what => QL.can(role(), what);
const wsKey = () => 'qls-ws-' + ctx.r.id;
function loadWS() {
 W = QL.LS.get(wsKey());
 if (ctx.demo && W && W.demoV !== QL.DEMO_V) W = null;
 if (!W) { W = ctx.demo ? QL.demoWS() : QL.blankWS(); QL.LS.set(wsKey(), W); }
 const b = QL.blankWS();
 Object.keys(b).forEach(k => { if (W[k] == null) W[k] = b[k]; });
 Object.keys(b.settings).forEach(k => { if (W.settings[k] == null) W.settings[k] = b.settings[k]; });
 /* edit list of 24 Dec: no "Staff meal" among complimentary reasons, a "Kitchen supplies" category for non-food items */
 const st = W.settings;
 if (!st.v24) { st.compReasons = (st.compReasons || []).filter(r => r !== 'Staff meal'); if (!(st.itemCats || []).includes(QL.SUPPLIES)) st.itemCats = [...(st.itemCats || []), QL.SUPPLIES]; st.v24 = 1; }
 /* the month always opens on the current month (the restaurant's local date); earlier months stay one pick away */
 st.month = QL.thisMonth();
 QL.LS.set(wsKey(), W);
}
let W0 = null; /* the full workspace while a department view is being drawn */
function save() { if (!QL.LS.set(wsKey(), W0 || W)) toast(T('This browser is out of storage. Remove large photos or files.')); }
const engine = () => (E = QL.engine(W));
function logChange(screen, item, field, before, after) {
 if (String(before == null ? '' : before) === String(after == null ? '' : after)) return;
 W.log.unshift({t: new Date().toISOString(), user: ctx.u.name + ' (' + T(QL.ROLES[role()]) + ')', screen, item, field, before: before == null ? '' : before, after: after == null ? '' : after});
 if (W.log.length > 1500) W.log.length = 1500;
}
let tT; function toast(t) { const e = $('toast'); if (!e) return; e.textContent = t; e.hidden = false; clearTimeout(tT); tT = setTimeout(() => e.hidden = true, 2800); }

/* ---------- small builders ---------- */
const head = (title, intro, extra = '') => `<div class="qs-hd"><div><h1>${T(title)}</h1>${intro ? `<p>${T(intro)}</p>` : ''}</div>${extra ? `<div class="qs-hdx">${extra}</div>` : ''}</div>`;
const lab = (s, unitCur) => T(s) + (unitCur ? ` (${C()})` : '');
const th = (h, n) => `<th${n ? ' class="n"' : ''}>${h}</th>`;
const tbl = (cols, rows, opt = {}) => `<div class="qs-tbl${opt.cls ? ' ' + opt.cls : ''}"><table${opt.id ? ` id="${opt.id}"` : ''}><thead><tr>${cols.map(c => Array.isArray(c) ? th(c[0], c[1]) : th(c)).join('')}</tr></thead><tbody>${rows.length ? rows.join('') : `<tr><td class="qs-empty" colspan="${cols.length}">${T(opt.empty || 'Nothing here yet.')}</td></tr>`}</tbody>${opt.foot || ''}</table></div>`;
const td = (v, n, cls = '') => `<td class="${n ? 'n ' : ''}${cls}">${v}</td>`;
const fin = (p, v, t = '', extra = '') => `<input class="qs-in${t === 'n' ? ' qs-num' : ''}" data-p="${esc(p)}"${t === 'n' ? ' data-t="n" type="number" step="any" inputmode="decimal"' : t === 'd' ? ' type="date"' : t === 'tm' ? ' type="time"' : ''} value="${esc(v == null ? '' : v)}"${extra}>`;
const fsel = (p, v, opts, extra = '') => `<select class="qs-in" data-p="${esc(p)}"${extra}>${opts.map(o => { const [val, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}"${String(val) === String(v == null ? '' : v) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
const fchk = (p, v) => `<input type="checkbox" class="qs-chk" data-p="${esc(p)}" data-t="b"${v ? ' checked' : ''}>`;
const del = p => can('del') ? `<button class="qs-x" data-del="${esc(p)}" title="${esc(T('Delete'))}" aria-label="${esc(T('Delete'))}">×</button>` : '';
const kpis = arr => `<div class="qs-kpis">${arr.filter(Boolean).map(([b, s, c]) => `<div class="qs-kpi ${c || ''}"><b>${b}</b><span>${T(s)}</span></div>`).join('')}</div>`;
const panel = (title, body, extra = '') => `<section class="qs-panel">${title ? `<div class="qs-ph"><h3>${T(title)}</h3>${extra}</div>` : ''}${body}</section>`;
const field = (label, inner, cls = '') => `<label class="${cls}">${T(label)}${inner}</label>`;
const ainp = (name, type = 'text', extra = '') => `<input name="${name}" ${type === 'n' ? 'type="number" step="any" inputmode="decimal"' : `type="${type}"`} ${extra}>`;
const asel = (name, opts, v = '', extra = '') => `<select name="${name}" ${extra}>${opts.map(o => { const [val, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
const addForm = (key, inner, btn = 'Add') => `<form class="qs-add" data-add="${key}">${inner}<button type="submit">${T(btn)}</button></form>`;
const badge = (txt, tone) => `<span class="qs-b ${tone || ''}">${T(txt)}</span>`;
const bars = (rows, max, fmt) => `<div class="bars">${rows.length ? rows.map(r => `<div class="bar"><span>${esc(r.l)}</span><div class="track"><div class="fill${r.over ? ' over' : ''}" style="width:${Math.max(0, Math.min(100, max ? r.v / max * 100 : 0))}%"></div>${r.t != null ? `<div class="tick" style="left:${Math.min(100, max ? r.t / max * 100 : 0)}%"></div>` : ''}</div><span class="num">${fmt(r.v)}</span></div>`).join('') : `<p class="qs-mute">${T('No data for this month yet.')}</p>`}</div>`;
const itemOpts = () => W.items.map(i => `<option value="${esc(i.name)}">`).join('');
const subOpts = () => W.subs.map(s => `<option value="${esc(s.name)} ${esc(T('(sub recipe)'))}">`).join('');
const dishOpts = () => W.mains.map(m => `<option value="${esc(m.name)}">`).join('');
const supNames = () => [...new Set([...W.suppliers.map(s => s.name), ...W.items.map(i => i.sup)].filter(Boolean))].sort((a, b) => a.localeCompare(b));
const lists = () => `<datalist id="dlItems">${itemOpts()}</datalist><datalist id="dlRefs">${itemOpts()}${subOpts()}</datalist><datalist id="dlWaste">${itemOpts()}${subOpts()}${W.mains.map(m => `<option value="${esc(m.name)} ${esc(T('(dish)'))}">`).join('')}</datalist><datalist id="dlDish">${dishOpts()}</datalist><datalist id="dlSup">${supNames().map(s => `<option value="${esc(s)}">`).join('')}</datalist>`;
const findItem = name => { const n = String(name || '').trim().toLowerCase(); return W.items.find(i => i.name.trim().toLowerCase() === n); };
const findDish = name => { const n = String(name || '').trim().toLowerCase(); return W.mains.find(m => m.name.trim().toLowerCase() === n); };
const findRef = name => {
 const n = String(name || '').trim(), sfx = ' ' + T('(sub recipe)'), dsx = ' ' + T('(dish)');
 if (n.endsWith(dsx) || /\(dish\)$/i.test(n)) { const m = findDish(n.endsWith(dsx) ? n.slice(0, -dsx.length) : n.replace(/\s*\(dish\)$/i, '')); return m ? 'M:' + m.id : null; }
 const base = n.endsWith(sfx) ? n.slice(0, -sfx.length) : n.replace(/\s*\(sub recipe\)$/i, '');
 const s = W.subs.find(x => x.name.trim().toLowerCase() === base.trim().toLowerCase());
 if (s && (n.endsWith(sfx) || /\(sub recipe\)$/i.test(n) || !findItem(base))) return 'S:' + s.id;
 const i = findItem(base); return i ? 'I:' + i.id : null;
};
const itemName = id => { if (String(id).startsWith('M:')) { const m = E.mainBy[id.slice(2)]; return m ? m.name + ' ' + T('(dish)') : '?'; } if (String(id).startsWith('S:')) { const s = E.subBy[id.slice(2)]; return s ? s.name + ' ' + T('(sub recipe)') : '?'; } return E.itemBy[id] ? E.itemBy[id].name : T('(deleted item)'); };
const dishName = id => E.mainBy[id] ? E.mainBy[id].name : T('(deleted dish)');
const inMonth = arr => arr.map((x, ix) => ({x, ix})).filter(o => E.inM(o.x.date)).sort((a, b) => a.x.date < b.x.date ? -1 : a.x.date > b.x.date ? 1 : a.ix - b.ix).map(o => o.x);
const defDate = () => { const t = QL.today(); return E.inM(t) ? t : E.B.from; };
const nextNo = (k, pfx) => { W.seq[k] = (W.seq[k] || 0) + 1; return pfx + '-' + String(W.seq[k]).padStart(4, '0'); };
const ensureSupplier = name => { name = String(name || '').trim(); if (name && !W.suppliers.find(s => s.name.toLowerCase() === name.toLowerCase())) W.suppliers.push({id: uid(), name, contact: '', phone: '', email: ''}); };
const supOf = name => W.suppliers.find(s => s.name.toLowerCase() === String(name || '').toLowerCase());
function download(name, text, type = 'text/plain') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
const csv = rows => '\ufeff' + rows.map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
const dl = (n, rows) => download(n, csv(rows), 'text/csv');
const printBtn = (target = '') => `<button type="button" class="ghost" data-act="print" data-target="${target}">${T('Print')}</button>`;
const restricted = () => `<div class="qs-lock"><h2>${T('This screen is not open for your role.')}</h2><p>${T('Ask the owner, the General Manager or the Executive Chef.')}</p></div>`;
function resizeImage(file, max = 1000, q = 0.75) {
 return new Promise((res, rej) => { const r = new FileReader(); r.onerror = rej; r.onload = () => { const img = new Image(); img.onerror = rej; img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q)); }; img.src = r.result; }; r.readAsDataURL(file); });
}
const fileToData = file => new Promise((res, rej) => { const r = new FileReader(); r.onerror = rej; r.onload = () => res(r.result); r.readAsDataURL(file); });

/* ---------- screens ---------- */
const S = {};
const G = {cost: 'Cost', reports: 'Reports', overview: 'Overview', setup: 'Items & setup', recipes: 'Recipes', daily: 'Daily work', month: 'Month-end reports', helpers: 'Automatic helpers'};
const scr = (key, title, group, render, perm, tools) => S[key] = {key, title, group, render, perm, tools};

/* DASHBOARD: the pass. Key figures hang like order tickets on a rail; alerts arrive like tickets on the kitchen screen. */
scr('dashboard', 'Dashboard', null, () => {
 const F = E.foodCost, P = E.pnl, k = P.mi, inv = E.inv, pl = can('pl') && !W0;
 const pm = QL.addMonths(E.mo, -1), PE = QL.engine(W, {month: pm}), PF = PE.foodCost, PP = PE.pnl, pk = PP.mi;
 const tgt = (() => { const t = W.mains.map(m => N(m.target)).filter(x => x > 0); return t.length ? t.reduce((a, b) => a + b, 0) / t.length : 0.3; })();
 const fcp = f => f.actual > 0 && f.sales ? f.actPct : f.theoPct;
 const ratio = (p, i, key) => p.rev[i] ? p[key][i] / p.rev[i] : 0;
 const primeOf = (p, i) => p.rev[i] ? (Math.max(0, p.fcost[i]) + p.labour[i]) / p.rev[i] : 0;
 const lang = window.QLI18N && QLI18N.lang() === 'ar' ? 'ar' : 'en-GB';
 const mon = new Date(E.B.from + 'T00:00:00').toLocaleDateString(lang, {month: 'long', year: 'numeric'});
 const now = new Date().toLocaleTimeString(lang, {hour: '2-digit', minute: '2-digit'});
 const delta = (v, p, pts, upGood = true) => { if (!p && !v) return ''; let d, txt; if (pts) { d = (v - p) * 100; txt = `${Math.abs(d).toFixed(1)} ${T('pts')}`; } else { if (!p) return ''; d = (v - p) / Math.abs(p); txt = `${Math.abs(d * 100).toFixed(0)}%`; } const good = upGood ? d >= 0 : d <= 0; return `<span class="tk-chg ${good ? 'good' : 'bad'}">${d >= 0 ? '▲' : '▼'} ${txt}</span> ${T('vs previous month')}`; };
 /* status: ok (green), near (amber, within 10% above target), over (red) */
 const st = (v, target, has) => !has ? '' : v <= target ? 'ok' : v <= target * 1.1 ? 'near' : 'over';
 const stamp = s => s ? `<i class="tk-stamp ${s}">${T(s === 'ok' ? 'On target' : s === 'near' ? 'Near limit' : 'Off target')}</i>` : '';
 const scale = (v, target, has) => { const max = target * 2, x = Math.max(0, Math.min(100, has ? v / max * 100 : 0)); return `<div class="tk-scale" aria-hidden="true"><span class="z1"></span><span class="z2"></span><span class="z3"></span><b style="--x:${x.toFixed(1)}%"></b><em style="--x:50%"></em></div>`; };
 let no = 0;
 const ticket = (label, value, status, foot, extra = '') => { no++; return `<article class="tk ${status || ''}" style="--i:${no}"><header><span>#${String(no).padStart(2, '0')}</span><span>${esc(now)}</span></header><h3>${T(label)}</h3><p class="tk-v qd-num">${value}</p>${extra}<div class="tk-tear"></div><footer>${stamp(status)}<small>${foot}</small></footer></article>`; };
 const money = v => `${m2(v)}<u>${C()}</u>`;
 const sales = F.sales, fc = fcp(F), tk = [];
 const vsLast = (v, p) => !p ? '' : `<span class="tk-chg">${v >= p ? '▲' : '▼'} ${T(v >= p ? 'Higher than last month by {p}' : 'Lower than last month by {p}', {p: Math.abs((v - p) / Math.abs(p) * 100).toFixed(0) + '%'})}</span>`;
 tk.push(ticket('Net Sales', money(sales), '', vsLast(sales, PF.sales) || (sales ? T('No sales recorded last month.') : T('No sales recorded for this month.'))));
 if (pl) { const net = P.net[k]; tk.push(ticket('Net Profit', money(net), P.rev[k] || net ? (net >= 0 ? 'ok' : 'over') : '', delta(net, PP.net[pk]) || '&nbsp;')); }
 else tk.push(ticket('Items Below Par', String(inv.toOrder), inv.toOrder ? 'over' : 'ok', T('Order required')));
 /* food cost % for the kitchen and beverage cost % for the bar and barista, each from its own stock and sales */
 const grpE = (pred, month) => QL.engine(QL.deptView(W, pred), {month}).foodCost;
 const isK = l => !QL.isBevLoc(l), KF = grpE(isK, E.mo), KP = grpE(isK, pm), BF = grpE(QL.isBevLoc, E.mo), BP = grpE(QL.isBevLoc, pm);
 const tgtOf = pred => { const t = W.mains.filter(m => pred(QL.locOf(W, m))).map(m => N(m.target)).filter(x => x > 0); return t.length ? t.reduce((a, b) => a + b, 0) / t.length : 0.3; };
 const costTk = (label, f, p, target) => { const v = fcp(f), has = !!f.sales; return ticket(label, has ? pc(v) : '–', st(v, target, has), (has && p.sales ? delta(v, fcp(p), 1, false) + ' · ' : '') + T('Target {t}', {t: pc(target)}), scale(v, target, has)); };
 if (W.mains.some(m => isK(QL.locOf(W, m)))) tk.push(costTk('Food Cost %', KF, KP, tgtOf(isK)));
 if (W.mains.some(m => QL.isBevLoc(QL.locOf(W, m)))) tk.push(costTk('Beverage Cost %', BF, BP, tgtOf(QL.isBevLoc)));
 if (pl) {
  const lp = ratio(P, k, 'labour'), pr = primeOf(P, k), has = !!P.rev[k];
  tk.push(ticket('Labour Cost %', has ? pc(lp) : '–', st(lp, 0.3, has), (has && PP.rev[pk] ? delta(lp, ratio(PP, pk, 'labour'), 1, false) + ' · ' : '') + T('Target {t}', {t: '30.0%'}), scale(lp, 0.3, has)));
  tk.push(ticket('Prime Cost %', has ? pc(pr) : '–', st(pr, 0.65, has), (has && PP.rev[pk] ? delta(pr, primeOf(PP, pk), 1, false) + ' · ' : '') + T('Target {t}', {t: '65.0%'}), scale(pr, 0.65, has)));
 } else { const wp = F.wastePct; tk.push(ticket('Wastage %', sales ? pc(wp) : '–', st(wp, 0.02, !!sales), T('Target {t}', {t: '2.0%'}), scale(wp, 0.02, !!sales))); }
 /* daily line chart */
 const days = E.B.days, ds = Array(days).fill(0), dc = Array(days).fill(0);
 W.sales.forEach(s => { if (E.inM(s.date)) { const d = +s.date.slice(8) - 1; ds[d] += E.saleValue(s); dc[d] += N(s.qty) * (E.mc[s.dish] ? E.mc[s.dish].cps : 0); } });
 W.comps.forEach(c => { if (E.inM(c.date)) dc[+c.date.slice(8) - 1] += N(c.qty) * E.compCostPer(c); });
 const max = Math.max(1, ...ds, ...dc), Wd = 640, Hd = 220, px = 40, py = 16;
 const X = i => px + i * (Wd - px - 10) / Math.max(1, days - 1), Y = v => Hd - py - v / max * (Hd - py * 2);
 const path = a => a.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
 const area = a => path(a) + ` L${X(days - 1).toFixed(1)} ${Hd - py} L${X(0).toFixed(1)} ${Hd - py} Z`;
 const grid = [0, .5, 1].map(f => `<line x1="${px}" x2="${Wd - 10}" y1="${Y(max * f)}" y2="${Y(max * f)}" class="g"/><text x="${px - 6}" y="${Y(max * f) + 4}" text-anchor="end">${max * f >= 1000 ? (max * f / 1000).toFixed(1) + 'k' : Math.round(max * f)}</text>`).join('');
 const ticks = [1, 8, 15, 22, days].map(d => `<text x="${X(d - 1)}" y="${Hd - 2}" text-anchor="middle">${d}</text>`).join('');
 const line = ds.some(v => v) || dc.some(v => v) ? `<svg viewBox="0 0 ${Wd} ${Hd}" class="qd-line" role="img" aria-label="${esc(T('Daily Net Sales vs Food Cost'))}">${grid}${ticks}<path d="${area(ds)}" class="a1"/><path d="${path(ds)}" class="l1" pathLength="1"/><path d="${path(dc)}" class="l2" pathLength="1"/></svg>` : `<p class="qd-none">${T('No sales recorded for this month.')}</p>`;
 /* cost breakdown */
 const parts = pl ? [[T('Food Cost'), Math.max(0, P.fcost[k]), '#e0a458'], [T('Labour Cost'), P.labour[k], '#8fa3b5'], [T('Operating Expenses'), P.opexT[k], '#5d6b78'], [T('Net Profit'), Math.max(0, P.net[k]), '#3fb67a']]
  : [[T('Theoretical Food Cost'), F.theo, '#e0a458'], [T('Wastage'), F.waste, '#e5574f'], [T('Complimentary'), F.comps, '#8fa3b5']];
 const tot = parts.reduce((t, p) => t + p[1], 0);
 const stack = tot ? `<div class="qd-stack" role="img" aria-label="${esc(T(pl ? 'Cost Breakdown' : 'Food Cost Breakdown'))}">${parts.filter(p => p[1] > 0).map(p => `<span style="--w:${(p[1] / tot * 100).toFixed(2)}%;--c:${p[2]}" title="${esc(p[0])}"></span>`).join('')}</div><ul class="qd-legend">${parts.map(p => `<li><i style="background:${p[2]}"></i><span>${esc(p[0])}</span><b>${m2(p[1])}</b><em>${Math.round(p[1] / tot * 100)}%</em></li>`).join('')}</ul>` : `<p class="qd-none">${T('No cost data recorded for this month.')}</p>`;
 /* alerts as incoming tickets */
 const al = [];
 E.historyM.filter(h => h.alert === 'RISE').slice(-3).forEach(h => al.push(['Price increase', h.it.name, '+' + pc(h.chg), 'history']));
 E.menuEng.rows.filter(r => r.vsT === 'OVER').slice(0, 2).forEach(r => al.push(['Above target food cost', r.m.name, pc(r.fcp), 'mains']));
 if (inv.toOrder) al.push(['Items below par', T('{n} items', {n: inv.toOrder}), T('Order required'), 'orders']);
 if (Math.abs(F.varP) > W.settings.varLimit && F.sales) al.push(['Food cost variance', T('Actual vs theoretical'), (F.varP * 100).toFixed(1) + ' ' + T('pts'), 'variance']);
 const outT = W.temps.filter(r => { if (!E.inM(r.date)) return false; const e = W.equip.find(x => x.id === r.unit), q = e && QL.EQUIP_KINDS[e.kind]; return q && num(r.t) != null && (r.t < q.min || r.t > q.max); }).length;
 if (outT) al.push(['Temperature out of range', T('{n} readings', {n: outT}), T('Corrective action required'), 'safety']);
 const alerts = al.length ? `<div class="kds">${al.slice(0, 5).map(([h, a, b, s], i) => `<a class="kds-t" href="#app-${s}" style="--i:${i}"><span>${T(h)}</span><b>${esc(a)}</b><em>${esc(b)}</em></a>`).join('')}</div>` : `<p class="kds-clear"><i></i>${T('No alerts for this period.')}</p>`;
 const cd = certsDue();
 const certBan = cd.length ? `<a class="qs-certban" href="#app-pf-operations.safety" data-ui-set="fsMain" data-v="certs"><b>${T(cd.length === 1 ? '1 certificate or licence expires within a month' : '{n} certificates or licences expire within a month', {n: cd.length})}</b><span>${cd.slice(0, 4).map(c => esc(c.name || T(c.type)) + ' · ' + esc(c.expiry)).join(' · ')}</span></a>` : '';
 const ca = commitAlerts(), comBan = ca.length ? `<a class="qs-certban" href="#app-pf-ordering.suppliers"><b>${T('Monthly supplier commitment not reached yet')}</b><span>${ca.map(x => esc(x.s.name) + ' · ' + T('{r} left of {c}', {r: m2(N(x.s.commit) - x.got), c: m2(N(x.s.commit))})).join(' · ')}</span></a>` : '';
 return certBan + comBan + `<div class="pass">` +
  `<div class="pass-head"><div><p class="pass-eyebrow">${esc(ctx.r.name)}</p><h1>${T('Dashboard')}</h1><p class="pass-sub">${esc(mon)}</p></div><p class="pass-key"><span class="ok"><i></i>${T('On target')}</span><span class="near"><i></i>${T('Near limit')}</span><span class="over"><i></i>${T('Off target')}</span></p></div>` +
  `<div class="rail-wrap"><div class="rail" aria-hidden="true"></div><div class="tickets">${tk.join('')}</div></div>` +
  `<div class="pass-grid"><section class="steel"><h3>${T('Daily Net Sales vs Food Cost')}</h3><p class="qd-leg"><span class="s1">${T('Net Sales')}</span><span class="s2">${T('Food Cost')}</span></p>${line}</section>` +
  `<section class="steel"><h3>${T(pl ? 'Cost Breakdown' : 'Food Cost Breakdown')}</h3>${stack}</section>` +
  `<section class="steel"><h3>${lab('Purchases by supplier', 1)}</h3>${(() => { const sup = {}; E.purchM.forEach(p => { const s = E.itemBy[p.item] ? E.itemBy[p.item].sup || '–' : '–'; sup[s] = (sup[s] || 0) + E.purchTotal(p); }); const sr = Object.entries(sup).map(([l, v]) => ({l, v})).sort((a, b) => b.v - a.v); return sr.length ? bars(sr, Math.max(...sr.map(r => r.v), 0), m2) : `<p class="qd-none">${T('No purchases recorded for this month.')}</p>`; })()}</section></div>` +
  `<section class="steel"><h3>${T('Alerts')} ${al.length ? `<span class="kds-n">${Math.min(5, al.length)}</span>` : ''}</h3>${alerts}</section></div>`;
});

/* HOW TO USE: a training portal. Getting started in order, then one lesson per task, filtered by role */
const HOW_START = [
 ['Lists & settings', 'app-lists', ['Open LISTS & SETTINGS.', 'Check the item categories, menu categories and locations (departments: Main Kitchen, Bar, Barista). Add or rename them to match your restaurant.', 'Pick the currency at the top of the screen (USD or QAR).', 'In FOOD SAFETY, HACCP reference, pick your country so the records, SOPs and posters use its limits.']],
 ['Suppliers', 'app-pf-ordering.suppliers', ['Open SUPPLIERS and press Add supplier for each one.', 'Type the contact person, WhatsApp number and email: PURCHASING sends orders to them.', 'Under Delivery days and terms, set how often each supplier delivers, and a minimum order or monthly commitment if they have one.']],
 ['Items', 'app-items', ['Open ITEMS and add every product you buy: name, supplier, purchase unit, purchase price and the purchase qty in grams or ml.', 'Pick its category and location, and tick the allergens it contains.', 'Kitchen supplies such as gloves, chemicals and tissues go in the category Kitchen supplies; they count in the P&L, not in food cost.']],
 ['Yield test', 'app-yield', ['Open YIELD TEST.', 'For every item you trim or peel, type the AP weight (as bought) and the EP weight (after prep).', 'The yield and the EP cost per gram update in every recipe.']],
 ['Sub recipes, then main recipes', 'app-pf-menu-planning.subs', ['Open SUB RECIPES first and build every base you make in the kitchen: stocks, sauces, doughs, marinades. Type the cooked yield weight.', 'Then open MAIN RECIPES and build each dish from items and sub recipes, in grams.', 'Type the selling price and the target food cost %. The cost, food cost % and suggested price appear at once.']],
 ['Users & roles', 'app-users', ['Open USERS & ROLES and add up to 5 users with their email and a password.', 'Pick each user\'s role, and their department if they work only in the kitchen, the bar or the barista station.', 'Check the table of what each role can see. Only the owner, General Manager and Executive Chef see the P&L and salaries.']],
 ['Opening stock', 'app-pf-inventory.inventory', ['Pick the month you start in at the top of the screen.', 'Open INVENTORY and type the Opening Qty of every item, in its purchase unit, from a full count of the store.', 'Set a Par Level for the items you order often. From now on the stock moves by itself with purchases, sales and wastage.']]
];
const R_ALL = ['owner', 'gm', 'exec', 'head', 'sous', 'pm'], R_MGR = ['owner', 'gm', 'exec'], R_KIT = ['owner', 'gm', 'exec', 'head', 'sous'], R_BUY = ['owner', 'gm', 'exec', 'head', 'pm'];
const HOW_LESSONS = [
 ['Dashboard', 'Read the dashboard', 'dashboard', R_ALL, ['Pick the month at the top.', 'Each ticket shows a figure and how it compares with last month. Green is on target, amber near the limit, red off target.', 'Food Cost % covers the kitchen and Beverage Cost % covers the bar and barista, each from its own stock and sales.', 'A banner on top warns of certificates that expire within a month, and of supplier commitments not reached near month end.']],
 ['Operations', 'Print a food safety record sheet', 'pf-operations.safety', R_KIT, ['Open FOOD SAFETY, then the Records tab.', 'Pick the sheet, for example Walk-in chiller or Cooling process.', 'Press Print. The sheet shows its limit and How it\'s used at the bottom.', 'Fill it in by hand in the kitchen, and keep the signed sheets for inspections.']],
 ['Operations', 'Use and adjust an SOP', 'pf-operations.safety', R_KIT, ['Open FOOD SAFETY, then the SOPs tab, and pick the SOP.', 'The steps use the same figures as the records and posters.', 'Edit the text if your kitchen works differently, then press Print or Share.', 'Press Back to the standard text to undo your changes.']],
 ['Operations', 'Keep certificates and licences', 'pf-operations.safety', R_MGR, ['Open FOOD SAFETY, then Certificates.', 'Pick the type, type the holder, number, issue and expiry date, and attach the photo or PDF.', 'A certificate turns amber a month before it expires and red when it has expired; the Dashboard shows a banner too.']],
 ['Operations', 'Record sick leave', 'pf-operations.safety', R_MGR, ['Open FOOD SAFETY, then Sick leave.', 'Pick the employee, the first and last day, and add the details and the certificate.', 'Save. The days show as Sick on the Staff Rota and count as sick leave in the vacation tracker.']],
 ['Operations', 'Add equipment', 'pf-operations.safety', R_KIT, ['Open FOOD SAFETY, then Equipment.', 'Add each fridge, freezer, oven or machine with its brand, model, serial number, technician and install date.', 'MAINTENANCE uses this list.']],
 ['Operations', 'Plan services and log repairs', 'pf-operations.maint', R_KIT, ['Open MAINTENANCE.', 'Under Service schedule, add a task for a piece of equipment and how often it is due, for example Clean condenser coil every 3 months.', 'Press Done today when it is done; the next date moves on by itself.', 'Under Repair log, add each repair with its cost. It goes to the P&L line Repairs & Maintenance.']],
 ['Operations', 'Plan and print the staff rota', 'pf-operations.rota', R_MGR, ['Open STAFF ROTA and pick the week.', 'Type each shift as 09:00-17:00, or press Copy last week.', 'Watch the Labour Cost % by day against sales.', 'Press Print rota to print names, days and shifts only, with no pay.']],
 ['Ordering', 'Send a purchase order', 'pf-ordering.purchasing', R_BUY, ['Open PURCHASING.', 'Type the item and the quantity and press Add line; the unit, price and supplier fill in by themselves. Or press Fill from Order List.', 'Items from different suppliers are split into one order per supplier.', 'Check the delivery date and press Send all by WhatsApp or Send all by email. Open each supplier\'s chat in turn and press send there.']],
 ['Ordering', 'Receive a delivery', 'pf-ordering.receiving', R_BUY, ['Open RECEIVING. Orders due today show on top; late ones show in red.', 'Press Receive on the order.', 'Change the received quantity if less came, and the unit price if the invoice price changed.', 'Type the delivery note and invoice numbers and press Save receiving. A new price updates the item in ITEMS.']],
 ['Ordering', 'Make a credit note', 'pf-ordering.receiving', R_BUY, ['In RECEIVING, under Received this month, press Credit note on the line.', 'The item, quantity and price come from the delivery. Pick the reason and add a photo if you have one.', 'Save. The value comes off the month\'s purchases and the stock.']],
 ['Ordering', 'Check price alerts and price history', 'pf-ordering.alerts', R_BUY, ['Open PRICE ALERTS to see every item whose last invoice price moved more than the alert limit.', 'Open PRICE HISTORY to see every price change, rise or drop, by date and invoice.']],
 ['Ordering', 'Order with the order list', 'pf-ordering.orders', R_BUY, ['Open ORDER LIST to see the items below par, by supplier.', 'Press Make purchase order to open them in PURCHASING.', 'Press Print weekly order sheet for a blank A4 order sheet with every item, its par and a column for each day.']],
 ['Menu Planning', 'Cost a sub recipe', 'pf-menu-planning.subs', R_KIT, ['Open SUB RECIPES and press Add.', 'Add the ingredients in grams and type the cooked yield weight.', 'The cost per gram is used by every dish that contains it.']],
 ['Menu Planning', 'Cost a dish', 'pf-menu-planning.mains', R_KIT, ['Open MAIN RECIPES and press Add.', 'Pick the location, servings, menu category, selling price and target food cost %.', 'Add each item or sub recipe in grams. Food cost % turns red above the target.', 'Add the photo and the procedure for the recipe card.']],
 ['Menu Planning', 'Print or share a recipe card', 'pf-menu-planning.cards', R_KIT, ['Open RECIPE CARDS and pick the dish.', 'Change the portions to scale the quantities.', 'Press Print, Download or Share with the team.']],
 ['Menu Planning', 'Check the allergen matrix', 'pf-menu-planning.allergens', R_ALL, ['Open ALLERGEN MATRIX.', 'Each dish shows its allergens, taken from the items and sub recipes it uses.', 'Change an allergen tick on the item in ITEMS; every dish updates.']],
 ['Menu Planning', 'Read menu engineering', 'pf-menu-planning.menueng', R_MGR, ['Open MENU ENGINEERING and pick the month.', 'Each dish is compared with its menu category: Star, Plowhorse, Puzzle or Dog.', 'Use the Action column to decide what to promote, reprice or replace.']],
 ['Inventory', 'Count stock at month end', 'pf-inventory.inventory', R_KIT, ['Open INVENTORY on the last day of the month.', 'Walk the store: pick ✓ if the shelf matches Auto Stock, or ✗ and type the real count.', 'Press Close month: carry closing to next month. The closing quantities become next month\'s opening.']],
 ['Inventory', 'Record wastage', 'pf-inventory.wastage', R_KIT, ['Open WASTAGE.', 'Type the item, sub recipe or dish, the quantity (grams, or portions for a dish) and the reason.', 'The stock and the food cost report count it by itself.']],
 ['Inventory', 'Record complimentary dishes', 'pf-inventory.comps', R_KIT, ['Open COMPLIMENTARY.', 'Type the dish, quantity and reason.', 'It is part of each dish\'s theoretical cost in the food cost report.']],
 ['Inventory', 'Transfer stock between departments', 'pf-inventory.inventory', R_KIT, ['In INVENTORY, go to Transfer between departments.', 'Pick the item it comes from, the item it goes to and the quantity.', 'Press Transfer. The stock and its cost move from one department to the other.']],
 ['Inventory', 'Print consumption', 'pf-inventory.consumption', R_ALL, ['Open CONSUMPTION and pick the From and To dates.', 'Press Print or Download.']],
 ['Accounting', 'Enter daily sales', 'pf-accounting.sales', R_MGR, ['Open DAILY SALES and type the dishes sold each day, or import the POS report in POS CONNECTION.', 'The recipes then work out consumption, stock and food cost.']],
 ['Accounting', 'Enter daily purchases', 'pf-accounting.purchases', R_BUY, ['RECEIVING fills DAILY PURCHASES by itself.', 'For a purchase that did not go through RECEIVING, type the date, invoice, item and quantity here.']],
 ['Accounting', 'Keep labour costs', 'pf-accounting.labour', R_MGR, ['Open LABOUR and add every employee once with salary, social security, allowances and start date.', 'Type an end date when someone leaves. Add overtime and bonuses as extras.']],
 ['Accounting', 'Read the P&L', 'pf-accounting.pnl', R_MGR, ['Open P&L. Sales, food cost, beverage cost, labour, repairs and kitchen supplies fill in by themselves.', 'Type the month\'s other bills in the white boxes.']],
 ['Production', 'Plan a batch and get a lot number', 'pf-production.production', R_KIT, ['Open PRODUCTION PLANNER and pick the sub recipe.', 'Type the number of batches; the quantities multiply.', 'Press Log this batch to get a lot number and expiry date for the label.']],
 ['Traceability', 'Trace a product', 'pf-traceability.trace', R_KIT, ['Open TRACEABILITY and search an item, lot or invoice number.', 'See where it came from and which batches and dishes it went into.']],
 ['Traceability', 'Check who changed what', 'pf-traceability.changes', R_MGR, ['Open CHANGES LOG to see every change, who made it and when.']],
 ['Workspace', 'Read the food cost report', 'foodcost', R_MGR, ['Open FOOD COST and pick the month.', 'Each dish shows sold, complimentary and wastage cost; together they make the theoretical cost.', 'Compare the theoretical total with the actual cost from the stock count; the variance is the loss nobody recorded.']],
 ['Workspace', 'Find the cause of a variance', 'variance', R_MGR, ['Open VARIANCE.', 'Each item shows actual against theoretical usage. Red lines are losses.', 'Check the counts, recipes and wastage for the red items first.']],
 ['Workspace', 'Cost an event', 'events', R_MGR, ['Open EVENTS & CATERING and add the event: style, guests, date and target food cost %.', 'Add the dishes and quantity per guest.', 'Use the purchase list by supplier to order.']],
 ['Recipe Books', 'Use a recipe book', 'recipebooks', R_KIT, ['Open RECIPE BOOKS. You see the book for your type of restaurant.', 'Pick a section or search, and open a recipe.', 'Press Download recipe to keep it.']],
 ['Account', 'Check your plan', 'billing', ['owner'], ['Open PLAN & BILLING to see your subscription and its status.']]
].map(([sec, t, to, roles, steps]) => ({sec, t, to, roles, steps}));
scr('howto', 'How to use', 'overview', () => {
 const my = role(), rf = ui.howRole === undefined ? my : ui.howRole;
 const roleBtns = [['', 'All roles'], ...R_ALL.map(k => [k, QL.ROLES[k]])].map(([k, l]) => `<button type="button" class="qs-chip${rf === k ? ' on' : ''}" data-ui-set="howRole" data-v="${k}">${T(l)}</button>`).join('');
 const L = HOW_LESSONS.filter(l => !rf || l.roles.includes(rf)), secs = [...new Set(L.map(l => l.sec))];
 const lesson = (t, to, steps, n) => `<details class="qs-panel how-l"${n === 0 ? ' open' : ''}><summary><b>${esc(T(t))}</b></summary><ol class="qs-ul">${steps.map(x => `<li>${T(x)}</li>`).join('')}</ol><p><a class="btn sm line" href="#app-${to}">${T('Open this screen')}</a></p></details>`;
 return head('How to use this system', 'Start with Getting started, in this order. Then open the lesson for the task you need. Type only in the white boxes; everything else is calculated.') +
  panel('Getting started', `<ol class="how-start">${HOW_START.map(([t, to, steps], i) => `<li><details${i === 0 ? ' open' : ''}><summary><b>${i + 1}. ${esc(T(t))}</b></summary><ol class="qs-ul">${steps.map(x => `<li>${T(x)}</li>`).join('')}</ol><p><a class="btn sm line" href="#app-${to}">${T('Open this screen')}</a></p></details></li>`).join('')}</ol>`) +
  `<div class="qs-filters how-roles"><span>${T('Lessons for')}</span>${roleBtns}</div>` +
  secs.map(s => `<h3 class="qs-sub">${esc(T(s))}</h3><div class="qs-g2">${L.filter(l => l.sec === s).map((l, i) => lesson(l.t, l.to, l.steps, -1)).join('')}</div>`).join('');
});

/* ITEMS */
const locs = () => { const d = typeof deptNow === 'function' && ctx ? deptNow() : ''; return d ? [d] : (W.settings.locations || []); };
const locSel = (k, v) => `<label>${T('Location')}<select data-ui="${k}"><option value="">${T('All')}</option>${locs().map(c => `<option${c === v ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`;
scr('items', 'Items', 'setup', () => {
 const f = ui.itemsF || {q: '', cat: '', sup: '', loc: ''};
 const rows = W.items.filter(i => (!f.q || (i.name + ' ' + i.sup).toLowerCase().includes(f.q.toLowerCase())) && (!f.cat || i.cat === f.cat) && (!f.sup || i.sup === f.sup) && (!f.loc || (i.loc || locs()[0]) === f.loc));
 const cats = W.settings.itemCats;
 return head('Items', 'Every purchased item with its supplier, pack size and price. Cost per gram works itself out.', `<button type="button" class="ghost" data-act="itemsCsv">${T('Export to Excel (CSV)')}</button>`) + lists() +
  addForm('item', field('Item Name', ainp('name', 'text', 'required')) + field('Supplier / Source', ainp('sup', 'text', 'list="dlSup"')) + field('Purchase Unit', ainp('unit', 'text', 'placeholder="kg, box, bottle"')) + field(lab('Purchase Price', 1), ainp('price', 'n')) + field('Purchase Qty / Weight (g or ml)', ainp('qty', 'n')) + field('Category', asel('cat', cats)) + field('Location', asel('loc', locs())), 'Add item') +
  `<div class="qs-filters"><label>${T('Search')}<input data-ui="itemsF.q" value="${esc(f.q)}"></label><label>${T('Category')}<select data-ui="itemsF.cat"><option value="">${T('All')}</option>${cats.map(c => `<option${c === f.cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label>${T('Supplier')}<select data-ui="itemsF.sup"><option value="">${T('All')}</option>${supNames().map(c => `<option${c === f.sup ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>${locSel('itemsF.loc', f.loc)}<label>${T('Price alert limit')}<input class="qs-in qs-num" data-p="settings|alert" data-t="n" data-pct="1" type="number" step="any" value="${+(W.settings.alert * 100).toFixed(2)}"><small>%</small></label></div>` +
  tbl(['Item Name', 'Supplier / Source', 'Purchase Unit', [lab('Purchase Price', 1), 1], ['Purchase Qty / Weight (g or ml)', 1], [lab('AP Cost per Gram', 1), 1], 'Category', 'Location', [lab('Last Invoice Price', 1), 1], [lab('Current Price Used', 1), 1], ['Price Change %', 1], ...QL.ALG.map(a => T(a)), ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
   rows.map(i => { const c = E.ic[i.id], p = 'items|@' + i.id; return `<tr>${td(fin(p + '|name', i.name))}${td(fin(p + '|sup', i.sup, '', ' list="dlSup"'))}${td(fin(p + '|unit', i.unit))}${td(fin(p + '|price', i.price, 'n'), 1)}${td(fin(p + '|qty', i.qty, 'n'), 1)}${td(m4(c.apG), 1)}${td(fsel(p + '|cat', i.cat, cats))}${td(fsel(p + '|loc', i.loc || locs()[0], locs()))}${td(c.last == null ? '–' : m2(c.last), 1)}${td(m2(c.cur), 1)}${td(c.chg == null ? '–' : `<span class="${Math.abs(c.chg) > W.settings.alert ? (c.chg > 0 ? 'bad' : 'good') : ''}">${pc(c.chg)}</span>`, 1)}${QL.ALG.map((a, k) => td(fchk(p + '|alg|' + k, i.alg && i.alg[k]), 0, 'c')).join('')}${td(del(p))}</tr>`; }),
   {cls: 'wide', empty: 'No items yet. Add your first item above.'});
});

/* SUPPLIERS */
scr('suppliers', 'Suppliers', 'setup', () => {
 const f = ui.supF || {sup: '', cat: ''};
 const names = supNames();
 names.forEach(ensureSupplier);
 const list = names.map(n => ({n, c: W.items.filter(i => i.sup === n).length}));
 const rows = []; let k = 0;
 names.filter(n => !f.sup || n === f.sup).forEach(n => W.items.filter(i => i.sup === n && (!f.cat || i.cat === f.cat)).forEach(i => rows.push(`<tr>${td(++k, 1)}${td(esc(n))}${td(esc(i.cat))}${td(esc(i.name))}${td(esc(i.unit))}${td(m2(E.ic[i.id].cur), 1)}</tr>`)));
 return head('Suppliers', 'All items under each other, grouped by supplier. Pick a supplier or a category to filter. To add or move an item, set its supplier in ITEMS.') +
  panel('Supplier contacts', `<p class="qs-mute">${T('Used by Purchasing: typing an item fills its supplier and these contact details.')}</p>` + tbl(['Supplier', 'Contact person', 'Phone / WhatsApp', 'Email', ['No. of items', 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), W.suppliers.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => { const p = 'suppliers|@' + s.id; return `<tr>${td(fin(p + '|name', s.name))}${td(fin(p + '|contact', s.contact))}${td(fin(p + '|phone', s.phone, '', ' type="tel" placeholder="+974..."'))}${td(fin(p + '|email', s.email, '', ' type="email"'))}${td((list.find(x => x.n === s.name) || {c: 0}).c, 1)}${td(del(p))}</tr>`; }), {empty: 'Suppliers appear here when you add items.'}) + `<h4 class="qs-sub">${T('Delivery days and terms')}</h4><p class="qs-mute">${T('Set how often each supplier delivers. PURCHASING fills the delivery date from it. Minimum order and monthly commitment are optional: leave them empty for no check.')}</p>` + tbl(['Supplier', 'Delivers', 'Day', [lab('Minimum order', 1), 1], [lab('Monthly commitment', 1), 1], [lab('Received this month', 1), 1], [lab('Remaining', 1), 1]].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), W.suppliers.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => { const p = 'suppliers|@' + s.id, f = s.freq || 'daily', got = supReceived(s.name, QL.today().slice(0, 7)), cm = N(s.commit); const daySel = f === 'weekly' ? `<select data-p="${p}|day">${WDAYS.map((w, k) => `<option value="${k + 1}"${+s.day === k + 1 ? ' selected' : ''}>${T(w)}</option>`).join('')}</select>` : f === 'monthly' ? `<input class="qs-in qs-num" type="number" min="1" max="31" data-p="${p}|day" value="${esc(s.day || '')}" placeholder="1–31">` : '–'; return `<tr>${td(esc(s.name))}${td(`<select data-p="${p}|freq">${['daily', 'weekly', 'monthly'].map(x => `<option value="${x}"${x === f ? ' selected' : ''}>${T({daily: 'Daily (next day)', weekly: 'Weekly', monthly: 'Monthly'}[x])}</option>`).join('')}</select>`)}${td(daySel)}${td(fin(p + '|minOrder', s.minOrder, 'n'), 1)}${td(fin(p + '|commit', s.commit, 'n'), 1)}${td(cm ? m2(got) : '–', 1)}${td(cm ? `<span class="${got < cm ? 'qs-bad' : 'qs-good'}">${m2(Math.max(0, cm - got))}</span>` : '–', 1)}</tr>`; })) + addForm('supplier', field('Supplier', ainp('name', 'text', 'required')) + field('Contact person', ainp('contact')) + field('Phone / WhatsApp', ainp('phone', 'tel')) + field('Email', ainp('email', 'email')), 'Add supplier')) +
  `<div class="qs-filters"><label>${T('Supplier')}<select data-ui="supF.sup"><option value="">${T('All')}</option>${names.map(c => `<option${c === f.sup ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label>${T('Category')}<select data-ui="supF.cat"><option value="">${T('All')}</option>${W.settings.itemCats.map(c => `<option${c === f.cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>` +
  tbl(['#', 'Supplier', 'Category', 'Item Name', 'Purchase Unit', [lab('Current Price', 1), 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), rows, {empty: 'No items yet.'});
});

/* YIELD TEST */
scr('yield', 'Yield test', 'setup', () => head('Yield test', 'Type the AP weight (before prep) and the EP weight (after prep) for each item. The yield and the EP cost update everywhere.') +
 tbl(['Item Name', ['AP Weight - Before Prep (g)', 1], ['EP Weight - After Prep (g)', 1], ['Yield %', 1], ['Waste %', 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
  W.items.map(i => { const c = E.ic[i.id], p = 'items|@' + i.id; return `<tr>${td(esc(i.name))}${td(fin(p + '|ap', i.ap, 'n'), 1)}${td(fin(p + '|ep', i.ep, 'n'), 1)}${td(pc(c.yld), 1)}${td(pc(c.waste), 1)}</tr>`; }), {empty: 'Add items first.'}));

/* COSTING AUTOMATIC */
scr('costing', 'Costing automatic', 'setup', () => head('Costing automatic', 'Automatic: the AP cost per gram from ITEMS divided by the yield from YIELD TEST gives the EP (prepared) cost.') +
 tbl(['Item Name', 'Item Description', 'Purchase Unit', [lab('AP Cost per Gram', 1), 1], ['Yield %', 1], [lab('EP Cost per Gram', 1), 1], [lab('EP Cost per Kg', 1), 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
  [...W.items.map(i => { const c = E.ic[i.id]; return `<tr>${td(esc(i.name))}${td(esc(i.name), 0, 'qs-mute')}${td(esc(i.unit))}${td(m4(c.apG), 1)}${td(pc(c.yld), 1)}${td(m4(c.epG), 1)}${td(m2(c.epKg), 1)}</tr>`; }),
   ...W.subs.map(s => { const c = E.subCalc(s); return `<tr>${td(esc(s.name) + ' ' + badge('Sub recipes'))}${td(esc(s.name), 0, 'qs-mute')}${td('g')}${td(m4(c.raw ? c.total / c.raw : 0), 1)}${td(pc(c.yieldPct), 1)}${td(m4(c.perG), 1)}${td(m2(c.perG * 1000), 1)}</tr>`; })], {empty: 'Add items first.'}));

/* CONVERSION */
scr('conversion', 'Conversion', 'setup', () => {
 const U = Object.fromEntries(QL.UNITS.map(([u, t, f]) => [u, {t, f}])), uo = QL.UNITS.map(u => u[0]);
 const dens = n => { const d = W.dens.find(x => x.ing === n); return d ? N(d.d) || 1 : 1; };
 const epOf = d => { const it = d && d.link ? findItem(d.link) : null; return it ? E.ic[it.id].epG : null; };
 return head('Conversion calculator (volume <-> weight)', 'Pick an ingredient, type the qty, pick From and To units. Works both ways (ml -> g, g -> ml, cup -> g, kg -> l ...). Densities are approximate: for best accuracy weigh 100 ml yourself and type the result / 100.') + lists() +
  tbl(['Ingredient', ['Qty', 1], 'From Unit', 'To Unit', ['Result', 1], ['Same in grams', 1], [lab('Cost', 1), 1], ['Density used (g/ml)', 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
   W.conv.map(r => { const p = 'conv|@' + r.id, d = dens(r.ing), fu = U[r.from], tu = U[r.to]; const g = fu && num(r.qty) != null ? r.qty * fu.f * (fu.t === 'Volume' ? d : 1) : null; const res = g != null && tu ? g / (tu.f * (tu.t === 'Volume' ? d : 1)) : null; const ep = epOf(W.dens.find(x => x.ing === r.ing)); return `<tr>${td(fsel(p + '|ing', r.ing, W.dens.map(x => x.ing)))}${td(fin(p + '|qty', r.qty, 'n'), 1)}${td(fsel(p + '|from', r.from, uo))}${td(fsel(p + '|to', r.to, uo))}${td(`<b>${q2(res)}</b> ${esc(r.to)}`, 1)}${td(q2(g), 1)}${td(ep != null && g != null ? m2(g * ep) : '–', 1)}${td(d, 1)}${td(del(p))}</tr>`; })) +
  `<p><button type="button" data-act="convAdd">${T('Add a line')}</button></p>` +
  `<div class="qs-g2">` + panel('Density list (editable)', tbl(['Ingredient', ['Density (g per ml)', 1], 'Linked Item Name (optional)', [lab('EP Cost per g (auto)', 1), 1], 'Note', ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), W.dens.map(d => { const p = 'dens|@' + d.id, ep = epOf(d); return `<tr>${td(fin(p + '|ing', d.ing))}${td(fin(p + '|d', d.d, 'n'), 1)}${td(fin(p + '|link', d.link, '', ' list="dlItems"'))}${td(ep == null ? '–' : m4(ep), 1)}${td(fin(p + '|note', d.note))}${td(del(p))}</tr>`; })) + `<p><button type="button" class="ghost" data-act="densAdd">${T('Add ingredient')}</button></p>`) +
  panel('Units', tbl(['Unit', 'Type', ['Factor (g or ml per unit)', 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), QL.UNITS.map(([u, t, f]) => `<tr>${td(esc(u))}${td(T(t))}${td(f, 1)}</tr>`))) + `</div>`;
});

/* LISTS & SETTINGS */
scr('lists', 'Lists & settings', 'setup', () => {
 const ta = (k, label) => field(label, `<textarea class="qs-in" rows="8" data-list="${k}">${esc(W.settings[k].join('\n'))}</textarea>`);
 return head('Lists & settings', 'Edit the dropdown lists and the limits used by the reports. One entry per line.') +
  `<div class="qs-g2">` + panel('Limits', `<div class="qs-form2">` + field('Currency (pick USD or QAR)', fsel('settings|currency', W.settings.currency, ['USD', 'QAR'])) + field('Price alert limit (%)', `<input class="qs-in" data-p="settings|alert" data-t="n" data-pct="1" type="number" step="any" value="${+(W.settings.alert * 100).toFixed(2)}">`) + field('Variance alert limit (% pts)', `<input class="qs-in" data-p="settings|varLimit" data-t="n" data-pct="1" type="number" step="any" value="${+(W.settings.varLimit * 100).toFixed(2)}">`) + field('Popularity factor', fin('settings|pop', W.settings.pop, 'n')) + `</div>`) +
  panel('Purchasing manager', `<div class="qs-form2">` + field('Name', fin('settings|pmName', W.settings.pmName)) + field('Email', fin('settings|pmEmail', W.settings.pmEmail, '', ' type="email"')) + field('Phone / WhatsApp', fin('settings|pmPhone', W.settings.pmPhone, '', ' type="tel"')) + `</div>`) + `</div>` +
  `<div class="qs-g2">` + panel('Item categories', ta('itemCats', 'Category list')) + panel('Locations', ta('locations', 'Location list (main kitchen, bar, barista and any other)')) + panel('Menu categories', ta('menuCats', 'Menu Category list')) + panel('Wastage reasons', ta('wasteReasons', 'Reason (dropdown list)')) + panel('Complimentary reasons', ta('compReasons', 'Reason (dropdown list)')) + `</div>`;
});

/* RECIPE EDITOR (sub + main) */
function recipeEditor(kind) {
 const isSub = kind === 'sub', arr = isSub ? W.subs : W.mains, key = isSub ? 'curSub' : 'curMain';
 if (!arr.find(r => r.id === ui[key])) ui[key] = arr[0] ? arr[0].id : null;
 const lk = isSub ? 'subLoc' : 'mainLoc', fl = ui[lk] || '', shown = arr.filter(x => !fl || (x.loc || locs()[0]) === fl);
 if (fl && shown.length && !shown.find(x => x.id === ui[key])) ui[key] = shown[0].id;
 const r = arr.find(x => x.id === ui[key]);
 const sel = `<div class="qs-filters">${locSel(lk, fl)}<label>${T(isSub ? 'Sub recipe' : 'Dish')}<select data-ui="${key}">${shown.map(x => `<option value="${x.id}"${x.id === ui[key] ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>`;
 const add = addForm(isSub ? 'sub' : 'main', field(isSub ? 'New sub recipe' : 'New dish', ainp('name', 'text', 'required')), isSub ? 'Create sub recipe' : 'Create dish');
 if (!r) return lists() + add + `<p class="qs-mute">${T(isSub ? 'No sub recipes yet.' : 'No dishes yet.')}</p>`;
 const p = (isSub ? 'subs|@' : 'mains|@') + r.id, c = isSub ? E.subCalc(r) : E.mc[r.id];
 const lines = (r.lines || []).map((l, ix) => { const cl = c.lines[ix] || {g: 0, cost: 0}; return `<tr>${td(esc(E.refName(l.r)) + (l.r[0] === 'S' ? ' ' + badge('Sub recipes') : ''))}${td(esc(E.refName(l.r)), 0, 'qs-mute')}${td(fin(p + '|lines|' + ix + '|q', l.q, 'n'), 1)}${td(m4(cl.g), 1)}${td(m2(cl.cost), 1)}${td(can('del') ? `<button class="qs-x" data-delline="${p}|${ix}" aria-label="${esc(T('Delete'))}">×</button>` : '')}</tr>`; });
 const figs = isSub ? kpis([[m2(c.total), lab('Total Recipe Cost', 1)], [m2(c.perServ), lab('Cost per Serving', 1)], [pc(c.fc), 'Food Cost %'], [q2(c.raw), 'Raw Weight (g)'], [q2(c.out), 'Cooked Weight (g)'], [m4(c.perG), lab('Cost per gram', 1)]])
  : kpis([[m2(c.total), lab('Total Recipe Cost', 1)], [m2(c.cps), lab('Cost per Serving', 1)], [pc(c.fc), 'Food Cost %', c.over ? 'warn' : ''], [c.sugg == null ? '–' : m2(c.sugg), lab('Suggested Selling Price', 1)], [N(r.price) > 0 ? m2(r.price - c.cps) : '–', lab('Gross profit per serving', 1)]]);
 const top = `<div class="qs-rec"><div class="qs-recf">` + field('Recipe Name:', fin(p + '|name', r.name)) + field('Number of Servings:', fin(p + '|serv', r.serv, 'n')) + field('Location:', fsel(p + '|loc', r.loc || locs()[0], locs())) +
  field(isSub ? lab('Target Selling Price per Serving', 1) : lab('Selling Price per Serving', 1), fin(p + '|price', r.price, 'n')) +
  (isSub ? field('Cooked Yield Weight (g):', fin(p + '|cooked', r.cooked, 'n')) : field('Target Food Cost %:', `<input class="qs-in" data-p="${p}|target" data-t="n" data-pct="1" type="number" step="any" value="${N(r.target) ? +(r.target * 100).toFixed(2) : ''}">`) + field('Menu Category:', fsel(p + '|cat', r.cat, ['', ...W.settings.menuCats]))) +
  `<div class="qs-alg"><b>${T('Allergens:')}</b> ${c.alg.length ? c.alg.map(a => `<span class="qs-b bad">${T(a)}</span>`).join(' ') : `<span class="qs-mute">${T('None')}</span>`}</div></div>` +
  `<div class="qs-photo">${r.photo ? `<img src="${r.photo}" alt="">` : `<span>${T('PHOTO')}</span>`}<label class="btn line qs-up">${T(r.photo ? 'Change photo' : 'Add photo')}<input type="file" accept="image/*" data-photo="${p}" hidden></label></div></div>`;
 return lists() + sel + top + figs +
  tbl(['Item Name', 'Ingredient Description', ['Required Qty / Weight (g)', 1], [lab('EP Cost per Gram', 1), 1], [lab('Total Line Cost', 1), 1], ''].map(x => Array.isArray(x) ? [T(x[0]), 1] : T(x)), lines, {empty: 'No ingredients yet. Add the first line below.'}) +
  `<form class="qs-add" data-addline="${p}"><label>${T('Add item or sub recipe')}<input name="ref" list="dlRefs" required></label><label>${T('Qty (g)')}<input name="q" type="number" step="any" inputmode="decimal" required></label><button type="submit">${T('Add line')}</button></form>` +
  panel('Procedure (one step per line)', `<textarea class="qs-in" rows="6" data-p="${p}|steps">${esc(r.steps || '')}</textarea><p class="qs-mute">${T('The steps show on the recipe card.')}</p>`) +
  `<div class="qs-actions">${can('del') ? `<button type="button" class="ghost danger" data-del="${p}">${T(isSub ? 'Delete this sub recipe' : 'Delete this dish')}</button>` : ''}<a class="btn line" href="#app-cards" data-card="${p}">${T('Open recipe card')}</a></div>` + add;
}
scr('subs', 'Sub recipes', 'recipes', () => head('Sub recipes', 'Stocks, sauces and bases. Type the ingredients and quantities in grams, and the cooked yield. The sub recipe can then be used inside any dish with its cost per gram.') + recipeEditor('sub'));
scr('mains', 'Main recipes', 'recipes', () => head('Main recipes', 'Each dish with its ingredients, servings, selling price and target food cost. The suggested selling price is calculated. Allergens fill themselves.') + recipeEditor('main'));

/* RECIPE CARDS */
function cardData(p) {
 const [coll, idp] = p.split('|'), id = idp.slice(1), isSub = coll === 'subs', r = (isSub ? W.subs : W.mains).find(x => x.id === id); if (!r) return null;
 const c = isSub ? E.subCalc(r) : E.mc[r.id], serv = Math.max(1, N(r.serv));
 return {p, r, isSub, c, serv};
}
function cardHtml(d, portions, forFile) {
 const k = portions / d.serv, steps = String(d.r.steps || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
 return `<article class="qs-card-doc"><header><div><small>${esc(ctx.r.name)}</small><h2>${esc(d.r.name)}</h2><p>${T(d.isSub ? 'Sub recipe' : 'Main recipe')}${d.r.cat ? ' · ' + esc(d.r.cat) : ''} · ${T('{n} portions', {n: portions})}</p></div>${d.r.photo ? `<img src="${d.r.photo}" alt="">` : ''}</header>` +
  (d.c.alg.length ? `<p class="alg"><b>${T('Allergens:')}</b> ${d.c.alg.map(a => T(a)).join(', ')}</p>` : '') +
  `<h3>${T('Ingredients')}</h3><table><tbody>${(d.r.lines || []).map(l => `<tr><td>${esc(E.refName(l.r))}</td><td class="n">${q2(N(l.q) * k)} g</td></tr>`).join('')}</tbody></table>` +
  `<h3>${T('Procedure')}</h3>${steps.length ? `<ol>${steps.map(s => `<li>${esc(s.replace(/^\d+[.)]\s*/, ''))}</li>`).join('')}</ol>` : `<p>${T('No steps yet.')}</p>`}` +
  (forFile ? `<footer>QL Hospitality Group · ${new Date().toLocaleDateString()}</footer>` : '') + `</article>`;
}
scr('cards', 'Recipe cards', 'recipes', () => {
 const all = [...W.mains.map(r => ({p: 'mains|@' + r.id, r, t: 'Main recipe'})), ...W.subs.map(r => ({p: 'subs|@' + r.id, r, t: 'Sub recipe'}))];
 if (ui.card && !cardData(ui.card)) ui.card = null;
 if (ui.card) {
  const d = cardData(ui.card), port = ui.cardPort || d.serv;
  return head('Recipe card', 'Photo, ingredients and steps for the kitchen team. Print it, download it or share it.', `<button type="button" class="ghost" data-act="cardBack">${T('All recipe cards')}</button>`) +
   `<div class="qs-filters"><label>${T('Portions')}<input type="number" min="1" step="1" data-ui="cardPort" value="${port}"></label><label class="btn line qs-up">${T(d.r.photo ? 'Change photo' : 'Add photo')}<input type="file" accept="image/*" data-photo="${d.p}" hidden></label><button type="button" data-act="cardPrint">${T('Print')}</button><button type="button" class="ghost" data-act="cardDownload">${T('Download')}</button><button type="button" class="ghost" data-act="cardShare">${T('Share with the team')}</button></div>` +
   `<div id="qsPrintCard" class="qs-printable">${cardHtml(d, port)}</div>` + panel('Procedure (one step per line)', `<textarea class="qs-in" rows="6" data-p="${d.p}|steps">${esc(d.r.steps || '')}</textarea>`);
 }
 const q = (ui.cardQ || '').toLowerCase();
 return head('Recipe cards', 'Every dish and sub recipe as a card with its photo and steps.') + `<div class="qs-filters"><label>${T('Search')}<input data-ui="cardQ" value="${esc(ui.cardQ || '')}"></label></div>` +
  `<div class="qs-cards">${all.filter(x => !q || x.r.name.toLowerCase().includes(q)).map(x => `<button type="button" class="qs-cardbtn" data-opencard="${x.p}">${x.r.photo ? `<img src="${x.r.photo}" alt="">` : `<span class="ph">${T('PHOTO')}</span>`}<b>${esc(x.r.name)}</b><small>${T(x.t)}${x.r.cat ? ' · ' + esc(x.r.cat) : ''}</small></button>`).join('') || `<p class="qs-mute">${T('No recipes yet. Make them in Main recipes and Sub recipes.')}</p>`}</div>`;
});

/* RECIPE INDEX / SUB INDEX / ALLERGEN MATRIX / RECIPE LINES */
/* RECIPE BOOKS: subscribers only (moved off the public site) */
let rbLoading = false;
function loadRecipes() { if (window.QL_RECIPES || rbLoading) return; rbLoading = true; const s = document.createElement('script'); s.src = 'app/ql-recipes.js'; s.onload = () => { rbLoading = false; if (cur === 'recipebooks' || (S[cur] && S[cur].hub)) render(); }; s.onerror = () => { rbLoading = false; toast(T('Recipe Books could not load. Check the connection and open the screen again.')); }; document.head.appendChild(s); }
const RB_SECS = {'Coffee & Bistro': ['Bites', 'Small Plates', 'Salads & Bowls', 'Sandwiches & Toasts', 'Sweet Bites'], _: ['Soups', 'Salads', 'Starters', 'Main Courses']};
const cuisine = () => { const c = W.settings.cuisine || (ctx.r && ctx.r.cuisine) || 'lebanese'; return QL.CUISINES[c] ? c : 'lebanese'; };
const rbOpenTo = () => ctx.demo ? !!window.QL_PREVIEW_UNLOCK : ctx.r.status === 'active';
scr('recipebooks', 'Recipe Books', null, () => {
 const cz = QL.CUISINES[cuisine()], book = cz.book;
 const typeSel = can('settings') ? `<label>${T('Restaurant type')}<select data-cuisine="1">${Object.entries(QL.CUISINES).map(([k, v]) => `<option value="${k}"${k === cuisine() ? ' selected' : ''}>${esc(T(v.label))}</option>`).join('')}</select></label>` : '';
 const intro = 'Professional recipes with full ingredients, quantities and procedure, for your type of restaurant. Included with your subscription.';
 const title = T('{b} Recipe Book', {b: T(book)});
 if (!rbOpenTo()) return head('Recipe Books', intro) + panel('', `<div class="qs-lock"><p><b>${T('Recipe Books open for subscribers.')}</b></p><p class="qs-mute">${T('Subscribe and the recipe book for your type of restaurant opens here, inside your system.')}</p>${ctx.demo ? `<a class="btn" href="#signup">${T('Create your account')}</a>` : `<a class="btn" href="#app-billing">${T('Plan & billing')}</a>`}</div>`);
 const R = window.QL_RECIPES;
 if (!R) { loadRecipes(); return head('Recipe Books', intro) + `<p class="qs-mute">${T('Loading the recipes…')}</p>`; }
 const all = R.map((r, i) => [r, i]).filter(([r]) => r[0] === book);
 const f = ui.rb = ui.rb || {};
 if (f.book !== book) { f.book = book; f.sec = ''; f.open = ''; f.q = f.q || ''; }
 const secs = (RB_SECS[book] || RB_SECS._).filter(s => all.some(([r]) => r[1] === s));
 const sec = secs.includes(f.sec) ? f.sec : secs[0];
 const q = String(f.q || '').toLowerCase();
 const rows = all.filter(([r]) => q ? (r[2] + ' ' + (r[8] || '') + ' ' + r[1]).toLowerCase().includes(q) : r[1] === sec);
 const r = f.open !== '' && f.open != null && R[+f.open] && R[+f.open][0] === book ? R[+f.open] : null;
 const photo = x => x[9] ? `<img src="${esc(x[9])}" alt="${esc(x[2])}" loading="lazy">` : `<span class="rb-ph" aria-hidden="true">${esc(x[2].trim().charAt(0))}</span>`;
 if (!all.length) return head('Recipe Books', intro, typeSel ? `<div class="qs-filters">${typeSel}</div>` : '') + panel(title, `<p class="qs-mute">${T('This book is being prepared. Its recipes will appear here when it is ready.')}</p>`);
 const detail = r ? `<article class="recipe-detail qs-panel" data-no-i18n><div class="rb-dhead">${photo(r)}<div><p class="qs-mute">${esc(T(r[1]))} · ${T('Servings')}: ${esc(r[3])}</p><h2>${esc(r[2])}</h2>${r[8] ? `<p class="rb-orig">${esc(r[8])}</p>` : ''}${r[7] ? `<p><i>${esc(r[7])}</i></p>` : ''}<div class="qs-rowact"><button type="button" class="sm" data-act="rbDownload">${T('Download recipe')}</button><button type="button" class="ghost sm" data-ui-set="rb.open" data-v="">${T('Back to the book')}</button></div></div></div><div class="rb-cols"><div><h4>${T('Ingredients')}</h4><ul>${String(r[4]).split('\n').map(x => `<li>${esc(x)}</li>`).join('')}</ul></div><div><h4>${T('Procedure')}</h4><p style="white-space:pre-line">${esc(r[5])}</p><p><b>${T('Yield / portion')}:</b> ${esc(r[6])}</p></div></div>${r[9] ? `<p class="qs-mute rb-credit">${T('Photo')}: ${esc(r[9])}</p>` : ''}</article>` : '';
 return head('Recipe Books', intro) +
  `<div class="qs-filters">${typeSel}<label>${T('Search this book')}<input type="search" data-ui="rb.q" value="${esc(f.q || '')}" placeholder="${esc(T('Search recipe...'))}"></label></div>` +
  `<h2 class="qs-h2">${esc(title)} <small class="qs-mute">${T('{n} recipes', {n: all.length})}</small></h2>` + detail +
  (r ? '' : (q ? '' : `<div class="qs-tabs" role="tablist">${secs.map(s => `<button type="button" role="tab" aria-selected="${s === sec}" data-ui-set="rb.sec" data-v="${esc(s)}">${esc(T(s))} <small>${all.filter(([x]) => x[1] === s).length}</small></button>`).join('')}</div>`) +
  `<div class="rb-grid" data-no-i18n>${rows.map(([x, i]) => `<button type="button" class="rb-card" data-ui-set="rb.open" data-v="${i}">${photo(x)}<b>${esc(x[2])}</b>${x[8] ? `<small class="rb-orig">${esc(x[8])}</small>` : ''}${q ? `<small>${esc(T(x[1]))}</small>` : ''}</button>`).join('') || `<p class="qs-mute">${T('No recipe matches.')}</p>`}</div>`) +
  `<p class="qs-mute rb-note">${T('Please do not screenshot recipes. Use Download recipe instead.')}</p>`;
});

scr('rindex', 'Recipe index', 'recipes', () => head('Recipe index', 'Automatic: one row per dish in Main recipes. It feeds FOOD COST.') +
 tbl(['#', 'Recipe Name', ['Servings', 1], [lab('Selling Price', 1), 1], [lab('Cost per Serving', 1), 1], 'Menu Category', 'Allergens', ['Target Food Cost %', 1], ['Food Cost %', 1], 'vs Target'].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
  W.mains.map((m, k) => { const c = E.mc[m.id], fc = N(m.price) > 0 ? c.cps / m.price : null, vs = fc == null || !N(m.target) ? '' : (fc > m.target ? 'OVER' : 'OK'); return `<tr>${td(k + 1, 1)}${td(esc(m.name))}${td(q2(m.serv), 1)}${td(m2(m.price), 1)}${td(m2(c.cps), 1)}${td(esc(m.cat || ''))}${td(c.alg.map(a => T(a)).join(', '))}${td(pc(m.target), 1)}${td(pc(fc), 1)}${td(vs ? badge(vs, vs === 'OVER' ? 'bad' : 'good') : '')}</tr>`; }), {empty: 'No dishes yet.'}));
scr('sindex', 'Sub index', 'recipes', () => head('Sub recipe index', 'Automatic: one row per sub recipe, with its cost, weights and allergens, sent to ITEMS as an ingredient.') +
 tbl(['#', 'Sub Recipe Name', [lab('Total Cost', 1), 1], ['Raw Weight (g)', 1], ['Cooked Weight (g)', 1], ['Valid', 1], [lab('Cost per gram', 1), 1], ...QL.ALG.map(a => T(a))].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
  W.subs.map((s, k) => { const c = E.subCalc(s); return `<tr>${td(k + 1, 1)}${td(esc(s.name))}${td(m2(c.total), 1)}${td(q2(c.raw), 1)}${td(q2(c.out), 1)}${td(c.raw > 0 ? 1 : 0, 1)}${td(m4(c.perG), 1)}${QL.ALG.map(a => td(c.alg.includes(a) ? 'x' : '', 0, 'c')).join('')}</tr>`; }), {cls: 'wide', empty: 'No sub recipes yet.'}));
scr('allergens', 'Allergen matrix', 'recipes', () => head('Allergen matrix', 'Built from the allergens you tick in ITEMS. Sub recipes pass their allergens to the dishes that use them. Print this for the pass / service team.', printBtn('qsAlg')) +
 `<div id="qsAlg" class="qs-printable">` + tbl(['Dish', 'Menu Category', ...QL.ALG.map(a => T(a)), 'Allergen list'].map(c => T(c)), W.mains.map(m => { const a = E.mc[m.id].alg; return `<tr>${td(esc(m.name))}${td(esc(m.cat || ''))}${QL.ALG.map(x => td(a.includes(x) ? '✓' : '', 0, 'c')).join('')}${td(a.map(x => T(x)).join(', '))}</tr>`; }), {cls: 'wide', empty: 'No dishes yet.'}) + `</div>`);
scr('rlines', 'Recipe lines', 'recipes', () => head('Recipe lines', 'Automatic helper: every recipe ingredient on its own row. For each dish line it multiplies grams per serving by dishes sold + comps in the selected month; sub recipe lines are driven by the grams of that sub recipe used. Nothing to type here.') +
 tbl(['Recipe', ['Divisor (servings / output g)', 1], 'Ingredient', ['Qty per unit', 1], ['Driver (dishes sold + comps / sub g used)', 1], ['Usage in period (g)', 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), E.x.rows.map(r => `<tr>${td(esc(r.recipe) + (r.kind === 'sub' ? ' ' + badge('Sub recipes') : ''))}${td(q2(r.div), 1)}${td(esc(r.ing))}${td(q2(r.per), 1)}${td(q2(r.drv), 1)}${td(q2(r.use), 1)}</tr>`), {empty: 'No recipes yet.'}));

/* DAILY PURCHASES */
const srcBadge = s => s === 'grn' ? badge('Received') : s === 'cn' ? badge('Credit note', 'bad') : '';
scr('purchases', 'Daily purchases', 'daily', () => {
 const rows = inMonth(W.purchases);
 const prevPrice = {}; const prevOf = {};
 E.purchasesSorted.forEach(p => { if (num(p.price) != null && p.src !== 'cn') { prevOf[p.id] = prevPrice[p.item] != null ? prevPrice[p.item] : (E.itemBy[p.item] ? N(E.itemBy[p.item].price) : null); prevPrice[p.item] = +p.price; } });
 return head('Daily purchases', 'Type the date, invoice no., item and qty in the item\'s purchase unit. Leave the invoice price empty to use the price in ITEMS; type it only if the invoice price is different. Received orders and credit notes come here by themselves.', `<span class="qs-chip">${T('Selected month total:')} <b>${m2(E.purchMonthTotal)} ${C()}</b></span><button type="button" class="ghost" data-act="purchCsv">${T('Export CSV')}</button>`) + lists() +
  addForm('purchase', field('Date', ainp('date', 'date', `value="${defDate()}" required`)) + field('Invoice / Ref No.', ainp('inv')) + field('Item Name', ainp('item', 'text', 'list="dlItems" required')) + field('Qty', ainp('qty', 'n', 'required')) + field(lab('Invoice Unit Price (optional)', 1), ainp('price', 'n'))) +
  tbl(['Date', 'Invoice / Ref No.', 'Item Name', 'Supplier', 'Purchase Unit', ['Qty', 1], [lab('Invoice Unit Price (optional)', 1), 1], [lab('Unit Price Used', 1), 1], [lab('Total', 1), 1], 'Bill Month', [lab('Previous Price', 1), 1], ['Price Change %', 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
   rows.map(x => { const it = E.itemBy[x.item], p = 'purchases|@' + x.id, pv = prevOf[x.id], ch = pv && num(x.price) != null ? x.price / pv - 1 : null; return `<tr>${td(fin(p + '|date', x.date, 'd'))}${td(fin(p + '|inv', x.inv) + srcBadge(x.src))}${td(esc(itemName(x.item)))}${td(esc(it ? it.sup : ''))}${td(esc(it ? it.unit : ''))}${td(fin(p + '|qty', x.qty, 'n'), 1)}${td(fin(p + '|price', x.price, 'n'), 1)}${td(m2(E.unitPriceUsed(x)), 1)}${td(m2(E.purchTotal(x)), 1)}${td(esc(x.date.slice(0, 7)))}${td(pv == null ? '–' : m2(pv), 1)}${td(ch == null ? '–' : `<span class="${ch > W.settings.alert ? 'bad' : ch < -W.settings.alert ? 'good' : ''}">${pc(ch)}</span>`, 1)}${td(del(p))}</tr>`; }), {cls: 'wide', empty: 'No purchases in this month yet.'});
});

/* PURCHASING */
function orderText(o) {
 const s = supOf(o.sup) || {}, st = W.settings;
 return `${T('Purchase order')} ${o.no}\n${ctx.r.name}\n${T('Date')}: ${o.date}${o.deliver ? '\n' + T('Delivery date') + ': ' + o.deliver : ''}\n${T('To')}: ${o.sup}${s.contact ? ' (' + s.contact + ')' : ''}\n\n` +
  o.lines.map(l => { const it = E.itemBy[l.item]; return `- ${it ? it.name : '?'} × ${q2(l.qty)} ${it ? it.unit : ''}`; }).join('\n') +
  (o.note ? `\n\n${o.note}` : '') + `\n\n${T('Please confirm the order and the delivery time.')}\n${st.pmName || ctx.u.name}${st.pmPhone ? ' · ' + st.pmPhone : ''}${st.pmEmail ? ' · ' + st.pmEmail : ''}`;
}
const orderTotal = o => o.lines.reduce((t, l) => t + N(l.qty) * N(l.price), 0);
const statusTone = s => ({Draft: '', Sent: 'gold', 'Partly received': 'gold', Received: 'good'}[s] || '');
/* delivery days per supplier: daily (next day), weekly (a weekday) or monthly (a day of the month) */
const WDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const nextDelivery = (supName, from = QL.today()) => {
 const s = supOf(supName) || {}, f = s.freq || '';
 if (f === 'weekly' && num(s.day) != null) { for (let k = 1; k <= 7; k++) { const d = QL.addDays(from, k), wd = (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7 + 1; if (wd === +s.day) return d; } }
 if (f === 'monthly' && num(s.day) != null) { for (let k = 1; k <= 62; k++) { const d = QL.addDays(from, k), last = QL.monthBounds(d.slice(0, 7)).days; if (+d.slice(8) === Math.min(+s.day, last)) return d; } }
 return QL.addDays(from, 1);
};
const supOfItem = id => (E.itemBy[id] && E.itemBy[id].sup) || '';
const poGroups = d => { const g = {}; d.lines.forEach((l, ix) => { const s = supOfItem(l.item) || d.sup || T('(no supplier)'); (g[s] = g[s] || []).push({l, ix}); }); return g; };
const supReceived = (name, mo = E.mo) => W.grn.filter(g => g.sup === name && String(g.date).slice(0, 7) === mo).reduce((t, g) => t + g.lines.reduce((u, l) => u + N(l.qty) * N(l.price), 0), 0) - W.credits.filter(c => c.sup === name && String(c.date).slice(0, 7) === mo).reduce((t, c) => t + N(c.value), 0);
const commitAlerts = () => { const t = QL.today(), left = QL.monthBounds(t.slice(0, 7)).days - +t.slice(8); return left > 7 ? [] : W.suppliers.filter(s => N(s.commit) > 0).map(s => ({s, got: supReceived(s.name, t.slice(0, 7))})).filter(x => x.got < N(x.s.commit)); };
const waLink = o => { const s = supOf(o.sup) || {}, ph = String(s.phone || '').replace(/[^\d]/g, ''); return ph ? `https://wa.me/${ph}?text=${encodeURIComponent(orderText(o))}` : ''; };
const mailLink = o => { const s = supOf(o.sup) || {}; return s.email ? `mailto:${encodeURIComponent(s.email)}?${W.settings.pmEmail ? 'cc=' + encodeURIComponent(W.settings.pmEmail) + '&' : ''}subject=${encodeURIComponent(T('Purchase order') + ' ' + o.no + ' · ' + ctx.r.name)}&body=${encodeURIComponent(orderText(o))}` : ''; };
scr('purchasing', 'Purchasing', 'daily', () => {
 const d = ui.po || (ui.po = {sup: '', date: QL.today(), deliver: '', deliverSet: false, note: '', lines: []});
 const G = poGroups(d), sups = Object.keys(G), multi = sups.length > 1;
 const delOf = sname => d.deliverSet && d.deliver ? d.deliver : nextDelivery(sname, d.date || QL.today());
 const contact = sname => { const s = supOf(sname); return s ? `<b>${esc(s.name)}</b>${s.contact ? ' · ' + esc(s.contact) : ''}${s.phone ? ' · ' + esc(s.phone) : ''}${s.email ? ' · ' + esc(s.email) : ''}${!s.phone && !s.email ? ' · <a href="#app-pf-ordering.suppliers">' + T('Add contact details') + '</a>' : ''}` : esc(sname); };
 const minWarn = sups.map(sn => { const s = supOf(sn), tot = G[sn].reduce((t, x) => t + N(x.l.qty) * N(x.l.price), 0); return s && N(s.minOrder) > 0 && tot < N(s.minOrder) ? `<p class="qs-warn">${T('{s}: this order is {t}, below the minimum order of {m}.', {s: esc(sn), t: m2(tot) + ' ' + C(), m: m2(N(s.minOrder)) + ' ' + C()})}</p>` : ''; }).join('');
 const orders = W.orders.filter(o => E.inM(o.date)).slice().reverse();
 const q = ui.waQ && ui.waQ.length ? ui.waQ.map(id => W.orders.find(o => o.id === id)).filter(Boolean) : [];
 const queue = q.length ? panel(T(ui.waVia === 'email' ? 'Send each order by email' : 'Send each order by WhatsApp'), `<p class="qs-mute">${T('Each supplier\'s order opens in its own chat or email, in a new tab or the app. Press send there, then open the next one.')}</p><ul class="qs-sendq">${q.map(o => { const href = ui.waVia === 'email' ? mailLink(o) : waLink(o); return `<li><span><b>${esc(o.no)}</b> · ${esc(o.sup)} · ${o.lines.length} ${T('lines')}</span>${href ? `<a class="btn sm${(ui.waDone || {})[o.id] ? ' line' : ''}" href="${esc(href)}" target="_blank" rel="noopener" data-act="waMark" data-id="${o.id}">${T((ui.waDone || {})[o.id] ? 'Opened' : (ui.waVia === 'email' ? 'Open email' : 'Open WhatsApp'))}</a>` : `<a href="#app-pf-ordering.suppliers">${T(ui.waVia === 'email' ? 'Add the supplier\'s email' : 'Add the supplier\'s WhatsApp number')}</a>`}</li>`; }).join('')}</ul><p><button type="button" class="ghost sm" data-act="waClose">${T('Done')}</button></p>`) : '';
 return head('Purchasing', 'Type the items and quantities; each item brings its supplier, unit and price. Items from different suppliers are split into one purchase order per supplier. Send by email or by WhatsApp. Received orders go to RECEIVING.') + lists() + queue +
  panel('Purchasing manager', `<div class="qs-form2">` + field('Name', fin('settings|pmName', W.settings.pmName)) + field('Email', fin('settings|pmEmail', W.settings.pmEmail, '', ' type="email"')) + field('Phone / WhatsApp', fin('settings|pmPhone', W.settings.pmPhone, '', ' type="tel"')) + `</div>`) +
  panel(d.id ? T('Edit order {no}', {no: d.no}) : 'New order',
   `<form class="qs-add" data-act-form="poLine"><label>${T('Item Name')}<input name="item" list="dlItems" required></label><label>${T('Qty')}<input name="qty" type="number" step="any" inputmode="decimal" required></label><button type="submit">${T('Add line')}</button><button type="button" class="ghost" data-act="poFill">${T('Fill from Order List (below par)')}</button></form>` +
   tbl(['Item Name', ['Qty', 1], 'Unit', [lab('Unit Price', 1), 1], [lab('Total', 1), 1], 'Supplier', ''].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), d.lines.map((l, ix) => { const it = E.itemBy[l.item]; return `<tr>${td(esc(it ? it.name : '?'))}${td(`<input class="qs-in qs-num" type="number" step="any" data-poq="${ix}" value="${esc(l.qty)}">`, 1)}${td(esc(it ? it.unit : ''))}${td(`<input class="qs-in qs-num" type="number" step="any" data-pop="${ix}" value="${esc(l.price)}">`, 1)}${td(m2(N(l.qty) * N(l.price)), 1)}${td(esc(supOfItem(l.item) || d.sup || '–'))}${td(`<button class="qs-x" data-podel="${ix}" aria-label="${esc(T('Delete'))}">×</button>`)}</tr>`; }), {empty: 'Add items to the order.', foot: `<tfoot><tr><td colspan="4">${T('Total')}</td><td class="n"><b>${m2(orderTotal(d))}</b></td><td colspan="2"></td></tr></tfoot>`}) +
   (multi ? `<p class="qs-note">${T('These items come from {n} suppliers, so they become {n} purchase orders: {list}.', {n: sups.length, list: sups.map(sn => esc(sn) + ' (' + G[sn].length + ')').join(', ')})}</p>` : '') + minWarn +
   `<div class="qs-form2">` + field('Supplier', `<input value="${esc(multi ? T('{n} suppliers (split)', {n: sups.length}) : (sups[0] || ''))}" readonly class="qs-ro">`) + field('Order date', `<input type="date" data-ui="po.date" value="${esc(d.date)}">`) + field('Delivery date', `<input type="date" data-ui="po.deliver" value="${esc(d.deliverSet && d.deliver ? d.deliver : (sups[0] ? delOf(sups[0]) : QL.addDays(d.date || QL.today(), 1)))}">`) + field('Note to supplier', `<input data-ui="po.note" value="${esc(d.note)}">`) + `</div>` +
   (sups.length ? `<ul class="qs-contacts">${sups.map(sn => `<li>${contact(sn)} <span class="qs-mute">· ${T('Delivery')} ${esc(delOf(sn))}</span></li>`).join('')}</ul>` : '') +
   `<div class="qs-actions"><button type="button" data-act="poSave">${T(multi ? 'Save orders' : 'Save order')}</button><button type="button" class="ghost" data-act="poSend" data-via="email">${T(multi ? 'Send all by email' : 'Send by email')}</button><button type="button" class="ghost" data-act="poSend" data-via="wa">${T(multi ? 'Send all by WhatsApp' : 'Send by WhatsApp')}</button><button type="button" class="ghost" data-act="poClear">${T('Clear')}</button></div><p class="qs-mute">${T('Email opens your mail app with the order ready, with the purchasing manager in copy. WhatsApp opens a chat with the supplier\'s number in a new tab or the app. Nothing is sent until you press send there.')}</p>`) +
  panel('Orders this month', tbl(['Order No.', 'Date', 'Delivery date', 'Supplier', ['Lines', 1], [lab('Total', 1), 1], 'Sent by', 'Status', ''].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), orders.map(o => `<tr>${td(esc(o.no))}${td(esc(o.date))}${td(esc(o.deliver || ''))}${td(esc(o.sup))}${td(o.lines.length, 1)}${td(m2(orderTotal(o)), 1)}${td(o.via ? T(o.via === 'wa' ? 'WhatsApp' : 'Email') : '–')}${td(badge(o.status, statusTone(o.status)))}${td(`<div class="qs-rowact">${o.status === 'Draft' ? `<button class="ghost sm" data-poedit="${o.id}">${T('Edit')}</button>` : ''}${o.status !== 'Received' ? `<a class="btn sm" href="#app-pf-ordering.receiving" data-recv="${o.id}">${T('Receive')}</a>` : ''}${del('orders|@' + o.id)}</div>`)}</tr>`), {empty: 'No orders this month yet.'}));
});

/* RECEIVING */
scr('receiving', 'Receiving & credit notes', 'daily', () => {
 const open = W.orders.filter(o => o.status !== 'Received');
 const g = ui.grn, today = QL.today();
 const grns = W.grn.filter(x => E.inM(x.date)).slice().reverse(), cns = W.credits.filter(x => E.inM(x.date)).slice().reverse();
 const cnFor = (id, item) => W.credits.filter(c => c.grn === id && (!item || c.item === item)).reduce((t, c) => t + N(c.value), 0);
 const cnQty = (id, item) => W.credits.filter(c => c.grn === id && c.item === item).reduce((t, c) => t + N(c.qty), 0);
 const reasons = ['Damaged', 'Expired / near expiry', 'Wrong item', 'Short delivery', 'Quality not accepted', 'Temperature not accepted', 'Other'];
 const due = open.filter(o => o.deliver && o.deliver <= today).sort((a, b) => a.deliver < b.deliver ? -1 : 1);
 const expected = panel('Expected today', due.length ? `<ul class="qs-expect">${due.map(o => `<li class="${o.deliver < today ? 'late' : ''}"><span><b>${esc(o.no)}</b> · ${esc(o.sup)} · ${o.lines.length} ${T('lines')}${o.deliver < today ? ` · <b>${T('Late: due {d}', {d: esc(o.deliver)})}</b>` : ''}${o.status === 'Partly received' ? ' · ' + T('Partly received') : ''}</span><button type="button" class="sm" data-recv="${o.id}">${T('Receive')}</button></li>`).join('')}</ul>` : `<p class="qs-mute">${T('No deliveries expected today.')}</p>`);
 let form = '';
 if (g) form = panel(g.order ? T('Receive order {no}', {no: g.orderNo}) : 'Receive without an order', `<div class="qs-form2">` + field('Supplier', `<input list="dlSup" data-ui="grn.sup" value="${esc(g.sup)}"${g.order ? ' readonly' : ''}>`) + field('Date received', `<input type="date" data-ui="grn.date" value="${esc(g.date)}">`) + field('Delivery note no.', `<input data-ui="grn.dn" value="${esc(g.dn || '')}">`) + field('Supplier invoice no.', `<input data-ui="grn.inv" value="${esc(g.inv)}">`) + `</div>` +
  (g.order ? '' : `<form class="qs-add" data-act-form="grnLine"><label>${T('Item Name')}<input name="item" list="dlItems" required></label><label>${T('Qty')}<input name="qty" type="number" step="any" required></label><button type="submit">${T('Add line')}</button></form>`) +
  tbl(['Item Name', ['Ordered', 1], ['Received', 1], 'Unit', [lab('Unit Price', 1), 1], [lab('Total', 1), 1]].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), g.lines.map((l, ix) => { const it = E.itemBy[l.item]; return `<tr class="${N(l.qty) < N(l.ordered) ? 'short' : ''}">${td(esc(it ? it.name : '?'))}${td(l.ordered == null ? '–' : q2(l.ordered), 1)}${td(`<input class="qs-in qs-num" type="number" step="any" data-grq="${ix}" value="${esc(l.qty)}">`, 1)}${td(esc(it ? it.unit : ''))}${td(`<input class="qs-in qs-num" type="number" step="any" data-grp="${ix}" value="${esc(l.price)}">`, 1)}${td(m2(N(l.qty) * N(l.price)), 1)}</tr>`; }), {empty: 'Add the items that arrived.'}) +
  `<p class="qs-mute">${T('Change the received quantity if less arrived. The received stock goes into DAILY PURCHASES and the inventory. A new unit price also updates the item\'s price in ITEMS.')}</p><div class="qs-actions"><button type="button" data-act="grnSave">${T('Save receiving')}</button><button type="button" class="ghost" data-act="grnCancel">${T('Cancel')}</button></div>`);
 const cn = ui.cn;
 let cnForm = '';
 if (cn) { const gg = W.grn.find(x => x.id === cn.grn), ln = gg && gg.lines.find(l => l.item === cn.item); if (gg && ln) { const left = Math.max(0, N(ln.qty) - cnQty(gg.id, ln.item)), it = E.itemBy[ln.item]; cnForm = panel(T('Credit note for {no}', {no: gg.no}), `<p><b>${esc(it ? it.name : '?')}</b> · ${T('Received')}: ${q2(N(ln.qty))} ${esc(it ? it.unit : '')} · ${T('Unit Price')}: ${m2(N(ln.price))} ${C()}</p><form class="qs-add" data-act-form="cnSave"><input type="hidden" name="item" value="${esc(ln.item)}"><label>${T('Qty returned')}<input name="qty" type="number" step="any" value="${left}" required></label><label>${T('Reason')}<select name="reason">${reasons.map(r => `<option value="${esc(r)}">${esc(T(r))}</option>`).join('')}</select></label><label>${T('Photo (optional)')}<input name="file" type="file" accept="image/*,application/pdf"></label><label>${T('Note')}<input name="note"></label><button type="submit">${T('Save credit note')}</button><button type="button" class="ghost" data-act="cnCancel">${T('Cancel')}</button></form><p class="qs-mute">${T('The value is the quantity times the received price. It is taken off the month\'s purchases and the stock automatically.')}</p>`); } }
 const lineRows = []; grns.forEach(x => x.lines.forEach(l => { const it = E.itemBy[l.item], cv = cnFor(x.id, l.item); lineRows.push(`<tr>${td(esc(x.no))}${td(esc(x.date))}${td(esc(x.sup))}${td(esc(x.inv || ''))}${td(esc(x.orderNo || '–'))}${td(esc(it ? it.name : '?'))}${td(q2(N(l.qty)) + ' ' + esc(it ? it.unit : ''), 1)}${td(m2(N(l.price)), 1)}${td(m2(N(l.qty) * N(l.price)), 1)}${td(cv ? m2(cv) : '–', 1)}${td(`<button class="ghost sm" data-cn="${x.id}" data-cnitem="${esc(l.item)}">${T('Credit note')}</button>`)}</tr>`); }));
 return head('Receiving & credit notes', 'Receive what arrived against the order. If something is damaged or returned, press Credit note on its line: the item, quantity and price come from the delivery; write the reason. Its value is deducted automatically and the photo is kept with it.') + lists() + expected +
  (form || panel('Receive', `<div class="qs-actions">${open.length ? `<label>${T('Open order')}<select id="qsRecvSel">${open.map(o => `<option value="${o.id}">${esc(o.no)} · ${esc(o.sup)} · ${esc(o.date)}</option>`).join('')}</select></label><button type="button" data-act="grnFromOrder">${T('Receive this order')}</button>` : `<p class="qs-mute">${T('No open orders. Send one from PURCHASING, or receive without an order.')}</p>`}<button type="button" class="ghost" data-act="grnDirect">${T('Receive without an order')}</button></div>`)) + cnForm +
  panel('Received this month', tbl(['GRN No.', 'Date', 'Supplier', 'Supplier invoice no.', 'Order No.', 'Item Name', ['Received', 1], [lab('Unit Price', 1), 1], [lab('Total', 1), 1], [lab('Credit notes', 1), 1], ''].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), lineRows, {empty: 'Nothing received this month yet.'})) +
  panel('Credit notes this month', tbl(['Credit note No.', 'Date', 'Supplier', 'Item Name', ['Qty', 1], [lab('Value', 1), 1], 'Reason', 'Document', ''].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), cns.map(c => `<tr>${td(esc(c.no))}${td(esc(c.date))}${td(esc(c.sup))}${td(esc(itemName(c.item)))}${td(q2(c.qty), 1)}${td(m2(c.value), 1)}${td(esc(T(c.reason)))}${td(c.file ? `<button class="ghost sm" data-cnfile="${c.id}">${esc(c.file.name)}</button>` : '–')}${td(del('credits|@' + c.id))}</tr>`), {empty: 'No credit notes this month.', foot: cns.length ? `<tfoot><tr><td colspan="5">${T('Total')}</td><td class="n"><b>${m2(cns.reduce((t, c) => t + N(c.value), 0))}</b></td><td colspan="3"></td></tr></tfoot>` : ''}));
});

/* DAILY SALES */
scr('sales', 'Daily sales', 'daily', () => {
 const rows = inMonth(W.sales), tot = rows.reduce((t, s) => t + E.saleValue(s), 0);
 return head('Daily sales', 'Type the date, dish and qty sold, or import them from your POS. Feeds CONSUMPTION and the Qty Sold in FOOD COST.', `<span class="qs-chip">${T('Selected month total:')} <b>${m2(tot)} ${C()}</b></span><a class="btn line" href="#app-pos">${T('Import from POS')}</a>`) + lists() +
  addForm('sale', field('Date', ainp('date', 'date', `value="${defDate()}" required`)) + field('Time (optional)', ainp('time', 'time')) + field('Dish', ainp('dish', 'text', 'list="dlDish" required')) + field('Qty Sold', ainp('qty', 'n', 'required'))) +
  tbl(['Date', 'Time', 'Dish', ['Qty Sold', 1], 'Month', [lab('Sales Value (auto)', 1), 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), rows.map(s => { const p = 'sales|@' + s.id; return `<tr>${td(fin(p + '|date', s.date, 'd'))}${td(fin(p + '|time', s.time || '', 'tm'))}${td(esc(dishName(s.dish)) + (s.src === 'pos' ? ' ' + badge('POS') : ''))}${td(fin(p + '|qty', s.qty, 'n'), 1)}${td(esc(s.date.slice(0, 7)))}${td(m2(E.saleValue(s)), 1)}${td(del(p))}</tr>`; }), {empty: 'No sales in this month yet.'}) +
  panel('Guests Served', `<p class="qs-mute">${T('Enter the number of guests served each day (covers). The Sales report uses it for the average spend per guest.')}</p>` + addForm('covers', field('Date', ainp('date', 'date', `value="${defDate()}" required`)) + field('Guests Served', ainp('n', 'n', 'required')), 'Save') +
   tbl(['Date', ['Guests Served', 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), Object.keys(W.covers).filter(d => E.inM(d)).sort().map(d => `<tr>${td(esc(d))}${td(fin('covers|' + d, W.covers[d], 'n'), 1)}${td(can('del') ? `<button class="qs-x" data-del="covers|${d}" aria-label="${esc(T('Delete'))}">×</button>` : '')}</tr>`), {empty: 'No guest counts this month yet.'}));
});

/* WASTAGE */
scr('wastage', 'Wastage', 'daily', () => {
 const rows = inMonth(W.waste), R = W.settings.wasteReasons;
 return head('Wastage', 'Pick an item, a sub recipe or a dish. Qty is in GRAMS, or in PORTIONS for a dish. RAW = wasted before prep (valued at the AP cost per gram from ITEMS). PREPARED = wasted after prep (valued at the EP cost per gram, so yield changes flow in). A wasted sub recipe or dish is broken down into its ingredients, which come off the stock, and costed from its recipe.', `<span class="qs-chip">${T('Selected month total:')} <b>${m2(E.wasteMonthTotal)} ${C()}</b></span>`) + lists() +
  addForm('waste', field('Date', ainp('date', 'date', `value="${defDate()}" required`)) + field('Item, sub recipe or dish', ainp('item', 'text', 'list="dlWaste" required')) + field('Qty wasted (g, or portions for a dish)', ainp('g', 'n', 'required')) + field('Type', asel('type', ['RAW', 'PREPARED'])) + field('Reason', asel('reason', R)) + field('Notes / Recorded by', ainp('notes'))) +
  `<div class="qs-g2w">` + tbl(['Date', 'Item, sub recipe or dish', ['Qty wasted (g or portions)', 1], 'Type', 'Reason', 'Notes / Recorded by', [lab('Cost per gram or portion', 1), 1], [lab('Waste Cost', 1), 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), rows.map(w => { const p = 'waste|@' + w.id; return `<tr>${td(fin(p + '|date', w.date, 'd'))}${td(esc(itemName(w.item)))}${td(fin(p + '|g', w.g, 'n'), 1)}${td(fsel(p + '|type', w.type, ['RAW', 'PREPARED']))}${td(fsel(p + '|reason', w.reason, R))}${td(fin(p + '|notes', w.notes))}${td(m4(E.wasteCostG(w)), 1)}${td(m2(E.wasteCost(w)), 1)}${td(del(p))}</tr>`; }), {empty: 'No wastage in this month yet.'}) +
  panel('By reason (selected month)', tbl(['Reason', [lab('Selected month', 1), 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), R.map(r => `<tr>${td(esc(r))}${td(m2(E.wasteM.filter(w => w.reason === r).reduce((t, w) => t + E.wasteCost(w), 0)), 1)}</tr>`))) + `</div>`;
});

/* COMPLIMENTARY */
scr('comps', 'Complimentary', 'daily', () => {
 const rows = inMonth(W.comps), R = W.settings.compReasons;
 return head('Complimentary', 'Log every free dish: date, dish, qty and reason. The cost per serving comes from Main recipes. Comps are added to CONSUMPTION and shown in FOOD COST and the DASHBOARD.', `<span class="qs-chip">${T('Selected month total:')} <b>${m2(E.compsMonthTotal)} ${C()}</b></span>`) + lists() +
  addForm('comp', field('Date', ainp('date', 'date', `value="${defDate()}" required`)) + field('Dish', ainp('dish', 'text', 'list="dlDish" required')) + field('Qty', ainp('qty', 'n', 'required')) + field('Reason', asel('reason', R)) + field('Guest / Table / Approved by', ainp('by'))) +
  `<div class="qs-g2w">` + tbl(['Date', 'Dish', ['Qty', 1], 'Reason', 'Guest / Table / Approved by', [lab('Cost per Serving', 1), 1], [lab('Total Cost', 1), 1], [lab('Menu Value', 1), 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), rows.map(c => { const p = 'comps|@' + c.id, cps = E.compCostPer(c); return `<tr>${td(fin(p + '|date', c.date, 'd'))}${td(esc(dishName(c.dish)))}${td(fin(p + '|qty', c.qty, 'n'), 1)}${td(fsel(p + '|reason', c.reason, R))}${td(fin(p + '|by', c.by))}${td(m2(cps), 1)}${td(m2(N(c.qty) * cps), 1)}${td(m2(N(c.qty) * N(E.mainBy[c.dish] && E.mainBy[c.dish].price)), 1)}${td(del(p))}</tr>`; }), {empty: 'No complimentary dishes in this month yet.'}) +
  panel('By reason (selected month)', tbl(['Reason', [lab('Selected month', 1), 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), R.map(r => `<tr>${td(esc(r))}${td(m2(E.compsM.filter(c => c.reason === r).reduce((t, c) => t + N(c.qty) * E.compCostPer(c), 0)), 1)}</tr>`))) + `</div>`;
});

/* LABOUR */
scr('labour', 'Labour', 'daily', () => {
 const ex = inMonth(W.extras);
 return head('Labour: staff roster & monthly extras', 'Roster: one row per employee with monthly amounts; leave End Date empty while they still work. Pay is pro-rated by days: someone who starts or leaves mid-month is paid only for the days worked. Extras: log overtime, bonuses or other one-off pay with its date. Everything feeds the P&L automatically.', `<span class="qs-chip">${T('Bill Month total:')} <b>${m2(E.labourTotal)} ${C()}</b></span>`) +
  panel('Staff roster', addForm('staff', field('Employee Name', ainp('name', 'text', 'required')) + field('Position', ainp('pos')) + field('Department', asel('dept', QL.DEPTS)) + field(lab('Monthly Base Salary', 1), ainp('salary', 'n')) + field(lab('Social Security / Insurance (monthly)', 1), ainp('ss', 'n')) + field(lab('Allowances: Meals / Transport (monthly)', 1), ainp('allow', 'n')) + field('Start Date', ainp('start', 'date')), 'Add employee') +
   tbl(['Employee Name', 'Position', 'Department', [lab('Monthly Base Salary', 1), 1], [lab('Social Security / Insurance', 1), 1], [lab('Allowances', 1), 1], 'Start Date', 'End Date (empty = still working)', ['Days Worked in Bill Month', 1], [lab('Pay in Bill Month (pro-rated)', 1), 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), W.staff.map(s => { const p = 'staff|@' + s.id; return `<tr>${td(fin(p + '|name', s.name))}${td(fin(p + '|pos', s.pos))}${td(fsel(p + '|dept', s.dept, QL.DEPTS))}${td(fin(p + '|salary', s.salary, 'n'), 1)}${td(fin(p + '|ss', s.ss, 'n'), 1)}${td(fin(p + '|allow', s.allow, 'n'), 1)}${td(fin(p + '|start', s.start, 'd'))}${td(fin(p + '|end', s.end, 'd'))}${td(E.daysWorked(s), 1)}${td(m2(E.pay(s)), 1)}${td(del(p))}</tr>`; }), {cls: 'wide', empty: 'No staff yet.'})) +
  panel('Monthly extras (overtime, bonuses)', addForm('extra', field('Date', ainp('date', 'date', `value="${defDate()}" required`)) + field('Employee', asel('emp', W.staff.map(s => s.name))) + field('Type', asel('type', QL.EXTRA_TYPES)) + field(lab('Amount', 1), ainp('amount', 'n', 'required')) + field('Notes', ainp('notes'))) +
   tbl(['Date', 'Employee', 'Type', [lab('Amount', 1), 1], 'Notes', ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), ex.map(x => { const p = 'extras|@' + x.id; return `<tr>${td(fin(p + '|date', x.date, 'd'))}${td(esc(x.emp))}${td(fsel(p + '|type', x.type, QL.EXTRA_TYPES))}${td(fin(p + '|amount', x.amount, 'n'), 1)}${td(fin(p + '|notes', x.notes))}${td(del(p))}</tr>`; }), {empty: 'No extras in this month.'}));
}, 'labour');

/* FOOD SAFETY */
/* FOOD SAFETY: HACCP reference by country, print-only record sheets, SOPs, certificates, sick leave, wall posters and equipment.
   Every figure on the records, SOPs and posters comes from the same limits below, so the numbers always match. */
const FS_SRC = {
 QA: {name: 'Qatar', src: 'Ministry of Public Health (Qatar), Food Safety and Environmental Health Department: Food Safety Code of Practice for Food Services, Revision 0, October 2020',
  L: {recvChill: {max: 4, s: '4°C or less', txt: 'Chilled products received at 4°C or less', ref: '6.8.2'}, recvFrozen: {max: -18, s: '-18°C or colder', txt: 'Frozen products received at -18°C or colder (hard frozen)', ref: '6.8.2'}, recvHot: {min: 64, s: 'above 64°C', txt: 'Cooked food received above 64°C', ref: '6.8.2'},
   cold: {max: 4, s: '1 to 4°C', txt: 'Potentially hazardous food stored at 4°C or less; chillers checked and recorded at least twice a day', ref: '6.9.3'}, frozen: {max: -18, s: '-18°C or colder', txt: 'Frozen food stored at -18°C or less; recorded at least once a day', ref: '6.9.4'},
   cook: {min: 75, s: '75°C at the core for 30 seconds', txt: 'Core 75°C for 30 seconds, or 70°C for 3 minutes, or 65°C for 15 minutes (poultry, chicken liver, minced meat)', ref: '7.2.1'}, cool: {max: 5, s: '5°C or less within 2 hours', txt: 'Cool to 5°C or less within 2 hours at most; food no deeper than 10 cm; blast chilling is the most efficient method', ref: '7.3.1'},
   reheat: {min: 75, s: '75°C at the core, once only', txt: 'Reheat rapidly to a core of at least 75°C; reheat once only', ref: '7.5.1'}, hot: {min: 64, s: 'above 64°C', txt: 'Hold hot food above 64°C; check 30 minutes after loading, then every 2 hours; discard food below 64°C for more than 2 hours', ref: '7.6'},
   display: {max: 4, s: '4°C or less', txt: 'Hold chilled display food at 4°C or less; check 30 minutes after loading, then every 4 hours', ref: '7.6.1'}, thaw: {max: 5, s: 'in the chiller at 5°C or less', txt: 'Thaw in the chiller, keeping the product at or below 5°C', ref: '7.1.2'},
   probe: {s: 'within ±1°C in ice water (0°C)', txt: 'Probe within ±1°C at the ice point (0°C) or against a master thermometer', ref: '6.6.5'}, dish: {s: 'wash 50 to 60°C, final rinse above 82°C', txt: 'Dishwasher wash water 50 to 60°C, final rinse above 82°C', ref: '6.5.4'},
   danger: {s: '5°C to 64°C', txt: 'Danger zone: 5°C to 64°C', ref: '7.3.1'}, staff: {txt: 'Every food handler holds a valid health certificate from the Medical Commission; anyone with a food-borne illness must not handle food and returns only with a doctor\'s clearance', ref: '6.7.6'},
   pest: {txt: 'A specialist pest control company under a valid contract, with the contract, chemicals list and trap map on site', ref: '6.4'}, water: {txt: 'Hot and cold potable water; tanks and pipes disinfected every 6 to 12 months; water analysed by an MoPH-approved laboratory', ref: '6.2.6, 6.2.10'}}},
 LB: {name: 'Lebanon', src: 'Lebanon Food Safety Law No. 35 of 2015 sets the framework. It does not state temperature limits, so the critical limits come from the US Food and Drug Administration Food Code 2022, an international reference used in HACCP plans. Receiving of frozen and hot food is aligned with the Qatar MOPH Food Safety Code of Practice.',
  L: {recvChill: {max: 5, s: '5°C or less', txt: 'Chilled food received at 5°C or less', ref: 'FDA Food Code 2022, 3-202.11'}, recvFrozen: {max: -18, s: '-18°C or colder', txt: 'Frozen food received at -18°C or colder (hard frozen)', ref: 'Aligned with the Qatar MOPH Food Safety Code of Practice'}, recvHot: {min: 64, s: 'above 64°C', txt: 'Cooked food received above 64°C', ref: 'Aligned with the Qatar MOPH Food Safety Code of Practice'},
   cold: {max: 5, s: '5°C or less', txt: 'Cold holding at 5°C or less', ref: 'FDA Food Code 2022, 3-501.16'}, frozen: {s: 'frozen hard', txt: 'Frozen food kept frozen', ref: 'FDA Food Code 2022, 3-501.11'},
   cook: {min: 74, s: '74°C at the core (poultry and stuffed food)', txt: 'Poultry and stuffed food 74°C core (under 1 second); minced meat 68°C for 17 seconds; whole cuts of meat and fish 63°C for 15 seconds', ref: 'FDA Food Code 2022, 3-401.11'}, cool: {max: 5, s: 'from 57°C to 21°C within 2 hours, then to 5°C within 4 more hours', txt: 'Cool from 57°C to 21°C within 2 hours, and from 21°C to 5°C within the next 4 hours (6 hours in total)', ref: 'FDA Food Code 2022, 3-501.14'},
   reheat: {min: 74, s: '74°C at the core within 2 hours', txt: 'Reheat for hot holding to 74°C core for 15 seconds, within 2 hours', ref: 'FDA Food Code 2022, 3-403.11'}, hot: {min: 57, s: '57°C or above', txt: 'Hot holding at 57°C or above', ref: 'FDA Food Code 2022, 3-501.16'},
   display: {max: 5, s: '5°C or less', txt: 'Cold display at 5°C or less', ref: 'FDA Food Code 2022, 3-501.16'}, thaw: {max: 5, s: 'in the chiller at 5°C or less', txt: 'Thaw under refrigeration at 5°C or less', ref: 'FDA Food Code 2022, 3-501.13'},
   probe: {s: 'within ±1°C in ice water (0°C)', txt: 'Food thermometers accurate to ±1°C; calibrate in ice water (0°C)', ref: 'FDA Food Code 2022, 4-203.11'},
   danger: {s: '5°C to 57°C', txt: 'Danger zone: 5°C to 57°C (between cold holding and hot holding)', ref: 'FDA Food Code 2022, 3-501.16'}}}
};
const FS_OIL = {s: '20% TPM', txt: 'Change the frying oil when the tester reads 20% TPM (total polar materials) or more'};
const FS_LIMITKEYS = [['recvChill', 'Receiving: chilled'], ['recvFrozen', 'Receiving: frozen'], ['recvHot', 'Receiving: hot food'], ['cold', 'Cold storage (chillers)'], ['frozen', 'Frozen storage'], ['cook', 'Cooking'], ['cool', 'Cooling'], ['reheat', 'Reheating'], ['hot', 'Hot holding'], ['display', 'Cold display'], ['thaw', 'Thawing'], ['probe', 'Probe calibration'], ['dish', 'Dishwashing'], ['danger', 'Danger zone'], ['staff', 'Staff health'], ['pest', 'Pest control'], ['water', 'Water']];
const fsCountry = () => FS_SRC[W.settings.country] ? W.settings.country : 'QA';
const fsLim = k => { const own = (W.settings.fsLimits || {})[k]; const off = FS_SRC[fsCountry()].L[k]; if (own && (own.txt || own.min != null || own.max != null)) return {...(off || {}), ...own, s: own.txt || (off && off.s), ref: own.ref || (off ? off.ref : ''), own: true}; return off || null; };
/* short figure for a step, or a blank to fill when the reference sets none */
const fsS = k => { const L = fsLim(k); return L && (L.s || L.txt) ? T(L.s || L.txt) : '____'; };
const FS_CLEAN = {daily: ['Work surfaces and chopping boards', 'Sinks and hand-wash basins', 'Floors and drains', 'Bins emptied and cleaned', 'Cooking range, grill and fryer', 'Chiller and freezer doors, handles and seals', 'Small equipment and utensils', 'Door handles and switches'], weekly: ['Inside chillers and freezers', 'Shelving and dry store', 'Extraction filters', 'Walls and splash backs', 'Ovens (deep clean)', 'Ice machine exterior'], monthly: ['Extraction hood and ducting (or by contractor)', 'Behind and under equipment', 'Ceilings and lights', 'Water tanks and pipes (or by contractor)', 'Ice machine (full clean and descale)']};
/* print-only record sheets: blank A4 pages with the limit and how to use them */
const FS_TEMPS = [['walkin', 'Walk-in chiller', 'cold'], ['walkfz', 'Walk-in freezer', 'frozen'], ['freezer', 'Freezer', 'frozen'], ['fridge', 'Fridge', 'cold'], ['dryage', 'Dry aged meat', null, 1, '1 to 4°C, humidity 75 to 85%'], ['drystore', 'Dry store', null, 1, '10 to 21°C, humidity 50 to 60%']];
const fsRecs = () => [
 ...FS_TEMPS.map(([k, t, lim, hum, fix]) => ({k: 't_' + k, g: 'Temperatures', t: t + ': temperature record', area: 1, cols: ['Date', 'Time', 'Temperature (°C)', ...(hum ? ['Humidity (%)'] : []), 'Within limit (Yes / No)', 'Corrective action (what I did)', 'Signature'], lim: lim ? fsS(lim) : fix ? T(fix) : null,
  how: [lim ? T('Keep it {s}.', {s: fsS(lim)}) : T('Keep it {s}.', {s: T(fix)}), T('Measure and record every 2 hours while the kitchen is open, and at opening and closing.'), k === 'dryage' ? T('If it reads outside the limit: check the cabinet door, seal and settings, and tell the manager. If the cabinet cannot hold 1 to 4°C, move the meat to a chiller.') : k === 'drystore' ? T('If it reads outside the limit: improve the ventilation, move heat- or damp-sensitive stock, check for damp, mould and pests, and tell the manager.') : lim === 'frozen' ? T('If it reads warmer: check the door and the seal, move the food to another freezer, and throw away anything that has started to thaw and cannot be cooked at once. Tell the manager.') : T('If it reads above the limit: check the door and the seal, move high-risk food to another unit, check the food\'s core temperature, and throw away anything that has been above 5°C for more than 2 hours. Tell the manager.')]})),
 {k: 'cook', g: 'Cooking and holding', t: 'Cooking record', area: 1, cols: ['Date', 'Time', 'Food', 'Core temperature (°C)', 'Time held at that temperature', 'Corrective action (what I did)', 'Signature'], lim: fsS('cook'), how: [T('Cook to {s}.', {s: fsS('cook')}), T('Probe the thickest part of every batch of poultry, minced meat, stuffed food and rolled meat, and record it.'), T('If it is lower: keep cooking and probe again. Do not serve until it reaches the limit.')]},
 {k: 'hot', g: 'Cooking and holding', t: 'Hot holding record', area: 1, cols: ['Date', 'Time', 'Food', 'Temperature (°C)', 'Corrective action (what I did)', 'Signature'], lim: fsS('hot'), how: [T('Hold hot food {s}.', {s: fsS('hot')}), T('Measure 30 minutes after loading, then every 2 hours.'), T('If it is lower: reheat it to {r} at once if it has been below the limit for less than 2 hours; otherwise throw it away.', {r: fsS('reheat')})]},
 {k: 'coldhold', g: 'Cooking and holding', t: 'Cold holding and display record', area: 1, cols: ['Date', 'Time', 'Food', 'Temperature (°C)', 'Corrective action (what I did)', 'Signature'], lim: fsS('display'), how: [T('Hold cold food {s}.', {s: fsS('display')}), T('Measure 30 minutes after loading, then every 4 hours.'), T('If it is higher: move the food to a working chiller. Throw it away if it has been above 5°C for more than 2 hours.')]},
 {k: 'cool', g: 'Cooking and holding', t: 'Cooling process record', area: 1, areaHint: 'e.g. blast chiller', cols: ['Date', 'Food', 'Cooking time', 'Cooking duration', 'Cooking temperature (°C)', 'Start cooling time', 'Start cooling temperature (°C)', 'End cooling time', 'End cooling temperature (°C)', 'Corrective action (what I did)', 'Signature'], lim: fsS('cool'), how: [T('Cool {s}.', {s: fsS('cool')}), T('Use the blast chiller, or shallow trays no deeper than 10 cm. Record every batch.'), T('If it has not reached the limit in time: throw it away. Do not put warm food in the chiller with other food.')]},
 {k: 'reheat', g: 'Cooking and holding', t: 'Reheating record', area: 1, cols: ['Date', 'Time', 'Food', 'Core temperature (°C)', 'Corrective action (what I did)', 'Signature'], lim: fsS('reheat'), how: [T('Reheat to {s}.', {s: fsS('reheat')}), T('Reheat food once only, quickly, and probe the core of every batch.'), T('If it does not reach the limit: keep heating. Throw away food that has already been reheated once.')]},
 {k: 'thaw', g: 'Cooking and holding', t: 'Thawing record', area: 1, cols: ['Date', 'Food', 'Method', 'Start (date and time)', 'End (date and time)', 'Temperature at end (°C)', 'Use by', 'Corrective action (what I did)', 'Signature'], lim: fsS('thaw'), how: [T('Thaw {s}.', {s: fsS('thaw')}), T('Put the food on a tray on the lowest shelf, labelled with the date it went in. Record every item thawed.'), T('Never thaw at room temperature. Do not refreeze thawed raw food.')]},
 {k: 'recv', g: 'Receiving and storage', t: 'Receiving record (goods temperature at delivery)', area: 0, cols: ['Date', 'Time', 'Supplier', 'Product', 'Temperature (°C)', 'Packaging and dates OK (Yes / No)', 'Accepted / Rejected', 'Corrective action (what I did)', 'Signature'], lim: T('Chilled {a}; frozen {b}; hot food {c}', {a: fsS('recvChill'), b: fsS('recvFrozen'), c: fsS('recvHot')}), how: [T('Accept chilled food {a}, frozen food {b} and hot food {c}.', {a: fsS('recvChill'), b: fsS('recvFrozen'), c: fsS('recvHot')}), T('Probe one product from every chilled, frozen and hot delivery, between two packs. Check packaging, labels and dates.'), T('If it is outside the limit, damaged or out of date: refuse it, write it on the delivery note and make a credit note in RECEIVING.')]},
 {k: 'clean', g: 'Cleaning and checks', t: 'Cleaning record', kind: 'clean', how: [T('Clean in this order: scrape off food, wash with detergent and hot water, rinse, apply sanitiser for the contact time on its label, rinse if the label says so, and leave to air dry.'), T('Daily tasks: every day. Weekly tasks: once a week. Monthly tasks: once a month. The cleaner writes their initials in the box when it is done.'), T('Chemicals and dilutions used: ____. Dishwasher: {d}.', {d: fsS('dish')}), T('The manager checks the area and signs the sheet every week.')]},
 {k: 'open', g: 'Cleaning and checks', t: 'Opening checklist', kind: 'check', list: 'open', how: [T('Tick True or False for each line before production starts.'), T('Every False needs a corrective action written beside it before work starts.'), T('The person in charge signs the sheet.')]},
 {k: 'close', g: 'Cleaning and checks', t: 'Closing checklist', kind: 'check', list: 'close', how: [T('Tick True or False for each line at the end of service.'), T('Every False needs a corrective action written beside it before the kitchen closes.'), T('The person in charge signs the sheet.')]},
 {k: 'oil', g: 'Cleaning and checks', t: 'Frying oil test record', area: 0, cols: ['Date', 'Time', 'Fryer', 'TPM (%)', 'Oil changed (Yes / No)', 'Corrective action (what I did)', 'Signature'], lim: T(FS_OIL.s), how: [T(FS_OIL.txt) + '.', T('Test every fryer once a day before service, with the oil at frying temperature, as the tester\'s maker says.'), T('If it reads 20% TPM or more: change the oil before frying, and write Yes in "Oil changed".')]},
 {k: 'calib', g: 'Cleaning and checks', t: 'Equipment calibration record', area: 0, cols: ['Equipment', 'Date', 'Method', 'Reading', 'Pass / Fail', 'Corrective action (what I did)', 'Signature', 'Next due date'], lim: T('Probes {s}', {s: fsS('probe')}), how: [T('Probe thermometers: put the probe in a cup of crushed ice and water for 1 minute. It passes if it reads {s}. Check every probe once a week.', {s: fsS('probe')}), T('Fridge and freezer thermometers: read them beside a probe that has passed. They pass if they agree within 1°C. Check once a month.'), T('Scales: weigh a known weight (for example 1 kg). They pass if they show that weight. Check once a month.'), T('Oil tester: check it as its maker says, with the maker\'s reference oil if there is one.'), T('If it fails: take it out of use, label it, and replace or repair it. Write the next due date.')]},
 {k: 'pest', g: 'Staff and pests', t: 'Pest control record', area: 0, cols: ['Date', 'Company', 'Technician', 'Areas and traps checked', 'Activity found', 'Chemicals used', 'Action taken', 'Signature'], how: [T('Record every visit by the pest control company, and every pest seen by staff.'), T('Keep the contract, the chemicals list and the trap map on site, under Certificates.'), T('If you see a pest: cover or throw away the food it may have touched, clean and sanitise the area, and call the pest control company the same day.')]},
 {k: 'train', g: 'Staff and pests', t: 'Staff training record', area: 0, cols: ['Date', 'Topic', 'Trainer', 'Staff trained', 'Duration', 'Signature'], how: [T('Record every training session, its topic and who attended.'), T('Train new staff in food hygiene before they handle food, and refresh everyone at least once a year.'), T('Keep each staff food safety certificate under Certificates.')]}
];
const fsRec = k => fsRecs().find(x => x.k === k);
const sheetCss = `body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0}.sh{padding:12mm 12mm}.sh h1{font-size:19px;margin:0 0 4px}.sh .meta{display:flex;gap:18px;flex-wrap:wrap;font-size:12px;margin:6px 0 8px}.sh .lim{font-size:12px;border:1px solid #333;padding:6px 8px;margin:6px 0 10px}.sh table{width:100%;border-collapse:collapse;font-size:11px}.sh th,.sh td{border:1px solid #444;padding:5px 4px;text-align:left;vertical-align:top}.sh th{background:#e9e9e9}.sh td{height:18px}.sh td.tf{width:42px;text-align:center}.sh .foot{display:flex;justify-content:space-between;font-size:12px;margin-top:10px}.sh .how{font-size:11px;border:1px solid #999;padding:6px 10px;margin-top:10px}.sh .how h2{font-size:12px;margin:0 0 4px}.sh .how ul{margin:0;padding-left:16px}.sh tr.cat td{background:#e9e9e9;font-weight:700}@page{size:A4 landscape;margin:8mm}`;
const howHtml = r => `<div class="how"><h2>${T('How it\'s used')}</h2><ul>${r.how.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
function recSheetHtml(r) {
 const meta = `<div class="meta"><span>${T('Restaurant')}: <b>${esc(ctx.r.name)}</b></span>${r.area !== 0 ? `<span>${T('Area')}${r.areaHint ? ' (' + esc(T(r.areaHint)) + ')' : ''}: ____________</span>` : ''}<span>${T(r.kind === 'clean' ? 'Month' : 'Week / month')}: ________</span></div>`;
 if (r.kind === 'clean') {
  const blk = (kind, hd) => `<tr class="cat"><td colspan="${hd.length + 1}">${T(kind === 'daily' ? 'Daily' : kind === 'weekly' ? 'Weekly' : 'Monthly')}</td></tr>` + (W.settings['clean_' + kind] || FS_CLEAN[kind]).map(it => `<tr><td>${esc(T(it))}</td>${hd.map(() => '<td></td>').join('')}</tr>`).join('');
  const d31 = Array.from({length: 31}, (_, i) => i + 1);
  return `<div class="sh"><h1>${T(r.t)}</h1>${meta}<table><thead><tr><th>${T('Area / item')}</th>${d31.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${blk('daily', d31)}</tbody></table><table style="margin-top:8px"><thead><tr><th>${T('Area / item')}</th>${[1, 2, 3, 4, 5].map(i => `<th>${T('Week')} ${i}</th>`).join('')}</tr></thead><tbody>${blk('weekly', [1, 2, 3, 4, 5])}</tbody></table><table style="margin-top:8px"><thead><tr><th>${T('Area / item')}</th>${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(m => `<th>${T(m)}</th>`).join('')}</tr></thead><tbody>${blk('monthly', Array(12).fill(0))}</tbody></table><div class="foot"><span>${T('Checked by (manager)')}: ____________________</span><span>${T('Signature')}: ____________</span><span>${T('Date')}: ____________</span></div>${howHtml(r)}</div>`;
 }
 if (r.kind === 'check') return `<div class="sh"><h1>${T(r.t)}</h1>${meta.replace(T('Week / month') + ': ________', T('Date') + ': ________')}<table><thead><tr><th>${T('Check')}</th><th>${T('True')}</th><th>${T('False')}</th><th>${T('Corrective action (what I did)')}</th></tr></thead><tbody>${QL.CHECKS[r.list].map(c => `<tr><td>${esc(T(c))}</td><td class="tf">☐</td><td class="tf">☐</td><td></td></tr>`).join('')}</tbody></table><div class="foot"><span>${T('Checked by')}: ____________________</span><span>${T('Signature')}: ____________</span><span>${T('Time')}: ________</span></div>${howHtml(r)}</div>`;
 const rows = Array.from({length: 18}, () => `<tr>${r.cols.map(() => '<td></td>').join('')}</tr>`).join('');
 return `<div class="sh"><h1>${T(r.t)}</h1>${meta}${r.lim ? `<div class="lim"><b>${T('Limit')}:</b> ${esc(r.lim)}</div>` : ''}<table><thead><tr>${r.cols.map(x => `<th>${esc(T(x))}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><div class="foot"><span>${T('Checked by (manager)')}: ____________________</span><span>${T('Signature')}: ____________</span><span>${T('Date')}: ____________</span></div>${howHtml(r)}</div>`;
}
/* SOPs: steps written as instructions, with the same figures as the records and posters; no reference printed */
const FS_SOPS_BASE = [
 ['water', 'Potable water', 'Make sure the water used for food, drinks, ice and cleaning is safe to drink.', () => ['Use only mains water or an approved supplier for food, drinks and ice.', 'Keep hot and cold drinking water running at every sink and hand-wash basin.', 'Clean and disinfect the water tanks and pipes every 6 to 12 months. Keep the certificate under Certificates.', 'Have the water tested by an approved laboratory. Keep each report under Certificates.', 'Change the filters and clean the ice machine as the maker says.', 'If the water is cloudy, smells or a test fails: stop using it for food and ice, switch to bottled water and tell the manager at once.']],
 ['charcoal', 'Charcoal and grilling', 'Use charcoal and grilling fuel that is safe for food and store it safely.', () => ['Buy only food-grade charcoal labelled for cooking. Keep the supplier\'s certificate under Certificates.', 'Store charcoal in a dry, covered area away from food and chemicals.', 'Light it with food-safe starters only. Never use fuel, solvents or treated wood.', 'Let the ash cool fully and remove it in a metal bin.', 'Check the ventilation and extraction before every service.', 'Clean the grill grates after every service.']],
 ['hygiene', 'Personal hygiene and sick staff', 'Stop staff from passing illness or dirt to food.', () => ['Keep a valid health certificate for every food handler. File the copies under Certificates.', 'Wash your hands before work, after breaks, after the toilet, after touching raw food and after handling waste.', 'Wear a clean uniform, cover your hair and wear no jewellery except a plain band. Cover cuts with a blue waterproof dressing.', 'Tell the supervisor before starting work if you have vomiting, diarrhoea, fever or a skin infection.', 'Do not handle food while sick. Return only with a doctor\'s clearance, and file it under Sick leave.']],
 ['cleaning', 'Cleaning and disinfection', 'Keep surfaces and equipment clean and free of harmful bacteria.', () => ['Follow the cleaning record: do the daily, weekly and monthly tasks and write your initials in the box.', 'Clean in this order: scrape off food, wash with detergent and hot water, rinse, apply sanitiser for the contact time on its label, rinse if the label says so, and leave to air dry.', 'Dilute every chemical exactly as its label says. Keep the safety data sheets on site.', 'Run the dishwasher at ' + fsS('dish') + '.', 'Check the area before production starts again.', 'Change cloths after every task, and keep separate colours for raw and ready-to-eat areas.']],
 ['pest', 'Pest control', 'Keep pests out and act quickly when they are seen.', () => ['Keep a valid contract with a specialist pest control company, and file it under Certificates with the chemicals list and the trap map.', 'Let the company inspect on every scheduled visit, and record each visit on the pest control record.', 'Never use rodent poison in food preparation or storage areas, and never spray during service.', 'Report any pest you see at once. Cover or throw away the food it may have touched, clean the area, and call the company the same day.', 'Keep doors, windows and drains closed or screened.']],
 ['allergen', 'Allergen control', 'Give guests correct allergen information and prevent cross-contact.', () => ['Allergens for every dish come from the Allergen matrix in this system.', 'Front-of-house asks every guest about allergies and passes it to the kitchen on the order.', 'Allergy orders use clean boards, utensils and fresh oil where needed, and are carried separately.', 'Recipe or supplier changes are updated in the system the same day.', 'If unsure, tell the guest the dish cannot be guaranteed.']],
 ['temp', 'Temperature control', 'Keep food out of the danger zone at every step.', () => ['Keep food out of the danger zone: ' + fsS('danger') + '.', 'Measure every chiller and fridge every 2 hours while the kitchen is open, and keep it ' + fsS('cold') + '.', 'Measure every freezer every 2 hours while the kitchen is open, and keep it ' + fsS('frozen') + '.', 'Cook poultry, minced meat and stuffed food to ' + fsS('cook') + '. Probe every batch.', 'Cool cooked food ' + fsS('cool') + ', in the blast chiller or in trays no deeper than 10 cm.', 'Reheat food to ' + fsS('reheat') + '.', 'Hold hot food ' + fsS('hot') + ' and cold food ' + fsS('display') + '.', 'Thaw food ' + fsS('thaw') + '. Never thaw at room temperature.', 'Check every probe in ice water once a week; it must read ' + fsS('probe') + '.', 'Write every reading on its record. If a reading is outside the limit, act at once and write what you did.']],
 ['receiving', 'Receiving deliveries', 'Accept only safe food from approved suppliers.', () => ['Check the delivery vehicle is clean and cold, and the packaging, labels and dates are intact.', 'Probe one product of every chilled, frozen and hot delivery. Accept chilled food ' + fsS('recvChill') + ', frozen food ' + fsS('recvFrozen') + ' and hot food ' + fsS('recvHot') + '.', 'Refuse damaged, out-of-date or out-of-temperature goods. Write it on the delivery note and make a credit note in RECEIVING.', 'Write every delivery on the receiving record.', 'Put chilled and frozen goods away within 15 minutes of checking.']],
 ['waste', 'Waste and used oil', 'Remove waste safely without contaminating food.', () => ['Use bins with lids, and do not fill them above three quarters.', 'Take the waste out after every service and whenever a bin is three quarters full.', 'Clean the bin area every day.', 'Test the frying oil every day before service. Change it when it reads 20% TPM or more, and record it on the frying oil test record.', 'Store used oil in closed containers and hand it to the approved collector.']]
];
const fsSops = () => FS_SOPS_BASE.map(([k, t, purpose, steps]) => ({k, t, purpose, steps: steps()}));
const FS_SOPS = FS_SOPS_BASE.map(([k, t, purpose]) => ({k, t, purpose}));
const CERT_TYPES = ['Trade licence', 'Municipality / health licence', 'Food handler health certificate', 'Food safety training certificate', 'Pest control contract', 'Water analysis report', 'Water tank cleaning certificate', 'Supplier certificate', 'Other'];
function sopHtml(s0) {
 const s = fsSops().find(x => x.k === s0.k) || s0;
 const own = (W.sops || {})[s.k], text = own != null ? own : [T('Purpose') + ': ' + T(s.purpose), '', T('Steps') + ':', ...s.steps.map((x, i) => (i + 1) + '. ' + T(x)), '', T('Responsible') + ': ____'].join('\n');
 return {text, html: `<div class="sh"><h1>SOP: ${esc(T(s.t))}</h1><div class="meta"><span>${T('Restaurant')}: <b>${esc(ctx.r.name)}</b></span><span>${T('Version')}: ____</span><span>${T('Approved by')}: ____</span><span>${T('Date')}: ____</span></div><div style="white-space:pre-wrap;font-size:13px;line-height:1.55">${esc(text)}</div></div>`};
}
const fsPosters = () => [
 ['hands', 'Wash your hands', ['Wet hands with water', 'Apply enough soap to cover all surfaces', 'Rub palm to palm', 'Rub the back of each hand with fingers interlaced', 'Rub between the fingers', 'Rub the backs of the fingers', 'Rub each thumb', 'Rub fingertips into the palm', 'Rinse with water', 'Dry with a single-use towel and use it to turn off the tap'], 'The whole wash takes 40 to 60 seconds. Wash before work, after breaks, after the toilet, after raw food and after handling waste.'],
 ['sanitize', 'Clean, then sanitise', ['Scrape off food debris', 'Wash with hot water and detergent', 'Rinse with clean water', 'Apply sanitiser and leave it for the contact time on the label', 'Rinse if the label says so', 'Leave to air dry'], 'Sanitiser cannot work on a dirty surface. Clean first, every time.'],
 ['temps', 'Keep food out of the danger zone', ['Chillers: ' + fsS('cold'), 'Freezers: ' + fsS('frozen'), 'Cook: ' + fsS('cook'), 'Cool: ' + fsS('cool'), 'Reheat: ' + fsS('reheat'), 'Hot holding: ' + fsS('hot')], 'Danger zone: ' + fsS('danger') + '. Record every check and write what you did for any reading outside the limit.'],
 ['ill', 'Feeling unwell? Tell your supervisor', ['Vomiting or diarrhoea', 'Fever or sore throat with fever', 'Skin infection, boils or infected cuts', 'Yellowing of skin or eyes'], 'Do not handle food. Return to work only with a doctor\'s clearance. Cover all cuts with a waterproof dressing.']
].map(([k, t, steps, note]) => ({k, t, steps, note}));
function posterHtml(p0) {
 const p = fsPosters().find(x => x.k === p0.k) || p0;
 return `<div class="pst"><div class="pst-top"><span>${esc(ctx.r.name)}</span><span>${T('Kitchen notice')}</span></div><h1>${esc(T(p.t))}</h1><ol>${p.steps.map((s, i) => `<li><b>${i + 1}</b><span>${esc(T(s))}</span></li>`).join('')}</ol><p class="pst-note">${esc(T(p.note))}</p></div>`;
}
const posterCss = `body{margin:0;font-family:Arial,Helvetica,sans-serif}.pst{width:190mm;min-height:270mm;margin:0 auto;padding:14mm;box-sizing:border-box;border:6px solid #1f2428;background:#fff;color:#111}.pst-top{display:flex;justify-content:space-between;font-size:13px;letter-spacing:.12em;text-transform:uppercase;border-bottom:3px solid #e0a458;padding-bottom:8px}.pst h1{font-size:44px;line-height:1.05;margin:18px 0 14px}.pst ol{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:10px}.pst li{display:flex;gap:12px;align-items:center;border:2px solid #1f2428;border-radius:10px;padding:12px;font-size:17px;min-height:62px}.pst li b{flex:none;width:38px;height:38px;border-radius:50%;background:#1f2428;color:#fff;display:grid;place-items:center;font-size:18px}.pst-note{font-size:19px;font-weight:700;margin:18px 0 8px;border-left:6px solid #e0a458;padding-left:10px}.pst-src{font-size:11px;color:#555}@page{size:A4;margin:8mm}`;
function fsDoc(title, body, css) { return `<!DOCTYPE html><html lang="${window.QLI18N && QLI18N.lang() === 'ar' ? 'ar" dir="rtl' : 'en'}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${body}</body></html>`; }
/* weekly order sheet: every item by category, with par and a blank column for each day (food and kitchen supplies print as two sheets) */
const parOf = id => { const ms = Object.keys(W.inv).filter(m => m <= E.mo).sort().reverse(); for (const m of ms) { const p = num((W.inv[m][id] || {}).par); if (p != null) return p; } return null; };
function weekSheetHtml(kind) {
 const sup = kind === 'supplies', its = W.items.filter(i => QL.isSupply(i) === sup), cats = [...new Set([...W.settings.itemCats, ...its.map(i => i.cat || '')])].filter(c => its.some(i => (i.cat || '') === c));
 const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
 const body = cats.map(c => `<tr class="cat"><td colspan="${5 + days.length}">${esc(T(c || 'Other'))}</td></tr>` + its.filter(i => (i.cat || '') === c).sort((a, b) => a.name.localeCompare(b.name)).map(i => { const p = parOf(i.id); return `<tr><td>${esc(i.name)}</td><td>${esc(i.sup || '')}</td><td class="n">${m2(E.ic[i.id] ? E.ic[i.id].cur : i.price)}</td><td>${esc(i.unit || '')}</td><td class="par">${p == null ? '' : q2(p)}</td>${days.map(() => '<td></td>').join('')}</tr>`; }).join('')).join('');
 return `<div class="sh"><h1>${T(sup ? 'Weekly order sheet: kitchen supplies' : 'Weekly order sheet: food and kitchen')}</h1><div class="meta"><span>${T('Restaurant')}: <b>${esc(ctx.r.name)}</b></span><span>${T('Week from')}: ________</span><span>${T('Write the quantity to order under each day.')}</span></div><table><thead><tr><th>${T('Item')}</th><th>${T('Supplier')}</th><th>${T('Price')} (${C()})</th><th>${T('Package unit')}</th><th class="par">${T('Par')}</th>${days.map(d => `<th>${T(d)}</th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="${5 + days.length}">${T('No items yet.')}</td></tr>`}</tbody></table><div class="foot"><span>${T('Ordered by')}: ____________________</span><span>${T('Signature')}: ____________</span></div></div>`;
}
const weekCss = sheetCss.replace('@page{size:A4 landscape;margin:8mm}', '') + '.sh tr.cat td{background:#e9e9e9;font-weight:700}.sh td.par,.sh th.par{font-size:10px;width:34px;text-align:center}.sh td.n{text-align:right}@page{size:A4 landscape;margin:8mm}';
function fsOut(kind, key) {
 if (kind === 'week') return {title: T(key === 'supplies' ? 'Weekly order sheet: kitchen supplies' : 'Weekly order sheet: food and kitchen'), html: weekSheetHtml(key), css: weekCss};
 if (kind === 'rota') return {title: T('Staff Rota'), html: rotaSheetHtml(), css: sheetCss};
 if (kind === 'rec' || kind === 'tpl') { const r = fsRec(key) || fsRecs()[0]; return {title: T(r.t), html: recSheetHtml(r), css: sheetCss}; }
 if (kind === 'sop') { const s = FS_SOPS.find(x => x.k === key); return {title: 'SOP ' + T(s.t), html: sopHtml(s).html, css: sheetCss}; }
 const p = fsPosters().find(x => x.k === key); return {title: T(p.t), html: posterHtml(p), css: posterCss};
}
function fsPrint(kind, key) { const o = fsOut(kind, key); let box = $('qsSheet'); if (!box) { box = document.createElement('div'); box.id = 'qsSheet'; $('v-app').querySelector('.qs-view').appendChild(box); } box.innerHTML = `<style>${o.css.replace(/body\{[^}]*\}/, '')}</style>${o.html}`; printArea('qsSheet'); setTimeout(() => { box.innerHTML = ''; }, 1500); }
const fsBtns = (kind, key) => `<div class="qs-rowact"><button type="button" class="ghost sm" data-fs="print|${kind}|${key}">${T('Print')}</button><button type="button" class="ghost sm" data-fs="dl|${kind}|${key}">${T('Download')}</button><button type="button" class="ghost sm" data-fs="share|${kind}|${key}">${T('Share')}</button></div>`;
const certState = c => { if (!c.expiry) return ''; const t = QL.today(); return c.expiry < t ? 'expired' : c.expiry <= QL.addDays(t, 31) ? 'due' : ''; };
scr('safety', 'Food Safety', null, () => {
 const tabs = [['ref', 'HACCP reference'], ['records', 'Records'], ['sops', 'SOPs'], ['certs', 'Certificates'], ['sick', 'Sick leave'], ['posters', 'Posters'], ['equip', 'Equipment']];
 const tab = tabs.some(x => x[0] === ui.fsMain) ? ui.fsMain : 'ref';
 const nav = `<div class="qs-tabs fs-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-ui-set="fsMain" data-v="${k}">${T(l)}</button>`).join('')}</div>`;
 const cc = fsCountry(), C0 = FS_SRC[cc];
 let body = '';
 if (tab === 'ref') {
  body = `<div class="qs-filters"><label>${T('Country reference')}<select data-p="settings|country">${Object.entries(FS_SRC).map(([k, v]) => `<option value="${k}"${k === cc ? ' selected' : ''}>${esc(T(v.name))}</option>`).join('')}</select></label></div>` +
   panel('Reference used', `<p><b>${esc(T(C0.src))}</b></p><p class="qs-mute">${T('The records, SOPs and posters use these limits, so the figures are the same everywhere. You can set a stricter limit for your kitchen in the last column.')}</p>`) +
   panel('Critical limits', tbl(['Step', 'Limit', 'Source', 'Your kitchen\'s limit (optional)'].map(T), FS_LIMITKEYS.map(([k, l]) => { const off = C0.L[k], own = (W.settings.fsLimits || {})[k] || {}; return `<tr>${td(T(l))}${td(off ? esc(T(off.txt)) : '<span class="qs-mute">' + T('Not stated in the reference') + '</span>')}${td(off ? esc(cc === 'QA' ? T('Qatar code, section {s}', {s: off.ref}) : off.ref) : '–')}${td(`<input class="qs-in" data-fslim="${k}" value="${esc(own.txt || '')}" placeholder="${esc(T('e.g. 5°C or less'))}">`)}</tr>`; }).concat([`<tr>${td(T('Frying oil'))}${td(esc(T(FS_OIL.txt)))}${td(T('Kitchen rule'))}${td('–')}</tr>`]), {cls: 'fit'}));
 } else if (tab === 'records') {
  const R = fsRecs(), cur = R.find(x => x.k === ui.fsRec) || R[0], groups = [...new Set(R.map(r => r.g))];
  body = `<p class="qs-mute">${T('Blank sheets to print and fill in by hand. Each sheet shows its limit and how it is used.')}</p>` + groups.map(g => `<h4 class="qs-sub">${T(g)}</h4><div class="fs-grid">${R.filter(r => r.g === g).map(r => `<button type="button" class="fs-card${r.k === cur.k ? ' on' : ''}" data-ui-set="fsRec" data-v="${r.k}"><b>${T(r.t)}</b>${r.lim ? `<small>${esc(r.lim)}</small>` : ''}</button>`).join('')}</div>`).join('') +
   panel(T(cur.t), `<div class="fs-bar"><p>${cur.lim ? `<b>${T('Limit')}:</b> ${esc(cur.lim)}` : ''}</p>${fsBtns('rec', cur.k)}</div><div class="fs-sheetprev"><style>${sheetCss.replace(/body\{[^}]*\}/, '').replace(/@page\{[^}]*\}/, '')}</style>${recSheetHtml(cur)}</div>`);
 } else if (tab === 'sops') {
  const S = fsSops(), cur = S.find(x => x.k === ui.fsSop) || S[0], o = sopHtml(cur);
  body = `<p class="qs-mute">${T('Standard operating procedures with the same figures as the records and posters. You can edit the text for your kitchen.')}</p><div class="fs-grid">${S.map(s => `<button type="button" class="fs-card${s.k === cur.k ? ' on' : ''}" data-ui-set="fsSop" data-v="${s.k}"><b>${T(s.t)}</b><small>${(W.sops || {})[s.k] != null ? T('Edited') : T('Standard')}</small></button>`).join('')}</div>` +
   panel('SOP: ' + T(cur.t), `<div class="fs-bar"><p class="qs-mute">${esc(T(cur.purpose))}</p>${fsBtns('sop', cur.k)}</div><textarea class="qs-in fs-sop" rows="16" data-sop="${cur.k}">${esc(o.text)}</textarea>${(W.sops || {})[cur.k] != null ? `<p><button type="button" class="ghost sm" data-sopreset="${cur.k}">${T('Back to the standard text')}</button></p>` : ''}`);
 } else if (tab === 'certs') {
  body = panel('Certificates and licences', `<p class="qs-mute">${T('Keep every licence and certificate here, ready for a municipality or health inspection. A certificate that expires within a month shows in amber, and an expired one in red; the Dashboard shows a banner too.')}</p>` + `<form class="qs-add" data-act-form="certAdd"><label>${T('Type')}<select name="type">${CERT_TYPES.map(c => `<option value="${esc(c)}">${esc(T(c))}</option>`).join('')}</select></label><label>${T('Name or holder')}<input name="name" required></label><label>${T('Number')}<input name="no"></label><label>${T('Issue date')}<input name="issue" type="date"></label><label>${T('Expiry date')}<input name="expiry" type="date"></label><label>${T('File (photo or PDF)')}<input name="file" type="file" accept="image/*,application/pdf"></label><button type="submit">${T('Save')}</button></form>` +
   tbl(['Type', 'Name or holder', 'Number', 'Issue date', 'Expiry date', 'Status', 'File', ''].map(T), W.certs.slice().sort((a, b) => (a.expiry || '9') < (b.expiry || '9') ? -1 : 1).map(c => { const st = certState(c); return `<tr class="${st}">${td(esc(T(c.type)))}${td(esc(c.name))}${td(esc(c.no || ''))}${td(esc(c.issue || ''))}${td(esc(c.expiry || ''))}${td(st === 'expired' ? badge('Expired', 'bad') : st === 'due' ? badge('Expires within a month', 'gold') : c.expiry ? badge('Valid', 'good') : '–')}${td(c.file ? `<button type="button" class="ghost sm" data-fsfile="certs|${c.id}">${T('Open')}</button>` : '–')}${td(del('certs|@' + c.id))}</tr>`; }), {empty: 'No certificates yet.'}));
 } else if (tab === 'sick') {
  body = panel('Sick leave', `<p class="qs-mute">${T('Enter a sick leave once. It marks Sick on the Staff Rota for those days and counts as sick leave in the vacation tracker, apart from annual leave.')}</p>` + (W.staff.length ? `<form class="qs-add" data-act-form="sickAdd"><label>${T('Employee')}<select name="staff">${W.staff.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label><label>${T('From')}<input name="from" type="date" required></label><label>${T('To')}<input name="to" type="date"></label><label>${T('Details')}<input name="note"></label><label>${T('Doctor or clinic')}<input name="clinic"></label><label>${T('Cleared to return on')}<input name="cleared" type="date"></label><label>${T('Certificate (photo or PDF)')}<input name="file" type="file" accept="image/*,application/pdf"></label><button type="submit">${T('Save')}</button></form>` : `<p>${T('Add your employees in Labour first.')}</p>`) +
   tbl(['Employee', 'From', 'To', 'Days', 'Details', 'Doctor or clinic', 'Cleared to return on', 'Certificate', ''].map(T), W.sickCerts.slice().sort((a, b) => a.from < b.from ? 1 : -1).map(c => { const s = W.staff.find(x => x.id === c.staff); return `<tr>${td(esc(s ? s.name : '?'))}${td(esc(c.from))}${td(esc(c.to || c.from))}${td(leaveDays(c))}${td(esc(c.note || ''))}${td(esc(c.clinic || ''))}${td(esc(c.cleared || ''))}${td(c.file ? `<button type="button" class="ghost sm" data-fsfile="sickCerts|${c.id}">${T('Open')}</button>` : '–')}${td(del('sickCerts|@' + c.id))}</tr>`; }), {empty: 'No sick leave yet.'}));
 } else if (tab === 'equip') {
  const EQ = QL.EQUIP_KINDS;
  body = panel('Equipment', `<p class="qs-mute">${T('Every piece of kitchen equipment with its maker and technician. MAINTENANCE uses this list for the service schedule and the repair log.')}</p>` + tbl(['Equipment', 'Type', 'Brand', 'Model', 'Serial no.', 'Technician / company', 'Technician phone', 'Install date', ''].map(T), W.equip.map(e => { const p = 'equip|@' + e.id; return `<tr>${td(fin(p + '|name', e.name))}${td(fsel(p + '|kind', e.kind, [...Object.entries(EQ).map(([kk, v]) => [kk, T(v.label)]), ['other', T('Other equipment')]]))}${td(fin(p + '|brand', e.brand))}${td(fin(p + '|model', e.model))}${td(fin(p + '|serial', e.serial))}${td(fin(p + '|tech', e.tech))}${td(fin(p + '|techPhone', e.techPhone, '', ' type="tel"'))}${td(fin(p + '|installed', e.installed, 'd'))}${td(del(p))}</tr>`; }), {cls: 'fit', empty: 'No equipment yet.'}) +
   addForm('equip', field('Equipment', ainp('name', 'text', 'required placeholder="Walk-in chiller"')) + field('Type', asel('kind', [...Object.entries(EQ).map(([k, v]) => [k, T(v.label)]), ['other', T('Other equipment')]])) + field('Brand', ainp('brand')) + field('Model', ainp('model')) + field('Serial no.', ainp('serial')) + field('Technician / company', ainp('tech')) + field('Technician phone', ainp('techPhone', 'tel')) + field('Install date', ainp('installed', 'date')), 'Add equipment'));
 } else {
  body = `<p class="qs-mute">${T('Posters to print and put on the kitchen walls, with the same figures as the records and SOPs.')}</p><div class="pst-grid">${fsPosters().map(p => `<div class="pst-card"><div class="pst-prev">${posterHtml(p)}</div><div class="fs-bar"><b>${T(p.t)}</b>${fsBtns('poster', p.k)}</div></div>`).join('')}</div>`;
 }
 return head('Food Safety', 'HACCP by your country\'s reference, printable records, SOPs, certificates, sick leave, kitchen posters and equipment, ready for an inspection.') + nav + body;
});

/* MAINTENANCE: service schedule per piece of equipment and a repair log whose cost goes to the P&L */
const maintNext = m => { if (!m.last) return QL.today(); const n = Math.max(1, N(m.every) || 1), u = m.unit || 'months'; if (u === 'days') return QL.addDays(m.last, n); if (u === 'weeks') return QL.addDays(m.last, n * 7); const d = new Date(m.last + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
scr('maint', 'Maintenance', null, () => {
 const eqName = id => (W.equip.find(e => e.id === id) || {}).name || '?', today = QL.today();
 const eqOpts = W.equip.map(e => [e.id, e.name]);
 const sched = (W.maint || []).map(m => ({m, next: maintNext(m)})).sort((a, b) => a.next < b.next ? -1 : 1);
 const reps = (W.repairs || []).filter(r => E.inM(r.date)).slice().sort((a, b) => a.date < b.date ? 1 : -1);
 const yr = E.mo.slice(0, 4), yTot = (W.repairs || []).filter(r => String(r.date).slice(0, 4) === yr).reduce((t, r) => t + N(r.cost), 0);
 if (!W.equip.length) return head('Maintenance', 'Service schedule for each piece of equipment, and a log of every repair.') + panel('', `<p class="qs-mute">${T('Add your equipment in Food Safety, Equipment tab, first.')}</p><a class="btn" href="#app-pf-operations.safety" data-ui-set="fsMain" data-v="equip">${T('Equipment')}</a>`);
 return head('Maintenance', 'Service schedule for each piece of equipment, and a log of every repair. Repair costs go to the P&L line Repairs & Maintenance automatically.') + lists() +
  kpis([[String(sched.filter(x => x.next <= today).length), 'Services due now', sched.some(x => x.next <= today) ? 'warn' : ''], [String(sched.filter(x => x.next > today && x.next <= QL.addDays(today, 14)).length), 'Due in the next 14 days'], [m2(reps.reduce((t, r) => t + N(r.cost), 0)), lab('Repairs this month', 1)], [m2(yTot), lab('Repairs this year', 1)]]) +
  panel('Service schedule', tbl(['Equipment', 'Service task', ['Every', 1], 'Unit', 'Last done', 'Next due', 'Done by', ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), sched.map(({m, next}) => { const p = 'maint|@' + m.id; return `<tr class="${next < today ? 'due' : ''}">${td(esc(eqName(m.equip)))}${td(fin(p + '|task', m.task))}${td(fin(p + '|every', m.every, 'n'), 1)}${td(fsel(p + '|unit', m.unit || 'months', [['days', T('days')], ['weeks', T('weeks')], ['months', T('months')]]))}${td(fin(p + '|last', m.last, 'd'))}${td(`<b class="${next <= today ? 'bad' : ''}">${esc(next)}</b>`)}${td(fin(p + '|by', m.by))}${td(`<div class="qs-rowact"><button type="button" class="ghost sm" data-maintdone="${m.id}">${T('Done today')}</button>${del(p)}</div>`)}</tr>`; }), {cls: 'fit', empty: 'No service tasks yet.'}) +
   addForm('maint', field('Equipment', asel('equip', eqOpts)) + field('Service task', ainp('task', 'text', 'required placeholder="Clean condenser coil"')) + field('Every', ainp('every', 'n', 'value="3"')) + field('Unit', asel('unit', [['months', T('months')], ['weeks', T('weeks')], ['days', T('days')]])) + field('Last done', ainp('last', 'date')) + field('Done by', ainp('by')), 'Add service task')) +
  panel('Repair log', tbl(['Date', 'Equipment', 'Problem and repair', 'Technician / company', 'Invoice no.', [lab('Cost', 1), 1], ''].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), reps.map(r => { const p = 'repairs|@' + r.id; return `<tr>${td(fin(p + '|date', r.date, 'd'))}${td(esc(eqName(r.equip)))}${td(fin(p + '|desc', r.desc))}${td(fin(p + '|tech', r.tech))}${td(fin(p + '|inv', r.inv))}${td(fin(p + '|cost', r.cost, 'n'), 1)}${td(del(p))}</tr>`; }), {cls: 'fit', empty: 'No repairs this month.', foot: reps.length ? `<tfoot><tr><td colspan="5">${T('Total')}</td><td class="n"><b>${m2(reps.reduce((t, r) => t + N(r.cost), 0))}</b></td><td></td></tr></tfoot>` : ''}) +
   addForm('repair', field('Date', ainp('date', 'date', `value="${defDate()}" required`)) + field('Equipment', asel('equip', eqOpts)) + field('Problem and repair', ainp('desc', 'text', 'required')) + field('Technician / company', ainp('tech')) + field('Invoice no.', ainp('inv')) + field(lab('Cost', 1), ainp('cost', 'n', 'required')), 'Add repair'));
});

/* POS */
scr('pos', 'POS connection', 'daily', () => {
 const st = W.settings, imp = ui.posImp;
 const systems = ['', 'Omega', 'Bimpos', 'Foodics', 'Oracle Micros', 'Square', 'Lightspeed', 'Other'];
 let impHtml = '';
 if (imp) {
  const cols = imp.head.map((h, k) => [k, h || T('Column {n}', {n: k + 1})]);
  const sel = (key, label, opt) => field(label, `<select data-posmap="${key}">${opt ? `<option value="-1">${T('(not in file)')}</option>` : ''}${cols.map(([k, h]) => `<option value="${k}"${imp.map[key] === k ? ' selected' : ''}>${esc(h)}</option>`).join('')}</select>`);
  const pv = posPreview();
  impHtml = panel(T('Import {f}', {f: imp.name}), `<div class="qs-form2">` + sel('date', 'Date column', 1) + sel('item', 'Item / dish column') + sel('qty', 'Qty column') + sel('time', 'Time column', 1) + field('Date if the file has none', `<input type="date" data-ui="posImp.date" value="${esc(imp.date)}">`) + `</div>` +
   (pv.unmatched.length ? `<h4>${T('Match POS names to your dishes (saved for next time)')}</h4>` + tbl(['POS name', 'Dish', ['Qty', 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), pv.unmatched.map(u => `<tr>${td(esc(u.name))}${td(`<select data-posalias="${esc(u.name)}"><option value="">${T('(skip)')}</option>${W.mains.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select>`)}${td(q2(u.qty), 1)}</tr>`)) : '') +
   `<p>${T('{a} rows ready, {b} skipped.', {a: pv.ok.length, b: pv.skip})}</p><div class="qs-actions"><button type="button" data-act="posImport">${T('Import into Daily Sales')}</button><button type="button" class="ghost" data-act="posCancel">${T('Cancel')}</button></div>`);
 }
 return head('POS connection', 'Daily sales flow into DAILY SALES, and the recipes do the rest: consumption, stock, food cost and variance. Works with any POS that can export a sales report, and by API where the POS offers one.') +
  `<div class="qs-g2">` + panel('Your POS', `<div class="qs-form2">` + field('POS system', fsel('settings|posSystem', st.posSystem, systems.map(s => [s, s || T('Choose…')]))) + `</div><p class="qs-mute">${T('Omega, Bimpos, Foodics and most other systems can export the day\'s item sales as Excel or CSV. Map the columns once; the mapping and the dish names are remembered.')}</p>`) +
  panel('Daily file import', `<label class="btn qs-up">${T('Choose sales file (CSV or Excel)')}<input type="file" accept=".csv,text/csv,.xlsx,.xls" data-posfile="1" hidden></label><p class="qs-mute">${T('Columns needed: item or dish name and qty. A date column is optional.')}</p>`) + `</div>` + impHtml +
  panel('Automatic connection (API)', `<p>${T('For sales to arrive by themselves every day, the live QL server connects to the POS: either the POS sends each day\'s sales to the QL address below, or QL reads them from the POS cloud with the keys your POS provider gives you. This needs the live server and the POS provider\'s keys; it is set up with QL after subscription.')}</p><pre class="qs-pre">POST https://hospitalityql.com/api/pos/sales\n{\n  "restaurant": "${esc(ctx.r.id)}",\n  "date": "2027-01-15",\n  "items": [ { "name": "Dish name", "qty": 12 } ]\n}</pre><p class="qs-mute">${T('Status: not connected. Use the daily file import until the connection is set up.')}</p>`) +
  panel('Dish names remembered', tbl(['POS name', 'Dish', ''].map(c => T(c)), Object.entries(st.posAliases || {}).map(([k, v]) => `<tr>${td(esc(k))}${td(esc(dishName(v)))}${td(`<button class="qs-x" data-posunalias="${esc(k)}" aria-label="${esc(T('Delete'))}">×</button>`)}</tr>`), {empty: 'None yet.'}));
});
function posPreview() {
 const imp = ui.posImp, m = imp.map, al = W.settings.posAliases || {}, ok = [], un = {}; let skip = 0;
 imp.rows.forEach(r => {
  const name = String(r[m.item] == null ? '' : r[m.item]).trim(), qty = num(String(r[m.qty] == null ? '' : r[m.qty]).replace(/,/g, ''));
  if (!name || !(qty > 0)) { skip++; return; }
  let date = m.date >= 0 ? normDate(r[m.date]) : '';
  if (!date) date = imp.date;
  const dish = findDish(name) || (al[name] ? E.mainBy[al[name]] : null);
  const time = m.time >= 0 ? normTime(r[m.time]) : '';
  if (dish) ok.push({date, dish: dish.id, qty, time}); else { un[name] = (un[name] || 0) + qty; }
 });
 return {ok, unmatched: Object.entries(un).map(([name, qty]) => ({name, qty})), skip};
}
function normTime(v) {
 if (v == null || v === '') return '';
 if (typeof v === 'number') { const f = v - Math.floor(v); if (!f && v >= 0 && v < 24) return String(v).padStart(2, '0') + ':00'; const mins = Math.round(f * 1440) % 1440; return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'); }
 const mt = String(v).match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i); if (!mt) return '';
 let h = +mt[1]; if (mt[3]) { const pm = /p/i.test(mt[3]); if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
 return h < 24 ? String(h).padStart(2, '0') + ':' + mt[2] : '';
}
function normDate(v) {
 if (v == null || v === '') return '';
 if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return d.toISOString().slice(0, 10); }
 const s = String(v).trim(); let mt;
 if ((mt = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${mt[1]}-${mt[2].padStart(2, '0')}-${mt[3].padStart(2, '0')}`;
 if ((mt = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/))) { const y = mt[3].length === 2 ? '20' + mt[3] : mt[3]; return `${y}-${mt[2].padStart(2, '0')}-${mt[1].padStart(2, '0')}`; }
 return '';
}
function parseCSV(text) {
 const rows = []; let row = [], f = '', q = false;
 const sep = (text.split(/\r?\n/)[0].match(/;/g) || []).length > (text.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : ',';
 for (let i = 0; i < text.length; i++) { const c = text[i];
  if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
  else if (c === '"') q = true; else if (c === sep) { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c; }
 if (f || row.length) { row.push(f); rows.push(row); }
 return rows.filter(r => r.some(c => String(c).trim()));
}

/* INVENTORY */
scr('inventory', 'Inventory', 'reports', () => {
 const I = E.inv, f = ui.invF || {q: '', sup: '', nc: false};
 const rows = I.rows.filter(r => (!f.q || r.i.name.toLowerCase().includes(f.q.toLowerCase())) && (!f.sup || r.i.sup === f.sup) && (!f.nc || !r.chk));
 return head('Inventory: monthly stock count & actual usage', 'Opening Qty = last month\'s closing (Close month carries it over). Auto Stock = Opening + Purchases - recipe usage from DAILY SALES - WASTAGE. Walk the store: pick ✓ if the shelf matches, or ✗ and type what you found. All quantities are in the item\'s purchase unit.', `<button type="button" data-act="closeMonth">${T('Close month: carry closing to next month')}</button><button type="button" class="ghost" data-act="invCsv">${T('Export CSV')}</button>`) +
  kpis([[m2(I.usageCost), lab('Usage Cost', 1)], [m2(I.closeVal), lab('Closing Stock Value', 1)], [m2(I.openVal), lab('Opening Stock Value', 1)], [I.notChecked, 'Not checked', I.notChecked ? 'warn' : ''], [m2(I.diffVal), lab('Difference Value', 1)]]) +
  `<div class="qs-filters"><label>${T('Search')}<input data-ui="invF.q" value="${esc(f.q)}"></label><label>${T('Supplier')}<select data-ui="invF.sup"><option value="">${T('All')}</option>${supNames().map(c => `<option${c === f.sup ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label><label class="qs-cl"><input type="checkbox" data-ui="invF.nc"${f.nc ? ' checked' : ''}><span>${T('Not checked only')}</span></label></div>` +
  tbl(['Item Name', 'Supplier', 'Purchase Unit', [lab('Unit Cost', 1), 1], ['Opening Qty', 1], ['Purchases Qty (month)', 1], ['Closing Qty (used)', 1], ['Usage Qty', 1], [lab('Usage Cost', 1), 1], [lab('Closing Stock Value', 1), 1], [lab('Opening Stock Value', 1), 1], ['Par Level (min stock)', 1], ['Order Qty', 1], ['Auto Stock (should be on shelf)', 1], 'Check ✓ / ✗', ['Actual Count (if ✗)', 1], ['Difference (Qty)', 1], [lab('Difference Value', 1), 1], ['Next Month Opening', 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
   rows.map(r => { const p = 'inv|' + E.mo + '|' + r.i.id; return `<tr class="${!r.chk ? 'todo' : ''}">${td(esc(r.i.name))}${td(esc(r.i.sup))}${td(esc(r.i.unit))}${td(m2(r.uc), 1)}${td(fin(p + '|open', r.r.open, 'n'), 1)}${td(q2(r.purch), 1)}${td(q2(r.closing), 1)}${td(q2(r.usage), 1)}${td(m2(r.usageCost), 1)}${td(m2(r.closeVal), 1)}${td(m2(r.openVal), 1)}${td(fin(p + '|par', r.r.par, 'n'), 1)}${td(r.order == null ? '' : `<b>${q2(r.order)}</b>`, 1)}${td(q2(r.auto), 1)}${td(fsel(p + '|chk', r.chk, [['', ''], ['v', '✓'], ['x', '✗']]))}${td(fin(p + '|count', r.r.count, 'n'), 1)}${td(r.diff == null ? '' : q2(r.diff), 1)}${td(r.diffVal == null ? '' : m2(r.diffVal), 1)}${td(q2(r.next), 1)}</tr>`; }),
   {cls: 'wide', empty: 'Add items first.', foot: `<tfoot><tr><td colspan="8">${T('TOTAL')}</td><td class="n">${m2(I.usageCost)}</td><td class="n">${m2(I.closeVal)}</td><td class="n">${m2(I.openVal)}</td><td colspan="6"></td><td class="n">${m2(I.diffVal)}</td><td></td></tr></tfoot>`}) + transferPanel();
});
/* transfer between departments: moves the stock and its cost from one department's item to the other's */
function transferPanel() {
 const all = W0 || W, locsAll = all.settings.locations || [], trs = (all.transfers || []).filter(t => E.inM(t.date)).slice().reverse(), nm = id => (all.items.find(i => i.id === id) || {}).name || '?';
 return panel('Transfer between departments', `<p class="qs-mute">${T('For emergencies: move stock from one department to another, for example lemons from the kitchen to the bar. The stock and its cost leave one department and go to the other.')}</p><form class="qs-add" data-act-form="transfer"><label>${T('From item')}<select name="from" required>${all.items.map(i => `<option value="${i.id}">${esc(i.name)} · ${esc(T(QL.locOf(all, i)))}</option>`).join('')}</select></label><label>${T('To item')}<select name="to" required>${all.items.map(i => `<option value="${i.id}">${esc(i.name)} · ${esc(T(QL.locOf(all, i)))}</option>`).join('')}</select></label><label>${T('Qty (purchase unit)')}<input name="qty" type="number" step="any" required></label><label>${T('Date')}<input name="date" type="date" value="${defDate()}" required></label><label>${T('Note')}<input name="note"></label><button type="submit">${T('Transfer')}</button></form>` + tbl(['Transfer No.', 'Date', 'From', 'To', ['Qty', 1], [lab('Value', 1), 1], 'Note', 'By'].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), trs.map(t => `<tr>${td(esc(t.no))}${td(esc(t.date))}${td(esc(nm(t.from)) + ' · ' + esc(T(t.fromLoc || '')))}${td(esc(nm(t.to)) + ' · ' + esc(T(t.toLoc || '')))}${td(q2(t.qty), 1)}${td(m2(t.value), 1)}${td(esc(t.note || ''))}${td(esc(t.by || ''))}</tr>`), {empty: 'No transfers this month.'}));
}

/* ORDER LIST */
scr('orders', 'Order list', 'reports', () => {
 const by = {}; E.inv.rows.filter(r => r.order).forEach(r => (by[r.i.sup || T('(no supplier)')] = by[r.i.sup || T('(no supplier)')] || []).push(r));
 return head('Order list by supplier', 'Set the Par Level in INVENTORY. After the stock count, every item below its par appears here under its supplier, with the qty to order (in purchase unit). The weekly order sheet lists every item by category with its par, to fill in by hand.', `<button type="button" class="ghost" data-fs="print|week|food">${T('Print weekly order sheet')}</button><button type="button" class="ghost" data-fs="print|week|supplies">${T('Print kitchen supplies sheet')}</button>`) +
  (Object.keys(by).length ? `<div class="qs-g3">${Object.entries(by).map(([s, rs]) => panel(esc(s), `<p class="qs-mute">${T('Lines to order')}: ${rs.length}</p><ol class="qs-top5">${rs.map(r => `<li><span>${esc(r.i.name)}</span><b>× ${q2(r.order)} ${esc(r.i.unit)}</b></li>`).join('')}</ol><button type="button" data-act="poFromList" data-sup="${esc(s)}">${T('Make purchase order')}</button>`)).join('')}</div>` : `<p class="qs-empty">${T('Nothing below par. Set Par Levels and count the stock in INVENTORY.')}</p>`);
});

/* PRICE ALERTS / HISTORY */
scr('alerts', 'Price alerts', 'reports', () => head('Price alerts', 'Every item whose last invoice price differs from its previous price by more than the alert limit. Receiving updates the price in ITEMS, and the alert still shows the change.', `<span class="qs-chip">${T('Alerts:')} <b>${E.alerts.length}</b> · ${T('Limit:')} <b>${pc(W.settings.alert)}</b></span>`) +
 tbl(['#', 'Item Name', 'Supplier', 'Category', [lab('Previous Price', 1), 1], [lab('Last Invoice Price', 1), 1], ['Change %', 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), E.alerts.map((i, k) => `<tr>${td(k + 1, 1)}${td(esc(i.name))}${td(esc(i.sup))}${td(esc(i.cat))}${td(m2(E.ic[i.id].last / (1 + (E.ic[i.id].chg || 0))), 1)}${td(m2(E.ic[i.id].last), 1)}${td(`<span class="${E.ic[i.id].chg > 0 ? 'bad' : 'good'}">${pc(E.ic[i.id].chg)}</span>`, 1)}</tr>`), {empty: 'No price alerts.'}));
scr('history', 'Price history', 'reports', () => {
 const all = ui.histAll, rows = (all ? E.history : E.historyM).slice().reverse();
 return head('Price history', 'Every time an invoice price in DAILY PURCHASES is different from the last price of that item, it is logged here. Red = rise above the alert limit, green = drop.', `<span class="qs-chip">${T('Changes this Bill Month:')} <b>${E.historyM.length}</b> · ${T('Rises above limit:')} <b>${E.historyM.filter(h => h.alert === 'RISE').length}</b></span>`) +
  `<div class="qs-filters"><label class="qs-cl"><input type="checkbox" data-ui="histAll"${all ? ' checked' : ''}><span>${T('Show all months')}</span></label></div>` +
  tbl(['#', 'Date', 'Bill Month', 'Invoice / Ref No.', 'Item Name', 'Supplier', [lab('Previous Price', 1), 1], [lab('New Price', 1), 1], ['Change %', 1], [lab('Change per unit', 1), 1], 'Alert'].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), rows.map((h, k) => `<tr>${td(k + 1, 1)}${td(esc(h.p.date))}${td(esc(h.p.date.slice(0, 7)))}${td(esc(h.p.inv || ''))}${td(esc(h.it.name))}${td(esc(h.it.sup))}${td(m2(h.before), 1)}${td(m2(h.after), 1)}${td(pc(h.chg), 1)}${td(m2(h.after - h.before), 1)}${td(h.alert ? badge(h.alert, h.alert === 'RISE' ? 'bad' : 'good') : '')}</tr>`), {empty: 'No price changes.'});
});

/* CONSUMPTION */
scr('consumption', 'Consumption', 'reports', () => {
 if (!ui.cons || ui.cons.mo !== E.mo) ui.cons = {mo: E.mo, from: E.B.from, to: E.B.to, cat: 'All'};
 const c = ui.cons, X = E.explode(c.from, c.to), days = Math.max(1, QL.dayN(c.to) - QL.dayN(c.from) + 1);
 let rows;
 if (c.cat === 'Sub recipes') rows = W.subs.filter(s => X.subUse[s.id] > 0).map(s => ({name: s.name, cat: T('Sub recipes'), unit: 'g', g: X.subUse[s.id], cost: X.subUse[s.id] * E.subCalc(s).perG}));
 else rows = W.items.filter(i => X.use[i.id] > 0 && (c.cat === 'All' || i.cat === c.cat)).map(i => ({name: i.name, cat: i.cat, unit: i.unit, g: X.use[i.id], cost: X.use[i.id] * E.ic[i.id].epG}));
 const tot = rows.reduce((t, r) => t + r.cost, 0);
 return head('Consumption', 'From DAILY SALES and COMPLIMENTARY, with sub recipes broken down to raw items. From / To follow the month; change them to check a shorter period, for example Friday to Friday.', printBtn('qsCons')) +
  `<div class="qs-filters"><label>${T('From:')}<input type="date" data-ui="cons.from" value="${c.from}" min="${E.B.from}" max="${E.B.to}"></label><label>${T('To:')}<input type="date" data-ui="cons.to" value="${c.to}" min="${E.B.from}" max="${E.B.to}"></label><label>${T('Category:')}<select data-ui="cons.cat">${['All', ...W.settings.itemCats, 'Sub recipes'].map(x => `<option value="${esc(x)}"${x === c.cat ? ' selected' : ''}>${esc(T(x))}</option>`).join('')}</select></label></div>` +
  `<div id="qsCons" class="qs-printable"><h2 class="qs-printonly">${T('Consumption')} · ${esc(ctx.r.name)} · ${c.from} → ${c.to}</h2>` + kpis([[days, 'Days:'], [m2(tot), lab('Total cost', 1)]]) +
  tbl(['#', 'Item', 'Category', 'Unit', ['Consumption (kg)', 1], [lab('Cost', 1), 1], ['Avg per Day (kg)', 1]].map(x => Array.isArray(x) ? [T(x[0]), 1] : T(x)), rows.sort((a, b) => b.cost - a.cost).map((r, k) => `<tr>${td(k + 1, 1)}${td(esc(r.name))}${td(esc(r.cat))}${td(esc(r.unit))}${td(kg(r.g), 1)}${td(m2(r.cost), 1)}${td(kg(r.g / days), 1)}</tr>`), {empty: 'No sales or comps in these dates.'}) + `</div>` +
  `<p class="qs-mute">${T('"All" = every raw item (sub recipes are already broken down). Pick "Sub recipes" to see the stocks and sauces used.')}</p>` +
  (() => { const sr = E.inv.rows.filter(r => r.sup && (r.open || r.purch || r.usage)); return panel('Kitchen supplies (from the stock count)', `<p class="qs-mute">${T('Gloves, tissues, chemicals and other non-food items. Used = opening + received - closing count in INVENTORY, for the selected month. Not part of the food cost; they go to their own line in the P&L.')}</p>` + tbl(['#', 'Item', 'Unit', ['Opening Qty', 1], ['Received', 1], ['Closing Qty', 1], ['Used', 1], [lab('Cost', 1), 1]].map(x => Array.isArray(x) ? [x[0].includes('(') ? x[0] : T(x[0]), 1] : T(x)), sr.map((r, k) => `<tr>${td(k + 1, 1)}${td(esc(r.i.name))}${td(esc(r.i.unit))}${td(q2(r.open), 1)}${td(q2(r.purch), 1)}${td(q2(r.closing), 1)}${td(q2(r.usage), 1)}${td(m2(r.usageCost), 1)}</tr>`), {empty: 'No kitchen supplies yet. Add them in ITEMS with the category Kitchen supplies.', foot: sr.length ? `<tfoot><tr><td colspan="7">${T('Total')}</td><td class="n"><b>${m2(E.inv.usageSup)}</b></td></tr></tfoot>` : ''})); })();
});

/* FOOD COST */
scr('foodcost', 'Food cost', 'cost', () => {
 const F = E.foodCost, vl = W.settings.varLimit;
 const sum = [[lab('Total Sales', 1), m2(F.sales)], [lab('Theoretical Food Cost (dishes sold)', 1), m2(F.theo)], [lab('Complimentary (COMPLIMENTARY)', 1), m2(F.comps)], [lab('Wastage (WASTAGE)', 1), m2(F.waste)], [lab('Theoretical Food Cost (sold + complimentary + wastage)', 1), `<b>${m2(F.theoAll)}</b>`], ['Theoretical Food Cost %', pc(F.theoAllPct)], [lab('Actual Food Cost = Opening + Purchases - Closing (INVENTORY)', 1), `<b>${m2(F.actual)}</b>`], ['Actual Food Cost %', pc(F.actPct)], [lab('Variance (Actual - Theoretical)', 1), `<span class="${F.varP > vl ? 'bad' : ''}">${m2(F.varV)}</span>`], ['Variance (% pts)', (F.varP * 100).toFixed(2)], [lab('Total Purchases in Month (DAILY PURCHASES, invoice prices)', 1), m2(F.purch)], [lab('Opening Stock Value', 1), m2(F.openVal)], [lab('Closing Stock Value', 1), m2(F.closeVal)]];
 return head('Monthly food cost: theoretical vs actual', 'Qty Sold comes from DAILY SALES for the selected month. Recipes, prices and costs come from Main recipes. Complimentary and wasted dishes are part of each dish\'s theoretical cost, so the variance shows only the loss nobody recorded. Menu engineering: STAR = popular & profitable (keep), PLOWHORSE = popular, low margin (re-cost / raise price), PUZZLE = profitable, low sales (promote), DOG = low both (remove / redo).') +
  `<div class="qs-filters"><label>${T('Variance alert limit (% pts)')}<input class="qs-in qs-num" data-p="settings|varLimit" data-t="n" data-pct="1" type="number" step="any" value="${+(vl * 100).toFixed(2)}"></label><label>${T('Popularity factor')}${fin('settings|pop', W.settings.pop, 'n')}</label><span class="qs-chip">${T('Avg margin:')} <b>${m2(F.avgM)} ${C()}</b> · ${T('Items sold count:')} <b>${F.sold}</b></span></div>` +
  tbl(['Menu Item (from Main recipes)', ['Qty Sold', 1], [lab('Selling Price', 1), 1], [lab('Sales', 1), 1], [lab('Recipe Cost per Serving', 1), 1], [lab('Complimentary', 1), 1], [lab('Wastage', 1), 1], [lab('Theoretical Cost (sold + comp + wastage)', 1), 1], ['Theoretical Cost %', 1], [lab('Contribution Margin', 1), 1], ['Menu Mix %', 1], [lab('Total Margin', 1), 1], 'Popularity', 'Profitability', 'Menu Class'].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
   F.rows.map(r => `<tr>${td(esc(r.m.name))}${td(q2(r.q), 1)}${td(m2(r.price), 1)}${td(m2(r.sales), 1)}${td(m2(r.cps), 1)}${td(r.cq ? m2(r.compC) + ` <small class="qs-mute">(${q2(r.cq)})</small>` : '–', 1)}${td(r.wq ? m2(r.wasteC) + ` <small class="qs-mute">(${q2(r.wq)})</small>` : '–', 1)}${td(m2(r.theoAll), 1)}${td(`<span class="${r.c.over ? 'bad' : ''}">${pc(r.theoAllPct)}</span>`, 1)}${td(r.cm == null ? '' : m2(r.cm), 1)}${td(pc(r.mix), 1)}${td(r.tm == null ? '' : m2(r.tm), 1)}${td(T(r.pop))}${td(T(r.prof))}${td(r.cls ? badge(r.cls, {STAR: 'good', DOG: 'bad', PLOWHORSE: 'gold', PUZZLE: 'gold'}[r.cls]) : '')}</tr>`),
   {cls: 'fit', empty: 'No dishes yet.', foot: `<tfoot><tr><td>${T('TOTAL')}</td><td class="n">${q2(F.totQ)}</td><td></td><td class="n">${m2(F.sales)}</td><td></td><td class="n">${m2(F.rows.reduce((t, r) => t + r.compC, 0))}</td><td class="n">${m2(F.rows.reduce((t, r) => t + r.wasteC, 0))}</td><td class="n">${m2(F.rows.reduce((t, r) => t + r.theoAll, 0))}</td><td></td><td></td><td></td><td class="n">${m2(F.totM)}</td><td colspan="3"></td></tr></tfoot>`}) +
  panel('Food cost summary (selected month)', `<dl class="qs-dl wide">${sum.map(([a, b]) => `<dt>${T(a)}</dt><dd>${b}</dd>`).join('')}</dl>`) +
  `<p class="qs-mute">${T('The Complimentary and Wastage columns show the dishes given free or thrown away, with the number of portions in brackets. Wasted items and sub recipes are counted in the Wastage line of the summary. Variance above 0 means more food was used than the recipes, complimentary dishes and recorded wastage explain. Red = variance above the alert limit.')}</p>`;
});


/* P&L */
scr('pnl', 'P&L', 'cost', () => {
 const P = E.pnl, M = P.M, sel = P.mi, mn = k => new Date(M[k].from + 'T00:00:00').toLocaleDateString(window.QLI18N && QLI18N.lang() === 'ar' ? 'ar' : 'en-GB', {month: 'short'});
 const yt = a => a.reduce((t, v) => t + N(v), 0), rev = yt(P.rev);
 const line = (label, arr, opt = {}) => `<tr class="${opt.cls || ''}">${td(opt.html || T(label))}${arr.map((v, k) => td(opt.inp ? fin('pl|' + P.y + '|' + opt.inp + '|' + k, v, 'n') : (opt.pct ? pc(v) : m2(v)), 1, k === sel ? 'sel' : '')).join('')}${td(opt.pct ? pc(opt.ytot) : m2(yt(arr)), 1)}${td(opt.pct || opt.noPct ? '' : pc(rev ? yt(arr) / rev : null), 1)}</tr>`;
 const hrow = t => `<tr class="h"><td colspan="15">${T(t)}</td></tr>`;
 const pcts = (arr, base = P.rev) => arr.map((v, k) => base[k] ? v / base[k] : null);
 const AUTO = {rep: 1, supplies: 1};
 const opex = QL.PL_ROWS.map(([k, l]) => k === 'h' ? hrow(l) : line(l, P.opex[k], AUTO[k] ? {} : {inp: k, html: /^o\d$/.test(k) ? fin('pl|' + P.y + '|names|' + k, P.names[k] || T(l)) : ''})).join('');
 return head('Profit & loss (P&L): month by month', 'Type the month\'s bills in the white boxes. Sales, cost of food and beverage, labour, repairs and kitchen supplies fill themselves from the other screens. The year follows the selected month, which is shaded. Empty boxes count as zero.') +
  `<div class="qs-tbl pl fit"><table><thead><tr>${th(T('Amounts in {c}', {c: C()}))}${M.map((b, k) => th(mn(k), 1)).join('')}${th(T('Year Total'), 1)}${th(T('% of Revenue'), 1)}</tr></thead><tbody>` +
  hrow('REVENUE') + line('Food Sales (from DAILY SALES)', P.food) + line('Beverage Sales (from DAILY SALES, bar and barista)', P.bev) + line('Other Income (delivery fees, events...)', P.oth, {inp: 'other'}) + line('TOTAL REVENUE', P.rev, {cls: 'tot'}) +
  hrow('COST OF SALES') + line('Cost of food (from FOOD COST)', P.fcost) + line('Food Cost % (of food sales)', pcts(P.fcost, P.food), {pct: 1, ytot: yt(P.food) ? yt(P.fcost) / yt(P.food) : null}) +
  line('Cost of beverage (from the bar\'s INVENTORY)', P.bcost) + line('Beverage Cost % (of beverage sales)', pcts(P.bcost, P.bev), {pct: 1, ytot: yt(P.bev) ? yt(P.bcost) / yt(P.bev) : null}) + line('GROSS PROFIT', P.gp, {cls: 'tot'}) +
  hrow('LABOUR (from LABOUR screen)') + line('Salaries', P.sal) + line('Social Security / Insurance', P.ss) + line('Allowances: Meals / Transport', P.al) + line('Overtime & Bonuses', P.ot) + line('TOTAL LABOUR', P.labour, {cls: 'tot'}) + line('Labour %', pcts(P.labour), {pct: 1, ytot: rev ? yt(P.labour) / rev : null}) +
  line('PRIME COST (Food + Beverage + Labour)', P.prime, {cls: 'tot'}) + line('Prime Cost %', pcts(P.prime), {pct: 1, ytot: rev ? yt(P.prime) / rev : null}) +
  opex + line('TOTAL OPERATING EXPENSES', P.opexT, {cls: 'tot'}) + line('NET PROFIT', P.net, {cls: 'tot big'}) + line('Net Profit %', pcts(P.net), {pct: 1, ytot: rev ? yt(P.net) / rev : null}) +
  `</tbody></table></div>`;
}, 'pl');

/* VARIANCE */
scr('variance', 'Variance', 'cost', () => {
 const V = E.variance;
 return head('Theoretical vs actual usage per item', 'Actual = INVENTORY (Opening + Purchases - Closing). Theoretical = what the recipes should have used for dishes sold + comps in the month, converted to AP with the yield. Unexplained = variance not covered by recorded wastage.') +
  kpis([[m2(V.actC), lab('Actual Cost', 1)], [m2(V.theoC), lab('Theoretical Cost', 1)], [m2(V.v), lab('Variance', 1), V.v > 0 ? 'warn' : ''], [m2(V.w), lab('Recorded Wastage', 1)], [m2(V.unexp), lab('Unexplained', 1), V.unexp > 0 ? 'warn' : '']]) +
  `<div class="qs-g2w">` + tbl(['Item Name', 'Category', 'Purchase Unit', ['Actual Usage (g)', 1], ['Theoretical Usage (g, AP)', 1], [lab('Actual Cost', 1), 1], [lab('Theoretical Cost', 1), 1], [lab('Variance', 1), 1], ['Variance %', 1], [lab('Recorded Wastage', 1), 1], [lab('Unexplained', 1), 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
   V.rows.map(r => `<tr>${td(esc(r.i.name))}${td(esc(r.i.cat))}${td(esc(r.i.unit))}${td(q2(r.actG), 1)}${td(q2(r.theoG), 1)}${td(m2(r.actC), 1)}${td(m2(r.theoC), 1)}${td(m2(r.v), 1)}${td(pc(r.vp), 1)}${td(m2(r.w), 1)}${td(`<span class="${r.unexp > 0.005 ? 'bad' : ''}">${m2(r.unexp)}</span>`, 1)}</tr>`), {cls: 'fit', empty: 'Add items first.'}) +
  panel('Top 15 unexplained losses', `<ol class="qs-top5">${V.top.map(r => `<li><span>${esc(r.i.name)}</span><b class="bad">${m2(r.unexp)}</b></li>`).join('') || `<li class="qs-mute">${T('None.')}</li>`}</ol>`) + `</div>`;
});

/* MENU ENGINEERING */
scr('menueng', 'Menu engineering', 'cost', () => {
 const M = E.menuEng;
 return head('Menu engineering by category', 'Each dish is compared only with dishes of the same Menu Category (soups with soups, mains with mains). Set the category in Main recipes. Uses the selected month.') +
  tbl(['Dish', 'Menu Category', ['Qty Sold', 1], [lab('Selling Price', 1), 1], [lab('Cost per Serving', 1), 1], ['Food Cost %', 1], [lab('Contribution Margin', 1), 1], [lab('Sales', 1), 1], [lab('Theoretical Cost', 1), 1], [lab('Total Margin', 1), 1], ['Category Qty Sold', 1], ['Menu Mix % (in category)', 1], ['Dishes Sold in Category', 1], [lab('Category Avg Margin', 1), 1], 'Popularity', 'Profitability', 'Class', 'Action', ['Target Food Cost %', 1], 'vs Target'].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)),
   M.rows.map(r => { const c = M.byCat[r.cat]; return `<tr>${td(esc(r.m.name))}${td(esc(T(r.cat)))}${td(q2(r.q), 1)}${td(m2(r.price), 1)}${td(m2(r.cps), 1)}${td(pc(r.fcp), 1)}${td(r.cm == null ? '' : m2(r.cm), 1)}${td(m2(r.sales), 1)}${td(m2(r.theo), 1)}${td(r.tm == null ? '' : m2(r.tm), 1)}${td(q2(c.q), 1)}${td(pc(r.cmix), 1)}${td(c.sold, 1)}${td(r.cavg == null ? '' : m2(r.cavg), 1)}${td(T(r.cpop))}${td(T(r.cprof))}${td(r.ccls ? badge(r.ccls, {STAR: 'good', DOG: 'bad', PLOWHORSE: 'gold', PUZZLE: 'gold'}[r.ccls]) : '')}${td(T(r.action))}${td(pc(r.m.target), 1)}${td(r.vsT ? badge(r.vsT, r.vsT === 'OVER' ? 'bad' : 'good') : '')}</tr>`; }), {cls: 'wide', empty: 'No dishes yet.'}) +
  panel('Summary per category', tbl(['Menu Category', ['Dishes', 1], ['Dishes sold', 1], ['Qty Sold', 1], [lab('Sales', 1), 1], [lab('Total Margin', 1), 1], ['Food Cost %', 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), Object.entries(M.byCat).map(([k, c]) => `<tr>${td(esc(T(k)))}${td(c.n, 1)}${td(c.sold, 1)}${td(q2(c.q), 1)}${td(m2(c.sales), 1)}${td(m2(c.tm), 1)}${td(pc(c.sales ? c.theo / c.sales : null), 1)}</tr>`)));
});

/* SALES REPORT */
scr('salesrep', 'Sales report', 'reports', () => {
 const S = inMonth(W.sales);
 const by = {}; S.forEach(x => { const o = by[x.dish] = by[x.dish] || {q: 0, v: 0}; o.q += N(x.qty); o.v += E.saleValue(x); });
 const net = Object.values(by).reduce((t, o) => t + o.v, 0);
 const rows = Object.entries(by).map(([id, o]) => ({m: W.mains.find(x => x.id === id), ...o})).filter(r => r.m);
 const guests = Object.keys(W.covers).filter(d => E.inM(d)).reduce((t, d) => t + N(W.covers[d]), 0);
 const F = E.foodCost, act = F.actual > 0 && F.sales, fcp = act ? F.actPct : F.theoPct;
 const cat = r => r.m.cat || T('Uncategorized');
 const cats = {}; rows.forEach(r => { const c = cats[cat(r)] = cats[cat(r)] || {v: 0, q: 0, best: null}; c.v += r.v; c.q += r.q; if (!c.best || r.q > c.best.q) c.best = r; });
 const catRows = Object.entries(cats).sort((a, b) => b[1].v - a[1].v);
 const hrs = {}; let timed = 0; S.forEach(x => { const h = /^\d{2}:/.test(x.time || '') ? x.time.slice(0, 2) : null; if (h) { hrs[h] = (hrs[h] || 0) + E.saleValue(x); timed++; } });
 const hk = Object.keys(hrs).sort();
 /* previous month, for the arrows */
 const pmo = QL.addMonths(E.mo, -1), PB = QL.monthBounds(pmo), inP = d => d && d >= PB.from && d <= PB.to, PE = QL.engine(W, {month: pmo}), PF = PE.foodCost;
 const pby = {}; W.sales.filter(x => inP(x.date)).forEach(x => { const o = pby[x.dish] = pby[x.dish] || {q: 0, v: 0}; o.q += N(x.qty); o.v += PE.saleValue(x); });
 const pnet = Object.values(pby).reduce((t, o) => t + o.v, 0), pguests = Object.keys(W.covers).filter(inP).reduce((t, d) => t + N(W.covers[d]), 0);
 const pfcp = PF.actual > 0 && PF.sales ? PF.actPct : PF.theoPct;
 const pcat = {}; Object.entries(pby).forEach(([id, o]) => { const m = W.mains.find(x => x.id === id); if (m) { const k = m.cat || T('Uncategorized'); pcat[k] = (pcat[k] || 0) + o.v; } });
 const chg = (v, p, upGood = true, pts) => { if (!p && !v) return '<span class="qs-mute">–</span>'; if (pts) { const d = (v - p) * 100; if (!p) return '<span class="qs-mute">–</span>'; const good = upGood ? d >= 0 : d <= 0; return `<span class="qs-chg ${good ? 'good' : 'bad'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(1)} ${T('pts')}</span>`; } if (!p) return `<span class="qs-chg good">${T('New')}</span>`; const d = (v - p) / Math.abs(p), good = upGood ? d >= 0 : d <= 0; return `<span class="qs-chg ${good ? 'good' : 'bad'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d * 100).toFixed(0)}%</span>`; };
 const kv = (val, c) => `${val}<small class="qs-kchg">${c} ${T('vs previous month')}</small>`;
 const top = (key, label) => tbl(['#', 'Dish', 'Menu Category', ['Qty Sold', 1], [lab('Net Sales', 1), 1], ['% of Net Sales', 1], ['vs previous month', 1]].map(x => Array.isArray(x) ? [x[0].includes('(') ? x[0] : T(x[0]), 1] : T(x)), rows.slice().sort((a, b) => b[key] - a[key]).slice(0, 15).map((r, i) => `<tr>${td(i + 1)}${td(esc(r.m.name))}${td(esc(cat(r)))}${td(q2(r.q), 1)}${td(m2(r.v), 1)}${td(net ? pc(r.v / net) : '–', 1)}${td(chg(r[key], (pby[r.m.id] || {})[key] || 0), 1)}</tr>`), {empty: 'No sales recorded for this month.', cls: 'fit'});
 return head('Sales report', 'Monthly sales performance. Select the month to view.', printBtn('qsSalesRep')) +
  `<div class="qs-filters"><label>${T('Month')}<input type="month" data-month="1" value="${E.mo}"></label></div>` +
  `<div id="qsSalesRep" class="qs-printable"><h2 class="qs-printonly">${T('Sales report')} · ${esc(E.mo)} · ${esc(ctx.r.name)}</h2>` +
  `<h2 class="qs-h2">${T('Key figures for the period')}</h2>` +
  kpis([[kv(m2(net), chg(net, pnet)), lab('Net Sales', 1)], [kv(guests ? q2(guests) : '–', chg(guests, pguests)), 'Guests Served'], [kv(F.sales ? pc(fcp) : '–', F.sales && PF.sales ? chg(fcp, pfcp, false, 1) : '<span class="qs-mute">–</span>'), act ? 'Food Cost % (actual)' : 'Food Cost % (theoretical)'], [kv(guests ? m2(net / guests) : '–', guests && pguests ? chg(net / guests, pnet / pguests) : '<span class="qs-mute">–</span>'), lab('Average Spend per Guest', 1)]]) +
  (guests ? '' : `<p class="qs-mute">${T('Guests Served and Average Spend per Guest fill in once daily guest counts are entered in Daily sales.')}</p>`) +
  `<div class="qs-g2">` + panel('Top 15 Dishes by Net Sales', top('v')) + panel('Top 15 Dishes by Quantity Sold', top('q')) + `</div>` +
  `<div class="qs-g2">` + panel('Menu Categories by Net Sales', bars(catRows.map(([l, c]) => ({l, v: c.v})), Math.max(0, ...catRows.map(([, c]) => c.v)), m2) +
   tbl(['Menu Category', [lab('Net Sales', 1), 1], ['% of Net Sales', 1], ['vs previous month', 1]].map(x => Array.isArray(x) ? [x[0].includes('(') ? x[0] : T(x[0]), 1] : T(x)), catRows.map(([l, c]) => `<tr>${td(esc(l))}${td(m2(c.v), 1)}${td(net ? pc(c.v / net) : '–', 1)}${td(chg(c.v, pcat[l] || 0), 1)}</tr>`), {empty: 'No sales recorded for this month.', cls: 'fit'})) +
  panel('Best-Selling Item per Category', tbl(['Menu Category', 'Dish', ['Qty Sold', 1], [lab('Net Sales', 1), 1]].map(x => Array.isArray(x) ? [x[0].includes('(') ? x[0] : T(x[0]), 1] : T(x)), catRows.map(([l, c]) => `<tr>${td(esc(l))}${td(esc(c.best.m.name))}${td(q2(c.best.q), 1)}${td(m2(c.best.v), 1)}</tr>`), {empty: 'No sales recorded for this month.', cls: 'fit'})) + `</div>` +
  panel(lab('Net Sales by Hour', 1), hk.length ? bars(hk.map(h => ({l: h + ':00', v: hrs[h]})), Math.max(...hk.map(h => hrs[h])), m2) + (timed < S.length ? `<p class="qs-mute">${T('{a} of {b} sales lines have a time.', {a: timed, b: S.length})}</p>` : '') : `<p class="qs-mute">${T('Net Sales by Hour fills in when sales carry a time: type it in Daily sales or map the time column in the POS import.')}</p>`) + `</div>`;
});

/* EVENTS & CATERING: an outside event from your own recipes; quantities, cost, selling price and the purchase list */
const EV_STYLES = {
 canapes: {label: 'Canapés / reception', per: 'Pieces per guest', def: 2, hint: 'Each dish is one canapé piece (one serving in Main recipes). A two-hour reception usually needs 8 to 12 pieces per guest in total.'},
 course: {label: 'Multi-course / set menu', per: 'Portions per guest', def: 1, course: true, hint: 'One portion of each course per guest. Add the dishes course by course.'},
 brunch: {label: 'Brunch', per: 'Portions per guest', def: 0.4, hint: 'Guests take a share of many dishes, so each dish is usually 0.3 to 0.5 portions per guest.'},
 stadium: {label: 'Stadium / concessions', per: 'Share of orders %', def: 10, stadium: true, hint: 'Attendance times the share of people who buy, times the items each buyer orders, split across the menu by each item\'s share of orders.'},
 buffet: {label: 'Buffet', per: 'Portions per guest', def: 0.5, buffer: 0.1, hint: 'Guests serve themselves from many dishes. Plan about 450 to 550 g of food per guest in total; each dish is usually 0.3 to 0.6 portions per guest, plus a safety margin for replenishment.'},
 live: {label: 'Live stations', per: 'Portions per guest', def: 0.6, course: true, hint: 'Chefs cook to order at each station. Most guests visit every station, so plan 0.5 to 0.75 portions per guest for each station dish. Use the course column as the station.'},
 outdoor: {label: 'Outdoor / off-site', per: 'Portions per guest', def: 1, course: true, buffer: 0.1, hint: 'Off-site events carry extra stock in case of last-minute guests or spillage. Set the safety margin below.'}
};
const EV_COURSES = ['Welcome / canapés', 'Starter', 'Soup', 'Main course', 'Side', 'Dessert'];
scr('events', 'Events & Catering', null, () => {
 const evs = W.events;
 if (!evs.find(x => x.id === ui.curEv)) ui.curEv = evs.length ? evs[evs.length - 1].id : '';
 const ev = evs.find(x => x.id === ui.curEv);
 const intro = 'Plan an outside event or catering order from your recipes. Enter the guests and the dishes; the system works out the quantities, the cost, the selling price and the purchase list.';
 const newForm = addForm('event', field('Event style', asel('style', Object.entries(EV_STYLES).map(([kk, v]) => [kk, T(v.label)]))) + field('Event name', ainp('name', 'text', 'required')) + field('Venue', ainp('venue')) + field('Event date', ainp('date', 'date')) + field('Guests', ainp('guests', 'n', 'required')) + field('Target food cost %', ainp('target', 'n', 'value="30"')), 'Create event');
 if (!ev) return head('Events & Catering', intro) + panel('New event', newForm);
 const p = 'events|@' + ev.id, guests = N(ev.guests), tgt = N(ev.target) || 0.3, sty = EV_STYLES[ev.style] || EV_STYLES.course;
 const buf = num(ev.buffer) != null ? +ev.buffer : (sty.buffer || 0), cap = num(ev.capture) != null ? +ev.capture : 0.4, ipb = num(ev.ipb) != null ? +ev.ipb : 1.5, extra = N(ev.extra);
 /* dishes */
 const lines = ev.lines.map(l => { const m = W.mains.find(x => x.id === l.dish); if (!m) return null; const per = num(l.per) != null ? +l.per : sty.def, base = sty.stadium ? guests * cap * ipb * per / 100 : guests * per, portions = num(l.portions) != null ? +l.portions : Math.ceil(base * (1 + buf) - 1e-9), cps = E.mc[m.id] ? E.mc[m.id].cps : 0; return {l, m, per, portions, cps, cost: cps * portions}; }).filter(Boolean);
 if (sty.course) lines.sort((a, b) => EV_COURSES.indexOf(a.l.course) - EV_COURSES.indexOf(b.l.course));
 const food = lines.reduce((t, r) => t + r.cost, 0), perGuest = guests ? food / guests : 0, sugg = tgt ? perGuest / tgt + (guests ? extra / guests : 0) : 0;
 const price = num(ev.price) != null ? +ev.price : sugg, revenue = sty.stadium ? lines.reduce((t, r) => t + r.portions / (1 + buf) * N(r.m.price), 0) : price * guests, fcp = revenue ? food / revenue : null;
 /* ingredients: dishes exploded through sub recipes down to items */
 const use = {}, add = (ref, g, depth) => { if (depth > 8 || !g) return; const id = ref.slice(2); if (ref[0] === 'I') { use[id] = (use[id] || 0) + g; return; } const s = E.subBy[id]; if (!s) return; const out = E.subCalc(s).out; if (!(out > 0)) return; (s.lines || []).forEach(x => add(x.r, N(x.q) * g / out, depth + 1)); };
 lines.forEach(r => { const div = Math.max(1, N(r.m.serv)); (r.m.lines || []).forEach(x => add(x.r, N(x.q) / div * r.portions, 0)); });
 const buy = Object.entries(use).map(([id, g]) => { const it = E.itemBy[id], c = E.ic[id]; if (!it || !c) return null; const ap = c.yld > 0 ? g / c.yld : g, packs = N(it.qty) > 0 ? ap / it.qty : null; return {it, g, ap, packs, cost: ap * c.apG}; }).filter(Boolean).sort((a, b) => (a.it.sup || '').localeCompare(b.it.sup || '') || a.it.name.localeCompare(b.it.name));
 const picker = `<form class="qs-add" data-act-form="eventAdd"><label>${T('Dish')}<select name="dish" required><option value="">${T('Choose a dish')}</option>${W.mains.filter(m => !ev.lines.some(l => l.dish === m.id)).map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label>${sty.course ? `<label>${T('Course')}<select name="course">${EV_COURSES.map(c => `<option value="${esc(c)}">${esc(T(c))}</option>`).join('')}</select></label>` : ''}<label>${T(sty.per)}<input name="per" type="number" step="any" value="${sty.def}"></label><button type="submit">${T('Add dish')}</button></form>`;
 return head('Events & Catering', intro, `<div class="qs-filters"><label>${T('Event')}<select data-ui="curEv">${evs.map(x => `<option value="${x.id}"${x.id === ev.id ? ' selected' : ''}>${esc(x.name)}${x.date ? ' · ' + esc(x.date) : ''}</option>`).join('')}</select></label></div>`) +
  `<div class="qs-form2">` + field('Event style', fsel(p + '|style', ev.style || 'course', Object.entries(EV_STYLES).map(([kk, v]) => [kk, T(v.label)]))) + field('Event name', fin(p + '|name', ev.name)) + field('Event date', fin(p + '|date', ev.date, 'd')) + field('Venue', fin(p + '|venue', ev.venue)) + field(sty.stadium ? 'Expected attendance' : 'Guests', fin(p + '|guests', ev.guests, 'n')) +
   (sty.stadium ? field('Share of people who buy %', `<input class="qs-in qs-num" data-p="${p}|capture" data-t="n" data-pct="1" type="number" step="any" value="${+(cap * 100).toFixed(2)}">`) + field('Items per buyer', fin(p + '|ipb', ev.ipb, 'n', ` placeholder="${ipb}"`)) : '') +
   field('Safety margin %', `<input class="qs-in qs-num" data-p="${p}|buffer" data-t="n" data-pct="1" type="number" step="any" value="${+(buf * 100).toFixed(2)}">`) + field(lab('Other event costs (staff, transport, rentals)', 1), fin(p + '|extra', ev.extra, 'n')) + field('Target food cost %', `<input class="qs-in qs-num" data-p="${p}|target" data-t="n" data-pct="1" type="number" step="any" value="${+(tgt * 100).toFixed(2)}">`) + (sty.stadium ? '' : field(lab('Selling price per guest', 1), fin(p + '|price', ev.price, 'n', ` placeholder="${m2(sugg)}"`))) + `</div><p class="qs-mute">${T(sty.hint)}</p>` +
  `<h2 class="qs-printonly">${esc(ev.name)} · ${esc(T(sty.label))} · ${esc(ev.venue || '')} · ${esc(ev.date || '')} · ${T('{n} guests', {n: q2(guests)})} · ${esc(ctx.r.name)}</h2>` +
  kpis([[q2(guests), sty.stadium ? 'Expected attendance' : 'Guests'], [m2(food), lab('Total food cost', 1)], [m2(perGuest), lab('Food cost per guest', 1)], sty.stadium ? null : [m2(sugg), lab('Suggested price per guest', 1)], [m2(revenue), lab(sty.stadium ? 'Expected sales at menu prices' : 'Event revenue', 1)], [m2(revenue - food - extra), lab('Profit after event costs', 1), revenue - food - extra < 0 ? 'warn' : ''], [fcp == null ? '–' : pc(fcp), 'Food Cost %', fcp != null && fcp > tgt ? 'warn' : '']]) +
  panel('Event menu', picker + tbl([...(sty.course ? ['Course'] : []), 'Dish', [sty.per, 1], [ev.style === 'canapes' ? 'Total pieces' : 'Total portions', 1], [lab('Cost per portion', 1), 1], [lab('Total cost', 1), 1], ''].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), lines.map(r => { const lp = p + '|lines|@' + r.l.id; return `<tr>${sty.course ? td(fsel(lp + '|course', r.l.course || 'Main course', EV_COURSES.map(c => [c, T(c)]))) : ''}${td(esc(r.m.name))}${td(fin(lp + '|per', r.l.per, 'n', ` placeholder="${sty.def}"`), 1)}${td(fin(lp + '|portions', r.l.portions, 'n', ` placeholder="${q2(r.portions)}"`), 1)}${td(m2(r.cps), 1)}${td(m2(r.cost), 1)}${td(del(lp))}</tr>`; }), {empty: 'Add dishes from Main recipes with the list above.'})) +
  panel('Purchase list', `<p class="qs-mute">${T('Quantities for the whole event, from the recipes down to each item. As purchased includes the yield loss from the Yield test.')}</p>` + tbl(['Supplier', 'Item Name', ['Needed, ready to use (kg)', 1], ['To buy, as purchased (kg)', 1], 'Purchase Unit', ['Units to buy', 1], [lab('Estimated cost', 1), 1]].map(c => Array.isArray(c) ? [c[0].includes('(') && c[0].includes(C()) ? c[0] : T(c[0]), 1] : T(c)), buy.map(b => `<tr>${td(esc(b.it.sup || '–'))}${td(esc(b.it.name))}${td(kg(b.g), 1)}${td(kg(b.ap), 1)}${td(esc(b.it.unit || ''))}${td(b.packs == null ? '–' : `<b>${Math.ceil(b.packs - 1e-9)}</b> <small class="qs-mute">(${q2(b.packs)})</small>`, 1)}${td(m2(b.cost), 1)}</tr>`), {empty: 'The purchase list fills in once the event has dishes.'})) +
  panel('New event', newForm) + (can('del') ? `<p><button type="button" class="ghost sm" data-del="events|@${ev.id}">${T('Delete this event')}</button></p>` : '');
}, null, true);

/* STAFF ROTA: weekly shifts with scheduled labour cost against sales, and the vacation tracker */
const ROTA_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const isoD = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return isoD(d); };
const mondayOf = s => { const d = new Date(s + 'T00:00:00'), k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return isoD(d); };
const shiftHours = txt => { const m = String(txt || '').match(/(\d{1,2})(?::(\d{2}))?\s*[-–]\s*(\d{1,2})(?::(\d{2}))?/); if (!m) return 0; let a = +m[1] * 60 + +(m[2] || 0), b = +m[3] * 60 + +(m[4] || 0); if (b <= a) b += 1440; const h = (b - a) / 60; return Math.max(0, h - (h > 6 ? N(W.settings.breakMin) / 60 : 0)); };
const onLeave = (sid, day) => W.leave.find(l => l.staff === sid && day >= l.from && day <= (l.to || l.from));
/* printed rota: names, days and shifts only, no pay or labour cost */
function rotaSheetHtml() {
 const wk = mondayOf(ui.rotaWk || QL.today()), days = ROTA_DAYS.map((d, i) => addDays(wk, i)), staff = W.staff.filter(s => !s.end || s.end >= wk);
 const cell = (s, day) => { const l = onLeave(s.id, day); return l ? T(l.type === 'Sick' ? 'Sick' : l.type === 'Unpaid' ? 'Unpaid' : 'Leave') : ((W.rota[day] || {})[s.id] || 'OFF'); };
 return `<div class="sh"><h1>${T('Staff Rota')}</h1><div class="meta"><span>${T('Restaurant')}: <b>${esc(ctx.r.name)}</b></span><span>${T('Week of')}: <b>${esc(wk)}</b></span></div><table><thead><tr><th>${T('Employee')}</th>${days.map((d, i) => `<th>${T(ROTA_DAYS[i])} ${d.slice(8)}/${d.slice(5, 7)}</th>`).join('')}</tr></thead><tbody>${staff.map(s => `<tr><td><b>${esc(s.name)}</b><br>${esc(s.pos || '')}</td>${days.map(d => `<td>${esc(cell(s, d))}</td>`).join('')}</tr>`).join('')}</tbody></table><div class="foot"><span>${T('Approved by')}: ____________________</span><span>${T('Signature')}: ____________</span></div></div>`;
}
const leaveDays = l => l.from ? Math.round((new Date((l.to || l.from) + 'T00:00:00') - new Date(l.from + 'T00:00:00')) / 864e5) + 1 : 0;
scr('rota', 'Staff Rota', null, () => {
 const tab = ui.rotaTab || 'rota', tabs = [['rota', 'Weekly rota'], ['leave', 'Vacation tracker']];
 const nav = `<div class="qs-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-ui-set="rotaTab" data-v="${k}">${T(l)}</button>`).join('')}</div>`;
 const intro = 'Plan the week\'s shifts. Scheduled hours turn into labour cost from each employee\'s monthly pay in Labour, and each day is compared with its sales.';
 const staff = W.staff.filter(s => !s.end || s.end >= (ui.rotaWk || QL.today()));
 if (!W.staff.length) return head('Staff Rota', intro) + panel('', `<p class="qs-mute">${T('Add your employees in Labour first. Their monthly pay sets the hourly cost used here.')}</p><a class="btn" href="#app-labour">${T('Labour')}</a>`);
 let body;
 if (tab === 'rota') {
  const wk = ui.rotaWk = mondayOf(ui.rotaWk || QL.today()), days = ROTA_DAYS.map((d, i) => addDays(wk, i));
  const rate = s => { const mh = N(W.settings.monthlyHours) || 208; return (N(s.salary) + N(s.ss) + N(s.allow)) / mh; };
  const salesOf = day => W.sales.filter(x => x.date === day).reduce((t, x) => t + E.saleValue(x), 0);
  const fcast = day => { const a = salesOf(day); if (a) return {v: a, f: false}; const prev = [7, 14, 21, 28].map(n => salesOf(addDays(day, -n))).filter(v => v > 0); return {v: prev.length ? prev.reduce((t, v) => t + v, 0) / prev.length : 0, f: true}; };
  const tgtL = N(W.settings.labourTarget) || 0.3;
  const cellOf = (s, day) => { const l = onLeave(s.id, day); if (l) return {txt: T(l.type === 'Sick' ? 'Sick' : l.type === 'Unpaid' ? 'Unpaid' : 'Leave'), h: 0, leave: true}; const t = (W.rota[day] || {})[s.id] || ''; return {txt: t, h: shiftHours(t)}; };
  const dayRows = days.map(day => { let h = 0, c = 0; staff.forEach(s => { const x = cellOf(s, day); h += x.h; c += x.h * rate(s); }); const f = fcast(day); return {day, h, c, sales: f.v, fc: f.f, pct: f.v ? c / f.v : null}; });
  const totH = dayRows.reduce((t, r) => t + r.h, 0), totC = dayRows.reduce((t, r) => t + r.c, 0), totS = dayRows.reduce((t, r) => t + r.sales, 0);
  const grid = `<div class="qs-tbl rota"><table><thead><tr><th>${T('Employee')}</th>${days.map((d, i) => `<th class="c">${T(ROTA_DAYS[i])}<br><small>${d.slice(8)}/${d.slice(5, 7)}</small></th>`).join('')}<th class="n">${T('Hours')}</th><th class="n">${lab('Labour Cost', 1)}</th></tr></thead><tbody>${staff.map(s => { let h = 0; const cells = days.map(day => { const x = cellOf(s, day); h += x.h; return x.leave ? `<td class="c rota-leave">${esc(x.txt)}</td>` : `<td class="c"><input class="qs-in rota-in" data-rota="${day}|${s.id}" value="${esc(x.txt)}" placeholder="–" aria-label="${esc(s.name + ' ' + day)}"></td>`; }).join(''); return `<tr><td><b>${esc(s.name)}</b><br><small class="qs-mute">${esc(s.pos || '')}</small></td>${cells}<td class="n">${q2(h)}</td><td class="n">${m2(h * rate(s))}</td></tr>`; }).join('')}</tbody><tfoot><tr><td>${T('Total')}</td>${dayRows.map(r => `<td class="c">${q2(r.h)} h</td>`).join('')}<td class="n">${q2(totH)}</td><td class="n">${m2(totC)}</td></tr></tfoot></table></div>`;
  const chart = bars(dayRows.map((r, i) => ({l: T(ROTA_DAYS[i]) + ' ' + r.day.slice(8), v: r.pct || 0, over: r.pct != null && r.pct > tgtL})), Math.max(tgtL * 1.6, ...dayRows.map(r => r.pct || 0)), pc);
  body = `<div class="qs-filters"><button type="button" class="ghost sm" data-act="rotaPrev">‹ ${T('Previous week')}</button><label>${T('Week of')}<input type="date" data-ui="rotaWk" value="${wk}"></label><button type="button" class="ghost sm" data-act="rotaNext">${T('Next week')} ›</button><button type="button" class="ghost sm" data-act="rotaCopy">${T('Copy last week')}</button><button type="button" class="ghost sm" data-fs="print|rota|week">${T('Print rota')}</button></div>` +
   `<p class="qs-mute">${T('Type a shift as 09:00-17:00. A break of {m} minutes is taken off shifts longer than 6 hours. Approved leave fills in by itself.', {m: N(W.settings.breakMin)})}</p>` +
   kpis([[q2(totH), 'Scheduled hours'], [m2(totC), lab('Scheduled labour cost', 1)], [m2(totS), lab('Sales (actual or forecast)', 1)], [totS ? pc(totC / totS) : '–', 'Labour Cost %', totS && totC / totS > tgtL ? 'warn' : ''], [totH ? m2(totS / totH) : '–', lab('Sales per labour hour', 1)]]) + grid +
   `<div class="qs-g2">` + panel('Labour Cost % by day', `<p class="qs-mute">${T('Red bars are above the {t} target.', {t: pc(tgtL)})}</p>` + chart) +
   panel('Daily check', tbl(['Day', [lab('Sales', 1), 1], ['Hours', 1], [lab('Labour Cost', 1), 1], ['Labour Cost %', 1], 'Status'].map(c => Array.isArray(c) ? [c[0].includes('(') ? c[0] : T(c[0]), 1] : T(c)), dayRows.map((r, i) => `<tr>${td(T(ROTA_DAYS[i]) + ' ' + r.day.slice(8) + '/' + r.day.slice(5, 7))}${td(m2(r.sales) + (r.fc && r.sales ? ' <small class="qs-mute">' + T('forecast') + '</small>' : ''), 1)}${td(q2(r.h), 1)}${td(m2(r.c), 1)}${td(r.pct == null ? '–' : pc(r.pct), 1)}${td(r.pct == null ? (r.h ? badge('No sales data', 'gold') : '–') : r.pct > tgtL ? badge('Too many hours for sales', 'bad') : badge('On target', 'good'))}</tr>`))) + `</div>` +
   panel('Rota settings', `<div class="qs-form2">` + field('Contracted hours per month', fin('settings|monthlyHours', W.settings.monthlyHours, 'n')) + field('Break on shifts over 6 hours (minutes)', fin('settings|breakMin', W.settings.breakMin, 'n')) + field('Labour Cost % target', `<input class="qs-in qs-num" data-p="settings|labourTarget" data-t="n" data-pct="1" type="number" step="any" value="${+(tgtL * 100).toFixed(2)}">`) + `</div><p class="qs-mute">${T('Hourly cost = monthly salary, social security and allowances divided by the contracted hours. Forecast sales are the average of the same weekday over the last four weeks.')}</p>`);
 } else {
  const yr = (ui.leaveYr || QL.today().slice(0, 4)), today = QL.today();
  const rows = W.staff.map(s => { const ls = W.leave.filter(l => l.staff === s.id && l.type === 'Annual' && (l.from || '').slice(0, 4) === yr); const taken = ls.filter(l => (l.to || l.from) < today).reduce((t, l) => t + leaveDays(l), 0), booked = ls.filter(l => (l.to || l.from) >= today).reduce((t, l) => t + leaveDays(l), 0), ent = num(s.leaveDays) != null ? +s.leaveDays : N(W.settings.leaveDays); const sick = W.leave.filter(l => l.staff === s.id && l.type === 'Sick' && (l.from || '').slice(0, 4) === yr).reduce((t, l) => t + leaveDays(l), 0); return {s, ent, taken, booked, left: ent - taken - booked, sick}; });
  const mx = Math.max(1, ...rows.map(r => Math.max(r.ent, r.taken + r.booked)));
  const chart = `<div class="vac">${rows.map(r => `<div class="vac-r"><span>${esc(r.s.name)}</span><div class="vac-bar" title="${esc(T('{a} taken, {b} booked, {c} left', {a: r.taken, b: r.booked, c: r.left}))}"><i class="t" style="width:${r.taken / mx * 100}%"></i><i class="b" style="width:${r.booked / mx * 100}%"></i><i class="l" style="width:${Math.max(0, r.left) / mx * 100}%"></i></div><b class="${r.left < 0 ? 'bad' : ''}">${r.left}</b></div>`).join('')}<p class="vac-key"><span class="t">${T('Taken')}</span><span class="b">${T('Booked')}</span><span class="l">${T('Left')}</span></p></div>`;
  const up = W.leave.filter(l => (l.to || l.from) >= today).sort((a, b) => a.from < b.from ? -1 : 1);
  body = `<div class="qs-filters"><label>${T('Year')}<input type="number" data-ui="leaveYr" value="${esc(yr)}" min="2020" max="2100"></label></div>` +
   addForm('leave', field('Employee', asel('staff', W.staff.map(s => [s.id, s.name]))) + field('Leave type', asel('type', [['Annual', T('Annual leave')], ['Sick', T('Sick leave')], ['Unpaid', T('Unpaid leave')]])) + field('From', ainp('from', 'date', 'required')) + field('To', ainp('to', 'date')) + field('Notes', ainp('note')), 'Add leave') +
   `<div class="qs-g2">` + panel('Annual leave balance', tbl(['Employee', ['Entitlement (days)', 1], ['Taken', 1], ['Booked', 1], ['Left', 1], ['Sick leave days', 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), rows.map(r => `<tr>${td(esc(r.s.name))}${td(fin('staff|@' + r.s.id + '|leaveDays', r.s.leaveDays, 'n', ` placeholder="${N(W.settings.leaveDays)}"`), 1)}${td(r.taken, 1)}${td(r.booked, 1)}${td(`<b class="${r.left < 0 ? 'bad' : ''}">${r.left}</b>`, 1)}${td(r.sick || '–', 1)}</tr>`))) + panel('Leave chart', chart) + `</div>` +
   panel('Upcoming and current leave', tbl(['Employee', 'Leave type', 'From', 'To', ['Days', 1], 'Notes', ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), up.map(l => { const s = W.staff.find(x => x.id === l.staff); return `<tr>${td(esc(s ? s.name : '?'))}${td(T(l.type === 'Sick' ? 'Sick leave' : l.type === 'Unpaid' ? 'Unpaid leave' : 'Annual leave'))}${td(esc(l.from))}${td(esc(l.to || l.from))}${td(leaveDays(l), 1)}${td(esc(l.note || ''))}${td(del('leave|@' + l.id))}</tr>`; }), {empty: 'No upcoming leave.'})) +
   panel('Leave settings', `<div class="qs-form2">` + field('Default annual leave (days per year)', fin('settings|leaveDays', W.settings.leaveDays, 'n')) + `</div><p class="qs-mute">${T('Days are calendar days from the first to the last day of leave. Set each employee\'s own entitlement in the table if it differs.')}</p>`);
 }
 return head('Staff Rota', intro) + nav + body;
}, 'labour');

/* CHANGES LOG */
scr('changes', 'Changes log', 'helpers', () => head('Changes log', 'Every change to prices, quantities, recipes and counts, with who made it and when.') +
 tbl(['When', 'User', 'Screen', 'Item', 'Field', 'Before', 'After'].map(c => T(c)), W.log.slice(0, 400).map(l => `<tr>${td(esc(new Date(l.t).toLocaleString()))}${td(esc(l.user))}${td(esc(T(l.screen)))}${td(esc(l.item))}${td(esc(T(l.field)))}${td(esc(l.before))}${td(esc(l.after))}</tr>`), {empty: 'No changes logged yet.'}));

/* USERS */
scr('users', 'Users & roles', 'account', () => {
 const r = ctx.r, users = r.users || [];
 const roles = QL.USER_ROLES.map(k => [k, T(QL.ROLES[k])]);
 const depts = W.settings.locations || [], deptSel = (u) => QL.can(u.role, 'alldept') ? `<span class="qs-mute">${T('All departments')}</span>` : `<select class="qs-in" data-udept="${u.id}"><option value="">${T('All departments')}</option>${depts.map(d => `<option value="${esc(d)}"${d === u.dept ? ' selected' : ''}>${esc(T(d))}</option>`).join('')}</select>`;
 const matrix = [['Dashboard and all daily screens', 1, 1, 1, 1, 1, 1], ['All departments (kitchen, bar, barista)', 1, 1, 1, 0, 0, 0], ['P&L and Labour (salaries)', 1, 1, 1, 0, 0, 0], ['Consumption', 1, 1, 1, 1, 1, 1], ['Delete items, recipes and rows', 1, 0, 1, 1, 0, 0], ['Users and subscription', 1, 0, 0, 0, 0, 0]];
 return head('Users & roles', 'Your subscription includes 5 users under the owner. Each user logs in with their own email and password. Give each user a department: they see only that department\'s items, recipes and figures. The owner, General Manager and Executive Chef see every department.') +
  `<div class="qs-g2">` + panel('Restaurant', `<div class="qs-form2">` + field('Restaurant name', `<input class="qs-in" data-acct="name" value="${esc(r.name)}"${ctx.demo ? ' disabled' : ''}>`) + field('Owner', `<input class="qs-in" data-acct="owner.name" value="${esc(r.owner.name)}"${ctx.demo ? ' disabled' : ''}>`) + `</div><p class="qs-mute">${esc(r.owner.email)}</p>`) +
  panel('What each role can do', tbl(['', ...['owner', ...QL.USER_ROLES].map(k => T(QL.ROLES[k]))].map(c => c), matrix.map(([l, ...v]) => `<tr>${td(T(l))}${v.map(x => td(x ? '✓' : '–', 0, 'c')).join('')}</tr>`), {cls: 'wide'})) + `</div>` +
  panel(T('Users ({a} of {b})', {a: users.length, b: QL.MAX_USERS}), tbl(['Name', 'Email', 'Role', 'Department', ''].map(c => T(c)), users.map(u => `<tr>${td(esc(u.name))}${td(esc(u.email))}${td(`<select class="qs-in" data-urole="${u.id}">${roles.map(([k, l]) => `<option value="${k}"${k === u.role ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`)}${td(deptSel(u))}${td(`<div class="qs-rowact"><button class="ghost sm" data-upass="${u.id}">${T('New password')}</button><button class="qs-x" data-udel="${u.id}" aria-label="${esc(T('Remove'))}">×</button></div>`)}</tr>`), {empty: 'No users yet.'}) +
   (users.length < QL.MAX_USERS && !ctx.demo ? `<form class="qs-add" data-act-form="userAdd"><label>${T('Name')}<input name="name" required></label><label>${T('Email')}<input name="email" type="email" required></label><label>${T('Role')}<select name="role">${roles.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label><label>${T('Department')}<select name="dept"><option value="">${T('All departments')}</option>${depts.map(d => `<option value="${esc(d)}">${esc(T(d))}</option>`).join('')}</select></label><label>${T('Password (at least 8 characters)')}<input name="pass" type="password" minlength="8" required autocomplete="new-password"></label><button type="submit">${T('Add user')}</button></form>` : '')) +
  `<div class="qs-g2">` + panel('Login activity', tbl(['When', 'Name', 'Role'].map(c => T(c)), (r.logins || []).slice(0, 50).map(l => `<tr>${td(esc(new Date(l.at).toLocaleString()))}${td(esc(l.name))}${td(T(QL.ROLES[l.role]))}</tr>`), {empty: 'No logins yet.'})) +
  panel('Login emails to the owner', `<p class="qs-mute">${T('On the live system the owner gets an email each time anyone logs in, with the time. In this preview the emails are listed here and not sent.')}</p>` + tbl(['When', 'To', 'Message'].map(c => T(c)), (r.outbox || []).slice(0, 30).map(m => `<tr>${td(esc(new Date(m.at).toLocaleString()))}${td(esc(m.to))}${td(esc(m.body))}</tr>`), {empty: 'None yet.'})) + `</div>`;
}, 'users');

/* BILLING */
/* Payment details shown on the payment page. Fill these in when the bank and Wish Money accounts are ready; empty ones show "To be added". */
const PAYDETAILS = {accountName: '', bank: '', iban: '', wish: ''};
function payDetailsHtml() {
 const v = x => x ? esc(x) : `<span class="qs-mute">${T('To be added')}</span>`;
 return `<details class="qs-paydet"><summary class="btn line">${T('Payment details')}</summary><div class="qs-payb"><div><b>${T('Bank transfer')}</b><dl><dt>${T('Account name')}</dt><dd>${v(PAYDETAILS.accountName)}</dd><dt>${T('Bank')}</dt><dd>${v(PAYDETAILS.bank)}</dd><dt>${T('IBAN')}</dt><dd>${v(PAYDETAILS.iban)}</dd></dl></div><div><b>Wish Money</b><dl><dt>${T('Wish Money number')}</dt><dd>${v(PAYDETAILS.wish)}</dd></dl></div></div></details>`;
}
function billingHtml(gate) {
 const r = ctx.r, active = r.status === 'active';
 return head(gate ? 'Your workspace is almost ready' : 'Plan & billing', gate ? 'The system opens for subscribers. Pay for your plan and QL activates your workspace.' : 'Your subscription and how to pay.') +
  `<div class="qs-g3">` + panel('Your plan', `<div class="qs-form2">` + field('Subscription', `<select class="qs-in" data-acct="plan"${ctx.demo ? ' disabled' : ''}><option value="monthly"${r.plan === 'monthly' ? ' selected' : ''}>${T('Monthly subscription: $49/month')}</option><option value="yearly"${r.plan === 'yearly' ? ' selected' : ''}>${T('Yearly subscription: $490/year')}</option></select>`) + `</div><p>${T('Status:')} ${badge(ctx.demo ? 'Demo' : active ? 'Active' : 'Waiting for payment', active ? 'good' : 'gold')}</p><p class="qs-mute">${T('Includes the owner and 5 users.')}</p>`) +
  panel('How to pay', `<ol class="qs-ul"><li>${T('Pay by bank transfer or Wish Money.')}</li><li>${T('Next step: your subscription is activated within 24 hours of payment, and your workspace opens.')}</li></ol>${payDetailsHtml()}`) +
  panel('Preview', `<p class="qs-mute">${T('This is a preview without the payment server. To see the full system now, open the free demo.')}</p><div class="qs-actions">${!ctx.demo ? `<button type="button" class="ghost" data-act="openDemo">${T('Open the free demo')}</button>` : ''}</div>`) + `</div>`;
}
scr('billing', 'Plan & billing', 'account', () => billingHtml(false), 'billing');

/* ---------- PLATFORM: the same sections as the public website, each one working on the workspace ---------- */
const PF = [
 ['pf-operations', 'Operations', 'i-check', 'Food safety records, SOPs and certificates, the staff rota and equipment maintenance.', [['safety', 'Food Safety'], ['rota', 'Staff Rota'], ['maint', 'Maintenance']]],
 ['pf-ordering', 'Ordering', 'i-box', 'Purchase orders by email or WhatsApp, receiving, credit notes, price alerts, the order list and suppliers.', [['purchasing', 'Purchasing'], ['receiving', 'Receiving & credit notes'], ['alerts', 'Price alerts'], ['history', 'Price history'], ['orders', 'Order list'], ['suppliers', 'Suppliers']]],
 ['pf-menu-planning', 'Menu Planning', 'i-plate', 'Recipe costing, sub recipes, recipe cards, the allergen matrix and menu engineering.', [['mains', 'Main recipes'], ['subs', 'Sub recipes'], ['cards', 'Recipe cards'], ['allergens', 'Allergen matrix'], ['menueng', 'Menu engineering']]],
 ['pf-inventory', 'Inventory', 'i-items', 'Monthly stock count, consumption, wastage and complimentary dishes.', [['inventory', 'Inventory'], ['consumption', 'Consumption'], ['wastage', 'Wastage'], ['comps', 'Complimentary']]],
 ['pf-accounting', 'Accounting', 'i-yield', 'P&L by month, labour cost, daily sales and purchases, the POS connection and the sales report.', [['pnl', 'P&L'], ['labour', 'Labour'], ['sales', 'Daily sales'], ['purchases', 'Daily purchases'], ['pos', 'POS connection'], ['salesrep', 'Sales report']]],
 ['pf-production', 'Production planner', 'i-pot', 'Batch recipes scaled to any quantity, logged with a lot number and a use-by date for traceability.', [['production', 'Production planner']]],
 ['pf-traceability', 'Traceability', 'i-card', 'Every item traced from the supplier invoice and delivery note to the batch and the dish, with every change logged.', [['trace', 'Traceability'], ['changes', 'Changes log']]]
];
const hubTab = s => { const t = (ui.hub || {})[s.key]; return s.hub.find(x => x[0] === t && S[x[0]]) ? t : s.hub[0][0]; };
const hubHead = (s, t) => `<div class="qs-hub"><div class="qs-hubh"><p class="qs-eyebrow">${T('Platform')}</p><h1>${T(s.title)}</h1><p>${T(s.desc)}</p></div><div class="qs-hubtabs" role="tablist">${s.hub.filter(([k]) => S[k]).map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === t}" data-ui-set="hub.${s.key}" data-v="${k}">${T(l)}</button>`).join('')}</div></div>`;
PF.forEach(([k, title, icon, desc, tabs]) => { scr(k, title, null, () => ''); Object.assign(S[k], {hub: tabs, desc, icon}); });


/* OVERVIEW: one screen with every section of the platform */
const certsDue = () => { const t = QL.today(), lim = QL.addDays(t, 31); return (W.certs || []).filter(c => c.expiry && c.expiry <= lim); };
scr('overview', 'Overview', null, () => {
 const F = E.foodCost, openPO = W.orders.filter(o => o.status !== 'Received').length, lots = (W.batches || []).filter(b => E.inM(b.date)).length, cd = certsDue().length;
 const fig = {
  'pf-operations': [String(cd), 'Certificates expiring within a month'],
  'pf-ordering': [String(openPO), 'Orders waiting for delivery'],
  'pf-menu-planning': [String(W.mains.length + W.subs.length), 'Recipes costed'],
  'pf-inventory': [m2(E.inv.closeVal) + ' ' + C(), 'Closing stock value'],
  'pf-accounting': [can('pl') ? m2(E.pnl.net[E.pnl.mi]) + ' ' + C() : pc(F.sales ? (F.actual > 0 ? F.actPct : F.theoPct) : null), can('pl') ? 'Net profit this month' : 'Food cost %'],
  'pf-production': [String(lots), 'Batches this month'],
  'pf-traceability': [String(inMonth(W.purchases).length), 'Invoice lines traced this month']
 };
 const card = (href, icon, title, desc, f, l, chips) => `<article class="qs-pf"><a class="qs-pfmain" href="${href}"><span class="qs-pfic"><svg width="22" height="22"><use href="#${icon}"/></svg></span><h3>${T(title)}</h3><p>${T(desc)}</p><b class="qs-pffig">${f}</b><small>${T(l)}</small></a>${chips ? `<div class="qs-pfchips">${chips}</div>` : ''}</article>`;
 const cz = QL.CUISINES[W.settings.cuisine || (ctx.r && ctx.r.cuisine)] || QL.CUISINES.lebanese;
 return head('Platform overview', 'Every section of the platform, working on your kitchen\'s data. Pick a section, or open one of its screens directly.') +
  `<div class="qs-pfgrid">` + card('#app-dashboard', 'i-chart', 'Dashboard', 'The month at a glance: net sales, food and beverage cost, net profit and purchases by supplier.', m2(F.sales) + ' ' + C(), 'Net sales this month', '') +
  PF.map(([k, title, icon, desc, tabs]) => card('#app-' + k, icon, title, desc, fig[k][0], fig[k][1], tabs.length > 1 ? tabs.filter(([t]) => S[t]).map(([t, l]) => `<a href="#app-${k}.${t}">${T(l)}</a>`).join('') : '')).join('') +
  card('#app-recipebooks', 'i-pot', 'Recipe Books', 'Professional recipes for your type of restaurant, with ingredients, quantities and method.', esc(T(cz.book)), 'Your recipe book', '') + `</div>`;
});

/* PRODUCTION: batch recipes scaled to any quantity, logged with a lot number */
scr('production', 'Production planner', null, () => {
 const p = ui.prod || (ui.prod = {sub: W.subs[0] ? W.subs[0].id : '', n: 1});
 if (!E.subBy[p.sub] && W.subs[0]) p.sub = W.subs[0].id;
 const s = E.subBy[p.sub], n = Math.max(0.25, +p.n || 1), today = QL.today();
 let plan = `<p class="qs-mute">${T('Add a sub recipe first in Sub recipes.')}</p>`;
 if (s) {
  const c = E.subCalc(s), steps = String(s.steps || '').split(/\n+/).filter(Boolean);
  plan = `<div id="qsProd" class="qs-printable"><h2 class="qs-printonly">${esc(s.name)} × ${q2(n)}</h2>` + kpis([[q2(c.out * n / 1000) + ' kg', 'Yield'], [m2(c.total * n) + ' ' + C(), 'Batch cost'], [m2(c.perG * 1000) + ' ' + C(), 'Cost per kg']]) +
   tbl([T('Ingredient'), [T('Per batch (g)'), 1], [T('Needed (g)'), 1], [lab('Cost', 1), 1]], c.lines.map(l => `<tr>${td(esc(E.refName(l.r)))}${td(q2(l.q), 1)}${td(`<b>${q2(l.q * n)}</b>`, 1)}${td(m2(l.cost * n), 1)}</tr>`)) +
   (steps.length ? `<h3 class="qs-sub3">${T('Method')}</h3><ol class="qs-steps">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '') + `</div>` +
   `<div class="qs-actions"><button type="button" data-act="prodLog">${T('Log this batch')}</button>${printBtn('qsProd')}</div>`;
 }
 const lots = (W.batches || []).slice().sort((a, b) => a.date < b.date ? 1 : -1);
 return head('Production planner', 'Pick a sub recipe and the number of batches. The ingredients are scaled to the gram with their cost. Log the batch to give it a lot number and a use-by date for traceability.') +
  panel('Plan a batch', `<div class="qs-form2">${field('Sub recipe', `<select data-ui="prod.sub">${W.subs.map(x => `<option value="${x.id}"${x.id === p.sub ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`)}${field('Batches', `<input type="number" min="0.25" step="0.25" data-ui="prod.n" value="${n}">`)}</div>` + plan) +
  panel('Production log', tbl(['Lot No.', 'Date', 'Sub recipe', ['Batches', 1], ['Yield (kg)', 1], [lab('Cost', 1), 1], 'Made by', 'Use by', 'Status', ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), lots.map(b => { const sb = E.subBy[b.sub], c = sb ? E.subCalc(sb) : {out: 0, total: 0}, exp = b.useBy && b.useBy < today; return `<tr>${td(`<a href="#app-pf-traceability.trace" data-act="traceOpen" data-q="${esc(b.no)}">${esc(b.no)}</a>`)}${td(esc(b.date))}${td(esc(sb ? sb.name : '?'))}${td(q2(b.n), 1)}${td(q2(c.out * b.n / 1000), 1)}${td(m2(c.total * b.n), 1)}${td(esc(b.by || ''))}${td(fin('batches|@' + b.id + '|useBy', b.useBy, 'd'))}${td(badge(exp ? 'Expired' : 'In use', exp ? 'bad' : 'good'))}${td(del('batches|@' + b.id))}</tr>`; }), {empty: 'No batches logged yet.'}));
});

/* TRACEABILITY: from the supplier invoice and delivery note to the batch and the dish */
scr('trace', 'Traceability', null, () => {
 const q = String(ui.trQ || '').trim(), ql = q.toLowerCase();
 const lot = (W.batches || []).find(b => b.no.toLowerCase() === ql), item = !lot && findItem(q);
 const invLines = !lot && !item && q ? W.purchases.filter(p => String(p.inv || '').toLowerCase() === ql) : [];
 const grnOf = p => p.src === 'grn' || p.src === 'cn' ? W.grn.find(g => g.id === p.ref) : W.grn.find(g => g.inv && g.inv === p.inv);
 const usesItem = (ref, id, depth = 0) => { if (depth > 8) return false; if (ref === 'I:' + id) return true; if (ref[0] === 'S') { const s = E.subBy[ref.slice(2)]; return !!s && s.lines.some(l => usesItem(l.r, id, depth + 1)); } return false; };
 const kindOf = p => p.src === 'cn' ? badge('Credit note', 'bad') : p.src === 'grn' ? badge('Received', 'good') : badge('Purchase');
 const search = `<div class="qs-filters qs-tracebar"><label>${T('Item, lot number or invoice number')}<input data-ui="trQ" list="dlTrace" value="${esc(q)}" placeholder="${esc(T('For example: Tomato, LOT-0001, INV-1004'))}"></label></div><datalist id="dlTrace">${W.items.map(i => `<option value="${esc(i.name)}">`).join('')}${(W.batches || []).map(b => `<option value="${esc(b.no)}">`).join('')}${[...new Set(W.purchases.map(p => p.inv).filter(Boolean))].slice(-40).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
 const intro = 'Type an item, a lot number or an invoice number. You see where it came from (supplier, invoice, delivery note), where it went (batches, dishes, sales) and every change made to it.';
 let body = '';
 if (item) {
  const it = item, ic = E.ic[it.id], sup = supOf(it.sup) || {};
  const rows = W.purchases.filter(p => p.item === it.id).slice().sort((a, b) => a.date < b.date ? 1 : -1);
  const subs = W.subs.filter(s => usesItem('S:' + s.id, it.id)), dishes = W.mains.filter(m => m.lines.some(l => usesItem(l.r, it.id)));
  const sold = id => W.sales.filter(s => s.dish === id && E.inM(s.date)).reduce((t, s) => t + N(s.qty), 0);
  const lotsUsing = (W.batches || []).filter(b => subs.find(s => s.id === b.sub));
  const wastes = W.waste.filter(w => w.item === it.id);
  const changes = W.log.filter(l => l.item === it.name);
  body = kpis([[esc(it.sup || '–'), 'Supplier'], [esc(it.loc || '–'), 'Location'], [m2(ic ? ic.cur : 0) + ' ' + C() + ' / ' + esc(it.unit), 'Current price'], [String(rows.length), 'Deliveries and invoices']]) +
   (sup.email || sup.phone || sup.contact ? `<p class="qs-contact"><b>${esc(sup.name || it.sup)}</b>${sup.contact ? ' · ' + esc(sup.contact) : ''}${sup.phone ? ' · ' + esc(sup.phone) : ''}${sup.email ? ' · ' + esc(sup.email) : ''}</p>` : '') +
   panel('Where it came from', tbl(['Date', 'Type', 'Invoice / Ref No.', 'Delivery note', 'GRN No.', 'Supplier', ['Qty', 1], [lab('Unit Price Used', 1), 1]].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), rows.map(p => { const g = grnOf(p); return `<tr>${td(esc(p.date))}${td(kindOf(p))}${td(esc(p.inv || ''))}${td(esc(g && g.dn || ''))}${td(esc(g ? g.no : ''))}${td(esc(it.sup || ''))}${td(q2(p.qty) + ' ' + esc(it.unit), 1)}${td(m2(num(p.price) != null ? p.price : (ic ? ic.cur : 0)), 1)}</tr>`; }), {empty: 'No purchases for this item yet.'})) +
   panel('Where it went', `<div class="qs-g2"><div><h3 class="qs-sub3">${T('Sub recipes and batches')}</h3><ul class="qs-tracelist">${subs.map(s => `<li><b>${esc(s.name)}</b>${lotsUsing.filter(b => b.sub === s.id).map(b => ` <button type="button" class="ghost sm" data-act="traceOpen" data-q="${esc(b.no)}">${esc(b.no)} · ${esc(b.date)}</button>`).join('')}</li>`).join('') || `<li class="qs-mute">${T('Not used in a sub recipe.')}</li>`}</ul></div><div><h3 class="qs-sub3">${T('Dishes and sales this month')}</h3><ul class="qs-tracelist">${dishes.map(m => `<li><b>${esc(m.name)}</b> <span>${T('{n} sold', {n: q2(sold(m.id))})}</span></li>`).join('') || `<li class="qs-mute">${T('Not used in a dish.')}</li>`}</ul></div></div>`) +
   panel('Wastage and changes', tbl(['Date', 'Type', 'Details', 'By'].map(c => T(c)), [...wastes.map(w => [w.date, T('Wastage'), q2(w.g) + ' g · ' + T(w.reason || ''), '']), ...changes.map(l => [String(l.t).slice(0, 10), T('Change'), T(l.field) + ': ' + l.before + ' → ' + l.after, l.user])].sort((a, b) => a[0] < b[0] ? 1 : -1).map(r => `<tr>${r.map(v => td(esc(v))).join('')}</tr>`), {empty: 'Nothing recorded.'}));
 } else if (lot) {
  const s = E.subBy[lot.sub], c = s ? E.subCalc(s) : {lines: [], out: 0};
  const lastBuy = ref => { if (ref[0] !== 'I') return null; const id = ref.slice(2); return E.purchasesSorted.filter(p => p.item === id && p.date <= lot.date && p.src !== 'cn').pop() || null; };
  const dishes = s ? W.mains.filter(m => m.lines.some(l => l.r === 'S:' + s.id)) : [];
  const cool = W.haccp.filter(h => s && h.date === lot.date && String(h.product).toLowerCase().includes(s.name.split(',')[0].toLowerCase().split(' ')[0]));
  body = kpis([[esc(lot.no), 'Lot No.'], [esc(s ? s.name : '?'), 'Sub recipe'], [esc(lot.date), 'Made on'], [esc(lot.useBy || '–'), 'Use by']]) +
   panel('Ingredients in this batch and where each came from', tbl(['Ingredient', ['Qty (g)', 1], 'Supplier', 'Invoice / Ref No.', 'Delivery note', 'Bought on'].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), c.lines.map(l => { const p = lastBuy(l.r), g = p && grnOf(p), it = l.r[0] === 'I' ? E.itemBy[l.r.slice(2)] : null; return `<tr>${td(it ? `<button type="button" class="qs-link" data-act="traceOpen" data-q="${esc(it.name)}">${esc(it.name)}</button>` : esc(E.refName(l.r)))}${td(q2(l.q * lot.n), 1)}${td(esc(it ? it.sup : T('(sub recipe)')))}${td(esc(p ? p.inv || '' : '–'))}${td(esc(g && g.dn || ''))}${td(esc(p ? p.date : '–'))}</tr>`; }))) +
   panel('Where it went', `<ul class="qs-tracelist">${dishes.map(m => `<li><b>${esc(m.name)}</b> <span>${T('{n} sold since {d}', {n: q2(W.sales.filter(x => x.dish === m.id && x.date >= lot.date && (!lot.useBy || x.date <= lot.useBy)).reduce((t, x) => t + N(x.qty), 0)), d: lot.date})}</span></li>`).join('') || `<li class="qs-mute">${T('Not used in a dish.')}</li>`}</ul>` + (cool.length ? `<p class="qs-mute">${T('Food safety records that day:')} ${cool.map(h => esc(T((QL.HACCP_TYPES[h.type] || {}).label || h.type)) + ' ' + esc(h.t) + '°C').join(', ')}</p>` : ''));
 } else if (invLines.length) {
  const g = grnOf(invLines[0]);
  body = kpis([[esc(q), 'Invoice / Ref No.'], [esc(invLines[0].date), 'Date'], [esc(g && g.dn || '–'), 'Delivery note'], [m2(invLines.reduce((t, p) => t + E.purchTotal(p), 0)) + ' ' + C(), 'Total']]) +
   panel('Lines on this invoice', tbl(['Item Name', 'Supplier', ['Qty', 1], [lab('Total', 1), 1], ''].map(c => Array.isArray(c) ? [T(c[0]), 1] : T(c)), invLines.map(p => { const it = E.itemBy[p.item]; return `<tr>${td(esc(it ? it.name : '?'))}${td(esc(it ? it.sup : ''))}${td(q2(p.qty) + ' ' + esc(it ? it.unit : ''), 1)}${td(m2(E.purchTotal(p)), 1)}${td(it ? `<button type="button" class="ghost sm" data-act="traceOpen" data-q="${esc(it.name)}">${T('Trace')}</button>` : '')}</tr>`; })));
 } else {
  const lots = (W.batches || []).slice(-6).reverse(), grns = W.grn.slice(-4).reverse();
  body = (q ? `<p class="qs-mute">${T('Nothing found for "{q}".', {q: esc(q)})}</p>` : '') + panel('Start from a recent batch, delivery or item', `<div class="qs-chips">${lots.map(b => `<button type="button" class="ghost sm" data-act="traceOpen" data-q="${esc(b.no)}">${esc(b.no)} · ${esc((E.subBy[b.sub] || {}).name || '')}</button>`).join('')}${grns.map(g => `<button type="button" class="ghost sm" data-act="traceOpen" data-q="${esc(g.inv || g.no)}">${esc(g.no)} · ${esc(g.sup)}</button>`).join('')}${W.items.slice(0, 6).map(i => `<button type="button" class="ghost sm" data-act="traceOpen" data-q="${esc(i.name)}">${esc(i.name)}</button>`).join('')}</div>`);
 }
 return head('Traceability', intro) + search + body;
}, null, true);

/* ---------- shell ---------- */
const GROUPS = ['overview', 'setup', 'recipes', 'daily', 'month', 'helpers'];
const ICON = {dashboard: 'i-dash', account: 'i-team'};
function navHtml() {
 const vis = k => S[k] && (!S[k].perm || can(S[k].perm));
 const link = k => `<a href="#app-${k}" data-k="${k}">${T(S[k].title)}</a>`;
 const top = (k, ic, l) => `<a href="#app-${k}" data-k="${k}" class="qs-top-link"><svg width="20" height="20"><use href="#${ic}"/></svg>${T(l)}</a>`;
 const open = ui.mdOpen !== false;
 return `<p class="qs-navh">${T('Platform')}</p><div class="qs-pfnav">` + top('overview', 'i-dash', 'Overview') + top('dashboard', 'i-chart', 'Dashboard') + PF.map(x => top(x[0], x[2], x[1])).join('') + top('recipebooks', 'i-pot', 'Recipe Books') + `</div>` +
  `<p class="qs-navh">${T('Workspace')}</p><div class="qs-mdl qs-sub">${['foodcost', 'variance', 'events'].filter(vis).map(link).join('')}</div>` +
  `<button type="button" class="qs-md" aria-expanded="${open}" data-act="mdToggle"><svg width="20" height="20"><use href="#i-items"/></svg><span>${T('Master Details')}</span><i class="arr" aria-hidden="true">▾</i></button>` +
  `<div class="qs-mdl"${open ? '' : ' hidden'}>${['howto', 'items', 'yield', 'conversion', 'lists'].filter(vis).map(link).join('')}</div>` +
  `<p class="qs-navh">${T('Account')}</p>${['users', 'billing'].filter(vis).map(link).join('')}`;
}
function shell() {
 const r = ctx.r, root = $('v-app');
 root.className = 'qs';
 root.innerHTML = `<div class="qs-shell"><aside class="qs-side" id="qsSide"><a class="logo" href="./"><svg width="34" height="34"><use href="#mark"/></svg><span>QL Hospitality Group<small>${T('System')}</small></span></a><nav id="qsNav" aria-label="${esc(T('System menu'))}"></nav></aside>` +
  `<div class="qs-main"><header class="qs-top"><button type="button" class="ghost qs-menu" data-act="menu" aria-label="${esc(T('Open menu'))}">☰</button><div class="qs-brand"><b id="qsRName"></b><small id="qsOName"></small></div>` +
  `<div class="qs-ctl"><label class="qs-month"><span>${T('Month')}</span><input type="month" id="qsMonth"></label><label class="qs-dept" id="qsDeptL"><span>${T('Department')}</span><select id="qsDept"></select></label><label class="qs-cur"><span>${T('Currency')}</span><select id="qsCur"><option>USD</option><option>QAR</option></select></label><button type="button" class="ghost qs-lang" data-act="lang" id="qsLang"></button><span class="qs-who" id="qsWho"></span><button type="button" class="ghost" data-act="logout">${T('Log out')}</button></div></header>` +
  `<div class="qs-banner" id="qsBanner" hidden></div><main id="qsView" class="qs-view"></main></div></div>`;
}
function fillShell() {
 const r = ctx.r;
 $('qsRName').textContent = r.name; $('qsOName').textContent = r.owner.name;
 $('qsWho').innerHTML = `${T('Logged in:')} <b>${esc(ctx.u.name)}</b> · ${esc(T(QL.ROLES[role()]))}`;
 $('qsLang').textContent = window.QLI18N && QLI18N.lang() === 'ar' ? 'English' : 'عربي';
 const ban = $('qsBanner');
 if (ctx.demo) { ban.hidden = false; ban.innerHTML = `<span>${T('Free demo: a sample restaurant with sample data, so you can try every section. Changes stay in this browser.')}</span><button type="button" class="ghost sm" data-act="demoReset">${T('Reset the demo')}</button><a href="#signup">${T('Create your account')}</a>`; }
 else ban.hidden = true;
}

let focusSig = null;
/* dashboard movement: numbers count up from zero (the CSS draws the dials and charts in) */
function animDash(v) {
 if (!window.requestAnimationFrame || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
 v.querySelectorAll('.qd-num').forEach(el => {
  const n = [...el.childNodes].find(x => x.nodeType === 3 && /\d/.test(x.nodeValue)); if (!n) return;
  const txt = n.nodeValue, mt = txt.match(/-?[\d,]*\.?\d+/); if (!mt) return;
  const end = parseFloat(mt[0].replace(/,/g, '')), dec = (mt[0].split('.')[1] || '').length, comma = mt[0].includes(',') || Math.abs(end) >= 1000;
  const fmt = x => comma ? x.toLocaleString('en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec}) : x.toFixed(dec);
  const t0 = performance.now(), dur = 1100;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); n.nodeValue = txt.replace(mt[0], fmt(end * e)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  n.nodeValue = txt.replace(mt[0], fmt(0)); requestAnimationFrame(step);
 });
}
/* department: users see only their own department; owner, GM and Executive Chef can pick one or see all */
const userDept = () => (ctx && ctx.u && !can('alldept') && ctx.u.dept) || '';
const deptNow = () => userDept() || (can('alldept') ? (ui.dept || '') : '');
function render() {
 if (!ctx || W0) return;
 const dp = deptNow();
 const sk = S[cur] && S[cur].hub ? hubTab(S[cur]) : cur, whole = ['pnl', 'labour', 'users', 'billing', 'rota', 'maint', 'safety', 'howto', 'lists', 'changes', 'rb'].includes(sk);
 if (dp && !whole && W.settings.locations.includes(dp)) { W0 = W; W = QL.deptView(W0, dp); }
 try { renderView(); } finally { if (W0) { W = W0; W0 = null; } }
}
function renderView() {
 engine();
 const gated = !ctx.demo && ctx.r.status !== 'active';
 if (gated) checkActivation();
 $('qsNav').innerHTML = gated ? `<p class="qs-navh">${T('Account')}</p><a href="#app-billing" data-k="billing" class="on">${T('Plan & billing')}</a>` : navHtml();
 document.querySelectorAll('#qsNav a[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === cur));
 $('qsMonth').value = W.settings.month; $('qsCur').value = C();
 { const dsel = $('qsDept'), dl = $('qsDeptL'), ud = userDept(); if (dsel) { dsel.innerHTML = ud ? `<option>${esc(T(ud))}</option>` : `<option value="">${T('All departments')}</option>` + W.settings.locations.map(l => `<option value="${esc(l)}"${l === ui.dept ? ' selected' : ''}>${esc(T(l))}</option>`).join(''); dsel.disabled = !!ud; dl.hidden = !ud && !can('alldept'); } }
 fillShell();
 let html, hubHtml = '';
 let s = S[cur];
 if (s && s.hub) { const t = hubTab(s); if (s.hub.length > 1) hubHtml = hubHead(s, t); s = S[t]; }
 if (gated) html = can('billing') ? billingHtml(true) : `<div class="qs-lock"><h2>${T('This workspace is waiting for its subscription.')}</h2><p>${T('Ask the owner to complete the payment.')}</p></div>`;
 else if (!s) html = S.dashboard.render();
 else if (s.perm && !can(s.perm)) html = restricted();
 else { try { html = s.render(); } catch (e) { console.error(e); html = `<div class="qs-lock"><h2>${T('Something went wrong on this screen.')}</h2><pre class="qs-pre">${esc(e.message)}</pre></div>`; } }
 const v = $('qsView');
 const y = v.dataset.k === cur ? scrollY : 0;
 const withTools = s && (s.group === 'reports' || s.tools) && !/qs-lock/.test(html.slice(0, 200));
 if (withTools) html = `<div id="qsReport" class="qs-printable">${html}</div>`;
 if (hubHtml) html = hubHtml + html;
 v.innerHTML = html; v.dataset.k = cur;
 if (withTools) { const hd = v.querySelector('.qs-hd'); if (hd) { hd.querySelectorAll('[data-act="print"]').forEach(b => b.remove()); let x = hd.querySelector('.qs-hdx'); if (!x) { x = document.createElement('div'); x.className = 'qs-hdx'; hd.appendChild(x); } x.insertAdjacentHTML('beforeend', `<div class="qs-rtools"><button type="button" class="ghost sm" data-act="repShare">${T('Share')}</button><button type="button" class="ghost sm" data-act="repPrint">${T('Print')}</button><button type="button" class="ghost sm" data-act="repCsv">${T('Download (Excel)')}</button></div>`); } }
 if (cur === 'dashboard' && (!animDash.last || animDash.last !== E.mo + role())) { animDash.last = E.mo + role(); animDash(v); }
 if (window.QLI18N) QLI18N.apply(v);
 if (focusSig) { const el = v.querySelector(focusSig); if (el) { el.focus(); if (el.select && el.type !== 'date' && el.tagName === 'INPUT') try { el.select(); } catch (e) {} } focusSig = null; }
 scrollTo(0, y);
}

/* ---------- path editing ---------- */
function walk(path, create) {
 const segs = path.split('|'); let o = W;
 for (let i = 0; i < segs.length - 1; i++) {
  const s = segs[i];
  if (s[0] === '@') { o = (o || []).find(x => x.id === s.slice(1)); }
  else { if (o[s] == null) { if (!create) return {}; o[s] = /^\d+$/.test(segs[i + 1]) && segs[i + 1].length < 3 && !['pl'].includes(s) ? [] : {}; } o = o[s]; }
  if (o == null) return {};
 }
 return {o, k: segs[segs.length - 1]};
}
const screenOfPath = p => ({items: 'Items', suppliers: 'Suppliers', subs: 'Sub recipes', mains: 'Main recipes', purchases: 'Daily purchases', sales: 'Daily sales', waste: 'Wastage', comps: 'Complimentary', staff: 'Labour', extras: 'Labour', inv: 'Inventory', actual: 'Food cost', pl: 'P&L', settings: 'Lists & settings', temps: 'Food safety', haccp: 'Food safety', checks: 'Food safety', prep: 'Prep list', equip: 'Food safety', conv: 'Conversion', dens: 'Conversion'}[p.split('|')[0]] || p.split('|')[0]);
function labelOfPath(p) {
 const segs = p.split('|'), c = segs[0];
 try {
  if (c === 'inv' || c === 'actual') { const id = segs[2]; return (E.itemBy[id] || E.mainBy[id] || {}).name || ''; }
  const at = segs.find(s => s[0] === '@'); if (!at) return '';
  const arr = c === 'prep' ? W.prep[segs[1]] : W[c]; const o = (arr || []).find(x => x.id === at.slice(1)); if (!o) return '';
  return o.name || itemName(o.item || '') || (o.dish ? dishName(o.dish) : '') || o.what || '';
 } catch (e) { return ''; }
}
function setPath(el) {
 const p = el.dataset.p, {o, k} = walk(p, true); if (!o) return;
 let v = el.dataset.t === 'b' ? el.checked : el.value;
 if (el.dataset.t === 'n') { v = el.value === '' ? '' : +el.value; if (el.dataset.pct && v !== '') v = v / 100; }
 const before = o[k];
 if (p.endsWith('|sup') && p.startsWith('items')) ensureSupplier(v);
 if (p.startsWith('suppliers|') && k === 'name') { const old = before; W.items.forEach(i => { if (i.sup === old) i.sup = v; }); }
 if (p.startsWith('items|') && k === 'name') { const dup = W.items.find(i => i !== o && i.name.trim().toLowerCase() === String(v).trim().toLowerCase()); if (dup) { toast(T('There is already an item with this name.')); render(); return; } }
 o[k] = v;
 if (/^(items|mains|subs|inv|purchases|staff|actual|pl|settings)\|/.test(p) && el.dataset.t !== 'b') logChange(screenOfPath(p), labelOfPath(p), k, before, v);
 save(); render();
}

/* ---------- add handlers ---------- */
const ADD = {
 item: f => { if (findItem(f.name)) return 'There is already an item with this name.'; ensureSupplier(f.sup); W.items.push({id: uid(), name: f.name.trim(), loc: f.loc || locs()[0] || '', sup: f.sup.trim(), unit: f.unit.trim(), price: num(f.price) ?? '', qty: num(f.qty) ?? '', cat: f.cat, ap: '', ep: '', alg: QL.ALG.map(() => false)}); logChange('Items', f.name, 'added', '', f.name); },
 supplier: f => { if (supOf(f.name)) return 'This supplier is already in the list.'; W.suppliers.push({id: uid(), name: f.name.trim(), contact: f.contact, phone: f.phone, email: f.email}); },
 sub: f => { if (W.subs.find(s => s.name.toLowerCase() === f.name.trim().toLowerCase())) return 'There is already a sub recipe with this name.'; const id = uid(); W.subs.push({id, name: f.name.trim(), loc: ui.subLoc || locs()[0] || '', serv: 1, price: '', cooked: '', lines: [], photo: '', steps: ''}); ui.curSub = id; },
 main: f => { if (findDish(f.name)) return 'There is already a dish with this name.'; const id = uid(); W.mains.push({id, name: f.name.trim(), loc: ui.mainLoc || locs()[0] || '', serv: 1, price: '', target: 0.3, cat: '', lines: [], photo: '', steps: ''}); ui.curMain = id; },
 purchase: f => { const it = findItem(f.item); if (!it) return 'Item not found in ITEMS.'; W.purchases.push({id: uid(), date: f.date, inv: f.inv, item: it.id, qty: num(f.qty), price: num(f.price) ?? '', src: 'manual'}); },
 sale: f => { const d = findDish(f.dish); if (!d) return 'Dish not found in Main recipes.'; W.sales.push({id: uid(), date: f.date, time: f.time || '', dish: d.id, qty: num(f.qty), src: 'manual'}); },
 covers: f => { const n = num(f.n); if (n == null || n < 0) return 'Enter the number of guests.'; W.covers[f.date] = n; },
 waste: f => { const r = findRef(f.item) || (findDish(f.item) && !findItem(f.item) ? 'M:' + findDish(f.item).id : null); if (!r) return 'Item not found in ITEMS, Sub recipes or Main recipes.'; W.waste.push({id: uid(), date: f.date, item: r[0] === 'I' ? r.slice(2) : r, g: num(f.g), type: f.type, reason: f.reason, notes: f.notes}); },
 comp: f => { const d = findDish(f.dish); if (!d) return 'Dish not found in Main recipes.'; W.comps.push({id: uid(), date: f.date, dish: d.id, qty: num(f.qty), reason: f.reason, by: f.by}); },
 staff: f => { W.staff.push({id: uid(), name: f.name.trim(), pos: f.pos, dept: f.dept, salary: num(f.salary) ?? '', ss: num(f.ss) ?? '', allow: num(f.allow) ?? '', start: f.start, end: ''}); },
 extra: f => { if (!f.emp) return 'Add the employee to the roster first.'; W.extras.push({id: uid(), date: f.date, emp: f.emp, type: f.type, amount: num(f.amount), notes: f.notes}); },
 event: f => { const id = uid(); W.events.push({id, style: EV_STYLES[f.style] ? f.style : 'course', venue: f.venue || '', name: f.name.trim(), date: f.date || '', guests: num(f.guests) ?? '', target: num(f.target) != null ? num(f.target) / 100 : 0.3, price: '', lines: []}); ui.curEv = id; },
 leave: f => { if (!f.staff || !f.from) return 'Pick the employee and the first day.'; if (f.to && f.to < f.from) return 'The last day is before the first day.'; W.leave.push({id: uid(), staff: f.staff, type: f.type || 'Annual', from: f.from, to: f.to || f.from, note: f.note || ''}); },
 prep: f => { const day = ui.prepDay || QL.today(); (W.prep[day] = W.prep[day] || []).push({id: uid(), what: f.what.replace(/\s*\(sub recipe\)$/i, ''), unit: f.unit, par: num(f.par) ?? '', onhand: num(f.onhand) ?? '', station: f.station, who: f.who, done: false}); },
 temp: f => { W.temps.push({id: uid(), date: f.date, time: f.time, unit: f.unit, t: num(f.t), by: f.by, action: f.action}); const e = W.equip.find(x => x.id === f.unit), k = e && QL.EQUIP_KINDS[e.kind]; if (k && (num(f.t) < k.min || num(f.t) > k.max) && !f.action) toast(T('Out of range: write the corrective action.')); },
 haccp: f => { W.haccp.push({id: uid(), date: f.date, time: f.time, type: f.type, product: f.product, t: num(f.t) ?? '', t2: num(f.t2) ?? '', t6: num(f.t6) ?? '', by: f.by, action: f.action}); },
 equip: f => { W.equip.push({id: uid(), name: f.name, kind: f.kind, brand: f.brand || '', model: f.model || '', serial: f.serial || '', tech: f.tech || '', techPhone: f.techPhone || '', installed: f.installed || ''}); },
 maint: f => { if (!f.equip) return 'Pick the equipment.'; W.maint = W.maint || []; W.maint.push({id: uid(), equip: f.equip, task: f.task, every: num(f.every) || 1, unit: f.unit || 'months', last: f.last || '', by: f.by || ''}); },
 repair: f => { if (!f.equip) return 'Pick the equipment.'; W.repairs = W.repairs || []; W.repairs.push({id: uid(), date: f.date, equip: f.equip, desc: f.desc, tech: f.tech || '', inv: f.inv || '', cost: num(f.cost) || 0}); },
 task: f => { if (!f.title) return 'Type the task.'; W.tasks = W.tasks || []; W.tasks.push({id: uid(), title: f.title, station: f.station || '', who: f.who || '', due: f.due || '', rep: f.rep === 'daily' ? 'daily' : 'once', date: ui.tkDay || QL.today(), doneOn: {}}); }
};

/* ---------- events ---------- */
function bind() {
 const root = $('v-app');
 root.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'qsMonth') { if (el.value) { W.settings.month = el.value; save(); render(); } return; }
  if (el.id === 'qsDept') { ui.dept = el.value; render(); return; }
  if (el.id === 'qsCur') { W.settings.currency = el.value; save(); render(); return; }
  if (el.dataset.p) { focusSig = nextSig(el); setPath(el); return; }
  if (el.dataset.month) { if (el.value) { W.settings.month = el.value; save(); render(); } return; }
  if (el.dataset.clean) { const [d, ix] = el.dataset.clean.split('|'); W.cleanLog[d] = W.cleanLog[d] || {}; if (el.checked) W.cleanLog[d][ix] = ctx.u.name; else delete W.cleanLog[d][ix]; save(); return; }
  if (el.dataset.sop) { W.sops = W.sops || {}; W.sops[el.dataset.sop] = el.value; save(); toast(T('Saved.')); return; }
  if (el.dataset.fslim) { W.settings.fsLimits = W.settings.fsLimits || {}; const v = el.value.trim(), m = v.match(/(-?\d+(?:\.\d+)?)\s*°?C?\s*(or less|or below|or colder|max|or more|or above|min|or hotter)?/i); if (!v) delete W.settings.fsLimits[el.dataset.fslim]; else { const o = {txt: v}; if (m) { const n = +m[1], up = /more|above|min|hotter/i.test(m[2] || '') || (!m[2] && /cook|reheat|hot|recvHot/.test(el.dataset.fslim)); if (up) o.min = n; else o.max = n; } W.settings.fsLimits[el.dataset.fslim] = o; } save(); render(); return; }
  if (el.dataset.rota) { const [day, sid] = el.dataset.rota.split('|'); const v = el.value.trim(); W.rota[day] = W.rota[day] || {}; if (v) W.rota[day][sid] = v; else delete W.rota[day][sid]; save(); focusSig = nextSig(el); render(); return; }
  if (el.dataset.cuisine) { if (!can('settings') || !QL.CUISINES[el.value]) return; W.settings.cuisine = el.value; save(); if (!ctx.demo) { QL.updateRestaurant(ctx.r.id, r => { r.cuisine = el.value; }); refreshCtx(); } ui.rb = {}; render(); return; }
  if (el.dataset.ui) { setUi(el.dataset.ui, el.type === 'checkbox' ? el.checked : el.value); if (el.dataset.ui === 'po.deliver') ui.po.deliverSet = !!el.value; render(); return; }
  if (el.dataset.list) { W.settings[el.dataset.list] = el.value.split('\n').map(s => s.trim()).filter(Boolean); save(); render(); toast(T('List saved.')); return; }
  if (el.dataset.photo) { const f = el.files[0]; if (!f) return; try { const d = await resizeImage(f); const {o} = walk(el.dataset.photo + '|photo', false); if (o) { o.photo = d; save(); render(); toast(T('Photo saved.')); } } catch (err) { toast(T('Could not read this picture.')); } return; }
  if (el.dataset.poq != null) { ui.po.lines[+el.dataset.poq].qty = num(el.value) ?? ''; render(); return; }
  if (el.dataset.pop != null) { ui.po.lines[+el.dataset.pop].price = num(el.value) ?? ''; render(); return; }
  if (el.dataset.grq != null) { ui.grn.lines[+el.dataset.grq].qty = num(el.value) ?? ''; render(); return; }
  if (el.dataset.grp != null) { ui.grn.lines[+el.dataset.grp].price = num(el.value) ?? ''; render(); return; }
  if (el.dataset.posmap) { ui.posImp.map[el.dataset.posmap] = +el.value; render(); return; }
  if (el.dataset.posalias != null) { if (el.value) { W.settings.posAliases[el.dataset.posalias] = el.value; save(); } render(); return; }
  if (el.dataset.posfile) { const f = el.files[0]; if (f) await posLoad(f); el.value = ''; return; }
  if (el.dataset.udept != null) { QL.updateRestaurant(ctx.r.id, r => { const u = r.users.find(x => x.id === el.dataset.udept); if (u) u.dept = el.value; }); refreshCtx(); render(); toast(T('Department saved.')); return; }
  if (el.dataset.urole) { QL.updateRestaurant(ctx.r.id, r => { const u = r.users.find(x => x.id === el.dataset.urole); if (u) u.role = el.value; }); refreshCtx(); render(); toast(T('Role saved.')); return; }
  if (el.dataset.acct) { const k = el.dataset.acct, v = el.value.trim(); if (!v) return; QL.updateRestaurant(ctx.r.id, r => { if (k === 'owner.name') r.owner.name = v; else r[k] = v; }); refreshCtx(); render(); return; }
 });
 root.addEventListener('input', e => { const el = e.target; if (el.dataset.ui && /Q$|\.q$|cardQ/.test(el.dataset.ui)) { setUi(el.dataset.ui, el.value); focusSig = `[data-ui="${el.dataset.ui}"]`; render(); const n = root.querySelector(focusSig); if (n) { const l = n.value.length; n.setSelectionRange(l, l); } } });
 root.addEventListener('submit', async e => {
  const f = e.target; e.preventDefault();
  const data = Object.fromEntries([...new FormData(f).entries()].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
  if (f.dataset.add) { const err = ADD[f.dataset.add](data); if (err) { toast(T(err)); return; } save(); focusSig = `[data-add="${f.dataset.add}"] input:not([type=date]):not([type=time])`; render(); toast(T('Saved.')); return; }
  if (f.dataset.addline) { const ref = findRef(data.ref); if (!ref) { toast(T('Item not found in ITEMS.')); return; } const {o} = walk(f.dataset.addline + '|lines', false); if (!o) return; if (f.dataset.addline.startsWith('subs') && ref === 'S:' + f.dataset.addline.split('@')[1]) { toast(T('Do not use a sub recipe inside itself.')); return; } (o.lines = o.lines || []).push({r: ref, q: num(data.q)}); logChange(screenOfPath(f.dataset.addline), o.name, 'line added', '', E.refName(ref) + ' ' + data.q + ' g'); save(); focusSig = `[data-addline] input[name=ref]`; render(); return; }
  const act = f.dataset.actForm;
  if (act === 'transfer') { const all = W, fi = all.items.find(i => i.id === data.from), ti = all.items.find(i => i.id === data.to), q = num(data.qty); if (!fi || !ti || fi === ti) { toast(T('Pick two different items.')); return; } if (!(q > 0)) { toast(T('Type the quantity.')); return; } const FE = QL.engine(all), uc = FE.ic[fi.id] ? FE.ic[fi.id].cur : N(fi.price), tc = FE.ic[ti.id] ? FE.ic[ti.id].cur : N(ti.price); const no = nextNo('tr', 'TR'), ref = uid(); all.transfers = all.transfers || []; all.transfers.push({id: ref, no, date: data.date || QL.today(), from: fi.id, to: ti.id, fromLoc: QL.locOf(all, fi), toLoc: QL.locOf(all, ti), qty: q, value: Math.round(q * uc * 100) / 100, note: data.note || '', by: ctx.u.name}); all.purchases.push({id: uid(), date: data.date || QL.today(), inv: no, item: fi.id, qty: -q, price: uc, src: 'tr', ref}, {id: uid(), date: data.date || QL.today(), inv: no, item: ti.id, qty: q, price: tc, src: 'tr', ref}); logChange('Inventory', fi.name + ' → ' + ti.name, 'transfer', '', q); save(); render(); toast(T('Transfer {no} saved.', {no})); return; }
  if (act === 'poLine') { const it = findItem(data.item); if (!it) { toast(T('Item not found in ITEMS.')); return; } ui.po.lines.push({item: it.id, qty: num(data.qty), price: E.ic[it.id].cur}); focusSig = '[data-act-form="poLine"] input[name=item]'; render(); return; }
  if (act === 'grnLine') { const it = findItem(data.item); if (!it) { toast(T('Item not found in ITEMS.')); return; } if (!ui.grn.sup) ui.grn.sup = it.sup || ''; ui.grn.lines.push({item: it.id, ordered: null, qty: num(data.qty), price: E.ic[it.id].cur}); render(); return; }
  if (act === 'cnSave') return cnSave(f, data);
  if (act === 'userAdd') return userAdd(data);
  if (act === 'fsLog') { return; const r = {id: uid()}; tpl.cols.forEach((c, i) => { r['f' + i] = data['f' + i] || ''; }); (W.fsLog[tpl.k] = W.fsLog[tpl.k] || []).push(r); save(); render(); toast(fsStatus(tpl, r) === false ? T('Saved. The reading is outside the limit: write the corrective action.') : T('Saved.')); return; }
  if (act === 'certAdd' || act === 'sickAdd') { let file = null; const fl = f.querySelector('input[type=file]').files[0]; if (fl) { if (fl.size > 4e6) { toast(T('The file is too big (4 MB at most).')); return; } file = {name: fl.name, data: fl.type.startsWith('image/') ? await resizeImage(fl, 1600, 0.75) : await fileToData(fl)}; }
   if (act === 'certAdd') W.certs.push({id: uid(), type: data.type, name: data.name, no: data.no || '', issue: data.issue || '', expiry: data.expiry || '', file});
   else { if (data.to && data.to < data.from) { toast(T('The last day is before the first day.')); return; } W.sickCerts.push({id: uid(), staff: data.staff, from: data.from, to: data.to || data.from, note: data.note || '', clinic: data.clinic || '', cleared: data.cleared || '', file}); W.leave.push({id: uid(), staff: data.staff, type: 'Sick', from: data.from, to: data.to || data.from, note: data.note || T('Sick leave')}); }
   if (!QL.LS.set(wsKey(), W)) { toast(T('This browser is out of storage. Remove large photos or files.')); return; } render(); toast(T('Saved.')); return; }
  if (act === 'eventAdd') { const ev = W.events.find(x => x.id === ui.curEv); if (!ev || !data.dish) return; ev.lines.push({id: uid(), dish: data.dish, course: data.course || '', per: num(data.per) ?? '', portions: ''}); save(); render(); toast(T('Saved.')); return; }
 });
 root.addEventListener('click', async e => {
  if (root.classList.contains('open') && !e.target.closest('.qs-side') && !e.target.closest('[data-act="menu"]')) { root.classList.remove('open'); return; }
  const t = e.target.closest('[data-act],[data-del],[data-delline],[data-opencard],[data-card],[data-poedit],[data-podel],[data-recv],[data-cn],[data-cnfile],[data-ui-set],[data-posunalias],[data-udel],[data-upass],[data-fs],[data-fsfile],[data-sopreset],#qsNav a');
  if (!t) return;
  if (t.matches('#qsNav a')) { $('v-app').classList.remove('open'); if (t.dataset.k === 'cards') ui.card = null; return; }
  if (t.dataset.del) { e.preventDefault(); if (!can('del')) return; if (!confirm(T('Delete this? This cannot be undone.'))) return; if (t.dataset.del.startsWith('covers|')) { delete W.covers[t.dataset.del.slice(7)]; save(); render(); return; } if (t.dataset.del.startsWith('credits|')) { const c = W.credits.find(x => x.id === t.dataset.del.split('@')[1]); if (c) W.purchases = W.purchases.filter(p => !(p.src === 'cn' && p.inv === c.no)); } const segs = t.dataset.del.split('|'), id = segs.pop().slice(1), arr = segs.length === 1 ? W[segs[0]] : walk(t.dataset.del, false).o; const list = Array.isArray(arr) ? arr : null; if (list) { const ix = list.findIndex(x => x.id === id); if (ix >= 0) { logChange(screenOfPath(t.dataset.del), list[ix].name || labelOfPath(t.dataset.del), 'deleted', list[ix].name || '', ''); list.splice(ix, 1); } } save(); render(); return; }
  if (t.dataset.delline) { if (!can('del')) return; const [p, ix] = [t.dataset.delline.replace(/\|\d+$/, ''), +t.dataset.delline.split('|').pop()]; const {o} = walk(p + '|lines', false); if (o && o.lines) { logChange(screenOfPath(p), o.name, 'line deleted', E.refName(o.lines[ix].r), ''); o.lines.splice(ix, 1); save(); render(); } return; }
  if (t.dataset.fs) { const [how, kind, key] = t.dataset.fs.split('|'); if (how === 'print') { fsPrint(kind, key); return; } const o = fsOut(kind, key), doc = fsDoc(o.title + ' · ' + ctx.r.name, o.html, o.css), name = o.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') + '.html'; if (how === 'share') { const file = new File([doc], name, {type: 'text/html'}); try { if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({title: o.title, files: [file]}); return; } } catch (er) { if (er.name === 'AbortError') return; } } download(name, doc, 'text/html'); if (how === 'share') toast(T('The file was downloaded. Attach it to WhatsApp or email.')); return; }
  if (t.dataset.fsfile) { const [k, id] = t.dataset.fsfile.split('|'), c = (W[k] || []).find(x => x.id === id); if (c && c.file) { const w = window.open(); if (w) { w.document.title = c.file.name; w.document.body.style.margin = '0'; w.document.body.innerHTML = c.file.data.startsWith('data:image') ? `<img src="${c.file.data}" style="max-width:100%">` : `<iframe src="${c.file.data}" style="border:0;width:100vw;height:100vh"></iframe>`; } } return; }
  if (t.dataset.sopreset) { delete W.sops[t.dataset.sopreset]; save(); render(); return; }
  if (t.dataset.maintdone) { const m = (W.maint || []).find(x => x.id === t.dataset.maintdone); if (m) { m.last = QL.today(); m.by = m.by || ctx.u.name; save(); render(); toast(T('Service recorded. Next due {d}.', {d: maintNext(m)})); } return; }
  if (t.dataset.opencard) { ui.card = t.dataset.opencard; ui.cardPort = null; render(); return; }
  if (t.dataset.card) { ui.card = t.dataset.card; ui.cardPort = null; return; }
  if (t.dataset.uiSet) { setUi(t.dataset.uiSet, t.dataset.v); if (/^rb\./.test(t.dataset.uiSet)) window.scrollTo({top: 0, behavior: 'smooth'}); render(); return; }
  if (t.dataset.poedit) { const o = W.orders.find(x => x.id === t.dataset.poedit); if (o) { ui.po = JSON.parse(JSON.stringify(o)); render(); scrollTo(0, 0); } return; }
  if (t.dataset.podel != null) { ui.po.lines.splice(+t.dataset.podel, 1); render(); return; }
  if (t.dataset.recv) { e.preventDefault(); const o = W.orders.find(x => x.id === t.dataset.recv); if (o) startGrn(o); return; }
  if (t.dataset.cn) { ui.cn = {grn: t.dataset.cn, item: t.dataset.cnitem || ''}; render(); scrollTo(0, 0); return; }
  if (t.dataset.cnfile) { const c = W.credits.find(x => x.id === t.dataset.cnfile); if (c && c.file) { const w = window.open(); if (w) { w.document.title = c.file.name; w.document.body.style.margin = '0'; w.document.body.innerHTML = c.file.data.startsWith('data:image') ? `<img src="${c.file.data}" style="max-width:100%">` : `<iframe src="${c.file.data}" style="border:0;width:100vw;height:100vh"></iframe>`; } } return; }
  if (t.dataset.posunalias) { delete W.settings.posAliases[t.dataset.posunalias]; save(); render(); return; }
  if (t.dataset.udel) { if (!confirm(T('Remove this user?'))) return; QL.updateRestaurant(ctx.r.id, r => { r.users = r.users.filter(u => u.id !== t.dataset.udel); }); refreshCtx(); render(); return; }
  if (t.dataset.upass) { const p = prompt(T('New password (at least 8 characters)')); if (!p) return; if (p.length < 8) { toast(T('The password needs at least 8 characters.')); return; } const h = await QL.hash(p); QL.updateRestaurant(ctx.r.id, r => { const u = r.users.find(x => x.id === t.dataset.upass); if (u) u.pass = h; }); toast(T('Password changed.')); return; }
  const a = t.dataset.act; if (!a) return;
  if (A[a]) { e.preventDefault(); await A[a](t); }
 });
}
const nextSig = el => { const p = el.dataset.p; return p ? `[data-p="${p.replace(/["\\]/g, '\\$&')}"]` : null; };
function setUi(path, v) { const segs = path.split('.'); let o = ui; for (let i = 0; i < segs.length - 1; i++) { o[segs[i]] = o[segs[i]] || {}; o = o[segs[i]]; } o[segs[segs.length - 1]] = segs[segs.length - 1] === 'cardPort' ? Math.max(1, +v || 1) : v; }

/* ---------- actions ---------- */
const A = {
 menu: () => $('v-app').classList.toggle('open'),
 mdToggle: () => { ui.mdOpen = ui.mdOpen === false; QL.LS.set('qls-md', ui.mdOpen); render(); },
 lang: () => { if (window.QLI18N) QLI18N.set(QLI18N.lang() === 'ar' ? 'en' : 'ar'); },
 logout: () => { QL.setSession(null); ctx = null; location.href = './'; },
 print: t => printArea(t.dataset.target),
 itemsCsv: () => dl('ql-items.csv', [['Item Name', 'Supplier', 'Purchase Unit', 'Purchase Price', 'Purchase Qty (g)', 'Category', 'Current Price', 'AP cost/g', 'EP cost/g', ...QL.ALG], ...W.items.map(i => [i.name, i.sup, i.unit, i.price, i.qty, i.cat, E.ic[i.id].cur, E.ic[i.id].apG.toFixed(5), E.ic[i.id].epG.toFixed(5), ...QL.ALG.map((a, k) => i.alg && i.alg[k] ? 'x' : '')])]),
 purchCsv: () => dl('ql-purchases-' + E.mo + '.csv', [['Date', 'Invoice', 'Item', 'Supplier', 'Unit', 'Qty', 'Unit price used', 'Total'], ...inMonth(W.purchases).map(p => [p.date, p.inv, itemName(p.item), (E.itemBy[p.item] || {}).sup, (E.itemBy[p.item] || {}).unit, p.qty, E.unitPriceUsed(p).toFixed(2), E.purchTotal(p).toFixed(2)])]),
 invCsv: () => dl('ql-inventory-' + E.mo + '.csv', [['Item', 'Supplier', 'Unit', 'Unit cost', 'Opening', 'Purchases', 'Closing', 'Usage', 'Usage cost', 'Closing value', 'Par', 'Order qty', 'Auto stock', 'Check', 'Count', 'Difference'], ...E.inv.rows.map(r => [r.i.name, r.i.sup, r.i.unit, r.uc.toFixed(2), r.open, r.purch, r.closing, r.usage.toFixed(2), r.usageCost.toFixed(2), r.closeVal.toFixed(2), r.par ?? '', r.order ?? '', r.auto, r.chk === 'v' ? '✓' : r.chk === 'x' ? '✗' : '', r.count ?? '', r.diff ?? ''])]),
 convAdd: () => { W.conv.push({id: uid(), ing: W.dens[0] ? W.dens[0].ing : '', qty: '', from: 'g', to: 'ml'}); save(); render(); },
 densAdd: () => { W.dens.push({id: uid(), ing: T('New ingredient'), d: 1, link: '', note: ''}); save(); render(); },
 closeMonth: () => {
  const nx = QL.addMonths(E.mo, 1);
  if (!confirm(T('Copy the closing quantities of {a} into the opening quantities of {b}?', {a: E.mo, b: nx}))) return;
  W.inv[nx] = W.inv[nx] || {};
  E.inv.rows.forEach(r => { const n = W.inv[nx][r.i.id] = W.inv[nx][r.i.id] || {}; n.open = Math.round(r.closing * 100) / 100; if (n.par == null && r.par != null) n.par = r.par; });
  const y = E.B.y, k = E.B.m - 1; W.pl[y] = W.pl[y] || {}; W.pl[y].close = W.pl[y].close || []; if (num(W.pl[y].close[k]) == null) W.pl[y].close[k] = Math.round(E.inv.closeVal * 100) / 100;
  logChange('Inventory', E.mo, 'month closed', '', nx); save(); render(); toast(T('Month closed. Opening quantities for {b} are ready.', {b: nx}));
 },
 poFill: () => { const rows = E.inv.rows.filter(r => r.order && !ui.po.lines.find(l => l.item === r.i.id)); if (!rows.length) { toast(T('Nothing below par.')); return; } rows.forEach(r => ui.po.lines.push({item: r.i.id, qty: r.order, price: r.uc})); render(); },
 waMark: t => { ui.waDone = ui.waDone || {}; ui.waDone[t.dataset.id] = 1; setTimeout(render, 50); },
 waClose: () => { ui.waQ = null; ui.waDone = null; render(); },
 poFromList: t => { const sup = t.dataset.sup; ui.po = {sup, date: QL.today(), deliver: '', note: '', lines: E.inv.rows.filter(r => r.order && r.i.sup === sup).map(r => ({item: r.i.id, qty: r.order, price: r.uc}))}; location.hash = 'app-purchasing'; },
 poClear: () => { ui.po = null; render(); },
 poSave: () => { const os = savePO(); if (os) { ui.po = null; render(); toast(os.length > 1 ? T('{n} orders saved, one per supplier: {list}.', {n: os.length, list: os.map(o => o.no).join(', ')}) : T('Order {no} saved.', {no: os[0].no})); } },
 poSend: t => {
  const via = t.dataset.via, d = ui.po;
  if (d && d.lines.length) { const G = poGroups(d), low = Object.keys(G).filter(sn => { const s = supOf(sn), tot = G[sn].reduce((x, y) => x + N(y.l.qty) * N(y.l.price), 0); return s && N(s.minOrder) > 0 && tot < N(s.minOrder); }); if (low.length && !confirm(T('Below the minimum order for: {list}. Send anyway?', {list: low.join(', ')}))) return; }
  const os = savePO(); if (!os) return;
  const miss = os.filter(o => !(via === 'email' ? mailLink(o) : waLink(o)));
  os.filter(o => !miss.includes(o)).forEach(o => { o.status = o.status === 'Draft' ? 'Sent' : o.status; o.via = via; o.sentAt = new Date().toISOString(); });
  save(); ui.po = null; ui.waQ = os.map(o => o.id); ui.waVia = via; ui.waDone = {};
  const first = os.find(o => (via === 'email' ? mailLink(o) : waLink(o)));
  if (first) { ui.waDone[first.id] = 1; if (via === 'email') location.href = mailLink(first); else window.open(waLink(first), '_blank', 'noopener'); }
  render(); if (miss.length) toast(T(via === 'email' ? 'Add the email of {list} in SUPPLIERS.' : 'Add the WhatsApp number of {list} in SUPPLIERS.', {list: miss.map(o => o.sup).join(', ')}));
 },

 grnFromOrder: () => { const o = W.orders.find(x => x.id === $('qsRecvSel').value); if (o) startGrn(o); },
 grnDirect: () => { ui.grn = {order: null, sup: '', date: QL.today(), inv: '', lines: []}; render(); },
 grnCancel: () => { ui.grn = null; render(); },
 grnSave: () => {
  const g = ui.grn; if (!g.lines.some(l => N(l.qty) > 0)) { toast(T('Type the received quantities.')); return; }
  const rec = {id: uid(), no: nextNo('grn', 'GRN'), order: g.order, orderNo: g.orderNo || '', date: g.date, sup: g.sup, inv: g.inv, dn: g.dn || '', lines: g.lines.filter(l => N(l.qty) > 0).map(l => ({...l}))};
  W.grn.push(rec);
  rec.lines.forEach(l => { const c = E.ic[l.item], it = W.items.find(x => x.id === l.item); const changed = c && num(l.price) != null && Math.abs(+l.price - c.cur) > 0.00001; W.purchases.push({id: uid(), date: g.date, inv: g.inv || rec.no, item: l.item, qty: N(l.qty), price: changed ? +l.price : '', src: 'grn', ref: rec.id});
   if (changed && it) { if (it.price0 == null) it.price0 = it.price; logChange('Items', it.name, 'Purchase Price (from receiving ' + rec.no + ')', it.price, +l.price); it.prevPrice = c.cur; it.price = +l.price; } });
  if (g.order) { const o = W.orders.find(x => x.id === g.order); if (o) { const got = {}; W.grn.filter(x => x.order === o.id).forEach(x => x.lines.forEach(l => got[l.item] = (got[l.item] || 0) + N(l.qty))); o.status = o.lines.every(l => (got[l.item] || 0) >= N(l.qty)) ? 'Received' : 'Partly received'; } }
  ui.grn = null; save(); render(); toast(T('Received. {n} lines added to Daily purchases.', {n: rec.lines.length}));
 },
 cnCancel: () => { ui.cn = null; render(); },
 cardBack: () => { ui.card = null; render(); },
 cardPrint: () => printArea('qsPrintCard'),
 rbDownload: () => { const r = window.QL_RECIPES && window.QL_RECIPES[+ui.rb.open]; if (!r) return; download(r[2].replace(/[^a-z0-9]+/gi, '-') + '.txt', r[2] + (r[8] ? '\n' + r[8] : '') + '\n' + r[0] + ' · ' + r[1] + ' · Servings: ' + r[3] + '\n\n' + (r[7] ? r[7] + '\n\n' : '') + 'Ingredients\n' + r[4] + '\n\nProcedure\n' + r[5] + '\n\nYield / portion: ' + r[6] + '\n\nQL Hospitality Group'); },
 repPrint: () => printArea('qsReport'),
 rotaPrev: () => { ui.rotaWk = addDays(mondayOf(ui.rotaWk || QL.today()), -7); render(); },
 rotaNext: () => { ui.rotaWk = addDays(mondayOf(ui.rotaWk || QL.today()), 7); render(); },
 rotaCopy: () => { const wk = mondayOf(ui.rotaWk || QL.today()); let n = 0; for (let i = 0; i < 7; i++) { const src = W.rota[addDays(wk, i - 7)]; if (src) { W.rota[addDays(wk, i)] = {...(W.rota[addDays(wk, i)] || {}), ...src}; n++; } } if (!n) { toast(T('Last week has no shifts to copy.')); return; } save(); render(); toast(T('Last week copied.')); },
 repCsv: () => { const f = repFile(); download(f.name, f.text, 'text/csv'); },
 repShare: async () => { const f = repFile(), file = new File([f.text], f.name, {type: 'text/csv'}), title = f.title; try { if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({title, text: title, files: [file]}); return; } if (navigator.share) { await navigator.share({title, text: f.summary}); return; } } catch (e) { if (e.name === 'AbortError') return; } download(f.name, f.text, 'text/csv'); toast(T('The report was downloaded. Attach it to WhatsApp or email.')); },
 cardDownload: () => { const d = cardData(ui.card); download(d.r.name.replace(/[^\w\- ]+/g, '').trim() + '.html', cardDoc(d), 'text/html'); },
 cardShare: async () => {
  const d = cardData(ui.card), port = ui.cardPort || d.serv, text = `${d.r.name}\n\n${T('Ingredients')}:\n${(d.r.lines || []).map(l => `- ${E.refName(l.r)}: ${q2(N(l.q) * port / d.serv)} g`).join('\n')}\n\n${T('Procedure')}:\n${String(d.r.steps || '').trim()}`;
  const file = new File([cardDoc(d)], d.r.name.replace(/[^\w\- ]+/g, '').trim() + '.html', {type: 'text/html'});
  try { if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({title: d.r.name, text: d.r.name, files: [file]}); return; } if (navigator.share) { await navigator.share({title: d.r.name, text}); return; } } catch (e) { if (e.name === 'AbortError') return; }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
 },
 prepCopy: () => { const day = ui.prepDay || QL.today(), prev = Object.keys(W.prep).filter(d => d < day && W.prep[d].length).sort().pop(); if (!prev) { toast(T('No earlier prep list to copy.')); return; } W.prep[day] = (W.prep[day] || []).concat(W.prep[prev].map(x => ({...x, id: uid(), onhand: '', done: false}))); save(); render(); },
 posImport: () => { const pv = posPreview(); if (!pv.ok.length) { toast(T('Nothing to import.')); return; } const batch = uid(); pv.ok.forEach(r => W.sales.push({id: uid(), date: r.date, time: r.time || '', dish: r.dish, qty: r.qty, src: 'pos', batch})); W.settings.posMap = ui.posImp.map; ui.posImp = null; save(); render(); toast(T('{n} sales rows imported.', {n: pv.ok.length})); },
 posCancel: () => { ui.posImp = null; render(); },
 openDemo: t => { const to = 'app-' + (typeof t === 'string' && t ? t : 'overview'), was = QL.current(); if (!(was && was.demo)) { QL.setSession({rid: 'demo', uid: 'owner'}); QL.LS.del('qls-ws-demo'); ctx = null; } if (location.hash === '#' + to) route(to); else location.hash = to; },
 demoReset: () => { W = QL.demoWS(); save(); ui = {mdOpen: ui.mdOpen}; render(); toast(T('The demo is back to its sample data.')); },
 prodPick: t => { ui.prod = {sub: t.dataset.sub, n: +t.dataset.n || 1}; render(); },
 prodLog: () => { const s = E.subBy[(ui.prod || {}).sub]; if (!s) return; const n = Math.max(0.25, +ui.prod.n || 1), d = QL.today(); W.batches = W.batches || []; const no = nextNo('lot', 'LOT'); W.batches.push({id: uid(), no, date: d, sub: s.id, n, by: ctx.u.name, useBy: addDays(d, 3), note: ''}); logChange('Production', s.name, 'batch logged', '', no); save(); render(); toast(T('Batch {no} logged.', {no})); },
 prodToPrep: () => { const s = E.subBy[(ui.prod || {}).sub]; if (!s) return; const n = Math.max(0.25, +ui.prod.n || 1), d = QL.today(), c = E.subCalc(s); (W.prep[d] = W.prep[d] || []).push({id: uid(), what: s.name, unit: 'kg', par: Math.round(c.out * n / 10) / 100, onhand: 0, station: 'Production', who: '', done: false}); save(); render(); toast(T('Added to today\'s prep list.')); },
 traceOpen: t => { ui.trQ = t.dataset.q || ''; if (!S[cur] || !(cur === 'trace' || (S[cur].hub && hubTab(S[cur]) === 'trace'))) { location.hash = 'app-pf-traceability.trace'; return; } render(); },
};
function savePO() {
 const d = ui.po; if (!d.lines.length) { toast(T('Add items to the order.')); return null; }
 const G = poGroups(d), sups = Object.keys(G);
 if (sups.some(sn => sn === T('(no supplier)'))) { toast(T('Set the supplier of every item in ITEMS first.')); return null; }
 const out = [];
 sups.forEach((sn, k) => {
  ensureSupplier(sn);
  let o = k === 0 && d.id ? W.orders.find(x => x.id === d.id) : null;
  if (!o) { o = {id: uid(), no: nextNo('po', 'PO'), status: 'Draft'}; W.orders.push(o); }
  Object.assign(o, {sup: sn, date: d.date || QL.today(), deliver: d.deliverSet && d.deliver ? d.deliver : nextDelivery(sn, d.date || QL.today()), note: d.note, lines: G[sn].map(x => ({...x.l}))});
  out.push(o);
 });
 save(); return out;
}
function startGrn(o) {
 const got = {}; W.grn.filter(x => x.order === o.id).forEach(x => x.lines.forEach(l => got[l.item] = (got[l.item] || 0) + N(l.qty)));
 ui.grn = {order: o.id, orderNo: o.no, sup: o.sup, date: QL.today(), inv: '', lines: o.lines.map(l => ({item: l.item, ordered: N(l.qty), qty: Math.max(0, N(l.qty) - (got[l.item] || 0)), price: N(l.price)}))};
 if (location.hash !== '#app-receiving') location.hash = 'app-receiving'; else render();
}
async function cnSave(f, data) {
 const g = W.grn.find(x => x.id === ui.cn.grn); if (!g) return;
 const line = g.lines.find(l => l.item === data.item); const qty = num(data.qty);
 if (!line || !(qty > 0)) { toast(T('Type the quantity.')); return; }
 if (qty > N(line.qty)) { toast(T('More than was received.')); return; }
 let file = null; const fl = f.querySelector('input[type=file]').files[0];
 if (fl) { if (fl.size > 4e6) { toast(T('The file is too big (4 MB at most).')); return; } file = {name: fl.name, data: fl.type.startsWith('image/') ? await resizeImage(fl, 1400, 0.7) : await fileToData(fl)}; }
 const no = nextNo('cn', 'CN'), price = N(line.price), value = Math.round(qty * price * 100) / 100;
 W.credits.push({id: uid(), no, grn: g.id, date: QL.today(), sup: g.sup, item: data.item, qty, price, value, reason: data.reason, note: data.note, file});
 W.purchases.push({id: uid(), date: QL.today(), inv: no, item: data.item, qty: -qty, price: price, src: 'cn', ref: g.id});
 ui.cn = null; save(); render(); toast(T('Credit note {no} saved: {v} deducted.', {no, v: m2(value) + ' ' + C()}));
}
async function userAdd(data) {
 if (ctx.demo) return;
 if (data.pass.length < 8) { toast(T('The password needs at least 8 characters.')); return; }
 if (QL.findUser(data.email)) { toast(T('This email already has an account.')); return; }
 const h = await QL.hash(data.pass);
 let full = false;
 QL.updateRestaurant(ctx.r.id, r => { if ((r.users || []).length >= QL.MAX_USERS) { full = true; return; } (r.users = r.users || []).push({id: uid(), name: data.name, email: data.email, role: data.role, dept: QL.can(data.role, 'alldept') ? '' : (data.dept || ''), pass: h}); });
 if (full) { toast(T('All 5 user places are taken.')); return; }
 refreshCtx(); render(); toast(T('User added. They can log in with this email and password.'));
}
async function posLoad(f) {
 let rows;
 try {
  if (/\.xlsx?$/i.test(f.name)) {
   const X = await import('https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs');
   const wb = X.read(await f.arrayBuffer(), {cellDates: false});
   rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1, raw: true, defval: ''});
  } else rows = parseCSV(await f.text());
 } catch (e) { toast(T('Could not read this file. Save it as CSV and try again.')); return; }
 rows = rows.filter(r => r && r.some(c => String(c).trim()));
 if (rows.length < 2) { toast(T('The file has no rows.')); return; }
 const head = rows[0].map(h => String(h).trim()), low = head.map(h => h.toLowerCase());
 const find = keys => low.findIndex(h => keys.some(k => h.includes(k)));
 const saved = W.settings.posMap || {};
 const map = {date: saved.date != null && saved.date < head.length ? saved.date : find(['date', 'day', 'تاريخ']), item: saved.item != null && saved.item < head.length ? saved.item : Math.max(0, find(['item', 'dish', 'product', 'name', 'menu', 'صنف'])), qty: saved.qty != null && saved.qty < head.length ? saved.qty : Math.max(0, find(['qty', 'quantity', 'count', 'sold', 'كمية'])), time: saved.time != null && saved.time < head.length ? saved.time : find(['time', 'hour', 'وقت', 'ساعة'])};
 ui.posImp = {name: f.name, head, rows: rows.slice(1), map, date: QL.today()};
 render();
}
function cardDoc(d) {
 const port = ui.cardPort || d.serv;
 return `<!DOCTYPE html><html lang="${window.QLI18N ? QLI18N.lang() : 'en'}" dir="${window.QLI18N && QLI18N.lang() === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.r.name)}</title><style>body{font:16px/1.55 system-ui,sans-serif;color:#1d1915;max-width:760px;margin:24px auto;padding:0 18px}header{display:flex;gap:18px;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #14110e;padding-bottom:14px}header img{width:220px;max-width:40%;border-radius:12px;object-fit:cover}small{color:#6b6257;text-transform:uppercase;letter-spacing:.06em}h2{font-family:Georgia,serif;font-weight:400;font-size:32px;margin:4px 0}h3{color:#14110e;margin:22px 0 8px}table{width:100%;border-collapse:collapse}td{border-bottom:1px solid #e6dccb;padding:6px 4px}.n{text-align:end;white-space:nowrap}.alg{background:#fff1f0;padding:8px 12px;border-radius:8px}ol li{margin:6px 0}footer{margin-top:28px;color:#6b6257;font-size:13px}</style></head><body>${cardHtml(d, port, true)}</body></html>`;
}
function repFile() {
 const root = $('qsReport'), title = (root && root.querySelector('h1') ? root.querySelector('h1').textContent : T(S[cur].title)) + ' · ' + E.mo + ' · ' + ctx.r.name;
 const cell = el => { const inp = el.querySelector('input,select'); let v = inp ? (inp.tagName === 'SELECT' ? inp.options[inp.selectedIndex] ? inp.options[inp.selectedIndex].text : '' : inp.value || inp.placeholder || '') : el.textContent; v = String(v).replace(/\s+/g, ' ').trim(); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
 const out = [title.replace(/,/g, ' '), ''], sum = [];
 if (root) { root.querySelectorAll('.qs-kpi').forEach(kk => { const b = kk.querySelector('b'), sp = kk.querySelector('span'); if (b && sp) { const l = sp.textContent.trim() + ': ' + (b.firstChild ? b.firstChild.textContent : b.textContent).trim(); sum.push(l); out.push(cell({textContent: l, querySelector: () => null})); } }); if (sum.length) out.push('');
  root.querySelectorAll('table').forEach(t => { const pn = t.closest('.qs-panel'), h = pn && pn.querySelector('h3'); if (h) out.push(cell({textContent: h.textContent, querySelector: () => null})); t.querySelectorAll('tr').forEach(tr => { const cells = [...tr.children].filter(c => !c.querySelector('.qs-x')); if (cells.length) out.push(cells.map(cell).join(',')); }); out.push(''); }); }
 return {name: (S[cur].title + ' ' + E.mo).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') + '.csv', text: '\ufeff' + out.join('\r\n'), title, summary: title + '\n' + sum.join('\n')};
}
function printArea(id) {
 const el = id && $(id);
 document.body.classList.add('qs-printing');
 if (el) el.classList.add('qs-print-now');
 setTimeout(() => { window.print(); setTimeout(() => { document.body.classList.remove('qs-printing'); if (el) el.classList.remove('qs-print-now'); }, 300); }, 50);
}

/* ---------- public API used by the site ---------- */
function refreshCtx() { ctx = QL.current(); }
/* asks the site's server once per visit whether QL has activated this subscription; without the server nothing changes */
let actChecked = '';
function checkActivation() {
 const rid = ctx && ctx.r && ctx.r.id; if (!rid || actChecked === rid || typeof fetch !== 'function') return; actChecked = rid;
 fetch('/.netlify/functions/ql-status?rid=' + encodeURIComponent(rid)).then(r => r.ok ? r.json() : null).then(j => {
  if (!j || j.status !== 'active') return;
  QL.updateRestaurant(rid, r => { r.status = 'active'; r.activatedAt = j.activatedAt || Date.now(); r.activatedBy = 'ql'; });
  refreshCtx(); if (cur === 'billing') { cur = 'dashboard'; location.hash = 'app-dashboard'; } render();
 }).catch(() => {});
}
function route(h) {
 if (h === 'app-demo') { A.openDemo(); return true; }
 if (/^app-demo-/.test(h)) { A.openDemo(h.slice(9)); return true; }
 if (!/^app(-|$)/.test(h)) return false;
 const prev = ctx && ctx.r.id;
 refreshCtx();
 if (!ctx) { location.hash = 'login'; return true; }
 if (!W || prev !== ctx.r.id) { loadWS(); ui = {mdOpen: QL.LS.get('qls-md') !== false}; }
 let k = h.replace(/^app-?/, '') || 'dashboard';
 const OLD = {'pf-tasks': 'pf-operations', 'pf-analytics': 'dashboard', tasks: 'pf-operations', prep: 'pf-operations', charts: 'dashboard'};
 if (k.includes('.')) { const [a, b] = k.split('.'); k = OLD[a] || a; ui.hub = ui.hub || {}; ui.hub[k] = b; }
 else k = OLD[k] || k;
 cur = S[k] ? k : 'dashboard';
 if (cur !== 'cards' && !/^app-cards/.test(h)) {} 
 if (!$('qsView')) { shell(); bind(); }
 $('v-app').classList.remove('open');
 render();
 return true;
}
window.QLS = {
 route,
 async signup(v) { await QL.signup(v); ctx = null; W = null; location.hash = 'app-billing'; },
 async login(email, pass) { await QL.login(email, pass); ctx = null; W = null; location.hash = 'app-dashboard'; },
 rerender() { if (ctx && $('qsView') && !$('v-app').hidden) { $('qsView').dataset.k = ''; render(); } }
};
document.addEventListener('ql-lang', () => window.QLS.rerender());
})();

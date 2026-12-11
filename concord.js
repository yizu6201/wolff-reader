/* Kant ⇄ Wolff: the concordance (data/concord.js, made by pipe/concord.py) and the connections scholars have made
   (data/scholarship.js, from dev/concord/scholarship.json).
   · A tab: every pair of a Kant page and a Wolff page whose wording is close, with the machine's estimate (in %),
     filters by work, by strength and by word, and the two pages side by side with the shared words marked.
   · Under every Wolff page in the reader: the closest Kant pages.
   The estimate measures how close the wording is (in the original and through the English); it is not a judgment
   that Kant read or used the page. The scholars' connections are as published, each with its source. */
(function () {
  const C = window.WK_CONC, SCH = window.WK_SCHOL || [];
  if (!C) return;
  const KP = C.kant;   /* [vol, page, work abbr, work, year, editor's notes on the page, Kant names Wolff] */
  /* the Kant pages' text comes in its own file, loaded the first time it is needed */
  let KTL = 0; const KW = [];
  const ktx = ki => (window.WK_KTEXT || [])[ki] || ['', ''];
  function needText(cb) {
    if (window.WK_KTEXT) return cb();
    KW.push(cb); if (KTL) return; KTL = 1;
    const s = document.createElement('script'); s.src = 'data/concord-kant.js?v=' + encodeURIComponent(C.built);
    s.onload = () => KW.splice(0).forEach(f => f()); s.onerror = () => { KTL = 0; toast('Could not load the Kant pages'); };
    document.head.appendChild(s);
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const FINDER = window.WK_FINDER_URL || (/^(localhost|127\.)/.test(location.hostname) ? 'http://localhost:8765/' : '../kant-works-reader/');
  const kantURL = (v, pg) => FINDER + '#at=' + v + ':' + pg;
  const RD = (window.WK_READ || {}).r || {};
  const REL = { ADOPT: ['Kant takes it over', 'Kant states, takes over or reformulates a definition, distinction, principle or argument Wolff states here'], SAME: ['same doctrine', 'both state the same doctrine or treat the same question the same way'], CRIT: ['Kant criticizes', 'Kant criticizes, corrects or rejects what Wolff holds here'], EXAMPLE: ['same example', 'both use the same example or illustration'], TERM: ['shared terms only', 'only the same terms or topic, no specific doctrinal link'], EDITOR: ['the AA editor’s link', 'the link is only in the Academy editor’s note on the Kant page'], NONE: ['no connection', 'Claude found no real connection'] };
  const PAIRS = C.pairs.map((r, i) => { const kp = KP[r[0]], rd = RD[kp[0] + ':' + kp[1] + '|' + r[1] + ':' + r[2]] || null;
    return { i, kp, ki: r[0], v: r[1], k: r[2], pct: r[3], en: r[4], or: r[5], rare: r[6], runs: r[7] || [], sl: Array.isArray(r[8]) ? r[8] : [], sch: !!r[8], rd, score: rd ? rd[1] : r[3] }; });
  /* "Dyck (2014)" from a citation */
  const short = s => { s = String(s || ''); const a = (s.match(/^\s*([A-ZÀ-Ý][\w'’\-]+)/) || [])[1] || 'scholarship', y = (s.match(/\b(1[89]\d\d|20\d\d)\b/) || [])[1] || ''; return a + (y ? ' (' + y + ')' : '') + (/\bet al\.|\band\b|&/.test(s.slice(0, 60)) ? '' : ''); };
  const cites = x => x.sl.map(j => SCH[j]).filter(Boolean);
  const byW = new Map();
  for (const x of PAIRS) { const key = x.v + ':' + x.k; if (!byW.has(key)) byW.set(key, []); byW.get(key).push(x); }
  /* the reader's page for (volume, row): rows go into P in order, so the volume's first page + row */
  const first = new Map();
  function wpage(v, k) {
    if (!first.has(v) || !P[first.get(v)] || P[first.get(v)].v !== v) { const i = P.findIndex(p => p.v === v); if (i < 0) return null; first.set(v, i); }
    const p = P[first.get(v) + k]; return p && p.v === v ? p : null;
  }
  const wname = v => { const o = PREDV.get(v) || {}; return String(o.short || o.title || v).replace(/^Wolff,\s*/, ''); };
  const wabbr = v => (PREDV.get(v) || {}).abbr || v;
  const wyear = v => (PREDV.get(v) || {}).year || '';
  const kref = kp => 'AA ' + kp[0] + ':' + kp[1];
  const band = p => p >= 70 ? 'hi' : p >= 40 ? 'mid' : 'lo';

  const F = { kw: '', ww: '', min: 30, sch: false, q: '', n: 80, sort: 'pct', open: null, en: false, read: !!Object.keys(RD).length, hideNone: true };

  const css = document.createElement('style');
  css.textContent = `
  #v-kant{padding:14px 18px;max-width:1180px}
  #v-kant .wkbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
  #v-kant select,#v-kant input[type=search]{font:inherit;padding:4px 6px;max-width:260px}
  .wkrow{display:grid;grid-template-columns:64px 1fr 1fr;gap:12px;padding:9px 6px;border-top:1px solid var(--line,#ddd);cursor:pointer}
  .wkrow:hover{background:var(--hov,rgba(0,0,0,.035))}
  .wkrow.on{background:var(--hov,rgba(0,0,0,.05))}
  .wkpct{font-weight:600;font-variant-numeric:tabular-nums;text-align:right}
  .wkpct .bar{height:4px;border-radius:2px;background:var(--acc,#7a4);margin-top:4px}
  .wkpct.lo{opacity:.65}
  .wkref{font-weight:600}
  .wksnip{font-size:13px;opacity:.85;margin-top:2px;max-height:3.2em;overflow:hidden}
  .wkchip{display:inline-block;font-size:11.5px;padding:1px 6px;border-radius:9px;border:1px solid var(--line,#ccc);margin:2px 3px 0 0}
  .wkchip.sch{border-color:#b58a00;color:#8a6a00}
  .wkchip.rd{border-color:#3b6fb6;color:#2d5a99}
  .wkcmp mark.cl{background:rgba(80,140,230,.22);border-bottom:2px solid #3b6fb6}
  .wkread{grid-column:1/-1;padding:8px 10px;border-left:3px solid #3b6fb6;background:rgba(60,110,190,.06);font-size:13.5px}
  .wkcmp{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:8px 0 14px;padding:12px;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--bg2,rgba(0,0,0,.015))}
  .wkcmp h4{margin:0 0 4px}
  .wkcmp .tx{white-space:pre-wrap;font-family:var(--serif,Georgia,serif);font-size:14.5px;line-height:1.5;max-height:460px;overflow:auto}
  .wkcmp mark{background:rgba(255,200,0,.35)}
  .wkcmp mark.r{background:rgba(255,140,0,.5)}
  .wkhead{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}
  .wknote{font-size:12.5px;opacity:.75;max-width:880px}
  .wkbox{margin-top:16px;padding:10px 12px;border:1px solid var(--line,#ccc);border-radius:8px}
  .wkbox h4{margin:0 0 6px}
  .wkbox .it{padding:4px 0;border-top:1px dashed var(--line,#ddd);cursor:pointer}
  .wkbox .it:first-of-type{border-top:0}
  .wksch{padding:8px 4px;border-top:1px solid var(--line,#ddd)}
  .wksch .src{font-size:12.5px;opacity:.8}
  .wkstat{display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 2px}
  .wkstat b{font-size:20px;display:block}
  @media (max-width:800px){.wkrow{grid-template-columns:48px 1fr}.wkrow>div:last-child{grid-column:2}.wkcmp{grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  /* the tab */
  const nav = document.getElementById('tabs');
  if (nav && !nav.querySelector('[data-tab=kant]')) {
    const b = document.createElement('button'); b.dataset.tab = 'kant'; b.textContent = 'Kant ⇄ Wolff';
    b.title = 'The Wolff–Kant concordance: Kant pages whose wording is close to Wolff’s, and the connections scholars have made';
    nav.insertBefore(b, nav.querySelector('[data-tab=works]'));
    const vw = document.createElement('div'); vw.className = 'view'; vw.id = 'v-kant'; document.getElementById('mid').appendChild(vw);
  }
  const _show = window.showTab;
  window.showTab = function (t) { _show(t); if (t === 'kant') draw(); };

  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯͤ]/g, '').replace(/ſ/g, 's').replace(/th/g, 't').replace(/y/g, 'i').replace(/ck/g, 'k').replace(/c/g, 'k').replace(/(.)\1+/g, '$1');
  function snip(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; }

  function filtered() {
    let L = PAIRS.filter(x => x.score >= F.min || x.sch);
    if (F.read) L = L.filter(x => x.rd || x.sch);
    if (F.hideNone) L = L.filter(x => !x.rd || x.rd[0] !== 'NONE' || x.sch);
    if (F.sch) L = L.filter(x => x.sch);
    if (F.kw) L = L.filter(x => x.kp[2] === F.kw);
    if (F.ww) L = L.filter(x => String(x.v) === F.ww);
    if (F.q) {
      const q = fold(F.q);
      L = L.filter(x => { const p = wpage(x.v, x.k); return fold(ktx(x.ki)[0]).includes(q) || fold(ktx(x.ki)[1]).includes(q) || (p && (fold(p.t).includes(q) || fold(p.e).includes(q))); });
    }
    if (F.sort === 'kant') L.sort((a, b) => a.kp[0] - b.kp[0] || a.kp[1] - b.kp[1] || b.pct - a.pct);
    else if (F.sort === 'wolff') L.sort((a, b) => wyear(a.v) - wyear(b.v) || a.v - b.v || a.k - b.k);
    else if (F.sort === 'rare') L.sort((a, b) => b.rare - a.rare || b.pct - a.pct);
    else L.sort((a, b) => b.sch - a.sch || b.score - a.score || b.pct - a.pct);
    return L;
  }

  function opts(list, cur) { return list.map(([v, t]) => '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(t) + '</option>').join(''); }

  function draw() {
    const el = document.getElementById('v-kant'); if (!el) return;
    if (!window.KPRED || !KPRED.ready) { el.innerHTML = '<p class="muted">Loading Wolff’s works…</p>'; (KPRED.wait || []).push(draw); return; }
    if (!window.WK_KTEXT) { el.innerHTML = '<p class="muted">Loading Kant’s pages…</p>'; needText(draw); return; }
    const L = filtered();
    const kworks = [...new Map(KP.map(k => [k[2], k[3] + ' (' + k[4] + ')'])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
    const wworks = [...new Set(PAIRS.map(x => x.v))].sort((a, b) => wyear(a) - wyear(b)).map(v => [v, wname(v) + ' (' + wyear(v) + ')']);
    const nHi = PAIRS.filter(x => x.pct >= 70).length, nSch = SCH.length;
    let h = '<div class="wkhead"><h2 style="margin:0">Kant ⇄ Wolff: a concordance</h2><span class="small muted">built ' + esc(C.built) + '</span></div>' +
      '<p class="wknote">Every page of Kant’s own writing in the Academy edition (works, notes, drafts, lecture transcripts; not the letters, not the editors’ text) was compared with every page of Wolff in this reader: through the English, and in the original words with the old spelling folded. ' +
      'Each pair gets a machine score, in %, for how close the wording is. Wording alone does not find what scholars find: the ' + C.npos + ' connections from the scholarship placed on these pages are on average no closer in wording than the machine’s other candidates, because they are links of doctrine, not of phrasing.' + (Object.keys(RD).length ? ' The strongest ' + Object.keys(RD).length + ' pairs were then <b>read by Claude</b>, which says what the connection is (Kant takes over a definition, criticizes it, the same doctrine, the same example, shared terms only, none) and gives its own likelihood: that is a judgment, labelled as Claude’s, to be checked against the texts.' : '') + ' Read both pages.</p>' +
      '<div class="wkstat"><div><b>' + PAIRS.length.toLocaleString() + '</b><span class="small muted">pairs</span></div><div><b>' + KP.length.toLocaleString() + '</b><span class="small muted">Kant pages</span></div><div><b>' + nHi.toLocaleString() + '</b><span class="small muted">at 70% or more</span></div><div><b>' + nSch + '</b><span class="small muted">connections from the scholarship</span></div></div>' +
      '<div class="wkbar">' +
      '<input type="search" id="wkq" placeholder="A word in either page (German, Latin or English)" value="' + esc(F.q) + '" style="width:300px">' +
      '<select id="wkkw"><option value="">All of Kant</option>' + opts(kworks, F.kw) + '</select>' +
      '<select id="wkww"><option value="">All of Wolff</option>' + opts(wworks, F.ww) + '</select>' +
      '<label class="small">at least <select id="wkmin">' + opts([[10, '10%'], [30, '30%'], [50, '50%'], [70, '70%'], [90, '90%']], F.min) + '</select></label>' +
      '<select id="wksort">' + opts([['pct', 'Most likely first'], ['rare', 'Most shared rare phrases'], ['kant', 'In Kant’s order (AA)'], ['wolff', 'In Wolff’s order']], F.sort) + '</select>' +
      (Object.keys(RD).length ? '<label class="small" title="Only the pairs Claude has read and judged"><input type="checkbox" id="wkread"' + (F.read ? ' checked' : '') + '> read by Claude</label><label class="small"><input type="checkbox" id="wknone"' + (F.hideNone ? ' checked' : '') + '> hide “no connection”</label>' : '') +
      '<label class="small"><input type="checkbox" id="wksch"' + (F.sch ? ' checked' : '') + '> only those scholars made</label>' +
      '<label class="small"><input type="checkbox" id="wken"' + (F.en ? ' checked' : '') + '> show the English</label>' +
      '<button class="btn sm" id="wkcsv" title="Download the pairs shown as a spreadsheet (CSV)">CSV</button>' +
      '</div><div class="small muted">' + L.length.toLocaleString() + ' pairs shown' + (L.length > F.n ? ' (the first ' + F.n + ')' : '') + '</div><div id="wklist">';
    for (const x of L.slice(0, F.n)) h += row(x);
    h += '</div>' + (L.length > F.n ? '<p><button class="btn sm" id="wkmore">Show 100 more</button></p>' : '');
    if (SCH.length) h += schol();
    h += names();
    el.innerHTML = h;
  }

  function row(x) {
    const p = wpage(x.v, x.k), kp = x.kp;
    let h = '<div class="wkrow' + (F.open === x.i ? ' on' : '') + '" data-wk="' + x.i + '">' +
      '<div class="wkpct ' + band(x.score) + '" title="' + (x.rd ? 'Claude’s likelihood ' + x.rd[1] + '% · machine estimate ' + Math.round(x.pct) + '%' : 'machine estimate') + ' · English closeness ' + x.en + ' · wording closeness ' + x.or + ' · ' + x.rare + ' shared rare phrase(s)">' + Math.round(x.score) + '%<div class="bar" style="width:' + Math.max(4, x.score * 0.6) + 'px"></div><div class="small muted" style="font-weight:400">' + (x.rd ? 'Claude' : 'machine') + '</div></div>' +
      '<div><div class="wkref">Kant, ' + esc(kref(kp)) + ' <span class="muted small">' + esc(kp[3]) + ', ' + kp[4] + '</span></div><div class="wksnip">' + esc(snip(F.en && ktx(x.ki)[1] ? ktx(x.ki)[1] : ktx(x.ki)[0], 220)) + '</div></div>' +
      '<div><div class="wkref">Wolff, ' + esc(wabbr(x.v)) + ' ' + esc(p ? (typeof labShort === 'function' ? labShort(p) : p.lab) : '') + ' <span class="muted small">' + esc(wname(x.v)) + ', ' + wyear(x.v) + '</span></div><div class="wksnip">' + esc(snip(p ? (F.en && p.e ? p.e : p.t) : '', 220)) + '</div>' +
      (x.rd ? '<span class="wkchip rd" title="' + esc(REL[x.rd[0]][1]) + '">' + esc(REL[x.rd[0]][0]) + (x.rd[2] ? ': ' + esc(x.rd[2]) : '') + '</span>' : '') + cites(x).map(c => '<span class="wkchip sch" title="' + esc(c.source) + '">' + esc(short(c.source)) + '</span>').join('') + (x.sch && !cites(x).length ? '<span class="wkchip sch">connected by scholars</span>' : '') + (kp[5] ? '<span class="wkchip" title="This AA page also has the editor’s notes (Adickes and others), which often quote Wolff: the shared words may be in the note, not in Kant’s text">AA editor’s note on the page</span>' : '') + x.runs.slice(0, 4).map(r => '<span class="wkchip" title="a rare run of words both pages share (spelling folded)">' + esc(r) + '</span>').join('') + '</div></div>';
    if (F.open === x.i) h += compare(x);
    return h;
  }

  /* mark in a text the words of the shared runs and the rarer words both pages have */
  function marks(t, words, runs) {
    const R = new Set(runs.flatMap(r => r.split(' ')));
    return esc(t).replace(/[A-Za-zÀ-ɏſͤ]{3,}/g, w => { const f = fold(w).replace(/[^a-z]/g, ''); return R.has(f) ? '<mark class="r">' + w + '</mark>' : words.has(f) ? '<mark>' + w + '</mark>' : w; });
  }
  const STOP = new Set('und der die das des den dem ein eine einer eines einem einen nikt sik ist sind wird werden war auk als wie wen wir ihr sie man mit von zum zur auf aus bei durk fur nak uber unter vor zu in im so da das dase dass nok nur oder aber dok den weil also kan konen mus sol wil hat haben sein seine diese dieser dieses jene welke welker welkes ale ales gans ser mer wol eben son ja nun hier daher folglik ob et est ad non quod qui quae sed ut kum per ex si aut vel sunt ese enim autem ak atque nek etiam quam hok haek eius sive seu ab id ita vero tamen igitur ergo eo ea iam quia dum nisi pro sub inter the and that this with which from are for not but its has have been was were they their what when there also only than then can may must such into more one other all any some our these those itself'.split(' '));
  function wordset(t) { const S = new Set(); for (const w of String(t || '').match(/[A-Za-zÀ-ɏſͤ]{4,}/g) || []) { const f = fold(w).replace(/[^a-z]/g, ''); if (!STOP.has(f)) S.add(f); } return S; }

  /* underline Claude's passage: from its first words to its last words, found in the marked-up text (tags skipped) */
  function span(h, ab) {
    if (!ab || !ab[0]) return h;
    const plain = [], map = []; let inTag = false;
    for (let i = 0; i < h.length; i++) { const c = h[i]; if (c === '<') inTag = true; if (!inTag && c !== '&') { plain.push(c); map.push(i); } if (c === '>') inTag = false; }
    const P = plain.join(''), norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0364]/g, '').replace(/ſ/g, 's').replace(/[^a-z]/g, '');
    const NP = [], NM = []; for (let i = 0; i < P.length; i++) { const f = norm(P[i]); for (const ch of f) { NP.push(ch); NM.push(i); } }
    const np = NP.join(''), na = norm(ab[0]).slice(0, 24), nb = norm(ab[1] || '').slice(-24);
    let s0 = na.length >= 8 ? np.indexOf(na) : -1; if (s0 < 0 && na.length >= 12) s0 = np.indexOf(na.slice(0, 12)); if (s0 < 0) return h;
    let e0 = nb.length >= 8 ? np.indexOf(nb, s0) : -1; if (e0 < 0 && nb.length >= 12) e0 = np.indexOf(nb.slice(-12), s0); const e = e0 < 0 ? Math.min(NM.length - 1, s0 + 300) : e0 + (nb.length >= 8 && np.indexOf(nb, s0) >= 0 ? nb.length : 12) - 1;
    const a = map[NM[s0]], b = map[NM[Math.min(e, NM.length - 1)]] + 1;
    return h.slice(0, a) + '<span class="cl" style="background:rgba(80,140,230,.16);border-bottom:2px solid #3b6fb6">' + h.slice(a, b).replace(/<(\/?)mark/g, '<$1mark') + '</span>' + h.slice(b);
  }
  function compare(x) {
    const p = wpage(x.v, x.k), kp = x.kp;
    const kt = F.en && ktx(x.ki)[1] ? ktx(x.ki)[1] : ktx(x.ki)[0], wt = p ? (F.en && p.e ? p.e : p.t) : '';
    const a = wordset(kt), b = wordset(wt), both = new Set([...a].filter(w => b.has(w)));
    const rdBox = (x.rd ? '<div class="wkread"><b>Claude’s reading: ' + esc(REL[x.rd[0]][0]) + ', ' + x.rd[1] + '%</b>' + (x.rd[2] ? ' · ' + esc(x.rd[2]) : '') + '<div>' + esc(x.rd[7]) + '</div><div class="small muted">A judgment by Claude (Sonnet) after reading both pages, not a finding of the scholarship: the passages it means are underlined in blue. Check it against the texts.</div></div>' : '') +
      (cites(x).length ? '<div class="wkread" style="border-color:#b58a00;background:rgba(181,138,0,.06)"><b>Connected in the scholarship</b>' + cites(x).map(c => '<div>' + esc(c.source) + (c.url ? ' · <a href="' + esc(c.url) + '" target="_blank" rel="noopener">link</a>' : '') + (c.quote ? '<div class="small">“' + esc(c.quote) + '”</div>' : '') + '</div>').join('') + '</div>' : '');
    return '<div class="wkcmp">' + rdBox +
      '<div><h4>Kant, ' + esc(kref(kp)) + '</h4><div class="small muted">' + esc(kp[3]) + ' (' + kp[4] + ') · <a href="' + esc(kantURL(kp[0], kp[1])) + '" target="_blank" rel="noopener">open in the Kant Works Reader (J) ↗</a></div><div class="tx">' + span(marks(kt, both, x.runs), x.rd && !F.en ? [x.rd[3], x.rd[4]] : null) + '</div></div>' +
      '<div><h4>Wolff, ' + esc(wabbr(x.v)) + ' ' + esc(p ? (typeof labShort === 'function' ? labShort(p) : p.lab) : '') + '</h4><div class="small muted">' + esc(wname(x.v)) + ' (' + wyear(x.v) + ') · <span class="lnk" data-wkopen="' + x.i + '" style="cursor:pointer;color:var(--acc)">open in the reader</span></div><div class="tx">' + span(marks(wt, both, x.runs), x.rd && !F.en ? [x.rd[5], x.rd[6]] : null) + '</div></div>' +
      '<div class="small muted" style="grid-column:1/-1">Marked: the words both pages use (orange: a rare run of words both share). Estimate ' + Math.round(x.pct) + '% · closeness of the English ' + x.en + ' · of the original wording ' + x.or + ' · ' + x.rare + ' rare shared run(s). ' + (F.en ? 'English: machine translation, check against the original.' : '') + '</div></div>';
  }

  function schol() {
    let h = '<div class="wkbox"><h4>Connections scholars have made (' + SCH.length + ')</h4><div class="small muted">As published, with the source; “Kant cites Wolff” marks places where Kant himself names Wolff.</div>';
    for (const s of SCH) {
      h += '<div class="wksch"><b>' + esc(s.topic || '') + '</b> <span class="wkchip' + (s.kind === 'kant-cites-wolff' ? ' sch' : '') + '">' + (s.kind === 'kant-cites-wolff' ? 'Kant cites Wolff' : 'scholarship') + '</span>' +
        '<div>Kant: ' + (s.kv ? '<a href="' + esc(kantURL(s.kv, s.kpg)) + '" target="_blank" rel="noopener">' + esc(s.kant) + '</a>' : esc(s.kant)) + ' · Wolff: ' + (s.wv != null ? '<span class="lnk" data-wkw="' + s.wv + ':' + s.wk + '" style="cursor:pointer;color:var(--acc)">' + esc(s.wolff) + '</span>' : esc(s.wolff)) + '</div>' +
        (s.quote ? '<div class="small">“' + esc(s.quote) + '”</div>' : '') + '<div class="src">' + esc(s.source || '') + (s.url ? ' · <a href="' + esc(s.url) + '" target="_blank" rel="noopener">link</a>' : '') + '</div></div>';
    }
    return h + '</div>';
  }

  function names() {
    const L = KP.map((k, i) => [k, i]).filter(([k]) => k[6]);
    if (!L.length) return '';
    return '<div class="wkbox"><h4>Where Kant names Wolff (' + L.length + ' pages)</h4><div class="small muted">Every Kant page above with “Wolf”, “Wolff”, “Wolffianer”, “wolffisch” … in it (spelling as printed; an editor’s note on the page can also have it).</div><div style="columns:3 220px;margin-top:6px">' +
      L.map(([k, i]) => '<div class="small"><a href="' + esc(kantURL(k[0], k[1])) + '" target="_blank" rel="noopener">' + esc(kref(k)) + '</a> <span class="muted">' + esc(k[2]) + ', ' + k[4] + '</span></div>').join('') + '</div></div>';
  }

  function csv() {
    const L = filtered(), q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
    const lines = [['estimate %', 'Kant AA', 'Kant work', 'Kant year', 'Wolff work', 'Wolff place', 'Wolff year', 'shared rare phrases', 'Claude: relation', 'Claude: likelihood %', 'Claude: why', 'scholarship'].map(q).join(',')];
    for (const x of L) { const p = wpage(x.v, x.k); lines.push([Math.round(x.pct), kref(x.kp), x.kp[3], x.kp[4], wname(x.v), p ? p.lab : '', wyear(x.v), x.runs.join('; '), x.rd ? REL[x.rd[0]][0] : '', x.rd ? x.rd[1] : '', x.rd ? x.rd[7] : '', cites(x).map(c => c.source).join(' || ')].map(q).join(',')); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'kant-wolff-concordance.csv'; a.click();
  }

  document.addEventListener('click', e => {
    const t = e.target;
    if (!t.closest) return;
    if (t.closest('#v-kant')) {
      if (t.id === 'wkmore') { F.n += 100; draw(); return; }
      if (t.id === 'wkcsv') { csv(); return; }
      const o = t.closest('[data-wkopen]'); if (o) { const x = PAIRS[+o.dataset.wkopen], p = wpage(x.v, x.k); if (p) openPage(p); return; }
      const w = t.closest('[data-wkw]'); if (w) { const [v, k] = w.dataset.wkw.split(':').map(Number), p = wpage(v, k); if (p) openPage(p); return; }
      if (t.closest('a, .wkcmp')) return;
      const r = t.closest('[data-wk]'); if (r) { F.open = F.open === +r.dataset.wk ? null : +r.dataset.wk; draw(); const n = document.querySelector('[data-wk="' + r.dataset.wk + '"]'); n && n.scrollIntoView({ block: 'nearest' }); }
    }
    const kb = t.closest('[data-wkr]');
    if (kb) { const x = PAIRS[+kb.dataset.wkr]; showTab('kant'); F.open = x.i; F.q = ''; F.kw = ''; F.ww = String(x.v); F.min = 10; F.sch = false; draw(); const n = document.querySelector('[data-wk="' + x.i + '"]'); n && n.scrollIntoView({ block: 'center' }); }
  });
  document.addEventListener('change', e => {
    const id = e.target.id; if (!/^wk/.test(id)) return;
    if (id === 'wkkw') F.kw = e.target.value; if (id === 'wkww') F.ww = e.target.value; if (id === 'wkmin') F.min = +e.target.value;
    if (id === 'wksort') F.sort = e.target.value; if (id === 'wksch') F.sch = e.target.checked; if (id === 'wkread') F.read = e.target.checked; if (id === 'wknone') F.hideNone = e.target.checked; if (id === 'wken') F.en = e.target.checked;
    F.n = 80; F.open = null; draw();
  });
  let qt; document.addEventListener('input', e => { if (e.target.id !== 'wkq') return; clearTimeout(qt); qt = setTimeout(() => { F.q = e.target.value.trim(); F.n = 80; F.open = null; draw(); const i = document.getElementById('wkq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); });

  /* under every Wolff page: the closest Kant pages */
  const _open = window.openPage;
  window.openPage = function (p, hl) {
    _open(p, hl);
    try {
      if (!p || !isPred(p)) return;
      const k = P.indexOf(p) - P.findIndex(q => q.v === p.v), L = (byW.get(p.v + ':' + k) || []).filter(x => !x.rd || x.rd[0] !== 'NONE').sort((a, b) => b.score - a.score).slice(0, 5);
      const R = document.getElementById('reader'); if (!R || !L.length) return;
      if (!window.WK_KTEXT) { needText(() => { if (S.at && S.at.v === p.v && S.at.pdf === p.pdf) window.openPage(p, hl); }); return; }
      const box = document.createElement('div'); box.className = 'wkbox';
      box.innerHTML = '<h4>In Kant: the closest pages</h4><div class="small muted">From the concordance (closeness of wording, not influence). Click one to see both pages side by side.</div>' +
        L.map(x => '<div class="it" data-wkr="' + x.i + '"><b>' + Math.round(x.score) + '%</b>' + (x.rd ? ' <span class="wkchip rd">' + esc(REL[x.rd[0]][0]) + '</span>' : '') + ' · Kant, ' + esc(kref(x.kp)) + ' <span class="muted small">' + esc(x.kp[3]) + ' (' + x.kp[4] + ')</span>' + cites(x).map(c => ' <span class="wkchip sch">' + esc(short(c.source)) + '</span>').join('') + '<div class="wksnip">' + esc(snip(ktx(x.ki)[0], 160)) + '</div></div>').join('');
      (R.querySelector('#rbody') || R).after ? (R.querySelector('#rbody') || R).after(box) : R.appendChild(box);
    } catch (err) { console.warn('concord box', err); }
  };
  window.WKC = { PAIRS, wpage, draw, F };
})();

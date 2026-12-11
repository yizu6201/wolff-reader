/* The Wolff Reader's research tools (local only: never GitHub, never iCloud). Like everything in the reader they find,
   place and count; none of them says what Wolff means.
   · Wolff's own references on every page: what the page cites ("(§. 191. Log.)", read from the OCR by
     pipe/build_xrefs.py) and which pages cite the §§ on it.
   · Trace: from a § back through what it cites, step by step (Wolff's demonstrations rest on earlier §§), and forward to
     where it is used.
   · Where Wolff defines a term: the places where the word stands with a defining formula ("dicitur", "vocamus",
     "heisset", "nennet man"), in Latin and German at once if wanted (the pairs from the Terms list). */
(function () {
  const XR = window.WXREF || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const vol = v => PREDV.get(v) || {};
  const nameOf = v => String(vol(v).short || vol(v).title || v).replace(/^Wolff,\s*/, '');

  /* ── where a § is: the page whose heading has it; else, in a run of pages whose headings the OCR could not read, the
        page where it would fall, said to be an estimate ── */
  const SEGRX = /^(§|p\. |scan p\.|between|after)/;
  const segOf = p => String(p.lab || '').split(' · ').find(x => x && !SEGRX.test(x)) || '';
  const HX = new Map();
  let HXN = 0;
  function hx(v) {
    if (HXN !== P.length) { HX.clear(); HXN = P.length; }   // more volumes loaded since: index again
    if (HX.has(v)) return HX.get(v);
    const pages = P.filter(p => p.v === v), heads = [];
    for (const p of pages) { const f = String(p.lab || '').split(' · ')[0], m = f.match(/^§§?\s*(\d+)(?:\s*[–-]\s*(\d+))?/); if (m && !/\(cont\.\)/.test(f)) heads.push({ a: +m[1], b: +(m[2] || m[1]), seg: segOf(p), p }); }
    const o = { pages, heads, segs: [...new Set(pages.map(segOf).filter(Boolean))] }; HX.set(v, o); return o;
  }
  const segFor = (tv, seg, from) => { const H = hx(tv); if (H.segs.length < 2) return ''; if (seg && H.segs.includes(seg)) return seg; if (from && from.v === tv && segOf(from)) return segOf(from); return H.segs[H.segs.length - 1]; };
  function wsec(tv, n, seg, from) {
    const H = hx(tv); if (!H.pages.length) return null;
    const sg = segFor(tv, seg, from), hs = sg ? H.heads.filter(h => h.seg === sg) : H.heads;
    const ex = hs.find(h => h.a <= n && n <= h.b); if (ex) return { p: ex.p, est: '' };
    let before = null, after = null;
    for (const h of hs) { if (h.b < n) before = h; else if (h.a > n) { after = h; break; } }
    if (before && after) {
      const run = H.pages.filter(p => p.i > before.p.i && p.i < after.p.i);
      if (!run.length) return { p: before.p, est: 'its heading is not legible in the OCR: it is on this page or the next' };
      const q = run[Math.min(run.length - 1, Math.floor((n - before.b) / (after.a - before.b) * run.length))];
      return { p: q, est: 'estimated: its heading is not legible in the OCR; it is on one of scan pp. ' + before.p.pdf + '–' + after.p.pdf };
    }
    if (before) return { p: before.p, est: 'estimated: after § ' + before.b + ', the last heading read' };
    return null;
  }
  window.wsec = wsec; window.wsegOf = segOf;

  /* ── the references, by page, and the reverse ── */
  let BYPAGE = null, CITED = null, PG = null;
  let IXN = 0;
  function index() {
    if (BYPAGE && IXN === P.length) return; IXN = P.length;
    BYPAGE = new Map(); CITED = new Map(); PG = new Map(); P.forEach(p => PG.set(p.v + ':' + p.pdf, p));
    for (const v in XR) for (const [pdf, tv, n, seg, note] of XR[v]) {
      const k = v + ':' + pdf; if (!BYPAGE.has(k)) BYPAGE.set(k, []); BYPAGE.get(k).push([tv, n, seg, note]);
      if (!tv || !PREDV.get(tv)) continue;
      const from = PG.get(k); const ck = tv + ':' + segFor(tv, seg, from) + ':' + n;
      if (!CITED.has(ck)) CITED.set(ck, []); CITED.get(ck).push(k);
    }
  }
  const secsOf = p => { const f = String(p.lab || '').split(' · ')[0], m = f.match(/^§§?\s*(\d+)(?:\s*[–-]\s*(\d+))?/); if (!m) return []; const a = +m[1], b = +(m[2] || m[1]), o = []; for (let n = a; n <= b && o.length < 80; n++) o.push(n); return o; };
  function cites(p) {   // [{tv, n, seg, note, at}] for one page, in order, without repeats
    index(); const seen = new Set(), out = [];
    for (const [tv, n, seg, note] of BYPAGE.get(p.v + ':' + p.pdf) || []) { const k = tv + ':' + seg + ':' + n + ':' + (tv ? '' : note); if (seen.has(k)) continue; seen.add(k); out.push({ tv, n, seg, note, at: tv && PREDV.get(tv) ? wsec(tv, n, seg, p) : null }); }
    return out;
  }
  function citedBy(p) {   // {n: [pages]} for the §§ on this page
    index(); const o = []; const sg = segOf(p);
    for (const n of secsOf(p)) { const ks = CITED.get(p.v + ':' + (hx(p.v).segs.length > 1 ? sg : '') + ':' + n) || []; const ps = [...new Set(ks)].map(k => PG.get(k)).filter(q => q && q !== p); if (ps.length) o.push([n, ps]); }
    return o;
  }
  const where = q => esc(nameOf(q.v) + ' · ' + String(q.lab || '').split(' · ').filter(x => !/^scan p\./.test(x)).join(' · ') + ' · scan p. ' + q.pdf);
  const go = (q, txt, est) => '<a href="#" class="wgo" data-wgo="' + q.v + ':' + q.pdf + '"' + (est ? ' title="' + esc(est) + '"' : '') + '>' + txt + '</a>' + (est ? ' <span class="tiny muted" title="' + esc(est) + '">≈</span>' : '');
  const refTxt = r => (r.tv ? nameOf(r.tv) + (r.seg && r.seg !== nameOf(r.tv) ? ', ' + r.seg : '') : (r.note || 'a work not recognised')) + ' § ' + r.n;

  function panel(p) {
    if (!isPred(p) || !KPRED.ready) return '';
    const cs = cites(p), cb = citedBy(p);
    if (!cs.length && !cb.length) return '';
    let h = '<div class="csec" id="wxref" style="margin:0 22px 40px;padding-top:10px;border-top:1px solid var(--line)">';
    if (cs.length) {
      h += '<div class="lab">WOLFF’S REFERENCES ON THIS PAGE · ' + cs.length + ' <span class="tiny muted" style="text-transform:none;letter-spacing:0">(as the OCR reads them: check the number against the scan)</span></div><div class="small" style="line-height:1.9">' +
        cs.map(r => r.at ? go(r.at.p, esc(refTxt(r)), r.at.est) : '<span class="muted" title="' + (r.tv ? 'that work is not in the reader yet' : 'the abbreviation is not one the reader knows: ' + esc(r.note)) + '">' + esc(refTxt(r)) + '</span>').join(' · ') + '</div>' +
        '<div style="margin:6px 0 10px"><button class="btn sm" data-wtrace="' + p.v + ':' + p.pdf + '">Trace back from this page</button></div>';
    }
    if (cb.length) {
      const tot = new Set(cb.flatMap(x => x[1])).size;
      h += '<div class="lab">CITED BY · ' + tot + ' page' + (tot > 1 ? 's' : '') + '</div><div class="small" style="line-height:1.7">' +
        cb.map(([n, ps]) => '<div><b>§ ' + n + '</b> ← ' + ps.slice(0, 12).map(q => go(q, esc(nameOf(q.v) + ' ' + (String(q.lab).split(' · ')[0]) + ', scan p. ' + q.pdf))).join(' · ') + (ps.length > 12 ? ' <a href="#" data-wused="' + p.v + ':' + n + ':' + esc(segOf(p)) + '">… all ' + ps.length + '</a>' : '') + '</div>').join('') + '</div>';
    }
    return h + '</div>';
  }

  const _open = window.openPage;
  window.openPage = function (p, hl) { const r = _open.apply(this, arguments); try { const h = panel(p); if (h) $('#reader').insertAdjacentHTML('beforeend', h); } catch (e) { console.error(e); } return r; };

  /* ── the Trace tab ── */
  const T = window.WTRACE = { depth: 2, root: null, def: '', both: true };
  const pageAt = k => (index(), PG.get(k));
  const opening = (q, n) => {   // the first words of the § on its page (or of the page), and its English
    const s = (typeof textOf === 'function' ? textOf(q) : q.t) || '';
    let a = 0; if (n != null) { const m = new RegExp('(?:^|\\n)[^\\n]{0,6}' + n + '\\s?[.,]\\s').exec(s); if (m) a = m.index; }
    const o = s.slice(a, a + 170).replace(/\s+/g, ' ').trim();
    return '<span class="muted">' + esc(o) + '…</span>';
  };
  function tree(p, depth, seen, budget) {
    const cs = cites(p).filter(r => r.at);
    if (!cs.length) return '<div class="tiny muted" style="margin-left:18px">no references read on this page</div>';
    let h = '<ul style="margin:4px 0 4px 0;padding-left:20px">';
    for (const r of cs) {
      if (budget.n-- <= 0) { h += '<li class="tiny muted">… (stopped at 200 steps: start again from one of these)</li>'; break; }
      const k = r.at.p.v + ':' + r.at.p.pdf, again = seen.has(k); seen.add(k);
      h += '<li style="margin:5px 0">' + go(r.at.p, '<b>' + esc(refTxt(r)) + '</b>', r.at.est) + ' <span class="tiny muted">' + where(r.at.p) + '</span>' +
        (again ? ' <span class="tiny muted">(above)</span>' : '<div class="small">' + opening(r.at.p, r.at.est ? null : r.n) + '</div>' + (depth > 1 ? tree(r.at.p, depth - 1, seen, budget) : '')) + '</li>';
    }
    return h + '</ul>';
  }
  function usedBy(tv, n, seg) {
    index(); const ks = CITED.get(tv + ':' + (hx(tv).segs.length > 1 ? (seg || segFor(tv, '', null)) : '') + ':' + n) || [];
    const ps = [...new Set(ks)].map(k => PG.get(k)).filter(Boolean).sort((a, b) => a.i - b.i), by = new Map();
    ps.forEach(q => { const g = nameOf(q.v); if (!by.has(g)) by.set(g, []); by.get(g).push(q); });
    return [ps.length, [...by]];
  }

  /* where Wolff defines a term: the hits of the search that stand near a defining formula */
  const DEF = /\b(dicitur|dicuntur|dicatur|dicimus|dicendum|vocatur|vocantur|vocamus|vocabimus|vocari|appellatur|appellantur|appellamus|appellari|nominatur|nominamus|nuncupatur|nuncupamus|definitur|definimus|definitio|intelligimus|intelligitur|intelligo|hei[sß]+e?t|nenne[tn]?|nennen wir|genennet|genannt|verstehen wir|verstehe ich|erkl[aä]rung|wird erkl[aä]ret)\b/i;
  /* the forms to search: the pair in data/wolff-terms.js the word belongs to (Latin and German, Wolff's own forms), or
     the word as typed (a Latin phrase with any endings: "definitio nominalis" → "definiti* nominal*") */
  const bare = x => String(x).toLowerCase().replace(/["*]/g, '').trim();
  const stem = w => w.length > 5 && /[a-z]$/i.test(w) ? w.slice(0, w.length - 2) + '*' : w;
  function expand(term) {
    const t = term.trim(), l = t.toLowerCase();
    if (/["*]|\bOR\b|^-|\//.test(t)) return { forms: [t], pair: null };          // written in the search syntax: as it is
    const hit = (window.WOLFF_TERMS || []).find(E => [E.en, ...E.la, ...E.de].some(f => { const b = bare(f); return b === l || (b.length > 4 && l.startsWith(b.replace(/\s.*$/, '')) && bare(f).split(' ').length === l.split(' ').length && l.split(' ').every((w, i) => w.startsWith(b.split(' ')[i]))); }));
    if (hit) return { forms: T.both ? [...hit.la, ...hit.de] : (/[äöüß]|^[A-ZÄÖÜ]/.test(t) ? hit.de : hit.la), pair: hit };
    return { forms: [/\s/.test(t) ? '"' + t.split(/\s+/).map(stem).join(' ') + '"' : stem(t)], pair: null };
  }
  function defs(term) {
    const ex = expand(term), forms = ex.forms, q = forms.join(' OR ');
    const counts = forms.map(f => { try { return [f, run(compile(f), { all: true }).length]; } catch (e) { return [f, 0]; } });
    let res = []; try { res = run(compile(q), { all: true }); } catch (e) { return { q, forms, hits: [], err: String(e) }; }
    const hits = [];
    for (const r of res) {
      const s = (typeof textOf === 'function' ? textOf(r.p) : r.p.t) || '', n = s.replace(/ſ/g, 's');
      for (const sp of r.spans) {
        const a = Math.max(0, sp[0] - 140), b = Math.min(s.length, sp[1] + 180), m = DEF.exec(n.slice(a, b));
        if (m) { hits.push({ p: r.p, sp, d: [a + m.index, a + m.index + m[0].length] }); break; }
      }
    }
    const yr = q => vol(q.v).first || vol(q.v).year || 9999;
    hits.sort((x, y) => yr(x.p) - yr(y.p) || x.p.v - y.p.v || x.p.i - y.p.i);
    return { q, forms, hits, counts, pair: ex.pair };
  }
  function kw(h) {
    const s = ((typeof textOf === 'function' ? textOf(h.p) : h.p.t) || '');
    const a = Math.max(0, Math.min(h.sp[0], h.d[0]) - 90), b = Math.min(s.length, Math.max(h.sp[1], h.d[1]) + 110);
    const marks = [[h.sp[0], h.sp[1], ''], [h.d[0], h.d[1], 'cx']].sort((x, y) => x[0] - y[0]);
    let o = a > 0 ? '…' : '', at = a;
    for (const [x, y, c] of marks) { if (x < at) continue; o += esc(s.slice(at, x).replace(/\s+/g, ' ')) + '<mark' + (c ? ' class="cx"' : '') + '>' + esc(s.slice(x, y)) + '</mark>'; at = y; }
    return o + esc(s.slice(at, b).replace(/\s+/g, ' ')) + '…';
  }

  function drawTrace() {
    const el = $('#v-trace'); if (!el) return;
    let h = '<h2>Trace</h2><p class="small muted" style="max-width:760px">Tools that place, not explain: where Wolff defines a word; what a § rests on, by Wolff’s own references, step by step; where a § is used. The references are read from the OCR, so a number can be misread: each link opens the page, and the scan is one click from it. ≈ marks a page found by estimate (its § heading is not legible).</p>';
    // 1. definitions
    h += '<div class="csec"><div class="lab">WHERE WOLFF DEFINES A WORD</div><form id="wdefform" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0">' +
      '<input id="wdefq" value="' + esc(T.def) + '" placeholder="definitio nominalis, essentia, Begriff, syllogismus…" style="flex:1;min-width:260px;padding:5px 8px;border:1px solid var(--line);border-radius:6px">' +
      '<label class="small"><input type="checkbox" id="wdefboth"' + (T.both ? ' checked' : '') + '> Latin and German together</label><button class="btn sm">Find</button></form><div id="wdefout"></div></div>';
    // 2. trace
    h += '<div class="csec" style="margin-top:18px"><div class="lab">WHAT A § RESTS ON · AND WHERE IT IS USED</div><form id="wtrform" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0">' +
      '<input id="wtrq" placeholder="Ontologia § 143, Logica § 191, Deutsche Metaphysik § 35…" value="' + esc(T.rootq || '') + '" style="flex:1;min-width:260px;padding:5px 8px;border:1px solid var(--line);border-radius:6px">' +
      '<label class="small">steps back <select id="wtrd">' + [1, 2, 3, 4].map(d => '<option' + (d === T.depth ? ' selected' : '') + '>' + d + '</option>').join('') + '</select></label><button class="btn sm">Trace</button></form><div id="wtrout"></div></div>';
    el.innerHTML = h;
    if (T.def) showDefs();
    if (T.root) showTrace();
  }
  function showDefs() {
    const out = $('#wdefout'); if (!T.def.trim()) { out.innerHTML = ''; return; }
    if (!KPRED.ready) { out.innerHTML = '<div class="small muted">Still loading Wolff’s works…</div>'; KPRED.wait && KPRED.wait.push(showDefs); return; }
    const r = defs(T.def);
    const byW = new Map(); r.hits.forEach(x => { const g = nameOf(x.p.v); if (!byW.has(g)) byW.set(g, []); byW.get(g).push(x); });
    out.innerHTML = (r.pair ? '<div class="small" style="margin-bottom:4px">The pair in the reader’s list of Wolff’s terms (data/wolff-terms.js, made for this reader: check it): <b>' + esc(r.pair.en) + '</b></div>' : '') +
      '<div class="small" style="margin-bottom:4px">Searched, with the pages each form is on: ' + (r.counts || []).map(([f, n]) => '<code' + (n ? '' : ' style="opacity:.5" title="not in the works as the OCR reads them"') + '>' + esc(f) + '</code> ' + n).join(' · ') + '</div>' +
      '<div class="tiny muted" style="margin-bottom:6px">A hit is kept where one of these stands within a line or two of it: dicitur, vocamus, appellatur, nominatur, definitio, intelligimus; heisset, nennet man, genannt, verstehen wir, Erklärung. This finds candidate places; it does not decide which is the definition.</div>' +
      (r.err ? '<div class="small">' + esc(r.err) + '</div>' : '') +
      '<div class="small"><b>' + r.hits.length + '</b> place' + (r.hits.length === 1 ? '' : 's') + ' in ' + byW.size + ' work' + (byW.size === 1 ? '' : 's') + ', the earliest first</div>' +
      [...byW].map(([g, xs]) => '<details' + (byW.size <= 4 ? ' open' : '') + ' style="margin:8px 0"><summary class="small" style="cursor:pointer"><b>' + esc(g) + '</b> · ' + esc(vol(xs[0].p.v).ed || '') + ' · ' + xs.length + '</summary>' +
        xs.slice(0, 60).map(x => '<div class="small" style="margin:6px 0 6px 12px">' + go(x.p, esc(String(x.p.lab || '').split(' · ').filter(s => !/^scan/.test(s)).join(' · ') || 'scan p. ' + x.p.pdf)) + ' <span class="tiny muted">scan p. ' + x.p.pdf + '</span><div style="font-family:var(--serif)">' + kw(x) + '</div></div>').join('') +
        (xs.length > 60 ? '<div class="tiny muted" style="margin-left:12px">… ' + (xs.length - 60) + ' more: narrow the word, or search it on the Search tab</div>' : '') + '</details>').join('');
  }
  function showTrace() {
    const out = $('#wtrout'); if (!T.root) return;
    if (!KPRED.ready) { out.innerHTML = '<div class="small muted">Still loading Wolff’s works…</div>'; KPRED.wait && KPRED.wait.push(showTrace); return; }
    const p = pageAt(T.root); if (!p) { out.innerHTML = ''; return; }
    const ns = secsOf(p), [nu, groups] = ns.length ? usedBy(p.v, ns[0], segOf(p)) : [0, []];
    out.innerHTML = '<div class="small" style="margin:6px 0"><b>' + go(p, esc(nameOf(p.v) + ' · ' + (p.lab || ''))) + '</b>' + (T.rootest ? ' <span class="tiny muted">≈ ' + esc(T.rootest) + '</span>' : '') + '<div>' + opening(p, ns[0]) + '</div></div>' +
      '<div class="lab" style="margin-top:10px">WHAT IT CITES, AND WHAT THOSE CITE · ' + T.depth + ' step' + (T.depth > 1 ? 's' : '') + '</div>' + tree(p, T.depth, new Set([T.root]), { n: 200 }) +
      (ns.length ? '<div class="lab" style="margin-top:14px">WHERE § ' + ns[0] + ' IS CITED · ' + nu + ' page' + (nu === 1 ? '' : 's') + '</div>' +
        (nu ? groups.map(([g, ps]) => '<div class="small" style="margin:4px 0"><b>' + esc(g) + '</b> (' + ps.length + '): ' + ps.slice(0, 40).map(q => go(q, esc(String(q.lab).split(' · ')[0] || 'scan p. ' + q.pdf))).join(' · ') + (ps.length > 40 ? ' …' : '') + '</div>').join('') : '<div class="tiny muted">no page cites it, as far as the OCR reads</div>') : '');
  }
  function traceFrom(q) {
    const m = String(q || '').match(/^(.*?)\s*(?:§§?|\$|par\.?)\s*(\d{1,4})\s*$/);
    T.rootq = q; T.rootest = '';
    if (!m) { T.root = null; $('#wtrout').innerHTML = '<div class="small">Write a work and a §: “Ontologia § 143”.</div>'; return; }
    const r = KREF.find(q), t = r && r.ts && r.ts.find(x => x.p && isPred(x.p));
    if (!t) { T.root = null; $('#wtrout').innerHTML = '<div class="small">That § was not found: check the work’s name (the Works tab lists them).</div>'; return; }
    T.root = t.p.v + ':' + t.p.pdf; T.rootest = /estimated/.test(t.where || '') ? 'the § heading is not legible; the page is estimated' : ''; showTrace();
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-wgo],[data-wtrace],[data-wused]'); if (!a) return;
    e.preventDefault();
    if (a.dataset.wgo) { const q = pageAt(a.dataset.wgo); if (q) openPage(q); return; }
    if (a.dataset.wtrace) { T.root = a.dataset.wtrace; const q = pageAt(T.root); T.rootq = q ? nameOf(q.v) + ' ' + (String(q.lab).split(' · ')[0].replace(' (cont.)', '')) : ''; T.rootest = ''; showTab('trace'); return; }
    if (a.dataset.wused) { const [v, n] = a.dataset.wused.split(':'); const q = wsec(+v, +n, a.dataset.wused.split(':').slice(2).join(':')); if (q) { T.root = q.p.v + ':' + q.p.pdf; T.rootq = nameOf(+v) + ' § ' + n; showTab('trace'); } }
  });
  document.addEventListener('submit', e => {
    if (e.target.id === 'wdefform') { e.preventDefault(); T.def = $('#wdefq').value; T.both = $('#wdefboth').checked; showDefs(); }
    if (e.target.id === 'wtrform') { e.preventDefault(); T.depth = +$('#wtrd').value; traceFrom($('#wtrq').value.trim()); }
  });

  // the tab
  const nav = document.getElementById('tabs');
  if (nav && !nav.querySelector('[data-tab="trace"]')) {
    const b = document.createElement('button'); b.dataset.tab = 'trace'; b.textContent = 'Trace'; b.title = 'Where Wolff defines a word; what a § rests on, by his own references; where it is used';
    const after = nav.querySelector('[data-tab="compare"]'); after ? after.after(b) : nav.appendChild(b);
    const v = document.createElement('div'); v.className = 'view'; v.id = 'v-trace'; const vs = document.getElementById('v-compare'); vs ? vs.after(v) : document.body.appendChild(v);
  }
  const _show = window.showTab;
  window.showTab = function (t) { const r = _show.apply(this, arguments); if (t === 'trace') drawTrace(); return r; };
})();

/* The Wolff Reader: what makes the Kant finder's code a reader of Christian Wolff's works (local only).
   Replaces the side panel's volume chips (by group), the start page, the Works tab, Help, and the scan links
   (Internet Archive, MDZ, other IIIF viewers). Loaded after the other modules, before the page starts. */
(function () {
  'use strict';
  const GROUPS = ['German works', 'The Latin system', 'Minor German writings', 'Minor Latin writings', 'Prefaces', 'Mathematics', 'Life and letters', 'Translations', 'Earlier editions', 'Other'];
  const grp = c => GROUPS.includes(c.group) ? c.group : 'Other';
  const byGroup = () => GROUPS.map(g => [g, PRED.filter(c => grp(c) === g).sort((a, b) => (a.first || a.year) - (b.first || b.year) || a.v - b.v)]).filter(([, vs]) => vs.length);
  const pct = c => c.n ? Math.round(100 * (c.en_n || 0) / c.n) : 0;
  document.title = 'Wolff Reader · Christian Wolff, the works';

  window.drawVols = function () {
    $('#vols').innerHTML = '<span class="chip" data-vol="all" title="Every work">all</span> ' +
      byGroup().map(([g, vs]) => { const on = vs.filter(c => S.vols.has(c.v)).length;
        return '<div class="tiny muted" style="margin:8px 0 3px">' + esc(g.toUpperCase()) + ' · <span class="lnk" data-wgrp="' + esc(g) + '" style="cursor:pointer" title="Turn these on or off">' + (on === vs.length ? 'all on' : on ? on + ' of ' + vs.length : 'off') + '</span> · <span class="lnk" data-wonly="' + esc(g) + '" style="cursor:pointer" title="Only these">only these</span></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:4px">' + vs.map(c => '<span class="chip ' + (S.vols.has(c.v) ? 'on' : 'off') + '" data-vol="' + c.v + '" title="' + esc(c.short + ' · ' + c.ed + ' · ' + c.n + ' pages' + (c.en_n ? ', ' + pct(c) + '% in English' : '')) + '">' + esc(c.abbr) + '</span>').join('') + '</div>'; }).join('');
  };

  window.welcome = function () {
    const ex = [['Begriff*', 'every form of Begriff'], ['possibile', 'Latin as printed'], ['sufficient reason', 'English: zureichender Grund, ratio sufficiens'], ['"ratio sufficiens"', 'a phrase'], ['Seele Cörper', 'two words near each other'], ['nexus', 'the Latin works'], ['Glückseligkeit', 'old or new spelling']];
    const words = Math.round(P.reduce((a, p) => a + (p.n || 0), 0) / 1e5) / 10, en = PRED.reduce((a, c) => a + (c.en_n || 0), 0), pages = PRED.reduce((a, c) => a + c.n, 0);
    return '<div style="max-width:760px"><h2>Christian Wolff (1679–1754): the works</h2><p class="muted">' + PRED.length + ' volumes, German and Latin, ' + Math.min(...PRED.map(c => c.first || c.year)) + '–' + Math.max(...PRED.map(c => c.year)) +
      ': ' + pages.toLocaleString('en') + ' pages (' + words + ' million words), ' + en.toLocaleString('en') + ' of them with an English translation so far. Read from the scans by OCR on this Mac; each page opens its scan.</p>' +
      '<div class="chips" style="gap:6px">' + ex.map(([q, d]) => '<span class="chip" data-ask="' + esc(q) + '" title="' + esc(d) + '"><b>' + esc(q) + '</b> <span class="muted">' + esc(d) + '</span></span>').join('') + '</div>' +
      '<p class="small muted" style="margin-top:16px">Click a result to read the page; click any word for its English; select a passage to translate or save it. <span class="kbd">/</span> search · <span class="kbd">j</span> <span class="kbd">k</span> next and previous hit · <span class="kbd">[</span> <span class="kbd">]</span> turn pages. The Works tab lists every work, with its edition and where the scan is from.</p></div>';
  };

  window.drawWorks = function () {
    let h = '<h2>Wolff’s works in this reader</h2><p class="muted small">Click a title to start reading; tick works to search only in them. Pages are scan pages with text; the English is a machine translation (Claude on this Mac, after the manner of Guyer–Wood), added as the night queue gets to it.</p>';
    for (const [g, vs] of byGroup()) {
      h += '<h3 style="margin:16px 0 4px">' + esc(g) + ' <span class="muted small">(' + vs.length + ')</span></h3><table class="t"><tr><th></th><th>First</th><th>Work</th><th>Edition read</th><th>Abbr.</th><th>Pages</th><th>English</th><th>Scan</th></tr>';
      for (const c of vs) {
        const k = WORKS.findIndex(W => W.vol === c.v), src = c.via === 'mdz' ? 'MDZ' : c.via === 'iiif' ? 'IIIF' : c.ocr ? 'Internet Archive' : (c.src || '');
        h += '<tr><td>' + (k >= 0 ? '<input type="checkbox" data-wk="' + k + '"' + (S.works.has(k) ? ' checked' : '') + '>' : '') + '</td><td>' + (c.first || c.year) + '</td><td><span class="lnk" style="cursor:pointer;color:var(--acc);font-family:var(--serif)" data-readwork="' + k + '">' + esc(c.title) + '</span><div class="tiny muted">' + esc(c.en || '') + (c.gw ? ' · ' + esc(c.gw) : '') + '</div></td><td class="small">' + esc(c.ed || '') + '</td><td>' + esc(c.abbr) + '</td><td style="text-align:right">' + c.n.toLocaleString('en') + '</td><td style="text-align:right">' + pct(c) + '%</td><td class="small">' + esc(src) + '</td></tr>';
      }
      h += '</table>';
    }
    $('#v-works').innerHTML = h;
  };

  window.scanURL = function (p) {
    const c = PREDV.get(p.v); if (!c) return '';
    const m = String(p.lab || '').match(/scan p\. (\d+)/); if (!m) return '';
    const id = String(c.ocr || '').split(' ')[0];
    if (c.via === 'mdz') return 'https://www.digitale-sammlungen.de/en/view/bsb' + id.replace('bsb', '') + '?page=' + m[1];
    if (c.via === 'iiif') return c.viewer ? c.viewer.replace('{n}', m[1]) : '';
    if (c.via === 'pdf') return c.file ? '/' + c.file.split('/').map(encodeURIComponent).join('/') + '#page=' + m[1] : (c.viewer || '');   // a PDF saved by hand: opened at the page
    return id ? 'https://archive.org/details/' + id + '/page/n' + (+m[1] - 1) : '';
  };

  /* a citation of a page-cut work: the § where the page has its heading (or carries on one), and the printed page
     ("Wolff, Deutsche Physik, § 207, p. 291"); the scan page where the OCR found no printed page */
  const wcite = p => { const segs = String(p.lab || '').split(' · '), sec = segs.find(x => /^§/.test(x)), pg = segs.find(x => /^p\. /.test(x)), sc = segs.find(x => /^scan p\./.test(x));
    const sg = segs.find(x => x && !/^(§|p\. |scan p\.|between|after)/.test(x)), c = PREDV.get(p.v) || {};
    const named = sg && !String(c.short || '').endsWith(sg) ? sg + ' ' : '';   // the Discursus praeliminaris in the Logica
    return [sec ? named + sec.replace(' (cont.)', '') : '', pg || sc || ''].filter(Boolean).join(', '); };
  const _ref = window.ref, _cs = window.citeShort, _cf = window.citeFull;
  window.ref = p => { const c = PREDV.get(p.v); return c && c.unit === 'p' && /scan p\./.test(p.lab || '') ? c.abbr + ' ' + wcite(p) : _ref(p); };
  window.citeShort = p => { const c = PREDV.get(p.v); return c && c.unit === 'p' && /scan p\./.test(p.lab || '') ? c.short + ', ' + wcite(p) : _cs(p); };
  window.citeFull = p => { const c = PREDV.get(p.v); return c && c.unit === 'p' && /scan p\./.test(p.lab || '') ? c.author + ', ' + c.title + ' (' + c.ed + '), ' + wcite(p) + '.' : _cf(p); };

  window.drawHelp = function () {
    $('#v-help').innerHTML = '<h2>How to search</h2><ul>' +
      '<li><code>Begriff</code>: the word in any spelling (Begriff, Begrif; Gedancken, Gedanken; Cörper, Körper). <code>Begriff*</code>: any ending; <code>/rati?o/</code>: a regular expression.</li>' +
      '<li><code>Seele Cörper</code>: both words near each other; <code>"ratio sufficiens"</code>: the words together, in order; <code>A OR B</code>; <code>A -B</code>.</li>' +
      '<li><b>English</b>: <code>sufficient reason</code> searches the German and Latin terms for it; tick “Search the English translations” to search the English itself.</li>' +
      '<li><b>In context</b> and <b>Keyword in context</b> above the results; filters by work and year at the left; Over time charts a word across the works in order.</li></ul>' +
      '<h2>Reading</h2><ul><li>Each page shows its English above the original where it has been translated, and its label: the §§ on the page (“§ 70 (cont.)” when it carries on the one before), the printed page where the OCR found it, and the scan page.</li>' +
      '<li><b>Scan</b> opens the printed page at the library that scanned it (Internet Archive or the Munich Digitization Center). The text is OCR: check the scan before quoting.</li>' +
      '<li>Click a word for its English; select a passage to translate it, save it, cite it or bring it into a diagram. Research keeps notes, projects and literature, as in the Kant finder.</li></ul>' +
      '<h2>Tracing a question (the Trace tab)</h2><ul><li><b>Where Wolff defines a word</b>: <code>definitio nominalis</code>, <code>essentia</code>, <code>Begriff</code>: the places where it stands with a defining formula (dicitur, vocamus, appellatur, definitio, intelligimus; heisset, nennet man, Erklärung), the earliest work first. With “Latin and German together” it searches Wolff’s own German for the Latin as well (“Erklärungen der Wörter” for definitio nominalis), from the list in data/wolff-terms.js, with how often each form occurs. It finds candidates; which one is the definition is yours to judge.</li>' +
      '<li><b>What a § rests on</b>: <code>Ontologia § 143</code>: the §§ it cites, by Wolff’s own references (“(§. 64. Log.)”), and what those cite, one to four steps back; and every page that cites it. Below every page the same: <b>Wolff’s references on this page</b> and <b>Cited by</b>.</li>' +
      '<li>The references are read from the OCR: a number can be misread, and ≈ marks a page found by estimate where the § heading is not legible. Every link opens the page; the scan is one click from it.</li></ul>' +
      '<h2>How it is made</h2><p>Made on the owner’s Mac; this is a read-only online copy of it. <code>pipe/night_ocr.py</code> reads each scan with Tesseract (frak2021: Fraktur, Antiqua and the long s); <code>pipe/build.py</code> makes the pages; <code>pipe/night_translate.py</code> translates them with Claude on this Mac. The bibliography (every work, its editions, the scans found) is in <code>dev/biblio/</code>; the works in the reader in <code>dev/catalogue.json</code>.</p>';
  };

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-wgrp],[data-wonly]'); if (!t) return;
    e.stopPropagation();
    const g = t.dataset.wgrp || t.dataset.wonly, vs = PRED.filter(c => grp(c) === g).map(c => c.v);
    if (t.dataset.wonly) S.vols = new Set(vs);
    else { const on = vs.every(v => S.vols.has(v)); vs.forEach(v => on ? S.vols.delete(v) : S.vols.add(v)); }
    drawVols(); if (S.q) doSearch(); else toHash();
  }, true);
})();

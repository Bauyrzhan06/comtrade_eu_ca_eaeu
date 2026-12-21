/* ============================================================
   region.js — сводка региона на страницах «Импорт ЕС, ЕАЭС и ЦА» и «Экспорт ЕС, ЕАЭС и ЦА»:
   страны-партнёры, отрасли и подотрасли одного региона или всех трёх вместе.
   Данные: data/region.js (window.REGD): K = [[отрасль, подотрасль]], C[код] = { v: [[k, $тыс. 2020…2025]], s: [[партнёр, $тыс. 2023…2025]] }
   Экспорт: data/region_x.js (window.REGX), то же за 2023–2025; отдельно весь экспорт (all) и за пределы блока (ext)
   ============================================================ */
(function () {
  'use strict';
  var U = window.Util, el = U.el;
  var GEN = { eu: 'Европейского союза', ca: 'Центральной Азии', eaeu: 'ЕАЭС', all: 'трёх регионов' };
  var TX = {
    m: { what: 'Импорт', gen: 'импорта', file: 'import', who: 'Поставщиков', from: 'Откуда везут', fromSub: 'Десять крупнейших поставщиков ', open: 'Нажмите на страну, чтобы открыть её поставщиков, структуру и товары HS6.' },
    x: { what: 'Экспорт', gen: 'экспорта', file: 'export', who: 'Покупателей', from: 'Куда везут', fromSub: 'Десять крупнейших покупателей ', open: 'Нажмите на страну, чтобы открыть её покупателей, структуру и товары HS6.' }
  };
  var R, C, t9, N, Q;   // данные текущей страницы: справочники, страны, тексты; N — число лет, Q — столбец 2023 года
  var W = 'региона';   // «региона» или «трёх регионов» в подписях
  function use(o) {
    W = o.reg === 'all' ? 'трёх регионов' : 'региона';
    var x = o.mode === 'x';
    R = x ? window.REGX : window.REGD; C = x ? R[o.scope] : R.C; t9 = TX[x ? 'x' : 'm']; N = R.Y.length; Q = N - 3;
  }
  var open = {};   // раскрытые отрасли
  function td(c, k) { return el('td', k ? { class: k } : null, [c]); }
  function th(t, k) { return el('th', k ? { class: k } : null, [t]); }
  function cap(n) { return n.charAt(0) + n.slice(1).toLowerCase(); }
  function ind(i) { return cap(COMMON.IND[i]); }
  function sub(s) { var n = COMMON.SUB[s]; return n === n.toUpperCase() ? cap(n) : n; }
  function mln(v) { return v ? U.mln(v * 1e3) : '—'; }
  function sum(a, f) { return a.reduce(function (x, y) { return x + f(y); }, 0); }
  function card(title, subt, body, flush, tools) {
    return el('section', { class: 'card' }, [
      el('div', { class: 'card__head' }, [el('div', null, [el('div', { class: 'card__title', text: title }), el('div', { class: 'card__sub', text: subt })]), tools || null]),
      el('div', { class: 'card__body' + (flush ? ' card__body--flush' : '') }, [body])]);
  }

  /* сумма стран региона: k → [годы факта] */
  function total(codes) {
    var m = {};
    codes.forEach(function (c) {
      C[c].v.forEach(function (r) { var a = m[r[0]] = m[r[0]] || new Array(N).fill(0); for (var j = 0; j < N; j++) a[j] += r[j + 1]; });
    });
    return m;
  }
  /* отрасль → { i, v: [...], subs: [{ s, v }] }, по убыванию столбца col */
  function tree(m, n, col) {
    var g = {};
    Object.keys(m).forEach(function (k) {
      var K = R.K[k], a = g[K[0]] = g[K[0]] || { i: K[0], v: new Array(n).fill(0), subs: [] };
      a.subs.push({ s: K[1], v: m[k] });
      for (var j = 0; j < n; j++) a.v[j] += m[k][j];
    });
    var by = function (a, b) { return b.v[col] - a.v[col]; };
    return Object.keys(g).map(function (i) { g[i].subs.sort(by); return g[i]; }).sort(by);
  }

  /* таблица отрасль → подотрасли с раскрытием */
  function treeTable(T, st, heads, cells) {
    var t = el('table', { class: 'table reg-tree' }), b = el('tbody');
    t.appendChild(el('thead', null, [el('tr', null, heads)]));
    T.forEach(function (g) {
      var subs = [], tr = el('tr', { class: 'reg-ind' });
      var btn = el('button', { type: 'button', class: 'reg-tree__btn', 'aria-expanded': String(!!st[g.i]), 'data-hint': 'Показать или скрыть подотрасли' }, [el('i', { class: 'reg-tree__car' }), ind(g.i)]);
      tr.addEventListener('click', function () {
        st[g.i] = !st[g.i]; btn.setAttribute('aria-expanded', String(st[g.i]));
        subs.forEach(function (r) { r.hidden = !st[g.i]; });
      });
      tr.appendChild(td(btn, 'name')); cells(g).forEach(function (c) { tr.appendChild(c); }); b.appendChild(tr);
      g.subs.forEach(function (s) {
        var r = el('tr', { class: 'reg-sub' }, [td(sub(s.s), 'name')].concat(cells(s, true)));
        r.hidden = !st[g.i]; subs.push(r); b.appendChild(r);
      });
    });
    t.appendChild(b); return t;
  }
  function allBtn(T, st, redraw) {
    var b = el('button', { type: 'button', class: 'btn btn--outline btn--sm', 'data-hint': 'Показать подотрасли сразу у всех отраслей или скрыть их' });
    function all() { return T.every(function (g) { return st[g.i]; }); }
    function lab() { b.textContent = all() ? 'Свернуть все' : 'Раскрыть все'; }
    b.addEventListener('click', function () { var v = !all(); T.forEach(function (g) { st[g.i] = v; }); redraw(); lab(); });
    lab(); return b;
  }
  function csvBtn(fn) { return el('button', { type: 'button', class: 'btn btn--outline btn--sm', text: 'Скачать CSV', 'data-hint': 'Скачать таблицу со всеми подотраслями', onclick: fn }); }

  /* ---------- Экран региона. o = { mode: 'x' — экспорт, scope, reg, codes, names, year, bar, table } ---------- */
  function draw(view, o) {
    use(o);
    var all3 = o.reg === 'all';
    var ext = o.scope === 'ext', yc = o.year - R.Y[0], M = total(o.codes), T = tree(M, N, yc);
    var tot = R.Y.map(function (_, j) { return j; }).map(function (j) { return sum(T, function (g) { return g.v[j]; }); });
    /* поставщики региона */
    var sm = {}, sy = o.year - 2023;
    o.codes.forEach(function (c) { C[c].s.forEach(function (r) { var a = sm[r[0]] = sm[r[0]] || [0, 0, 0]; a[0] += r[1]; a[1] += r[2]; a[2] += r[3]; }); });
    var S = Object.keys(sm).map(function (k) { return { n: R.P[k], v: sm[k] }; }).filter(function (s) { return s.v[sy] > 0; }).sort(function (a, b) { return b.v[sy] - a.v[sy]; });
    var other = function (s) { return /^Прочие|nes$/i.test(s.n); }, big = S.filter(function (s) { return !other(s); })[0], hid = sum(S.filter(other), function (s) { return s.v[sy]; });
    var home = o.names.concat(o.reg === 'eu' ? [] : ['Казахстан']);
    var inner = sum(S.filter(function (s) { return home.indexOf(s.n) >= 0; }), function (s) { return s.v[sy]; });
    var frag = document.createDocumentFragment(), t = tot[yc], pv = tot[yc - 1];
    frag.appendChild(el('h2', { class: 'view-title', text: t9.what + ' ' + GEN[o.reg] + (ext ? (all3 ? ' за пределы своих блоков' : ' за пределы блока') : '') }));
    frag.appendChild(el('p', { class: 'lead', text: (all3 ? 'ЕС, ЦА и ЕАЭС вместе, без Казахстана. ' : '') + 'В ' + o.year + ' году — ' + U.money(t * 1e3) +
      (o.year > 2023 && pv > 0 ? ', на ' + U.nf1.format(Math.abs(t / pv - 1) * 100) + '% ' + (t >= pv ? 'больше' : 'меньше') + ', чем в ' + (o.year - 1) : '') +
      '. ' + t9.who + ': ' + S.length + (big ? '; крупнейший — ' + big.n + ' (' + U.pct(big.v[sy] / t) + ')' : '') + (hid / t >= 0.05 ? '; ещё ' + U.pct(hid / t) + ' — страна в статистике не раскрыта («Прочие партнёры»)' : '') +
      (ext ? '.' : '. Торговля ' + (all3 ? 'этих стран между собой' : 'внутри региона') + (o.reg === 'eu' ? '' : ' (вместе с Казахстаном)') + ' — ' + U.pct(inner / t) + ' ' + t9.gen + '.') }));
    var jump = el('button', { type: 'button', class: 'btn btn--outline btn--sm', text: 'Подотрасли ↓', 'data-hint': 'Перейти к таблице отраслей и подотраслей',
      onclick: function () { document.getElementById('regInd').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
    frag.appendChild(el('div', { class: 'toolbar' }, o.bar.concat(jump)));

    var mx = S[0] ? S[0].v[sy] : 1, st = el('table', { class: 'table' });
    st.appendChild(el('thead', null, [el('tr', null, [th('Страна'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Доля', 'num')])]));
    st.appendChild(el('tbody', null, S.slice(0, 10).map(function (s) {
      return el('tr', { class: s.n === 'Казахстан' ? 'is-kz' : null }, [td(s.n, 'name'),
        td(el('i', { class: 'mini', style: 'width:' + Math.max(1, s.v[sy] / mx * 100) + '%' }), 'bar-cell'),
        td(mln(s.v[0]), 'num'), td(mln(s.v[1]), 'num'), td(mln(s.v[2]), 'num'), td(U.deltaEl(s.v[1], s.v[2]), 'num'), td(U.pct(s.v[sy] / t), 'num')]);
    })));
    frag.appendChild(el('div', { class: 'grid-2 grid-market' }, [
      card(t9.from, t9.fromSub + W + ' в ' + o.year + ' (сумма по всем странам).', st, true),
      card('Что везут', 'Структура ' + t9.gen + ' ' + W + ' по промышленности, ' + o.year + '. Классификация СВОД.', Charts.indBox())]));
    frag.appendChild(card(all3 ? 'Страны по регионам' : 'Страны региона', t9.open + (all3 ? (o.mode === 'x' ? ' Строка региона открывает регион в целом. Кыргызстан показан в Центральной Азии.' : ' Кыргызстан показан и в Центральной Азии, и в ЕАЭС, но в общей сумме учтён один раз.') : ''), o.table, true));

    /* отрасли и подотрасли */
    var iw = el('div');
    function drawInd() {
      iw.replaceChildren(treeTable(T, open, [th('Отрасль / подотрасль'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Δ 2025 к 2023', 'num'), th('Доля ' + o.year, 'num')],
        function (x, isSub) {
          return [td(el('i', { class: 'mini' + (isSub ? ' reg-mini' : ''), style: 'width:' + Math.max(1, x.v[yc] / T[0].v[yc] * 100) + '%' }), 'bar-cell'),
            td(mln(x.v[Q]), 'num'), td(mln(x.v[Q + 1]), 'num'), td(mln(x.v[Q + 2]), 'num'), td(U.deltaEl(x.v[Q + 1], x.v[Q + 2]), 'num'), td(U.deltaEl(x.v[Q], x.v[Q + 2]), 'num'), td(U.pct(x.v[yc] / t), 'num')];
        }));
    }
    drawInd();
    var ic = card('Отрасли и подотрасли, ' + o.year, 'Нажмите на отрасль, чтобы раскрыть её подотрасли. Доля — от всего ' + t9.gen + ' ' + W + '.', iw, true,
      el('div', { class: 'reg-tools' }, [allBtn(T, open, drawInd), csvBtn(function () {
        var rows = [];
        T.forEach(function (g) { g.subs.forEach(function (s) { rows.push([ind(g.i), sub(s.s)].concat(s.v.map(function (v) { return v * 1000; }))); }); });
        U.downloadCsv(t9.file + '_' + o.reg + (ext ? '_vne_bloka' : '') + '_podotrasli.csv', ['Отрасль', 'Подотрасль'].concat(R.Y.map(function (y) { return y + ', $'; })), rows);
      })]));
    ic.id = 'regInd'; frag.appendChild(ic);
    view.replaceChildren(frag);
    Charts.indDraw(T.map(function (g) { return [g.i, g.v[yc] * 1e3]; }), t * 1e3);
  }

  window.RegionView = { draw: draw };
})();

/* ============================================================
   eu_export.js — страница «Экспорт ЕС»
   Данные: data/eux.js (window.EUX, строит 6_build_eu_export.py)
           data/common.js (названия товаров, для русских названий HS4)
   ============================================================ */
(function () {
  'use strict';

  var U = window.Util, el = U.el;
  var DATA_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
  var root = document.getElementById('eux'), rail = document.getElementById('rail');
  var searchForm = document.getElementById('euxSearchForm'), searchInput = document.getElementById('euxQ');
  var X, H = {}, H4 = {};
  var KZ_NAME = 'Казахстан';
  var state = { view: 'overview', e: 0, scope: 'all', year: 2025, pf: '', kf: '', region: 'eu', q: '' };
  /* блоки стран: s — коротко, g — «стран …», out — «за пределы …» */
  var BL = {
    eu:   { s: 'ЕС',   g: 'ЕС',               out: 'за пределы ЕС',               list: 'Европейский союз' },
    ca:   { s: 'ЦА',   g: 'Центральной Азии', out: 'за пределы Центральной Азии', list: 'Центральная Азия' },
    eaeu: { s: 'ЕАЭС', g: 'ЕАЭС',             out: 'за пределы ЕАЭС',             list: 'ЕАЭС' }
  };
  function bl(E) { return BL[(E || X.E[state.e]).b] || BL.eu; }
  function isKZ(E) { return E.c === '398'; }
  function nom(E) { return E.agg ? { eu: 'ЕС', ca: 'Центральная Азия', eaeu: 'ЕАЭС' }[E.b] : E.n; }   // кто экспортирует (им. падеж)

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = DATA_V ? src + '?v=' + DATA_V : src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Не удалось загрузить ' + src)); };
      document.head.appendChild(s);
    });
  }

  function yi() { return X.years.indexOf(state.year); }
  function th(t, c) { return el("th", { class: c || null, text: t, "data-hint": U.thHint(t) }); }
  function td(c, cls) { return typeof c === 'string' ? el('td', { class: cls || null, text: c }) : el('td', { class: cls || null }, [c]); }
  function mln(v) { return v ? U.mln(v) : '—'; }
  function card(title, sub, body, tools) {
    return el('section', { class: 'card' }, [
      el('div', { class: 'card__head' }, [
        el('div', null, [el('div', { class: 'card__title', text: title }), sub ? el('div', { class: 'card__sub', text: sub }) : null]),
        tools ? el('div', { class: 'tools' }, tools) : null
      ]),
      el('div', { class: 'card__body card__body--flush' }, [body])
    ]);
  }
  /* Кнопка CSV: полный список (все страны / все товары) грузится по нажатию из data/eux_full/<экспортёр>.js */
  function csvBtn(name, head, rows, label, hint) {
    var b = el('button', { class: 'btn btn--outline btn--sm', type: 'button', "data-hint": hint || "Скачать таблицу целиком в CSV (открывается в Excel)", text: label || "Скачать CSV",
      onclick: function () {
        var txt = b.textContent; b.disabled = true; b.textContent = 'Загрузка…';
        Promise.resolve(rows()).then(function (r) { U.downloadCsv(name, typeof head === 'function' ? head() : head, r); })
          .catch(function (e) { alert(e.message); })
          .then(function () { b.disabled = false; b.textContent = txt; });
      } });
    return b;
  }
  function ensureFull(i) {
    return window.EUXF && window.EUXF[i] ? Promise.resolve(window.EUXF[i]) : loadScript('data/eux_full/' + i + '.js').then(function () { return window.EUXF[i]; });
  }
  function yrsHead() { return X.years.map(function (yy) { return yy + ', $'; }); }
  function chg(a, b) { return a > 0 ? (b >= a ? '+' : '−') + U.nf1.format(Math.abs(b / a - 1) * 100) + '%' : (b > 0 ? 'новый' : ''); }
  function shareCsv(v, base) { return base > 0 ? U.nf2.format(v / base * 100) : ''; }
  function ruOf(code, F) { var h = H[code]; return H4[code.slice(0, 4)] || (h ? h[1] : (F && F[code]) || X.F[code] || ''); }
  function enOf(code, F) { var h = H[code]; return h ? h[1] : (F && F[code]) || X.F[code] || ''; }
  function seg(items, cur, fn, label) {
    var s = el('div', { class: 'year-seg', role: 'group', 'aria-label': label, "data-hint": label === "Год" ? "Год, за который показаны суммы и доли" : "Весь экспорт страны или только за пределы блока, без торговли внутри него" });
    items.forEach(function (it) {
      s.appendChild(el('button', { type: 'button', 'aria-pressed': String(it[0] === cur), text: it[1], "data-hint": label === "Год" ? "Показать данные за " + it[1] + " год" : (it[0] === "ext" ? "Только экспорт за пределы блока, без торговли внутри него" : "Весь экспорт страны, включая торговлю внутри блока"), onclick: function () { fn(it[0]); render(); } }));
    });
    return s;
  }
  function pname(code) {
    var h = H[code], ru = H4[code.slice(0, 4)];
    var en = h ? h[1] : (X.F[code] || '');
    return el('div', { class: 'pname', "data-hint": (ru ? ru + (en ? " / " + en : "") : en) || code }, [ru || en || code]);
  }
  function yearCells(tr, r, o) {   // r = [ключ, $23, $24, $25]
    tr.appendChild(td(mln(r[o]), 'num'));
    tr.appendChild(td(mln(r[o + 1]), 'num'));
    tr.appendChild(td(el('b', { text: mln(r[o + 2]) }), 'num'));
    tr.appendChild(td(U.deltaEl(r[o + 1], r[o + 2]), 'num'));
    tr.appendChild(td(r[o] > 0 ? U.deltaEl(r[o], r[o + 2]) : el('span', { class: 'small', text: '—' }), 'num'));
  }
  function yearHead() { return [th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Δ 2025 к 2023', 'num')]; }

  function kpi(label, value, noteEl) {
    return el('div', { class: 'kpi' }, [el('div', { class: 'kpi__label', text: label }), el('div', { class: 'kpi__value', text: value }),
      el('div', { class: 'kpi__note' }, [noteEl])]);
  }

  /* ---------- Куда экспортирует ---------- */
  function destCard(E, y) {
    var ext = state.scope === 'ext';
    var all = E.d.filter(function (r) { return !ext || !r[4]; }).slice().sort(function (a, b) { return b[1 + y] - a[1 + y]; });
    var rows = all.slice(0, 10);
    var base = (ext ? E.x : E.t)[y];
    var t = el('table', { class: 'table' });
    t.appendChild(el('thead', null, [el('tr', null, [th('Страна'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Доля', 'num')])]));
    var b = el('tbody'), mx = Math.max(1, rows.length ? rows[0][1 + y] : 1);
    rows.forEach(function (r) {
      var tr = el('tr', { class: X.P[r[0]] === KZ_NAME ? 'is-kz' : null });
      var nm = td(X.P[r[0]], 'name'); if (r[4]) nm.appendChild(el('span', { class: 'tag-eu', text: bl(E).s }));
      tr.appendChild(nm);
      tr.appendChild(td(el('div', null, [
        el('i', { class: 'mini', style: 'width:' + Math.max(1, r[1 + y] / mx * 100) + '%' }),
        y > 0 ? el('i', { class: 'mini prev', style: 'width:' + Math.max(1, r[y] / mx * 100) + '%' }) : null
      ]), 'bar-cell'));
      tr.appendChild(td(mln(r[1]), 'num')); tr.appendChild(td(mln(r[2]), 'num')); tr.appendChild(td(mln(r[3]), 'num'));
      tr.appendChild(td(U.deltaEl(r[2], r[3]), 'num'));
      tr.appendChild(td(base ? U.pct(r[1 + y] / base) : '—', 'num'));
      b.appendChild(tr);
    });
    t.appendChild(b);
    var B = bl(E);
    var sub = 'Десять крупнейших покупателей в ' + state.year + (ext ? ', только страны ' + B.out : '; «' + B.s + '» — члены ' + B.g) + '.';
    var ei = state.e, yy = state.year;
    return card('Куда везут', sub, t, [csvBtn('export_' + E.c + '_' + (ext ? 'ext_' : '') + 'countries_' + yy + '.csv',
      ['Место ' + yy, 'Страна', 'Член ' + B.g].concat(yrsHead(), ['Изменение ' + yy + ' к ' + (yy - 1), 'Доля ' + yy + ', %']),
      function () {
        return ensureFull(ei).then(function (F) {
          return F.d.filter(function (r) { return !ext || !r[1]; }).sort(function (a, b) { return b[2 + y] - a[2 + y]; }).map(function (r, i) {
            return [r[2 + y] > 0 ? i + 1 : '', r[0], r[1] ? 'да' : '', r[2], r[3], r[4], y > 0 ? chg(r[1 + y], r[2 + y]) : '', shareCsv(r[2 + y], base)];
          });
        });
      }, 'Скачать CSV (все страны)', 'Скачать все страны-покупатели (не только топ-10) в CSV: экспорт за 2023–2025, изменение и доля (открывается в Excel)')]);
  }

  /* ---------- Что везут: структура по отраслям СВОД (как «Что везут» на странице импорта) ---------- */
  function cap(t) { return t.charAt(0) + t.slice(1).toLowerCase(); }
  function whatCard(E, y) {
    var ext = state.scope === 'ext', IND = (window.COMMON && COMMON.IND) || [];
    var list = ((ext ? E.ix : E.i) || []).filter(function (r) { return r[1 + y] > 0; }).sort(function (a, b) { return b[1 + y] - a[1 + y]; });
    var base = (ext ? E.x : E.t)[y], mx = Math.max(1, list.length ? list[0][1 + y] : 1);
    var t = el('table', { class: 'table' });
    t.appendChild(el('thead', null, [el('tr', null, [th('Промышленность'), th('', 'bar-cell'), th('млн $', 'num'), th('Доля', 'num')])]));
    var b = el('tbody');
    list.slice(0, 12).forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(td(cap(IND[r[0]] || '—'), 'name'));
      tr.appendChild(td(el('i', { class: 'mini', style: 'width:' + Math.max(1, r[1 + y] / mx * 100) + '%' }), 'bar-cell'));
      tr.appendChild(td(U.mln(r[1 + y]), 'num'));
      tr.appendChild(td(base ? U.pct(r[1 + y] / base) : '—', 'num'));
      b.appendChild(tr);
    });
    t.appendChild(b);
    return card('Что везут', 'Структура экспорта по промышленности, ' + state.year + (ext ? ', ' + bl(E).out : '') + '. Классификация СВОД.', t);
  }

  /* ---------- Центральная Азия и ЕАЭС ---------- */
  function regCard(E, y) {
    var self = E.agg ? null : X.P.indexOf(E.n);
    var rows = E.reg.filter(function (r) { return r[0] !== self; }).sort(function (a, b) { return b[1 + y] - a[1 + y]; });
    var sum = [0, 0, 0]; rows.forEach(function (r) { for (var k = 0; k < 3; k++) sum[k] += r[1 + k]; });
    var t = el('table', { class: 'table' });
    t.appendChild(el('thead', null, [el('tr', null, [th('Страна')].concat(yearHead(), [th('Доля в экспорте ' + state.year, 'num')]))]));
    var b = el('tbody');
    rows.forEach(function (r) {
      var tr = el('tr', { class: X.P[r[0]] === KZ_NAME ? 'is-kz' : null });
      tr.appendChild(td(X.P[r[0]], 'name'));
      yearCells(tr, r, 1);
      tr.appendChild(td(E.t[y] ? U.pct(r[1 + y] / E.t[y]) : '—', 'num'));
      b.appendChild(tr);
    });
    var tt = el('tr', { class: 'is-total' }); tt.appendChild(td('Итого ' + rows.length + ' стран', 'name')); yearCells(tt, [0].concat(sum), 1);
    tt.appendChild(td(E.t[y] ? U.pct(sum[y] / E.t[y]) : '—', 'num')); b.appendChild(tt);
    t.appendChild(b);
    return card('Центральная Азия и ЕАЭС', 'Экспорт ' + E.g + ' в страны Центральной Азии и ЕАЭС' + (self !== null ? ' (кроме самой страны).' : ': Казахстан, Кыргызстан, Узбекистан, Таджикистан, Туркменистан, Россию, Беларусь и Армению.'), t);
  }

  /* ---------- Подробности товара по клику: круговые диаграммы ---------- */
  var PAL = ['#00803d', '#003318', '#2563eb', '#7c3aed', '#0891b2', '#17a259', '#d97706', '#b4915a', '#6b7280'];
  var GOLD = '#cca25e', OTHER = '#d5d2cd', open = null, uid = 0;
  function ensureDet() { return window.EUXD ? Promise.resolve() : loadScript('data/eux_d.js'); }
  // rows: [[название, значение, выделить?]], base — 100%
  function pieBlock(title, rows, base) {
    var id = 'eupie' + (++uid);
    var items = [], used = 0, ci = 0;
    rows.slice(0, 8).forEach(function (r) {
      var v = base ? Math.round(r[1] / base * 1000) / 10 : 0; used += v;
      items.push({ name: r[0], value: v, color: r[2] ? GOLD : PAL[ci++ % PAL.length], highlight: !!r[2] });
    });
    if (base && used < 99.9) items.push({ name: 'Прочие', value: Math.round((100 - used) * 10) / 10, color: OTHER });
    var box = el('div', { class: 'eu-pie' }, [el('div', { class: 'eu-pie__title', text: title }),
      el('div', { class: 'chart-split' }, [el('div', { class: 'chart-wrap' }, [el('canvas', { id: id })]), el('ul', { class: 'legend', id: id + 'l' })])]);
    return { el: box, draw: function () { Charts.doughnut(id, id + 'l', items, { cutout: '62%' }); } };
  }
  function detailRow(code, kind, rowVals, y) {
    var E = X.E[state.e], ext = state.scope === 'ext' && kind !== 'kz', isAgg = !!E.agg, B = bl(E);
    var o = (window.EUXD[state.e] || {})[code];
    var cell = el('td', { colspan: '8' });
    if (!o) { cell.appendChild(el('p', { class: 'small', text: 'Нет подробных данных по этому товару.' })); return cell; }
    var base = (ext ? o.tx : o.t)[y];
    var dests = o.d.filter(function (r) { return !ext || !r[4]; }).sort(function (a, b) { return b[1 + y] - a[1 + y]; });
    var pies = [];
    pies.push(pieBlock('Куда экспортирует' + (ext ? ' (' + B.out + ')' : ''), dests.map(function (r) { return [X.P[r[0]], r[1 + y], X.P[r[0]] === KZ_NAME]; }), base));
    if (isAgg && kind === 'kz' && o.k) {
      pies.push(pieBlock('Кто из стран ' + B.g + ' поставляет в Казахстан', o.k.map(function (r) { return [X.E[r[0]].n, r[1 + y]]; }), rowVals[1 + y]));
    } else if (isAgg && o.s) {
      pies.push(pieBlock('Какие страны ' + B.g + ' экспортируют', o.s.map(function (r) { return [X.E[r[0]].n, r[1 + y]]; }), o.t[y]));
    }
    var t = el('table', { class: 'table' });
    t.appendChild(el('thead', null, [el('tr', null, [th('Страна назначения')].concat(yearHead().slice(0, 4), [th('Доля ' + state.year, 'num')]))]));
    var b = el('tbody');
    dests.slice(0, 10).forEach(function (r) {
      var tr = el('tr', { class: X.P[r[0]] === KZ_NAME ? 'is-kz' : null });
      var nm = td(X.P[r[0]], 'name'); if (r[4]) nm.appendChild(el('span', { class: 'tag-eu', text: B.s })); tr.appendChild(nm);
      tr.appendChild(td(mln(r[1]), 'num')); tr.appendChild(td(mln(r[2]), 'num')); tr.appendChild(td(el('b', { text: mln(r[3]) }), 'num'));
      tr.appendChild(td(U.deltaEl(r[2], r[3]), 'num'));
      tr.appendChild(td(base ? U.pct(r[1 + y] / base) : '—', 'num'));
      b.appendChild(tr);
    });
    t.appendChild(b);
    cell.appendChild(el('div', { class: 'hs-detail__head' }, [
      el('b', { text: 'ТН ВЭД ' + code + ' · экспорт ' + (isAgg ? B.g : E.g) + ', ' + state.year }),
      el('span', { class: 'small' }, ['Всего: ' + U.money(base) + (ext ? ' ' + B.out : '') + ' · ',
        el('a', { href: 'markets.html?hs=' + code, "data-hint": "Открыть этот товар в разделе «Импорт ЕС, ЕАЭС и ЦА»", text: 'кто импортирует этот товар →' })])
    ]));
    cell.appendChild(el('div', { class: 'eu-pies' + (pies.length > 1 ? ' is-two' : '') }, pies.map(function (p) { return p.el; })));
    cell.appendChild(el('div', { class: 'card__body--flush eu-det-table' }, [t]));
    cell._draw = function () { pies.forEach(function (p) { p.draw(); }); };
    return cell;
  }
  function toggleDetail(tr, code, kind, r, y) {
    var old = document.getElementById('euDetail');
    if (old) { old.remove(); document.querySelectorAll('#eux tr.is-sel').forEach(function (x) { x.classList.remove('is-sel'); }); }
    var key = kind + code;
    if (open === key) { open = null; return; }
    open = key; tr.classList.add('is-sel');
    var row = el('tr', { id: 'euDetail', class: 'hs-detail' }, [el('td', { colspan: '8' }, [el('p', { class: 'small', text: 'Загрузка…' })])]);
    tr.after(row);
    ensureDet().then(function () {
      if (open !== key || !document.getElementById('euDetail')) return;
      var cell = detailRow(code, kind, r, y);
      row.replaceChildren(cell);
      if (cell._draw) cell._draw();
    }).catch(function (e) { row.firstChild.textContent = e.message; });
  }

  /* ---------- Товары ---------- */
  function prodCard(list, y, title, sub, key, fname, kind) {
    var f = state[key].trim().toLowerCase();
    var input = el('input', { class: 'filter', type: 'search', placeholder: 'Фильтр: код или слово', value: state[key], "data-hint": "Оставить в таблице только товары с этим кодом или словом в названии", 'aria-label': 'Фильтр товаров' });
    var body = el('div');
    function draw() {
      var rows = list.slice().sort(function (a, b) { return b[1 + y] - a[1 + y]; }).filter(function (r) {
        if (!f) return true;
        var h = H[r[0]]; var hay = (r[0] + ' ' + (H4[r[0].slice(0, 4)] || '') + ' ' + (h ? h[1] : X.F[r[0]] || '')).toLowerCase();
        return hay.indexOf(f) >= 0;
      });
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('#'), th('Код'), th('Товар')].concat(yearHead()))]));
      var b = el('tbody');
      rows.forEach(function (r, i) {
        var tr = U.clickable(el("tr", { "data-hint": "Нажмите, чтобы увидеть, в какие страны уходит этот товар и кто ещё его экспортирует" }), function () { toggleDetail(tr, r[0], kind, r, y); });
        tr.appendChild(td(String(i + 1), 'pos'));
        tr.appendChild(td(el('span', { class: 'code', text: r[0] })));
        tr.appendChild(td(pname(r[0])));
        yearCells(tr, r, 1);
        b.appendChild(tr);
      });
      if (!rows.length) b.appendChild(el('tr', null, [el('td', { colspan: '8', class: 'empty', text: 'Ничего не найдено.' })]));
      t.appendChild(b);
      body.replaceChildren(t);
      open = null;
    }
    input.addEventListener('input', function () { state[key] = input.value; f = input.value.trim().toLowerCase(); draw(); });
    draw();
    var ei = state.e, E = X.E[ei], B = bl(E), ext = state.scope === 'ext' && kind !== 'kz', yy = state.year;
    var base = kind === 'kz' ? 0 : (ext ? E.x : E.t)[y];
    return card(title, sub, body, [input, csvBtn(fname.replace('.csv', (ext ? '_ext' : '') + '_' + yy + '.csv'),
      function () {
        var h = ['Место ' + yy, 'Код HS6', 'Товар (HS4, рус.)', 'Товар (Comtrade, англ.)'];
        if (kind === 'kz') return h.concat(X.years.map(function (v) { return 'В Казахстан ' + v + ', $'; }), ['Изменение ' + yy + ' к ' + (yy - 1)]);
        return h.concat(X.years.map(function (v) { return 'Весь экспорт ' + v + ', $'; }), X.years.map(function (v) { return B.out.charAt(0).toUpperCase() + B.out.slice(1) + ' ' + v + ', $'; }),
          ['Изменение ' + yy + ' к ' + (yy - 1), 'Доля ' + yy + ', %']);
      },
      function () {
        return ensureFull(ei).then(function (F) {
          var o = kind === 'kz' ? 1 : (ext ? 4 : 1), f = state[key].trim().toLowerCase();
          var rows = (kind === 'kz' ? F.k : F.p).filter(function (r) {
            if (!f) return true;
            return (r[0] + ' ' + ruOf(r[0], F.F) + ' ' + enOf(r[0], F.F)).toLowerCase().indexOf(f) >= 0;
          }).sort(function (a, b) { return b[o + y] - a[o + y]; });
          return rows.map(function (r, i) {
            var head = [r[o + y] > 0 ? i + 1 : '', r[0], ruOf(r[0], F.F), enOf(r[0], F.F)];
            if (kind === 'kz') return head.concat([r[1], r[2], r[3], y > 0 ? chg(r[y], r[1 + y]) : '']);
            return head.concat([r[1], r[2], r[3], r[4], r[5], r[6], y > 0 ? chg(r[o + y - 1], r[o + y]) : '', shareCsv(r[o + y], base)]);
          });
        });
      }, 'Скачать CSV (все товары)', 'Скачать все товарные позиции HS6 (не только те, что в таблице) в CSV: стоимость за 2023–2025, изменение и доля. Если в фильтре есть текст — только подходящие товары')]);
  }

  /* ---------- Список стран слева (как на странице «Импорт ЕС, ЕАЭС и ЦА») ---------- */
  var REG = [['eu', 'ЕС'], ['ca', 'ЦА'], ['eaeu', 'ЕАЭС']];
  function renderRail() {
    rail.innerHTML = '';
    var toggle = el('button', { type: 'button', class: 'btn btn--outline rail__toggle', "data-hint": "Показать или скрыть список стран",
      'aria-expanded': String(!rail.classList.contains('closed')), text: 'Выбрать страну',
      onclick: function () { rail.classList.toggle('closed'); toggle.setAttribute('aria-expanded', String(!rail.classList.contains('closed'))); } });
    rail.appendChild(toggle);
    var groups = el('div', { class: 'rail__groups' });
    rail.appendChild(groups);
    groups.appendChild(el('button', { type: 'button', class: 'rail__item', text: 'Все экспортёры', "data-hint": "Сводка: экспорт всех стран ЕС, Центральной Азии и ЕАЭС",
      'aria-current': String(state.view === 'overview'), onclick: function () { state.view = 'overview'; render(); } }));
    var segR = el('div', { class: 'rail__regions', role: 'group', 'aria-label': 'Регион' });
    REG.forEach(function (g) {
      segR.appendChild(el('button', { type: 'button', text: g[1], "data-hint": "Показать страны-экспортёры: " + BL[g[0]].list, 'aria-pressed': String(state.region === g[0]),
        onclick: function () { state.region = g[0]; renderRail(); } }));
    });
    groups.appendChild(segR);
    var y = yi(), ext = state.scope === 'ext';
    var items = [];
    X.E.forEach(function (e, i) { if ((e.grp || 'eu') === state.region) items.push(i); });
    var agg = items.filter(function (i) { return X.E[i].agg; }), cs = items.filter(function (i) { return !X.E[i].agg; });
    function item(i, label) {
      var e = X.E[i], v = (ext ? e.x : e.t)[y] || 0;
      return el('button', { type: 'button', class: 'rail__item', 'aria-current': String(state.view === 'country' && state.e === i), "data-hint": "Открыть экспорт: куда и что продаёт",
        onclick: function () { openExporter(i); window.scrollTo({ top: root.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' }); } }, [
        label || e.n,
        e.m && !e.agg ? el('span', { class: 'rail__mirror', "data-hint": "Зеркальные данные: экспорт оценён по импорту стран-партнёров", text: 'зеркально' }) : null,
        label ? null : el('span', { class: 'rail__bar', style: 'width:' + Math.max(2, v / mx * 100) + '%' })
      ]);
    }
    var mx = Math.max.apply(null, cs.map(function (i) { return (ext ? X.E[i].x : X.E[i].t)[y] || 0; }).concat([1]));
    agg.forEach(function (i) { groups.appendChild(item(i, X.E[i].n)); });
    groups.appendChild(el('div', { class: 'rail__title', text: BL[state.region].list + ' · ' + cs.length }));
    cs.sort(function (a, b) { return X.E[a].n.localeCompare(X.E[b].n, 'ru'); }).forEach(function (i) { groups.appendChild(item(i)); });
  }

  function openExporter(i) { state.view = 'country'; state.e = i; state.pf = state.kf = ''; render(); }

  /* ---------- Сводка: все экспортёры по регионам (как «Все рынки» на странице импорта) ---------- */
  var REG_NAME = { eu: 'Европейский союз', ca: 'Центральная Азия', eaeu: 'ЕАЭС' };
  function plural(n, one, few, many) { var m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? few : many; }
  function renderOverview() {
    var y = yi(), ext = state.scope === 'ext';
    function tv(e) { return ext ? e.x : e.t; }
    var all = X.E.map(function (e, i) { return i; }).filter(function (i) { return !X.E[i].agg; });
    var total = all.reduce(function (a, i) { return a + (tv(X.E[i])[y] || 0); }, 0);
    var table = el('table', { class: 'table' });
    table.appendChild(el('thead', null, [el('tr', null, [
      th('Экспортёр'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Δ 2025 к 2023', 'num'), th('Крупнейший покупатель'), th('Доля', 'num')
    ])]));
    var tbody = el('tbody');
    REG.forEach(function (g) {
      var gi = all.filter(function (i) { return (X.E[i].grp || 'eu') === g[0]; }).sort(function (a, b) { return (tv(X.E[b])[y] || 0) - (tv(X.E[a])[y] || 0); });
      if (!gi.length) return;
      var agg = X.E.map(function (e, i) { return i; }).filter(function (i) { return X.E[i].agg && (X.E[i].grp || 'eu') === g[0]; })[0];
      var s = [0, 1, 2].map(function (k) { return gi.reduce(function (a, i) { return a + (tv(X.E[i])[k] || 0); }, 0); });
      var gmx = Math.max.apply(null, gi.map(function (i) { return tv(X.E[i])[y] || 0; }).concat([1]));
      var hr = agg != null ? U.clickable(el('tr', { class: 'grp-head grp-' + g[0] }), function () { openExporter(agg); }, 'Нажмите, чтобы открыть экспорт региона в целом') : el('tr', { class: 'grp-head grp-' + g[0] });
      hr.appendChild(td(el('span', null, [el('b', { text: REG_NAME[g[0]] }), el('span', { class: 'grp-n', text: ' · ' + gi.length + ' ' + plural(gi.length, 'страна', 'страны', 'стран') })]), 'name'));
      hr.lastChild.colSpan = 2;
      [0, 1, 2].forEach(function (k) { hr.appendChild(td(s[k] ? U.mln(s[k]) : '—', 'num')); });
      hr.appendChild(td(U.deltaEl(s[1], s[2]), 'num'));
      hr.appendChild(td(s[0] ? U.deltaEl(s[0], s[2]) : '—', 'num'));
      hr.appendChild(td('')); hr.appendChild(td('', 'num'));
      tbody.appendChild(hr);
      gi.forEach(function (i) {
        var e = X.E[i], v = tv(e);
        var tr = U.clickable(el('tr', { class: 'grp-row grp-' + g[0] }), function () { openExporter(i); }, 'Нажмите, чтобы открыть экспорт этой страны: покупатели, отрасли и товары');
        tr.appendChild(td(el('b', { text: e.n }), 'name'));
        if (e.m) tr.lastChild.appendChild(el('span', { class: 'small', "data-hint": "У страны нет своих данных об экспорте: он оценён по импорту её партнёров", text: ' · зеркальные данные' }));
        tr.appendChild(td(el('i', { class: 'mini', style: 'width:' + Math.max(1, (v[y] || 0) / gmx * 100) + '%' }), 'bar-cell'));
        [0, 1, 2].forEach(function (k) { tr.appendChild(td(v[k] ? U.mln(v[k]) : '—', 'num')); });
        tr.appendChild(td(U.deltaEl(v[1], v[2]), 'num'));
        tr.appendChild(td(v[0] ? U.deltaEl(v[0], v[2]) : '—', 'num'));
        var big = e.d.filter(function (r) { return !ext || !r[4]; }).sort(function (a, b) { return b[1 + y] - a[1 + y]; })[0];
        tr.appendChild(td(big ? X.P[big[0]] : '—'));
        tr.appendChild(td(big && v[y] ? U.pct(big[1 + y] / v[y]) : '—', 'num'));
        tbody.appendChild(tr);
      });
    });
    table.appendChild(tbody);
    var frag = document.createDocumentFragment();
    frag.appendChild(el('p', { class: 'lead', style: 'margin-top:0', text: 'Выберите страну слева или в таблице. Здесь — размер экспорта каждой страны в ' + state.year + ' году' +
      (ext ? ' за пределы своего блока (ЕС, ЦА или ЕАЭС)' : '') + '; по клику откроются покупатели, структура по отраслям и товары HS6. Строка региона открывает регион в целом.' }));
    frag.appendChild(el('div', { class: 'toolbar' }, [
      seg(X.years.slice().reverse().map(function (yy) { return [yy, String(yy)]; }), state.year, function (v) { state.year = v; }, 'Год'),
      seg([['all', 'Весь экспорт'], ['ext', 'За пределы блока']], state.scope, function (v) { state.scope = v; }, 'Охват'),
      el('span', { class: 'small', text: 'Экспортёров: ' + all.length + ' · общий экспорт' + (ext ? ' за пределы блоков' : '') + ': ' + U.money(total) })
    ]));
    frag.appendChild(el('section', { class: 'card' }, [el('div', { class: 'card__body card__body--flush' }, [table])]));
    frag.appendChild(el('p', { class: 'small', text: 'Источник: UN Comtrade, данные стран-экспортёров, 2023–2025, цены FOB; для стран без собственной статистики — зеркальные данные. Кыргызстан показан в Центральной Азии. Экспорт Казахстана — на странице «Экспорт Казахстана».' }));
    root.replaceChildren(frag);
  }

  function syncUrl() {
    if (!history.replaceState || !X) return;
    var sp = new URLSearchParams();
    if (state.view === 'country' && X.E[state.e]) sp.set('c', X.E[state.e].c);
    if (state.year !== X.years[X.years.length - 1]) sp.set('year', String(state.year));
    if (state.scope !== 'all') sp.set('scope', state.scope);
    if (state.view === 'search' && state.q) sp.set('q', state.q);
    var qs = sp.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  }

  function renderSearch() {
    var qv = (state.q || '').trim().toLowerCase();
    var y = yi(), ext = state.scope === 'ext';
    var hits = [];
    if (qv.length >= 2) {
      var words = qv.split(/\s+/);
      var digits = /^\d+$/.test(qv);
      X.E.forEach(function (E, ei) {
        if (E.agg) return;
        var list = ext ? E.px : E.p;
        for (var i = 0; i < list.length; i++) {
          var r = list[i], code = r[0];
          var ok = digits ? code.indexOf(qv) === 0 :
            words.every(function (w) {
              var hay = (code + ' ' + ruOf(code) + ' ' + enOf(code)).toLowerCase();
              return hay.indexOf(w) >= 0;
            });
          if (ok) hits.push({ ei: ei, E: E, r: r });
        }
      });
      hits.sort(function (a, b) { return (b.r[1 + y] || 0) - (a.r[1 + y] || 0); });
    }
    var frag = document.createDocumentFragment();
    frag.appendChild(el('div', { class: 'crumb' }, [
      el('button', { type: 'button', text: 'Все экспортёры', onclick: function () { state.view = 'overview'; state.q = ''; if (searchInput) searchInput.value = ''; render(); } }),
      ' › Поиск товара'
    ]));
    frag.appendChild(el('h2', { class: 'view-title', text: 'Поиск по экспортируемым товарам: «' + state.q + '»' }));
    frag.appendChild(el('div', { class: 'toolbar' }, [
      seg(X.years.slice().reverse().map(function (yy) { return [yy, String(yy)]; }), state.year, function (v) { state.year = v; }, 'Год'),
      seg([['all', 'Весь экспорт'], ['ext', 'За пределы блока']], state.scope, function (v) { state.scope = v; }, 'Охват'),
      el('span', { class: 'small', text: 'Найдено совпадений (топ-50 товаров каждой страны): ' + hits.length })
    ]));
    if (!hits.length) {
      frag.appendChild(el('p', { class: 'empty', text: 'Ничего не найдено среди ведущих экспортных позиций. Попробуйте другой код ТН ВЭД (2–6 знаков) или слово.' }));
    } else {
      var shown = hits.slice(0, 80);
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('Код HS6'), th('Товар'), th('Экспортёр')].concat(yearHead()))]));
      var tb = el('tbody');
      shown.forEach(function (it) {
        var tr = U.clickable(el('tr'), function () {
          state.view = 'country'; state.e = it.ei; state.pf = it.r[0]; state.kf = '';
          render();
        }, 'Открыть экспорт ' + it.E.g + ' с фильтром по товару ' + it.r[0]);
        tr.appendChild(td(el('code', { text: it.r[0] })));
        tr.appendChild(td(pname(it.r[0])));
        tr.appendChild(td(el('b', { text: it.E.n }), 'name'));
        yearCells(tr, it.r, 1);
        tb.appendChild(tr);
      });
      t.appendChild(tb);
      frag.appendChild(card('Кто экспортирует найденные товары', 'Показаны первые ' + shown.length + ' из ' + hits.length + ' строк (по ' + state.year + ' году). Нажмите на строку, чтобы открыть экспорт страны с фильтром по этому товару.', t));
    }
    root.replaceChildren(frag);
  }

  /* ---------- Страница ---------- */
  function render() {
    syncUrl();
    if (state.view === 'search') { renderRail(); renderSearch(); return; }
    if (state.view === 'overview') { renderRail(); renderOverview(); return; }
    var E = X.E[state.e], y = yi(), ext = state.scope === 'ext', B = bl(E), kzE = isKZ(E);
    var tot = ext ? E.x : E.t;
    var kz = E.reg.filter(function (r) { return X.P[r[0]] === KZ_NAME; })[0] || [0, 0, 0, 0];
    var te = E.te || [0, 0, 0];

    state.region = E.grp || 'eu';
    renderRail();
    var crumbEl = el('div', { class: 'crumb' }, [el('button', { type: 'button', text: 'Все экспортёры', onclick: function () { state.view = 'overview'; render(); } }), ' › ' + E.n]);
    var bar = el('div', { class: 'toolbar' }, [
      seg(X.years.slice().reverse().map(function (yy) { return [yy, String(yy)]; }), state.year, function (v) { state.year = v; }, 'Год'),
      seg([['all', 'Весь экспорт'], ['ext', 'За пределы ' + B.s]], state.scope, function (v) { state.scope = v; }, 'Охват')
    ]);
    var prev = y > 0 ? tot[y - 1] : 0;
    var sentence = 'В ' + state.year + ' году — ' + U.money(tot[y]) + (ext ? ' ' + B.out : '');
    if (y > 0 && prev > 0) sentence += ', на ' + U.nf1.format(Math.abs(tot[y] / prev - 1) * 100) + '% ' + (tot[y] >= prev ? 'больше' : 'меньше') + ', чем в ' + X.years[y - 1];
    if (y !== 0 && tot[0] > 0) sentence += ' (в ' + X.years[0] + ' году — ' + U.money(tot[0]) + ')';
    if (y === 0 && tot[1] > 0) sentence += ' (в ' + X.years[1] + ' году — ' + U.money(tot[1]) + ')';
    sentence += '.';
    var big = (E.d.filter(function (r) { return !ext || !r[4]; }).slice().sort(function (a, b) { return b[1 + y] - a[1 + y]; })[0]);
    if (big && tot[y]) sentence += ' Крупнейший покупатель — ' + X.P[big[0]] + ' (' + U.pct(big[1 + y] / tot[y]) + ').';
    if (!ext && E.t[y]) sentence += ' За пределы ' + B.s + ' — ' + U.pct(E.x[y] / E.t[y]) + ' экспорта, остальное — торговля внутри ' + B.g + '.';
    if (!kzE) sentence += ' В Казахстан — ' + U.money(kz[1 + y]) + (y > 0 && kz[y] > 0 ? ' (' + U.deltaText(kz[y], kz[1 + y]) + ' к ' + X.years[y - 1] + ')' : '') + '.';
    if (E.b !== 'eu') sentence += ' В страны ЕС — ' + U.money(te[y]) + '.';

    var frag = document.createDocumentFragment();
    frag.appendChild(crumbEl);
    frag.appendChild(el('h2', { class: 'view-title', text: 'Экспорт ' + E.g }));
    frag.appendChild(el('p', { class: 'lead', text: sentence }));
    if (E.agg) frag.appendChild(el('p', { class: 'note', text: E.n + ' — сумма экспорта стран блока' + (E.b === 'eu' ? ' (27 стран)' : ' без Казахстана (экспорт Казахстана — на странице «Экспорт Казахстана»); поставки в Казахстан входят в торговлю внутри блока') + '. В режиме «Весь экспорт» сюда входит и торговля стран блока между собой; чтобы увидеть, что блок продаёт остальному миру, выберите «За пределы ' + B.s + '».' +
      (E.m ? ' Часть стран блока не публикует детальную статистику экспорта — их экспорт оценён зеркально, по импорту стран-партнёров.' : '') + (E.b === 'eaeu' ? ' Торговля между Россией и Беларусью в данных отсутствует (обе страны не отчитываются в UN Comtrade).' : '') }));
    else if (E.m) frag.appendChild(el('p', { class: 'note', text: E.n + ' не публикует детальную статистику экспорта в UN Comtrade: экспорт оценён зеркально — по данным стран-партнёров об импорте из ' + E.g + '. Это оценка: импорт учитывается в ценах CIF (с доставкой), а часть партнёров не отчитывается.' + (E.c === '112' ? ' Россия, главный покупатель белорусских товаров, не передаёт данные в UN Comtrade, поэтому поставки в Россию здесь не учтены и экспорт Беларуси сильно занижен.' : '') + (E.c === '643' ? ' Сама Россия и Беларусь не передают данные в UN Comtrade, поэтому поставки России в Беларусь здесь не учтены.' : '') }));
    frag.appendChild(bar);
    frag.appendChild(el('div', { class: 'grid-2 grid-market' }, [destCard(E, y), whatCard(E, y)]));
    frag.appendChild(regCard(E, y));
    var who = E.agg ? B.g : E.g;
    frag.appendChild(prodCard(ext ? E.px : E.p, y, 'Какие товары (HS6)', 'Топ-50 товаров по 2025 году' + (ext ? ', экспорт ' + B.out + '.' : ', весь экспорт.') + ' Нажмите на строку — откроются диаграммы: куда идёт товар' + (E.agg ? ' и какие страны ' + B.g + ' его экспортируют.' : '.'), 'pf', 'export_' + E.c + '_products.csv', 'p'));
    if (!kzE) frag.appendChild(prodCard(E.kz, y, 'Что ' + nom(E) + ' поставляет в Казахстан', 'Топ-30 товаров по 2025 году. Сравните с импортом Казахстана: это ниши, где казахстанские производители конкурируют с поставщиками из ' + who + '. Нажмите на строку — откроются диаграммы' + (E.agg ? ': кто из стран ' + B.g + ' поставляет товар в Казахстан.' : '.'), 'kf', 'export_' + E.c + '_to_kz.csv', 'kz'));
    frag.appendChild(el('p', { class: 'small', text: 'Источник: UN Comtrade, данные стран-экспортёров (flow X), ТН ВЭД до 6 знаков, 2023–2025. Стоимость в долларах США, цены FOB. Для стран без собственной статистики — зеркальные данные (импорт стран-партнёров, цены CIF).' }));
    root.replaceChildren(frag);
  }

  if (searchForm && searchInput) {
    var sTmr;
    searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = searchInput.value.trim();
      if (v.length >= 2) { state.q = v; state.view = 'search'; render(); }
    });
    searchInput.addEventListener('input', function () {
      clearTimeout(sTmr);
      sTmr = setTimeout(function () {
        var v = searchInput.value.trim();
        if (v.length >= 2) { state.q = v; state.view = 'search'; render(); }
        else if (state.view === 'search') { state.q = ''; state.view = 'overview'; render(); }
      }, 220);
    });
  }

  loadScript('data/eux.js').then(function () {
    X = window.EUX;
    var sp = new URLSearchParams(location.search);
    var qy = +(sp.get('year') || 0);
    if (X.years.indexOf(qy) >= 0) state.year = qy;
    var qs = sp.get('scope');
    if (qs === 'ext' || qs === 'all') state.scope = qs;
    var qc = sp.get('c');
    if (qc) {
      for (var i = 0; i < X.E.length; i++) {
        if (X.E[i].c === qc) { state.view = 'country'; state.e = i; state.region = X.E[i].grp || 'eu'; break; }
      }
    }
    var qq = (sp.get('q') || '').trim();
    if (qq.length >= 2) { state.q = qq; state.view = 'search'; if (searchInput) searchInput.value = qq; }
    return loadScript('data/common.js').then(function () {
      (window.COMMON.H || []).forEach(function (h) { H[h[0]] = h; });
      H4 = window.COMMON.H4 || {};
    }, function () { /* без справочника покажем английские названия */ });
  }).then(render).catch(function (e) { root.replaceChildren(el('p', { class: 'empty', text: e.message })); });
})();

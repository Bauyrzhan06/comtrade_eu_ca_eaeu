/* ============================================================
   eu_export.js — страница «Экспорт ЕС»
   Данные: data/eux.js (window.EUX, строит 6_build_eu_export.py)
           data/common.js (названия товаров, для русских названий HS4)
   ============================================================ */
(function () {
  'use strict';

  var U = window.Util, el = U.el;
  var DATA_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
  var root = document.getElementById('eux');
  var X, H = {}, H4 = {};
  var KZ_NAME = 'Казахстан';
  var state = { e: 0, scope: 'all', year: 2025, pf: '', kf: '' };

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
  function th(t, c) { return el('th', { class: c || null, text: t }); }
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
  function csvBtn(name, head, rows) {
    return el('button', { class: 'btn btn--outline btn--sm', type: 'button', text: 'Скачать CSV', onclick: function () { U.downloadCsv(name, head, rows()); } });
  }
  function seg(items, cur, fn, label) {
    var s = el('div', { class: 'year-seg', role: 'group', 'aria-label': label });
    items.forEach(function (it) {
      s.appendChild(el('button', { type: 'button', 'aria-pressed': String(it[0] === cur), text: it[1], onclick: function () { fn(it[0]); render(); } }));
    });
    return s;
  }
  function pname(code) {
    var h = H[code], ru = H4[code.slice(0, 4)];
    var en = h ? h[1] : (X.F[code] || '');
    return el('div', { class: 'pname', title: (ru ? ru + (en ? ' / ' + en : '') : en) || code }, [ru || en || code]);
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
    var rows = E.d.filter(function (r) { return !ext || !r[4]; }).slice().sort(function (a, b) { return b[1 + y] - a[1 + y]; }).slice(0, 25);
    var base = (ext ? E.x : E.t)[y];
    var kzIn = rows.some(function (r) { return X.P[r[0]] === KZ_NAME; });
    var t = el('table', { class: 'table' });
    t.appendChild(el('thead', null, [el('tr', null, [th('#'), th('Страна назначения'), th('', 'bar-cell')].concat(yearHead(), [th('Доля ' + state.year, 'num')]))]));
    var b = el('tbody'), mx = Math.max(1, rows.length ? rows[0][1 + y] : 1);
    rows.forEach(function (r, i) {
      var tr = el('tr', { class: X.P[r[0]] === KZ_NAME ? 'is-kz' : null });
      tr.appendChild(td(String(i + 1), 'rk'));
      var nm = td(X.P[r[0]], 'name'); if (r[4]) nm.appendChild(el('span', { class: 'tag-eu', text: 'ЕС' }));
      tr.appendChild(nm);
      tr.appendChild(td(el('i', { class: 'mini', style: 'width:' + Math.max(1, r[1 + y] / mx * 100) + '%' }), 'bar-cell'));
      yearCells(tr, r, 1);
      tr.appendChild(td(base ? U.pct(r[1 + y] / base) : '—', 'num'));
      b.appendChild(tr);
    });
    t.appendChild(b);
    var sub = (ext ? 'Только страны за пределами ЕС. ' : 'Все страны, включая других членов ЕС (помечены «ЕС»). ') + 'Топ-25 по ' + state.year + ' году.' +
      (kzIn ? '' : ' Казахстан не входит в топ-25 — см. блок «Центральная Азия и ЕАЭС».');
    return card('Куда экспортирует ' + E.g, sub, t, [csvBtn('eu_export_' + E.c + '_destinations.csv', ['Страна', 'ЕС', '2023, $', '2024, $', '2025, $'],
      function () { return rows.map(function (r) { return [X.P[r[0]], r[4] ? 'да' : '', r[1], r[2], r[3]]; }); })]);
  }

  /* ---------- Центральная Азия и ЕАЭС ---------- */
  function regCard(E, y) {
    var rows = E.reg.slice().sort(function (a, b) { return b[1 + y] - a[1 + y]; });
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
    var tt = el('tr', { class: 'is-total' }); tt.appendChild(td('Итого 8 стран', 'name')); yearCells(tt, [0].concat(sum), 1);
    tt.appendChild(td(E.t[y] ? U.pct(sum[y] / E.t[y]) : '—', 'num')); b.appendChild(tt);
    t.appendChild(b);
    return card('Центральная Азия и ЕАЭС', 'Экспорт ' + E.g + ' в Казахстан, Кыргызстан, Узбекистан, Таджикистан, Туркменистан, Россию, Беларусь и Армению.', t);
  }

  /* ---------- Товары ---------- */
  function prodCard(list, y, title, sub, key, fname) {
    var f = state[key].trim().toLowerCase();
    var input = el('input', { class: 'filter', type: 'search', placeholder: 'Фильтр: код или слово', value: state[key], 'aria-label': 'Фильтр товаров' });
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
        var tr = el('tr');
        tr.appendChild(td(String(i + 1), 'rk'));
        tr.appendChild(td(el('a', { class: 'code', href: 'markets.html?hs=' + r[0], title: 'Открыть товар в разделе «Рынки»: кто его импортирует', text: r[0] })));
        tr.appendChild(td(pname(r[0])));
        yearCells(tr, r, 1);
        b.appendChild(tr);
      });
      if (!rows.length) b.appendChild(el('tr', null, [el('td', { colspan: '8', class: 'empty', text: 'Ничего не найдено.' })]));
      t.appendChild(b);
      body.replaceChildren(t);
    }
    input.addEventListener('input', function () { state[key] = input.value; f = input.value.trim().toLowerCase(); draw(); });
    draw();
    return card(title, sub, body, [input, csvBtn(fname, ['Код', 'Товар', '2023, $', '2024, $', '2025, $'],
      function () { return list.map(function (r) { var h = H[r[0]]; return [r[0], H4[r[0].slice(0, 4)] || (h ? h[1] : X.F[r[0]] || ''), r[1], r[2], r[3]]; }); })]);
  }

  /* ---------- Страница ---------- */
  function render() {
    var E = X.E[state.e], y = yi(), ext = state.scope === 'ext';
    var tot = ext ? E.x : E.t;
    var kz = E.reg.filter(function (r) { return X.P[r[0]] === KZ_NAME; })[0] || [0, 0, 0, 0];

    var sel = el('select', { 'aria-label': 'Страна ЕС', onchange: function () { state.e = +this.value; render(); } });
    X.E.forEach(function (e, i) { sel.appendChild(el('option', { value: String(i), selected: i === state.e, text: e.n })); });
    var bar = el('div', { class: 'toolbar' }, [
      el('label', null, ['Экспортёр', sel]),
      seg([['all', 'Весь экспорт'], ['ext', 'За пределы ЕС']], state.scope, function (v) { state.scope = v; }, 'Охват'),
      seg(X.years.map(function (yy) { return [yy, String(yy)]; }), state.year, function (v) { state.year = v; }, 'Год')
    ]);

    var prev = y > 0 ? tot[y - 1] : 0;
    var kpis = el('div', { class: 'kpi-row' }, [
      kpi((ext ? 'Экспорт за пределы ЕС, ' : 'Экспорт, ') + state.year, U.money(tot[y]), y > 0 ? el('span', null, ['к ' + X.years[y - 1] + ': ', U.deltaEl(prev, tot[y])]) : el('span', { text: 'первый год ряда' })),
      kpi('Доля экспорта за пределы ЕС', E.t[y] ? U.pct(E.x[y] / E.t[y]) : '—', el('span', { text: 'остальное — торговля внутри ЕС' })),
      kpi('Экспорт в Казахстан, ' + state.year, U.money(kz[1 + y]), y > 0 ? el('span', null, ['к ' + X.years[y - 1] + ': ', U.deltaEl(kz[y], kz[1 + y])]) : el('span', { text: U.pct(tot[y] ? kz[1 + y] / E.t[y] : 0) + ' всего экспорта' })),
      kpi('Изменение 2025 к 2023', U.deltaText(tot[0], tot[2]), el('span', { text: U.money(tot[0]) + ' → ' + U.money(tot[2]) }))
    ]);

    var frag = document.createDocumentFragment();
    frag.appendChild(bar);
    frag.appendChild(kpis);
    if (state.e === 0) frag.appendChild(el('p', { class: 'note', text: 'ЕС в целом — сумма экспорта 27 стран. В режиме «Весь экспорт» сюда входит и торговля стран ЕС между собой; чтобы увидеть, что ЕС продаёт остальному миру, выберите «За пределы ЕС».' }));
    frag.appendChild(destCard(E, y));
    frag.appendChild(regCard(E, y));
    frag.appendChild(prodCard(ext ? E.px : E.p, y, 'Что экспортирует ' + E.g, 'Топ-50 товаров по 2025 году' + (ext ? ', экспорт за пределы ЕС.' : ', весь экспорт.') + ' Нажмите на код, чтобы открыть товар в разделе «Рынки».', 'pf', 'eu_export_' + E.c + '_products.csv'));
    frag.appendChild(prodCard(E.kz, y, 'Что ' + (state.e === 0 ? 'ЕС' : E.n) + ' поставляет в Казахстан', 'Топ-30 товаров по 2025 году. Сравните с импортом Казахстана: это ниши, где казахстанские производители конкурируют с европейскими.', 'kf', 'eu_export_' + E.c + '_to_kz.csv'));
    frag.appendChild(el('p', { class: 'small', text: 'Источник: UN Comtrade, данные стран-экспортёров (flow X), ТН ВЭД до 6 знаков, 2023–2025. Стоимость в долларах США, цены FOB.' }));
    root.replaceChildren(frag);
  }

  loadScript('data/eux.js').then(function () {
    X = window.EUX;
    return loadScript('data/common.js').then(function () {
      (window.COMMON.H || []).forEach(function (h) { H[h[0]] = h; });
      H4 = window.COMMON.H4 || {};
    }, function () { /* без справочника покажем английские названия */ });
  }).then(render).catch(function (e) { root.replaceChildren(el('p', { class: 'empty', text: e.message })); });
})();

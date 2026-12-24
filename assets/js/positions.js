/* ============================================================
   positions.js — страница «Анализ товарных позиций»
   Данные: data/pos/index.js (window.POS_INDEX) и data/pos/c_<код>.js (window.POS[код]),
           строит 7_build_positions.py; названия товаров — data/common.js
   Категории: A — рост действующих поставок, B — новые рынки, C — новые товары (внутренний ключ V), D — новые производства
   ============================================================ */
(function () {
  'use strict';

  var U = window.Util, el = U.el;
  var DATA_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
  var root = document.getElementById('pos');
  var H = {}, H4 = {}, SUB = [], IND = [];
  var TOP = 30;
  var GROUPS = [['eaeu', 'ЕАЭС (вкл. РФ)'], ['ca', 'Центральная Азия (вкл. УЗ)'], ['eu', 'Европейский союз']];
  var state = { c: null, f: { A: '', B: '', V: '', D: '' }, t: '', ind: '', sanc: 'all' };
  var SDB = window.SANCTIONS_DB || { codes: {}, protectionism: {} };
  function getSanc(code) { return (window.SANCTIONS_DB && window.SANCTIONS_DB.codes && window.SANCTIONS_DB.codes[code]) || null; }
  function getProt(cc, code) {
    var list = (window.SANCTIONS_DB && window.SANCTIONS_DB.protectionism && window.SANCTIONS_DB.protectionism[cc]) || [];
    for (var i = 0; i < list.length; i++) if (code.indexOf(list[i][0]) === 0) return list[i];
    return null;
  }
  function indOf(code) { var h = H[code]; return h ? h[2] : -1; }
  /* уровень передела (РЭЦ-2): R — сырьё; L, M, H — низкий, средний, высокий передел; O — прочие несырьевые */
  var LVL_NAME = { R: 'Сырьё (необработанный)', L: 'Низкий передел', M: 'Средний передел', H: 'Высокий передел', O: 'Прочие несырьевые' };
  var TYPES = [['', 'Все товары'], ['R', 'Необработанные (сырьё)'], ['P', 'Обработанные — все'], ['L', 'Обработанные: низкий передел'], ['M', 'Обработанные: средний передел'], ['H', 'Обработанные: высокий передел']];
  function lvlOf(code) { return (window.POS_LVL || {})[code] || 'O'; }
  function typeOk(code) {
    var t = state.t, l = lvlOf(code);
    if (t && !(t === 'P' ? l !== 'R' : l === t)) return false;
    if (state.ind !== '' && String(indOf(code)) !== state.ind) return false;
    var s = getSanc(code);
    if (state.sanc === 'clean' && s) return false;
    if (state.sanc === 'reserve' && !s) return false;
    return true;
  }
  function byType(list) { return (list || []).filter(function (r) { return typeOk(r[0]); }); }

  var CAT = {
    A: { letter: 'A', title: 'Рост действующих поставок', icon: '↗',
         text: 'Казахстан уже поставляет эти товары на рынок. Отсортированы по объёму импорта рынка.' },
    B: { letter: 'B', title: 'Новые рынки', icon: '→',
         text: 'Рынок импортирует товар, Казахстан его производит и экспортирует в другие страны, но сюда не поставляет. Отсортированы по объёму импорта рынка.' },
    V: { letter: 'C', title: 'Новые товары', icon: '+',
         text: 'Товар производится в Казахстане, но не экспортируется никуда, хотя рынок его импортирует. Производство уже есть — это ниши для выхода на экспорт; отсортированы по объёму импорта рынка.' },
    D: { letter: 'D', title: 'Новые производства (Greenfield / локализация)', icon: '★',
         text: 'Рынок импортирует товар, но в Казахстане пока нет ни экспорта, ни действующего производства — перспективные ниши для создания новых заводов и привлечения иностранных (в т.ч. китайских) производителей.' }
  };

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = DATA_V ? src + '?v=' + DATA_V : src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Не удалось загрузить ' + src)); };
      document.head.appendChild(s);
    });
  }
  var TH_HINT = {
    "Подотрасль": "Отрасль экономики, к которой относится товар (классификация СВОД)",
    "Δ импорта": "Изменение импорта рынка: 2025 год к 2024 году",
    "Δ КЗ": "Изменение поставок Казахстана на этот рынок: 2025 к 2024",
    "Δ": "Изменение 2025 года к 2024 году",
    "Доля КЗ 2025": "Какую часть импорта рынка по этому товару занимает Казахстан",
    "Главный поставщик": "Страна, которая поставляет этот товар на рынок больше всех, и её доля",
    "Поставщиков": "Сколько стран поставляют этот товар на рынок",
    "Экспорт КЗ в мир 2025, млн $": "Сколько Казахстан продал этого товара во все страны вместе",
    "Место": "Место страны среди поставщиков товара на этом рынке",
    "Доля 2025": "Доля страны в импорте товара на этом рынке"
  };
  function th(t, c) { return el("th", { class: c || null, text: t, "data-hint": TH_HINT[t] || null }); }
  function td(c, cls) { return typeof c === 'string' ? el('td', { class: cls || null, text: c }) : el('td', { class: cls || null }, [c]); }
  function mln(v) { return v ? U.mln(v) : '—'; }
  function ruName(code) { var h = H[code]; return H4[code.slice(0, 4)] || (h ? h[1] : ''); }
  function enName(code) { var h = H[code]; return h ? h[1] : ''; }
  function subName(code) { var h = H[code]; return h && SUB[h[3]] ? SUB[h[3]] : ''; }
  function pname(code) {
    var ru = H4[code.slice(0, 4)], en = enName(code);
    return el('div', { class: 'pname', "data-hint": (ru ? ru + (en ? " / " + en : "") : en) || code }, [ru || en || code]);
  }
  function lead(name, share) {
    return name ? el('span', null, [name, el('span', { class: 'small', text: ' ' + U.pct(share) })]) : el('span', { class: 'small', text: '—' });
  }

  /* колонки каждой категории: [заголовок, класс, ячейка(r), значение для CSV] */
  var COLS = {
    A: [
      ['Импорт рынка 2025, млн $', 'num', function (r) { return mln(r[2]); }],
      ['Δ импорта', 'num', function (r) { return U.deltaEl(r[1], r[2]); }],
      ['КЗ 2024, млн $', 'num', function (r) { return mln(r[3]); }],
      ['КЗ 2025, млн $', 'num', function (r) { return el('b', { text: mln(r[4]) }); }],
      ['Δ КЗ', 'num', function (r) { return U.deltaEl(r[3], r[4]); }],
      ['Доля КЗ 2025', 'num', function (r) { return r[2] ? U.pct(Math.min(1, r[4] / r[2])) : '—'; }]
    ],
    B: [
      ['Импорт рынка 2025, млн $', 'num', function (r) { return mln(r[2]); }],
      ['Δ импорта', 'num', function (r) { return U.deltaEl(r[1], r[2]); }],
      ['Экспорт КЗ в мир 2025, млн $', 'num', function (r) { return mln(r[4]); }],
      ['Главный поставщик', 'lead', function (r) { return lead(r[6], r[7]); }],
      ['Поставщиков', 'num', function (r) { return String(r[5]); }]
    ],
    V: [
      ['Импорт рынка 2024, млн $', 'num', function (r) { return mln(r[1]); }],
      ['Импорт рынка 2025, млн $', 'num', function (r) { return el('b', { text: mln(r[2]) }); }],
      ['Δ импорта', 'num', function (r) { return U.deltaEl(r[1], r[2]); }],
      ['Главный поставщик', 'lead', function (r) { return lead(r[4], r[5]); }],
      ['Поставщиков', 'num', function (r) { return String(r[3]); }]
    ],
    D: [
      ['Импорт рынка 2024, млн $', 'num', function (r) { return mln(r[1]); }],
      ['Импорт рынка 2025, млн $', 'num', function (r) { return el('b', { text: mln(r[2]) }); }],
      ['Δ импорта', 'num', function (r) { return U.deltaEl(r[1], r[2]); }],
      ['Главный поставщик', 'lead', function (r) { return lead(r[4], r[5]); }],
      ['Поставщиков', 'num', function (r) { return String(r[3]); }]
    ]
  };
  var CSV = {
    A: [['Импорт рынка 2024, $', 'Импорт рынка 2025, $', 'Поставки КЗ 2024, $', 'Поставки КЗ 2025, $', 'Экспорт КЗ в мир 2025, $', 'Доля КЗ 2025, %', 'Поставщиков 2025', 'Главный поставщик', 'Его доля 2025, %'],
        function (r) { return [r[1], r[2], r[3], r[4], r[5], r[2] ? (Math.min(1, r[4] / r[2]) * 100).toFixed(1) : '', r[6], r[7], (r[8] * 100).toFixed(1)]; }],
    B: [['Импорт рынка 2024, $', 'Импорт рынка 2025, $', 'Экспорт КЗ в мир 2024, $', 'Экспорт КЗ в мир 2025, $', 'Поставщиков 2025', 'Главный поставщик', 'Его доля 2025, %'],
        function (r) { return [r[1], r[2], r[3], r[4], r[5], r[6], (r[7] * 100).toFixed(1)]; }],
    V: [['Импорт рынка 2024, $', 'Импорт рынка 2025, $', 'Поставщиков 2025', 'Главный поставщик', 'Его доля 2025, %'],
        function (r) { return [r[1], r[2], r[3], r[4], (r[5] * 100).toFixed(1)]; }],
    D: [['Импорт рынка 2024, $', 'Импорт рынка 2025, $', 'Поставщиков 2025', 'Главный поставщик', 'Его доля 2025, %'],
        function (r) { return [r[1], r[2], r[3], r[4], (r[5] * 100).toFixed(1)]; }]
  };

  /* ---------- Поставщики товара на рынок (по клику на строку) ----------
     Данные: data/c_<код рынка>.js (тот же файл, что и в «Рынках»):
     S[индекс товара] = [[партнёр, $24, $25, кг24, кг25, место24, место25]] — 10 крупнейших поставщиков и Казахстан */
  var PAL = ['#00803d', '#003318', '#2563eb', '#7c3aed', '#0891b2', '#d97706', '#65a30d', '#b4915a'];
  var GOLD = '#cca25e', REST = '#e3e0db';
  var mkt = {}, openKey = null;
  function ensureMarket(c) {
    if (window.DATA_S && window.DATA_S[c]) return Promise.resolve(window.DATA_S[c]);
    if (!mkt[c]) mkt[c] = loadScript('data/s_' + c + '.js').then(function () { return window.DATA_S[c]; });
    return mkt[c];
  }
  function toggleDetail(tr, r, D) {
    var key = D.c + r[0], old = document.getElementById('posDetail');
    if (old) old.remove();
    root.querySelectorAll('tr.is-sel').forEach(function (x) { x.classList.remove('is-sel'); });
    if (openKey === key) { openKey = null; return; }
    openKey = key;
    tr.classList.add('is-sel');
    var cell = el('td', { colspan: String(tr.children.length) }, [el('p', { class: 'small', text: 'Загрузка поставщиков…' })]);
    tr.after(el('tr', { id: 'posDetail', class: 'hs-detail' }, [cell]));
    ensureMarket(D.c).then(function (M) {
      if (openKey !== key || !document.getElementById('posDetail')) return;
      var h = H[r[0]], hidx = h ? h.i : -1, total = r[2];
      var all = (hidx >= 0 && M.S[hidx]) || [];
      var list = all.filter(function (s) { return s[2] > 0; }).sort(function (a, b) { return b[2] - a[2]; });
      if (!list.length || !total) { cell.replaceChildren(el('p', { class: 'small', text: 'Нет данных о поставщиках за 2025 год.' })); return; }
      var pName = function (idx) { return M.PN ? M.PN[idx] : M.P[idx][0]; };
      var isKz = function (s) { return pName(s[0]) === 'Казахстан'; };
      var kz = list.filter(isKz)[0], rivals = list.filter(function (s) { return !isKz(s); });
      var sh = function (v) { return Math.round(v / total * 1000) / 10; };
      var items = rivals.slice(0, kz ? 7 : 8).map(function (s, i) { return { name: pName(s[0]), value: sh(s[2]), color: PAL[i] }; });
      if (kz) items.push({ name: 'Казахстан', value: sh(kz[2]), color: GOLD, highlight: true });
      var used = items.reduce(function (a, b) { return a + b.value; }, 0);
      if (used < 99.9) items.push({ name: 'Прочие', value: Math.round((100 - used) * 10) / 10, color: REST });

      var shown = rivals.slice(0, 10);
      if (kz) shown = shown.concat([kz]).sort(function (a, b) { return b[2] - a[2]; });
      var mx = sh(shown[0][2]) || 1;
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('Место', 'num'), th('Страна'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ', 'num'), th('Доля 2025')])]));
      var b = el('tbody');
      shown.forEach(function (s) {
        var p = sh(s[2]), k = isKz(s);
        var bar = el('div', { class: 'bar' }, [el('div', { class: 'bar__track' }, [el('div', { class: 'bar__fill', style: 'width:' + Math.max(1, Math.min(p / mx * 100, 100)) + '%' })]),
          el('span', { class: 'bar__val', text: U.nf1.format(p) + '%' })]);
        b.appendChild(el('tr', { class: k ? 'kz-row' : null }, [td(s[6] ? String(s[6]) : '—', 'num'), td(k ? el('b', { text: 'Казахстан' }) : pName(s[0])),
          td(mln(s[1]), 'num'), td(el('b', { text: mln(s[2]) }), 'num'), td(U.deltaEl(s[1], s[2]), 'num'), td(bar)]));
      });
      t.appendChild(b);
      var canvas = el('canvas', { id: 'chartPos' }), legend = el('ul', { class: 'legend', id: 'legendPos' });
      cell.replaceChildren(
        el('div', { class: 'hs-detail__head' }, [el('b', { text: 'Кто поставляет HS ' + r[0] + ' на рынок ' + D.gen + ', 2025' }),
          el('span', { class: 'small', text: 'Импорт товара: ' + mln(total) + ' млн $ · данные страны-импортёра (UN Comtrade)' + (kz ? ' · Казахстан — золотым' : '') })]),
        el('div', { class: 'hs-detail__grid' }, [
          el('div', null, [el('div', { class: 'chart-split' }, [el('div', { class: 'chart-wrap' }, [canvas]), legend]),
            el('a', { class: 'btn btn--outline btn--sm', style: 'margin-top:16px', "data-hint": "Перейти в раздел «Импорт ЕС, ЕАЭС и ЦА» на страницу этого товара", href: 'markets.html?hs=' + r[0], text: 'Открыть товар в разделе «Импорт ЕС, ЕАЭС и ЦА» →' })]),
          el('div', { class: 'card__body--flush' }, [t])
        ]));
      Charts.doughnut('chartPos', 'legendPos', items, { cutout: '62%' });
    }).catch(function (e) { cell.replaceChildren(el('p', { class: 'small', text: e.message })); });
  }

  function matches(code, q) {
    if (!q) return true;
    if (code.indexOf(q) === 0) return true;
    return (ruName(code) + ' ' + enName(code) + ' ' + subName(code)).toLowerCase().indexOf(q) !== -1;
  }

  function catCard(D, k) {
    var c = CAT[k], all = byType(D[k]).slice().sort(function (a, b) { return b[2] - a[2]; }), cols = COLS[k];
    var input = el('input', { class: 'filter', type: 'search', placeholder: 'Код или название…', value: state.f[k], "data-hint": "Фильтр по коду ТН ВЭД или по названию товара в этой категории", 'aria-label': 'Поиск в категории ' + c.letter });
    var body = el('div');
    var count = el('div', { class: 'card__sub' });
    function draw() {
      var q = state.f[k].trim().toLowerCase();
      var list = q ? all.filter(function (r) { return matches(r[0], q); }) : all;
      var rows = list.slice(0, TOP);
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('#'), th('Код HS6'), th('Товар'), th('Подотрасль')].concat(cols.map(function (x) { return th(x[0], x[1]); })).concat([th('Статус')]))]));
      var b = el('tbody');
      rows.forEach(function (r, i) {
        var tr = el('tr', { class: 'is-click', tabindex: "0", "data-hint": "Нажмите, чтобы увидеть, кто поставляет этот товар на рынок" });
        tr.appendChild(td(String(i + 1), 'small'));
        tr.appendChild(td(el('span', { class: 'code', text: r[0] })));
        tr.appendChild(td(pname(r[0]), 'cell-name'));
        tr.appendChild(td(subName(r[0]), 'cell-sub'));
        cols.forEach(function (x) { tr.appendChild(td(x[2](r), x[1])); });
        var sc = getSanc(r[0]), pr = getProt(D.c, r[0]);
        var fl = el('div', { class: 'cell-flags' });
        if (sc) fl.appendChild(el('span', { class: 'b-flag ' + (sc[0] === 'high' ? 'b-flag--sanc-high' : 'b-flag--sanc-med'), 'data-hint': sc[2] + ' — ' + sc[3], text: 'Резерв: ' + sc[1] }));
        if (pr) fl.appendChild(el('span', { class: 'b-flag ' + (pr[1] === 'high' ? 'b-flag--prot-high' : 'b-flag--prot-med'), 'data-hint': pr[3], text: 'Барьер: ' + pr[2] }));
        if (!sc && !pr) fl.appendChild(el('span', { class: 'b-flag b-flag--ok', text: 'Открыто' }));
        tr.appendChild(td(fl));
        tr.addEventListener('click', function () { toggleDetail(tr, r, D); });
        tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') toggleDetail(tr, r, D); });
        b.appendChild(tr);
      });
      if (!rows.length) b.appendChild(el('tr', null, [el('td', { colspan: String(5 + cols.length), class: 'empty', text: all.length ? 'Ничего не найдено.' : 'В этой категории нет товаров.' })]));
      t.appendChild(b);
      body.replaceChildren(t);
      count.textContent = c.text + ' Показано ' + rows.length + ' из ' + list.length + (q ? ' найденных' : '') + '; полный список — в CSV.';
    }
    input.addEventListener('input', function () { state.f[k] = input.value; draw(); });
    draw();
    var btn = el('button', { class: 'btn btn--outline btn--sm', type: 'button', "data-hint": "Скачать полный список категории в CSV (открывается в Excel)", text: 'Скачать CSV (все ' + all.length + ')', onclick: function () {
      var head = ['Категория', 'Код ТН ВЭД', 'Товар (4 знака)', 'Товар (6 знаков, англ.)', 'Подотрасль', 'Уровень передела'].concat(CSV[k][0]);
      U.downloadCsv('pozicii_' + c.letter + '_' + D.c + (state.t ? '_' + state.t : '') + '.csv', head, all.map(function (r) {
        return [c.letter, r[0], ruName(r[0]), enName(r[0]), subName(r[0]), LVL_NAME[lvlOf(r[0])]].concat(CSV[k][1](r));
      }));
    } });
    return el('section', { class: 'card pos-cat pos-cat--' + k, id: 'cat-' + k }, [
      el('div', { class: 'card__head' }, [
        el('div', null, [el("div", { class: "card__title", "data-hint": CAT_HINT[k] }, [el("span", { class: "pos-letter", text: c.letter }), c.title]), count]),
        el('div', { class: 'tools' }, [input, btn])
      ]),
      el('div', { class: 'card__body card__body--flush' }, [body])
    ]);
  }

  var CAT_HINT = {
    A: "Категория A: товары, которые Казахстан уже поставляет на этот рынок",
    B: "Категория B: рынок покупает товар, Казахстан производит, но сюда не продаёт",
    V: "Категория C: товар производится в Казахстане, но пока никуда не экспортируется",
    D: "Категория D: рынок импортирует товар, но в Казахстане пока нет производства — ниши для создания новых заводов и привлечения инвесторов"
  };
  var TILE_HINT = {
    A: "Товары, которые Казахстан уже поставляет на этот рынок: можно наращивать. Нажмите, чтобы перейти к списку",
    B: "Рынок покупает, Казахстан экспортирует в другие страны, но сюда не поставляет. Нажмите, чтобы перейти к списку",
    V: "Товары есть в производстве, но не экспортируются; рынок их покупает. Нажмите, чтобы перейти к списку",
    D: "Нет ни экспорта, ни производства в КЗ — потенциал создания новых производств (Greenfield / локализация). Нажмите, чтобы перейти к списку"
  };
  function posWord(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'товарная позиция' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'товарные позиции' : 'товарных позиций'; }
  function tiles(D, I) {
    var A = byType(D.A), B = byType(D.B), V = byType(D.V), DD = byType(D.D || []);
    var sum = function (l, i) { return l.reduce(function (a, r) { return a + r[i]; }, 0); };
    var sums = [sum(A, 4), sum(B, 2), sum(V, 2), sum(DD, 2)], cnt = [A.length, B.length, V.length, DD.length];
    var notes = ['поставки КЗ', 'импорт рынка', 'импорт рынка', 'импорт (новые пр-ва)'];
    return el('div', { class: 'pos-tiles' }, ['A', 'B', 'V', 'D'].map(function (k, i) {
      return el('a', { class: 'pos-tile pos-tile--' + k, href: '#cat-' + k, "data-hint": TILE_HINT[k] }, [
        el('div', { class: 'pos-tile__head' }, [el('span', { class: 'pos-letter', text: CAT[k].letter }), el('b', { text: CAT[k].title })]),
        el('div', { class: 'pos-tile__num', text: U.nf0.format(cnt[i]) }),
        el('div', { class: 'pos-tile__note', text: posWord(cnt[i]) + ' · ' + notes[i] + ' ' + U.money(sums[i]) })
      ]);
    }));
  }

  function render() {
    var D = window.POS && window.POS[state.c];
    var I = window.POS_INDEX.filter(function (x) { return x.c === state.c; })[0];
    openKey = null;
    var sel = el('select', { 'aria-label': 'Рынок', "data-hint": "Выберите страну или регион, на рынок которого хотите посмотреть позиции", onchange: function () { choose(this.value); } });
    GROUPS.forEach(function (g) {
      var og = el('optgroup', { label: g[1] });
      window.POS_INDEX.filter(function (x) { return x.g === g[0]; }).forEach(function (x) {
        og.appendChild(el('option', { value: x.c, selected: x.c === state.c, text: x.n + (x.m ? ' (зеркальные данные)' : '') }));
      });
      if (og.children.length) sel.appendChild(og);
    });
    var frag = document.createDocumentFragment();
    var tsel = el('select', { 'aria-label': 'Тип товара', "data-hint": "Показать только сырьё или товары с низким, средним, высоким переделом", onchange: function () { state.t = this.value; render(); } });
    TYPES.forEach(function (t) { tsel.appendChild(el('option', { value: t[0], selected: t[0] === state.t, text: t[1] })); });
    var isel = el('select', { 'aria-label': 'Отрасль', "data-hint": "Показать ТОП-30 товаров конкретной отрасли СВОД", onchange: function () { state.ind = this.value; render(); } });
    isel.appendChild(el('option', { value: '', selected: state.ind === '', text: 'Все отрасли' }));
    IND.forEach(function (name, idx) {
      if (name === 'Не классифицировано') return;
      isel.appendChild(el('option', { value: String(idx), selected: state.ind === String(idx), text: name.charAt(0) + name.slice(1).toLowerCase() }));
    });
    var ssel = el('select', { 'aria-label': 'Санкционный фильтр', "data-hint": "Санкционные товары не исключаются, а сохраняются в резерве на случай отмены ограничений", onchange: function () { state.sanc = this.value; render(); } }, [
      el('option', { value: 'all', selected: state.sanc === 'all', text: 'Все (вкл. санкц. резерв)' }),
      el('option', { value: 'clean', selected: state.sanc === 'clean', text: 'Без санкций' }),
      el('option', { value: 'reserve', selected: state.sanc === 'reserve', text: 'Только санкц. резерв' })
    ]);
    frag.appendChild(el('div', { class: 'toolbar' }, [
      el('label', null, ['Рынок', sel]),
      el('label', null, ['Отрасль', isel]),
      el('label', null, ['Передел', tsel]),
      el('label', null, ['Санкции', ssel])
    ]));
    if (!D) { frag.appendChild(el('p', { class: 'empty', text: 'Загрузка…' })); root.replaceChildren(frag); return; }
    frag.appendChild(el('h2', { class: 'view-title', text: 'Товарные позиции Казахстана на рынке ' + D.gen + ' (A · B · C · D)' }));
    if (D.m) frag.appendChild(el('p', { class: 'note', "data-hint": "Зеркальные данные: импорт страны оценён по экспорту её партнёров", text: D.n + ' не публикует детальные данные об импорте: импорт оценён по экспорту стран-партнёров в ' + D.n.replace(/ия$/, 'ию') + ' (зеркальные данные).' }));
    frag.appendChild(tiles(D, I));
    ['A', 'B', 'V', 'D'].forEach(function (k) { frag.appendChild(catCard(D, k)); });
    frag.appendChild(el('p', { class: 'small', text: 'Источники: импорт рынка — UN Comtrade, данные страны-импортёра (для зеркальных стран — экспорт партнёров), 2024–2025; поставки и экспорт Казахстана — БНС РК (СВОД), 2024–2025; санкционный резерв — Alta.ru, EU TARIC (Регл. 833/2014), US BIS 15 CFR Part 746, OFAC. ' +
      'Категория D — товары, импортируемые рынком, по которым в Казахстане нет ни экспорта, ни действующего производства (потенциал создания новых производств / привлечения инвесторов).' }));
    root.replaceChildren(frag);
  }

  var toMkt = location.hash === '#marketsSec';   // ссылка positions.html#marketsSec
  function choose(c) {
    state.c = c; state.f = { A: '', B: '', V: '', D: '' };
    history.replaceState(null, '', '?c=' + c);
    document.dispatchEvent(new CustomEvent('pos:country', { detail: c }));   // тот же рынок — в блоке «Анализ по рынкам»
    render();
    (window.POS && window.POS[c] ? Promise.resolve() : loadScript('data/pos/c_' + c + '.js'))
      .then(function () { if (state.c === c) render(); if (toMkt) { toMkt = false; document.getElementById('marketsSec').scrollIntoView(); } })
      .catch(function (e) { root.replaceChildren(el('p', { class: 'empty', text: e.message })); });
  }

  Promise.all([loadScript('data/pos/index.js'), loadScript('data/pos/lvl.js'), loadScript('data/common.js').then(function () {
    (window.COMMON.H || []).forEach(function (h, i) { h.i = i; H[h[0]] = h; });
    H4 = window.COMMON.H4 || {}; SUB = window.COMMON.SUB || []; IND = window.COMMON.IND || [];
  })]).then(function () {
    var want = new URLSearchParams(location.search).get('c');
    var ok = window.POS_INDEX.some(function (x) { return x.c === want; });
    choose(ok ? want : '643');
  }).catch(function (e) { root.replaceChildren(el('p', { class: 'empty', text: e.message })); });
})();

/* ============================================================
   positions.js — страница «Анализ товарных позиций»
   Данные: data/pos/index.js (window.POS_INDEX) и data/pos/c_<код>.js (window.POS[код]),
           строит 7_build_positions.py; названия товаров — data/common.js
   Категории: А — рост действующих поставок, Б — новые рынки, В — новые товары
   ============================================================ */
(function () {
  'use strict';

  var U = window.Util, el = U.el;
  var DATA_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
  var root = document.getElementById('pos');
  var H = {}, H4 = {}, SUB = [];
  var TOP = 20;
  var GROUPS = [['ca', 'Центральная Азия'], ['eu', 'Европейский союз'], ['eaeu', 'ЕАЭС']];
  var state = { c: null, f: { A: '', B: '', V: '' } };

  var CAT = {
    A: { letter: 'А', title: 'Рост действующих поставок', icon: '↗',
         text: 'Казахстан уже поставляет эти товары на рынок. Потенциал — сколько ещё можно поставить, если направить на рынок больше уже существующего экспорта.' },
    B: { letter: 'Б', title: 'Новые рынки', icon: '→',
         text: 'Рынок импортирует товар, Казахстан его производит и экспортирует в другие страны, но сюда не поставляет. Потенциал — меньшее из импорта рынка и экспорта КЗ в мир.' },
    V: { letter: 'В', title: 'Новые товары', icon: '+',
         text: 'Рынок импортирует товар, а Казахстан не экспортирует его никуда. Это ниши для нового производства или переработки; отсортированы по объёму импорта рынка.' }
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
  function th(t, c) { return el('th', { class: c || null, text: t }); }
  function td(c, cls) { return typeof c === 'string' ? el('td', { class: cls || null, text: c }) : el('td', { class: cls || null }, [c]); }
  function mln(v) { return v ? U.mln(v) : '—'; }
  function ruName(code) { var h = H[code]; return H4[code.slice(0, 4)] || (h ? h[1] : ''); }
  function enName(code) { var h = H[code]; return h ? h[1] : ''; }
  function subName(code) { var h = H[code]; return h && SUB[h[3]] ? SUB[h[3]] : ''; }
  function pname(code) {
    var ru = H4[code.slice(0, 4)], en = enName(code);
    return el('div', { class: 'pname', title: (ru ? ru + (en ? ' / ' + en : '') : en) || code }, [ru || en || code]);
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
      ['Доля КЗ 2025', 'num', function (r) { return r[2] ? U.pct(Math.min(1, r[4] / r[2])) : '—'; }],
      ['Потенциал роста, млн $', 'num pot', function (r) { return el('b', { text: mln(r[9]) }); }]
    ],
    B: [
      ['Импорт рынка 2025, млн $', 'num', function (r) { return mln(r[2]); }],
      ['Δ импорта', 'num', function (r) { return U.deltaEl(r[1], r[2]); }],
      ['Экспорт КЗ в мир 2025, млн $', 'num', function (r) { return mln(r[4]); }],
      ['Главный поставщик', 'lead', function (r) { return lead(r[6], r[7]); }],
      ['Поставщиков', 'num', function (r) { return String(r[5]); }],
      ['Потенциал, млн $', 'num pot', function (r) { return el('b', { text: mln(r[8]) }); }]
    ],
    V: [
      ['Импорт рынка 2024, млн $', 'num', function (r) { return mln(r[1]); }],
      ['Импорт рынка 2025, млн $', 'num', function (r) { return el('b', { text: mln(r[2]) }); }],
      ['Δ импорта', 'num', function (r) { return U.deltaEl(r[1], r[2]); }],
      ['Главный поставщик', 'lead', function (r) { return lead(r[4], r[5]); }],
      ['Поставщиков', 'num', function (r) { return String(r[3]); }]
    ]
  };
  var CSV = {
    A: [['Импорт рынка 2024, $', 'Импорт рынка 2025, $', 'Поставки КЗ 2024, $', 'Поставки КЗ 2025, $', 'Экспорт КЗ в мир 2025, $', 'Доля КЗ 2025, %', 'Поставщиков 2025', 'Главный поставщик', 'Его доля 2025, %', 'Потенциал роста, $'],
        function (r) { return [r[1], r[2], r[3], r[4], r[5], r[2] ? (Math.min(1, r[4] / r[2]) * 100).toFixed(1) : '', r[6], r[7], (r[8] * 100).toFixed(1), r[9]]; }],
    B: [['Импорт рынка 2024, $', 'Импорт рынка 2025, $', 'Экспорт КЗ в мир 2024, $', 'Экспорт КЗ в мир 2025, $', 'Поставщиков 2025', 'Главный поставщик', 'Его доля 2025, %', 'Потенциал, $'],
        function (r) { return [r[1], r[2], r[3], r[4], r[5], r[6], (r[7] * 100).toFixed(1), r[8]]; }],
    V: [['Импорт рынка 2024, $', 'Импорт рынка 2025, $', 'Поставщиков 2025', 'Главный поставщик', 'Его доля 2025, %'],
        function (r) { return [r[1], r[2], r[3], r[4], (r[5] * 100).toFixed(1)]; }]
  };

  function matches(code, q) {
    if (!q) return true;
    if (code.indexOf(q) === 0) return true;
    return (ruName(code) + ' ' + enName(code) + ' ' + subName(code)).toLowerCase().indexOf(q) !== -1;
  }

  function catCard(D, k) {
    var c = CAT[k], all = D[k], cols = COLS[k];
    var input = el('input', { class: 'filter', type: 'search', placeholder: 'Код или название…', value: state.f[k], 'aria-label': 'Поиск в категории ' + c.letter });
    var body = el('div');
    var count = el('div', { class: 'card__sub' });
    function draw() {
      var q = state.f[k].trim().toLowerCase();
      var list = q ? all.filter(function (r) { return matches(r[0], q); }) : all;
      var rows = list.slice(0, TOP);
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('#'), th('Код'), th('Товар')].concat(cols.map(function (x) { return th(x[0], x[1]); })))]));
      var b = el('tbody');
      rows.forEach(function (r, i) {
        var tr = el('tr');
        tr.appendChild(td(String(i + 1), 'pos'));
        tr.appendChild(td(el('a', { class: 'code', href: 'markets.html?hs=' + r[0], title: 'Открыть товар в разделе «Рынки»', text: r[0] })));
        tr.appendChild(td(pname(r[0])));
        cols.forEach(function (x) { tr.appendChild(td(x[2](r), x[1])); });
        b.appendChild(tr);
      });
      if (!rows.length) b.appendChild(el('tr', null, [el('td', { colspan: String(3 + cols.length), class: 'empty', text: all.length ? 'Ничего не найдено.' : 'В этой категории нет товаров.' })]));
      t.appendChild(b);
      body.replaceChildren(t);
      count.textContent = c.text + ' Показано ' + rows.length + ' из ' + list.length + (q ? ' найденных' : '') + '; полный список — в CSV.';
    }
    input.addEventListener('input', function () { state.f[k] = input.value; draw(); });
    draw();
    var btn = el('button', { class: 'btn btn--outline btn--sm', type: 'button', text: 'Скачать CSV (все ' + all.length + ')', onclick: function () {
      var head = ['Категория', 'Код ТН ВЭД', 'Товар (4 знака)', 'Товар (6 знаков, англ.)', 'Подотрасль'].concat(CSV[k][0]);
      U.downloadCsv('pozicii_' + c.letter + '_' + D.c + '.csv', head, all.map(function (r) {
        return [c.letter, r[0], ruName(r[0]), enName(r[0]), subName(r[0])].concat(CSV[k][1](r));
      }));
    } });
    return el('section', { class: 'card pos-cat pos-cat--' + k, id: 'cat-' + k }, [
      el('div', { class: 'card__head' }, [
        el('div', null, [el('div', { class: 'card__title' }, [el('span', { class: 'pos-letter', text: c.letter }), c.title]), count]),
        el('div', { class: 'tools' }, [input, btn])
      ]),
      el('div', { class: 'card__body card__body--flush' }, [body])
    ]);
  }

  function tiles(D, I) {
    var sums = I ? I.sum : [0, 0, 0], cnt = [D.A.length, D.B.length, D.V.length];
    var notes = ['потенциал роста', 'потенциал', 'импорт рынка'];
    return el('div', { class: 'pos-tiles' }, ['A', 'B', 'V'].map(function (k, i) {
      return el('a', { class: 'pos-tile pos-tile--' + k, href: '#cat-' + k }, [
        el('div', { class: 'pos-tile__head' }, [el('span', { class: 'pos-letter', text: CAT[k].letter }), el('b', { text: CAT[k].title })]),
        el('div', { class: 'pos-tile__num', text: U.nf0.format(cnt[i]) }),
        el('div', { class: 'pos-tile__note', text: 'товарных позиций · ' + notes[i] + ' ' + U.money(sums[i]) })
      ]);
    }));
  }

  function render() {
    var D = window.POS && window.POS[state.c];
    var I = window.POS_INDEX.filter(function (x) { return x.c === state.c; })[0];
    var sel = el('select', { 'aria-label': 'Рынок', onchange: function () { choose(this.value); } });
    GROUPS.forEach(function (g) {
      var og = el('optgroup', { label: g[1] });
      window.POS_INDEX.filter(function (x) { return x.g === g[0]; }).forEach(function (x) {
        og.appendChild(el('option', { value: x.c, selected: x.c === state.c, text: x.n + (x.m ? ' (зеркальные данные)' : '') }));
      });
      if (og.children.length) sel.appendChild(og);
    });
    var frag = document.createDocumentFragment();
    frag.appendChild(el('div', { class: 'toolbar' }, [el('label', null, ['Рынок', sel])]));
    if (!D) { frag.appendChild(el('p', { class: 'empty', text: 'Загрузка…' })); root.replaceChildren(frag); return; }
    frag.appendChild(el('h2', { class: 'view-title', text: 'Товарные позиции Казахстана на рынке ' + D.gen }));
    if (D.m) frag.appendChild(el('p', { class: 'note', text: D.n + ' не публикует детальные данные об импорте: импорт оценён по экспорту стран-партнёров в ' + D.n.replace(/ия$/, 'ию') + ' (зеркальные данные).' }));
    frag.appendChild(tiles(D, I));
    ['A', 'B', 'V'].forEach(function (k) { frag.appendChild(catCard(D, k)); });
    frag.appendChild(el('p', { class: 'small', text: 'Источники: импорт рынка — UN Comtrade, данные страны-импортёра (для зеркальных стран — экспорт партнёров), 2024–2025; поставки и экспорт Казахстана — БНС РК (СВОД), 2024–2025. ' +
      'Если в статистике РК поставок на рынок нет, а импортёр их показывает, товар относится к категории А по данным импортёра. ' +
      'Потенциал — оценка сверху: он не учитывает пошлины, логистику, сертификацию и цены.' }));
    root.replaceChildren(frag);
  }

  function choose(c) {
    state.c = c; state.f = { A: '', B: '', V: '' };
    history.replaceState(null, '', '?c=' + c);
    render();
    (window.POS && window.POS[c] ? Promise.resolve() : loadScript('data/pos/c_' + c + '.js'))
      .then(function () { if (state.c === c) render(); })
      .catch(function (e) { root.replaceChildren(el('p', { class: 'empty', text: e.message })); });
  }

  Promise.all([loadScript('data/pos/index.js'), loadScript('data/common.js').then(function () {
    (window.COMMON.H || []).forEach(function (h) { H[h[0]] = h; });
    H4 = window.COMMON.H4 || {}; SUB = window.COMMON.SUB || [];
  })]).then(function () {
    var want = new URLSearchParams(location.search).get('c');
    var ok = window.POS_INDEX.some(function (x) { return x.c === want; });
    var first = window.POS_INDEX.filter(function (x) { return x.g === GROUPS[0][0]; })[0] || window.POS_INDEX[0];
    choose(ok ? want : first.c);
  }).catch(function (e) { root.replaceChildren(el('p', { class: 'empty', text: e.message })); });
})();

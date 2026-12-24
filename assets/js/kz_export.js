/* ============================================================
   kz_export.js — «Экспорт Казахстана» (kz_export.html, общая картина)
   и блок «Анализ по рынкам» на странице positions.html
   Данные (создаёт 4_build_kz_export.py, HS6, 2020–2025; ряды из 6 чисел, индекс 0 = 2020 … 5 = 2025):
     поставки Казахстана — национальная статистика РК (БНС, СВОД 2020–2025);
     импорт стран и конкуренты — UN Comtrade (данные стран-импортёров); годы с данными — d.cy.
     data/kzx/index.js      список стран            → window.KZX_INDEX
     data/kzx/c_<код>.js    данные одной страны     → window.KZX[код]
       A — товары HS6, которые КЗ поставлял в страну:
           [hs6, кз[6], импорт[6], поставщиков[6], место КЗ[6], [[страна, v×6] …], кз по данным импортёра[6]]
       B — товары, которые страна ввозит, а КЗ туда не поставляет,
           но экспортирует в мир (потенциал входа):
           [hs6, импорт[6], кзМир[6], поставщиков[6], [[страна, v×6] …]]
       N — названия: hs6 → [HS4 рус., Comtrade англ., промышленность, подотрасль]
   Суммы в файлах — в долларах США.
   ============================================================ */
(function () {
  'use strict';

  var U = Util, esc = U.esc;
  var INDEX = window.KZX_INDEX || [];
  var GROUPS = [['eu', 'Евросоюз'], ['ca', 'Центральная Азия'], ['eaeu', 'ЕАЭС']];
  var EAEU = { '417': 1, '643': 1, '112': 1, '51': 1 };   // члены ЕАЭС (для требований к продукции)
  var STD_TEXT = { eu: 'требованиям рынка ЕС (CE, REACH и др.)', eaeu: 'техническим регламентам ЕАЭС', ca: 'национальным требованиям страны' };

  var PAL  = ['#00803d', '#003318', '#1a56a0', '#7c3aed', '#0891b2', '#e07b00', '#c0392b', '#9aa0a6'];
  var PAL2 = ['#1a56a0', '#2563eb', '#f4a200', '#dc2626', '#7c3aed', '#0891b2', '#65a30d', '#d97706'];
  var GOLD = '#cca25e', REST = '#e3e0db';
  // палитры дашборда — те же, что на странице «Импорт Казахстана»
  var PAL_S = ['#00803d', '#003318', '#cca25e', '#17a259', '#2563eb', '#7c3aed', '#0891b2', '#b4915a', '#d97706', '#6b7280', '#d5d2cd'];
  var PAL_I = ['#00803d', '#003318', '#cca25e', '#2563eb', '#7c3aed', '#0891b2', '#65a30d', '#d97706', '#db2777', '#0f766e', '#b45309'];
  var RANK = ['rank--1', 'rank--2', 'rank--3'];

  var state = { country: '', good: '', filter: '' };
  var loaded = {};
  function $(id) { return document.getElementById(id); }
  var YRS = [2020, 2021, 2022, 2023, 2024, 2025];
  function yr() { return +$('yearSelect').value; }
  function yi(y) { return y - 2020; }
  function hasC(d, k) { return (d.cy || []).indexOf(YRS[k]) >= 0; }   // есть ли импорт страны (UN Comtrade) за год
  /** изменение к предыдущему году: [текст, класс] или null для 2020 */
  function chg(a, k) { if (!k) return null; var s = delta(a[k - 1], a[k]); return [s + ' к ' + YRS[k - 1], signCls(s)]; }
  var NOC = 'нет данных UN Comtrade';
  function D() { return window.KZX && window.KZX[state.country]; }
  function info(c) { return INDEX.filter(function (x) { return x.c === c; })[0]; }
  function stdText(c) { return STD_TEXT[EAEU[c] ? 'eaeu' : (info(c) || {}).g || 'eu']; }

  /* ---------- Форматирование ---------- */
  function mln(v) { return U.mln(v) + ' млн $'; }
  function share(part, total) { return total > 0 ? Math.min(100, Math.round(part / total * 1000) / 10) : 0; }
  function impOf(r, k) { return r[6] ? r[6][k] : 0; }   // КЗ по данным страны-импортёра
  function srcNote(d) {
    return '<p class="note" style="margin-bottom:20px">Поставки Казахстана — по <b>национальной статистике РК</b> (БНС РК, 2020–2025). ' +
      'Импорт страны и конкуренты — UN Comtrade, данные самой страны. Цифры двух источников могут расходиться: у стран разный учёт страны назначения, цен и сроков ' +
      '(например, нефть КЗ в статистике РК часто записана на страну покупателя, а не на страну, куда её ввезли).' +
      (d.cy && d.cy.length < YRS.length ? ' Импорт страны в UN Comtrade есть за ' + d.cy.join(', ') + '; за остальные годы показаны только поставки Казахстана.' : '') + '</p>';
  }
  function pctTxt(x) { return U.nf1.format(x) + '%'; }
  function delta(a, b) {
    if (!(a > 0)) return b > 0 ? 'новый' : '—';
    var d = b / a - 1;
    return (d >= 0 ? '+' : '−') + U.nf1.format(Math.abs(d) * 100) + '%';
  }
  function cut(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function nameOf(h) { var n = D().N[h] || []; return n[0] || n[1] || ''; }
  function industryOf(h) { var n = D().N[h] || []; return n[2] ? n[2].charAt(0) + n[2].slice(1).toLowerCase() : ''; }

  /* ---------- Загрузка ---------- */
  // версия данных = ?v= этого скрипта, чтобы после обновления браузер не брал старые data/*.js из кэша
  var DATA_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (loaded[src]) return resolve();
      var s = document.createElement('script');
      s.src = DATA_V ? src + '?v=' + DATA_V : src;
      s.onload = function () { loaded[src] = 1; resolve(); };
      s.onerror = function () { reject(new Error('Не удалось загрузить ' + src + '. Проверьте, что рядом с сайтом лежит папка data/kzx.')); };
      document.head.appendChild(s);
    });
  }
  /* ---------- CSV ---------- */
  function numCsv(v) { return v > 0 ? String(v >= 0.1 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000).replace('.', ',') : ''; }
  function tys(usd) { return numCsv(usd / 1000); }                       // $ -> тыс. $
  function pctCsv(p) { return p > 0 ? String(Math.round(p * 100) / 100).replace('.', ',') : ''; }
  function csvBtn(id, label, hint) {
    return '<button class="btn btn--outline btn--sm" type="button" id="' + id + '" data-hint="' + esc(hint) + '">' + label + '</button>';
  }
  function onCsv(id, run) {
    var b = $(id); if (!b) return;
    b.addEventListener('click', function () {
      var label = b.textContent; b.disabled = true; b.textContent = 'Загрузка…';
      Promise.resolve().then(run).catch(function (e) { alert(e.message); })
        .then(function () { b.disabled = false; b.textContent = label; });
    });
  }
  /** rows: [[текстовые поля], [v×6 тыс. $], [доп. поля]] → CSV, по убыванию выбранного года, с местами */
  function csvYears(fileName, textHead, rows, totalTys, extraHead, valHead) {
    var y = yr(), k = yi(y), place = 0;
    rows.sort(function (a, b) {
      for (var j = k; j >= 0; j--) { if (b[1][j] !== a[1][j]) return b[1][j] - a[1][j]; }
      for (j = k + 1; j < YRS.length; j++) { if (b[1][j] !== a[1][j]) return b[1][j] - a[1][j]; }
      return 0;
    });
    U.downloadCsv(fileName,
      ['Место ' + y].concat(textHead, YRS.map(function (yy) { return (valHead || '') + yy + ', тыс. $'; }),
        [k ? 'Изменение ' + y + ' к ' + (y - 1) : 'Изменение'], totalTys ? ['Доля ' + y + ', %'] : [], extraHead || []),
      rows.map(function (r) {
        var v = r[1], cur = v[k];
        return [cur > 0 ? ++place : ''].concat(r[0], v.map(numCsv), [k ? (v[k - 1] > 0 || cur > 0 ? delta(v[k - 1], cur) : '') : ''],
          totalTys ? [pctCsv(totalTys > 0 ? cur / totalTys * 100 : 0)] : [], r[2] || []);
      }));
  }

  function ensureCountry(c) {
    if (window.KZX && window.KZX[c]) return Promise.resolve();
    return loadScript('data/kzx/c_' + c + '.js');
  }

  /* ---------- Шаги ---------- */
  function setStep(n) {
    document.querySelectorAll('#stepper .stepper__item').forEach(function (it) {
      var s = +it.getAttribute('data-step');
      it.className = 'stepper__item' + (s < n ? ' is-done' : s === n ? ' is-active' : '');
      it.querySelector('.stepper__num').textContent = s < n ? '✓' : s;
    });
  }

  /* ---------- Списки ---------- */
  function buildCountrySelect() {
    $('countrySelect').innerHTML = '<option value="">— Выберите страну —</option>' + GROUPS.map(function (g) {
      var items = INDEX.filter(function (x) { return x.g === g[0]; })
        .sort(function (a, b) { return a.n.localeCompare(b.n, 'ru'); });
      return '<optgroup label="' + esc(g[1]) + '">' + items.map(function (x) {
        return '<option value="' + x.c + '">' + esc(x.n) + (x.m ? ' (зеркально)' : '') + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
  }

  function matches(h) {
    var f = state.filter;
    if (!f) return true;
    if (/^\d+$/.test(f)) return h.indexOf(f) === 0;
    var n = D().N[h] || [];
    return (n.join(' ') + ' ' + h).toLowerCase().indexOf(f) >= 0;
  }

  function populateGoods() {
    var d = D(), y = yi(yr());
    var a = d.A.filter(function (r) { return matches(r[0]); });
    var b = d.B.filter(function (r) { return matches(r[0]); });
    var opt = function (h, v, label) {
      return '<option value="' + h + '"' + (h === state.good ? ' selected' : '') + '>' + h + ' — ' + esc(cut(nameOf(h), 70)) + ' · ' + esc(label) + ' ' + U.mln(v) + ' млн $</option>';
    };
    var html = '<option value="">' + (a.length || b.length ? '— Выберите товар HS6 —' : '— Ничего не найдено —') + '</option>';
    if (a.length) html += '<optgroup label="КЗ → ' + esc(d.n) + ': поставляет ' + a.length + ' кодов HS6">' +
      a.map(function (r) { return opt(r[0], r[1][y], 'КЗ'); }).join('') + '</optgroup>';
    if (b.length) html += '<optgroup label="Потенциал входа: КЗ экспортирует в мир, но не в эту страну (' + b.length + ')">' +
      b.map(function (r) { return opt(r[0], r[1][y], 'импорт'); }).join('') + '</optgroup>';
    $('goodSelect').innerHTML = html;
    $('goodSelect').disabled = false;
    $('goodFilter').disabled = false;
  }

  /* ---------- Обработчики ---------- */
  function onCountryChange() {
    state.country = $('countrySelect').value;
    state.good = '';
    state.filter = ''; $('goodFilter').value = '';
    if (!state.country) {
      setStep(1);
      $('goodSelect').innerHTML = '<option value="">— Сначала выберите страну —</option>';
      $('goodSelect').disabled = $('goodFilter').disabled = true;
      return showPlaceholder('globe', 'Выберите страну', 'Затем — товар HS6, который Казахстан поставляет в эту страну, или товар с потенциалом входа.');
    }
    var c = state.country;
    showPlaceholder('box', 'Загрузка данных…', '');
    ensureCountry(c).then(function () {
      if (state.country !== c) return;
      setStep(2);
      populateGoods();
      renderCountry();
    }).catch(function (e) { showPlaceholder('box', 'Ошибка загрузки', e.message); });
  }

  function onGoodChange() {
    state.good = $('goodSelect').value;
    if (!state.good) { setStep(2); return renderCountry(); }
    setStep(3);
    renderGood();
  }

  function selectGood(h) {
    state.good = h;
    if (!$('goodSelect').querySelector('option[value="' + h + '"]')) { state.filter = ''; $('goodFilter').value = ''; populateGoods(); }
    $('goodSelect').value = h;
    setStep(3);
    renderGood();
    $('start').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  var ICONS = {
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/></svg>',
    box:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/></svg>'
  };
  function showPlaceholder(icon, title, text) {
    $('view').innerHTML = '<div class="placeholder"><div class="placeholder__ico">' + ICONS[icon] + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div>';
  }

  /* ---------- Мелкие шаблоны ---------- */
  /** атрибут подсказки для заголовка столбца (HTML-строки) */
  function hA(t) { var h = U.thHint(t); return h ? ' data-hint="' + esc(h) + '"' : ''; }
  function kpi(label, value, note, tone) {
    return '<div class="kpi"><div class="kpi__label">' + esc(label) + '</div><div class="kpi__value">' + value + '</div>' +
      (note ? '<div class="kpi__note ' + (tone || '') + '">' + esc(note) + '</div>' : '') + '</div>';
  }
  function secTitle(title, sub) {
    return '<div class="sec"><h2 class="sec__title">' + title + '</h2>' + (sub ? '<p class="sec__sub">' + sub + '</p>' : '') + '</div>';
  }
  function signCls(s) { return s.charAt(0) === '+' ? 'pos' : s.charAt(0) === '−' ? 'neg' : ''; }
  function mirrorNote(d) {
    return d.m ? '<p class="note" style="margin-bottom:20px">' + esc(d.n) + ' не публикует детальную статистику в UN Comtrade — импорт показан <b>зеркально</b>, по данным стран-экспортёров (для Казахстана — по его собственной отчётности об экспорте).</p>' : '';
  }

  /** rows: [{name, v: [6 лет], isKZ}] → таблица поставщиков с долями от total (год y и предыдущий) */
  function supplierTable(rows, total, y, head) {
    var k = yi(y), pk = k && hasC(D(), k - 1) ? 1 : 0;   // предыдущий год — только если за него есть данные Comtrade
    var max = rows.reduce(function (m, s) { return Math.max(m, share(s.v[k], total)); }, 0) || 1;
    var body = rows.map(function (s, i) {
      var v = s.v[k], sh = share(v, total), dl = pk ? delta(s.v[k - 1], v) : '';
      var name = s.isKZ ? '<strong>Казахстан</strong>' : esc(s.name);
      return '<tr' + (s.isKZ ? ' class="kz-row"' : '') + '><td><span class="rank ' + (s.rank ? '' : (RANK[i] || '')) + '">' + (s.rank || i + 1) + '</span></td>' +
        '<td>' + name + '</td>' + (pk ? '<td class="num">' + U.mln(s.v[k - 1]) + '</td>' : '') + '<td class="num"><strong>' + U.mln(v) + '</strong></td>' +
        (pk ? '<td class="num ' + signCls(dl) + '">' + dl + '</td>' : '') +
        '<td><div class="bar"><div class="bar__track"><div class="bar__fill" style="width:' + Math.min(sh / max * 100, 100) + '%"></div></div>' +
        '<span class="bar__val">' + pctTxt(sh) + '</span></div></td></tr>';
    }).join('');
    return '<div class="card">' + (head || '') + '<div class="card__body card__body--flush"><table class="table"><thead><tr><th>#</th><th data-hint="Место страны среди поставщиков этого товара">Страна</th>' +
      (pk ? '<th class="num" data-hint="Сумма за год, млн долларов США">' + (y - 1) + ', млн $</th>' : '') + '<th class="num">' + y + ', млн $</th>' + (pk ? '<th class="num" data-hint="Изменение ' + y + ' года к ' + (y - 1) + '">Δ</th>' : '') + '<th data-hint="Доля страны в импорте этого товара">Доля ' + y + '</th></tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }

  function cardHead(title, sub, btn) {
    return '<div class="card__head"><div><div class="card__title">' + title + '</div>' + (sub ? '<div class="card__sub">' + sub + '</div>' : '') + '</div>' + (btn || '') + '</div>';
  }
  /** CSV таблицы поставщиков товара (конкуренты и Казахстан) */
  function supplierCsv(d, h, rows, total, y) {
    var k = yi(y);
    csvYears('kz_export_' + d.c + '_hs' + h + '_suppliers_' + y + '.csv', ['Страна'],
      rows.map(function (s) { return [[s.isKZ ? 'Казахстан' : s.name], s.v.map(function (v) { return v / 1000; })]; }), total / 1000);
  }
  var SUP_HINT = 'Скачать таблицу поставщиков в CSV: суммы за 2020–2025, изменение и доля. В данных — страны, входившие в топ-8 поставщиков товара хотя бы в одном году, и Казахстан';

  function subOf(h) { var n = D().N[h] || []; return n[3] || industryOf(h); }
  function barCell(sh, max) {
    return '<div class="bar"><div class="bar__track"><div class="bar__fill" style="width:' + Math.max(1, Math.min(sh / (max || 1) * 100, 100)) + '%"></div></div>' +
      '<span class="bar__val">' + pctTxt(sh) + '</span></div>';
  }

  /** Список товаров (на экране страны) в стиле «Импорта КЗ»: #, код, товар, подотрасль, цифры.
      Нажатие на строку раскрывает под ней круговую диаграмму поставщиков. kind: 'A' | 'B' */
  function goodsTable(list, cols, y, kind, cardHead) {
    var k = yi(y);
    var head = '<th>#</th><th>Код HS6</th><th>Товар</th><th data-hint="Отрасль экономики, к которой относится товар (классификация СВОД)">Подотрасль</th>' +
      cols.map(function (c) { return '<th' + (c[2] ? ' class="num"' : '') + hA(c[0]) + '>' + c[0] + '</th>'; }).join('');
    var body = list.map(function (r, i) {
      return '<tr class="is-click" tabindex="0" data-hs="' + r[0] + '" data-kind="' + kind + '" data-hint="Нажмите, чтобы увидеть, кто поставляет этот товар на рынок"><td class="small">' + (i + 1) + '</td>' +
        '<td><span class="code">' + r[0] + '</span></td>' +
        '<td class="cell-name">' + esc(cut(nameOf(r[0]), 110)) + '</td>' +
        '<td class="cell-sub">' + esc(subOf(r[0])) + '</td>' +
        cols.map(function (c) { return '<td' + (c[2] ? ' class="num"' : '') + '>' + c[1](r, k) + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<div class="card">' + (cardHead || '') + '<div class="card__body card__body--flush"><table class="table table--goods"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }

  /** Раскрывающаяся строка: круговая диаграмма и таблица поставщиков товара + переход к полному анализу */
  var openHs = null;
  function toggleDetail(tr) {
    var d = D(), y = yr(), k = yi(y), h = tr.getAttribute('data-hs'), kind = tr.getAttribute('data-kind');
    var key = kind + h, old = document.getElementById('hsDetail');
    if (old) old.remove();
    $('view').querySelectorAll('tr.is-sel').forEach(function (r) { r.classList.remove('is-sel'); });
    if (openHs === key) { openHs = null; return; }
    openHs = key;
    tr.classList.add('is-sel');
    var r = findRow(kind === 'A' ? d.A : d.B, h);
    var row = document.createElement('tr');
    row.id = 'hsDetail';
    row.className = 'hs-detail';
    if (!hasC(d, k)) {
      row.innerHTML = '<td colspan="' + tr.children.length + '"><p class="empty">Импорта ' + esc(d.gen || d.n) + ' за ' + y + ' год нет в UN Comtrade — поставщиков показать нельзя. Выберите год ' + d.cy.join(', ') + '.</p>' +
        '<button type="button" class="btn btn--outline btn--sm" data-hint="Открыть полный анализ товара на этом рынке и справку" id="hsOpen">Подробный анализ и справка →</button></td>';
      tr.after(row);
      $('hsOpen').addEventListener('click', function () { selectGood(h); });
      return;
    }
    var rivals = rivalsOf(kind === 'A' ? r[5] : r[4], k);
    var total = r[kind === 'A' ? 2 : 1][k];
    // доли поставщиков — по данным страны-импортёра, поэтому и Казахстан берём из её данных (если они есть)
    var imp = kind === 'A' && r[6] && r[6].some(function (v) { return v > 0; });
    var kz = kind === 'A' ? { name: 'Казахстан', v: imp ? r[6] : r[1], isKZ: true } : null;
    var all = kz ? rivals.concat([kz]).sort(function (a, b) { return b.v[k] - a.v[k]; }) : rivals;
    if (kz && r[4][k] > all.indexOf(kz) + 1) kz.rank = r[4][k];
    row.innerHTML = '<td colspan="' + tr.children.length + '">' +
      '<div class="hs-detail__head"><b>Кто поставляет HS ' + h + ' на рынок ' + esc(d.gen || d.n) + ', ' + y + '</b>' +
        '<span class="small">Импорт товара: ' + mln(total) + ' · данные страны-импортёра (UN Comtrade)' +
          (kz ? (imp ? '' : ', Казахстан — по статистике РК') + ' · Казахстан — золотым' : ' · Казахстан сюда не поставляет') + '</span></div>' +
      '<div class="hs-detail__grid">' +
        '<div><div class="chart-split"><div class="chart-wrap"><canvas id="chartHs"></canvas></div><ul class="legend" id="legendHs"></ul></div>' +
          '<button type="button" class="btn btn--outline btn--sm" data-hint="Открыть полный анализ товара на этом рынке и справку" id="hsOpen" style="margin-top:16px">Подробный анализ и справка →</button></div>' +
        supplierTable(all, total, y) +
      '</div></td>';
    tr.after(row);
    Charts.doughnut('chartHs', 'legendHs', doughnutItems(rivals, total, k, PAL, kz), { cutout: '62%' });
    $('hsOpen').addEventListener('click', function () { selectGood(h); });
  }

  /* ---------- Экран страны (до выбора товара) ---------- */
  function renderCountry() {
    var d = D(), y = yr(), k = yi(y);
    var tot = d.tot[k], kz = d.kz[k], dl = chg(d.kz, k), hc = hasC(d, k);
    var topA = d.A.slice().sort(function (a, b) { return Math.max(b[1][k], impOf(b, k)) - Math.max(a[1][k], impOf(a, k)); })
      .filter(function (r) { return Math.max(r[1][k], impOf(r, k)) > 0; }).slice(0, 15);
    var topB = d.B.slice().sort(function (a, b) { return b[1][k] - a[1][k]; }).slice(0, 15);

    var kzi = d.kzImp ? d.kzImp[k] : 0;
    var nA = d.A.filter(function (r) { return r[1][k] > 0 || impOf(r, k) > 0; }).length;
    var maxA = topA.reduce(function (m, r) { return Math.max(m, share(r[1][k], r[2][k])); }, 0) || 1;
    var colsA = [];
    if (k) colsA.push(['КЗ ' + (y - 1) + ', млн $', function (r, k) { return U.mln(r[1][k - 1]); }, 1]);
    colsA.push(['КЗ ' + y + ', млн $', function (r, k) { return '<strong>' + U.mln(r[1][k]) + '</strong>'; }, 1]);
    if (k) colsA.push(['Δ', function (r, k) { var s = delta(r[1][k - 1], r[1][k]); return '<span class="' + signCls(s) + '">' + s + '</span>'; }, 1]);
    if (hc) colsA.push(['По данным страны ' + y + ', млн $', function (r, k) { return '<span class="small">' + U.mln(impOf(r, k)) + '</span>'; }, 1],
      ['Доля КЗ ' + y, function (r, k) { return barCell(share(r[1][k], r[2][k]), maxA); }]);
    $('view').innerHTML = mirrorNote(d) + srcNote(d) +
      '<div class="kpi-row">' +
        kpi('Импорт страны (' + y + ')', hc ? U.money(tot) : '—', hc ? '' : NOC) +
        kpi('Поставки КЗ → ' + esc(d.n) + ' (' + y + ')', U.money(kz),
          (dl ? dl[0] + ' · ' : '') + (hc ? 'по данным ' + (d.gen || d.n) + ': ' + U.money(kzi) : 'БНС РК'), dl ? dl[1] : '') +
        kpi('Доля Казахстана в импорте страны', hc ? pctTxt(share(kz, tot)) : '—',
          !hc ? NOC : d.kzPos[k] ? 'место КЗ среди ' + d.nPartners[k] + ' поставщиков: ' + d.kzPos[k] + ' (' + y + ')' : '') +
        kpi('Товаров HS6 от КЗ (' + y + ')', String(nA), 'потенциал входа: ' + d.B.length + ' кодов') +
      '</div>' +
      secTitle('Что Казахстан поставляет: КЗ → ' + esc(d.n), 'Топ-15 кодов HS6 по поставкам КЗ, ' + y + ' · нажмите на строку, чтобы увидеть поставщиков и перейти к анализу. Полный список — в поле «Товар HS6» выше.') +
      (topA.length ? goodsTable(topA, colsA, y, 'A', cardHead('Топ-' + topA.length + ' из ' + nA + ' товаров', 'млн $ · поставки КЗ — БНС РК, импорт страны — UN Comtrade',
          csvBtn('csvA', 'Скачать CSV (все товары)', 'Скачать все товары, которые Казахстан поставлял в эту страну за 2020–2025 (не только топ-15), в CSV')))
        : '<p class="empty">В ' + y + ' году Казахстан не поставлял товары в эту страну ни по статистике РК, ни по данным самой страны.</p>') +
      secTitle('Потенциал входа', 'Крупнейшие товары в импорте ' + esc(d.gen || d.n) + ' (2025), которые Казахстан туда не поставляет, но экспортирует в другие страны · нажмите на строку, чтобы увидеть поставщиков') +
      goodsTable(topB, [
        ['Импорт страны ' + y + ', млн $', function (r, k) { return hc ? '<strong>' + U.mln(r[1][k]) + '</strong>' : '<span class="small">—</span>'; }, 1],
        ['Экспорт КЗ в мир ' + y + ', млн $', function (r, k) { return U.mln(r[2][k]); }, 1],
        ['Поставщиков ' + y, function (r, k) { return hc ? String(r[3][k]) : '—'; }, 1]], y, 'B',
        cardHead('Топ-' + topB.length + ' из ' + d.B.length + ' товаров', 'млн $ · импорт страны — UN Comtrade, экспорт КЗ в мир — БНС РК',
          csvBtn('csvB', 'Скачать CSV (все товары)', 'Скачать все товары потенциала входа (' + d.B.length + ', не только топ-15) в CSV: импорт страны и экспорт КЗ в мир за 2020–2025')));
    onCsv('csvA', function () {
      csvYears('kz_export_' + d.c + '_supplied_' + y + '.csv', ['Код HS6', 'Товар', 'Подотрасль'],
        d.A.filter(function (r) { return r[1].some(function (v) { return v > 0; }) || (r[6] || []).some(function (v) { return v > 0; }); })
          .map(function (r) {
            return [[r[0], nameOf(r[0]), subOf(r[0])], r[1].map(function (v) { return v / 1000; }),
              [hc ? tys(impOf(r, k)) : '', hc ? tys(r[2][k]) : '', hc ? pctCsv(r[2][k] > 0 ? r[1][k] / r[2][k] * 100 : 0) : '']];
          }), 0,
        ['Поставки КЗ по данным страны ' + y + ', тыс. $', 'Импорт страны ' + y + ', тыс. $', 'Доля КЗ в импорте товара ' + y + ', %'], 'КЗ ');
    });
    onCsv('csvB', function () {
      csvYears('kz_export_' + d.c + '_potential_' + y + '.csv', ['Код HS6', 'Товар', 'Подотрасль'],
        d.B.map(function (r) {
          return [[r[0], nameOf(r[0]), subOf(r[0])], r[1].map(function (v) { return v / 1000; }),
            YRS.map(function (yy, j) { return tys(r[2][j]); }).concat([hc ? String(r[3][k]) : ''])];
        }), 0,
        YRS.map(function (yy) { return 'Экспорт КЗ в мир ' + yy + ', тыс. $'; }).concat(['Поставщиков ' + y]), 'Импорт страны ');
    });

    openHs = null;
    $('view').querySelectorAll('tr[data-hs]').forEach(function (tr) {
      var go = function () { toggleDetail(tr); };
      tr.addEventListener('click', go);
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    });
  }

  /* ---------- Экран товара ---------- */
  function findRow(list, h) { return list.filter(function (r) { return r[0] === h; })[0]; }

  function goodHeader(d, h, badge) {
    var n = d.N[h] || [];
    return secTitle(esc(d.n) + ' · HS ' + h + ' ' + badge, esc(n[0] || '') + (n[1] ? '<br><span class="small">' + esc(n[1]) + '</span>' : '') +
      (n[2] ? '<br><span class="small">' + esc(industryOf(h)) + (n[3] ? ' · ' + esc(n[3]) : '') + '</span>' : ''));
  }

  function doughnutItems(rows, total, k, colors, kzRow) {
    var top = rows.slice(0, kzRow ? 5 : 6).map(function (s, i) {
      return { name: s.name, value: share(s.v[k], total), color: colors[i] };
    });
    if (kzRow) top.push({ name: 'Казахстан', value: share(kzRow.v[k], total), color: GOLD, highlight: true });
    var used = top.reduce(function (a, b) { return a + b.value; }, 0);
    top.push({ name: 'Прочие', value: Math.max(0, Math.round((100 - used) * 10) / 10), color: REST });
    return top;
  }

  function rivalsOf(list, k) {
    return list.map(function (s) { return { name: s[0], v: s.slice(1) }; })
      .filter(function (s) { return s.v[k] > 0 || (k && hasC(D(), k - 1) && s.v[k - 1] > 0); })
      .sort(function (a, b) { return b.v[k] - a.v[k]; }).slice(0, 8);
  }

  /* Кейс 1: КЗ уже поставляет */
  function renderCase1(d, r, y) {
    var h = r[0], k = yi(y), hc = hasC(d, k);
    var kz = { name: 'Казахстан', v: r[1], isKZ: true };
    var total = r[2][k], kzV = r[1][k], kzSh = share(kzV, total), dl = chg(r[1], k), dt = chg(r[2], k);
    var kzI = impOf(r, k), diff = hc && Math.abs(kzV - kzI) > 0.2 * Math.max(kzV, kzI) && Math.max(kzV, kzI) > 1e5;
    var rivals = rivalsOf(r[5], k);
    var all = rivals.concat([kz]).sort(function (a, b) { return b.v[k] - a.v[k]; });
    // если КЗ ниже топ-8 конкурентов — показываем его настоящее место
    if (r[4][k] > all.indexOf(kz) + 1) kz.rank = r[4][k];
    var top3 = rivals.slice(0, 3).map(function (s) { return s.name; }).join(', ');
    var low = kzSh < 5;
    var std = stdText(d.c);
    var first = r[1].findIndex(function (v) { return v > 0; });
    var noc = '<p class="empty">Импорта ' + esc(d.gen || d.n) + ' за ' + y + ' год нет в UN Comtrade (есть за ' + d.cy.join(', ') + '): доли и конкурентов показать нельзя.</p>';

    $('view').innerHTML = mirrorNote(d) + srcNote(d) +
      goodHeader(d, h, '<span class="badge badge--green">КЗ поставляет</span>') +
      '<div class="kpi-row">' +
        kpi('Импорт товара страной (' + y + ')', hc ? mln(total) : '—', hc ? (dt && hasC(d, k - 1) ? dt[0] : '') : NOC, hc && dt && hasC(d, k - 1) ? dt[1] : '') +
        kpi('Поставки КЗ (' + y + ', статистика РК)', mln(kzV), (dl ? dl[0] : '') + (hc ? (dl ? ' · ' : '') + 'по данным страны: ' + mln(kzI) : ''), dl ? dl[1] : '') +
        kpi('Доля Казахстана в импорте товара', hc ? pctTxt(kzSh) : '—', hc ? '' : NOC) +
        kpi('Место КЗ среди поставщиков', hc && r[4][k] ? r[4][k] + ' из ' + (r[3][k] + 1) : '—', hc ? 'в ' + y + ' году' : NOC) +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="card"><div class="card__head"><div><div class="card__title">Доли поставщиков</div><div class="card__sub">Импорт ' + esc(d.gen || d.n) + ' по HS ' + h + ', ' + y + '</div></div></div>' +
          '<div class="card__body">' + (hc ? '<div class="chart-split"><div class="chart-wrap"><canvas id="ch1"></canvas></div><ul class="legend" id="leg1"></ul></div>' : noc) + '</div></div>' +
        '<div class="card"><div class="card__head"><div><div class="card__title">Поставки КЗ по годам</div><div class="card__sub">КЗ → ' + esc(d.n) + ', HS ' + h + ', млн $ · БНС РК, 2020–2025</div></div></div>' +
          '<div class="card__body"><div class="chart-wrap chart-wrap--bar"><canvas id="ch2"></canvas></div></div></div>' +
      '</div>' +
      secTitle('Страны-поставщики', hc ? 'Топ-' + rivals.length + ' конкурентов и Казахстан · доли от импорта товара в ' + y + ' году' : '') +
      (hc ? supplierTable(all, total, y, cardHead('Конкуренты и Казахстан', 'млн $ · UN Comtrade', csvBtn('csvSup', 'Скачать CSV', SUP_HINT))) : noc) +
      secTitle('Аналитическая справка') +
      '<div class="brief"><div class="brief__title">' + esc(d.n) + ' · HS ' + h + ' · ' + y + '</div>' +
        '<div class="brief__body">' +
          (hc ? '<p>Импорт ' + esc(d.gen || d.n) + ' по товару «' + esc(cut(nameOf(h), 120)) + '» (HS ' + h + ') в ' + y + ' году — <strong>' + mln(total) + '</strong>' +
            (top3 ? '. Крупнейшие поставщики, кроме Казахстана: <strong>' + esc(top3) + '</strong>.' : '.') + '</p>' : '') +
          '<p>Казахстан поставил в ' + y + ' году <strong>' + mln(kzV) + '</strong>' + (hc ? ' — это <strong>' + pctTxt(kzSh) + '</strong> импорта товара' +
            (r[4][k] ? '; КЗ на <strong>' + r[4][k] + '-м месте</strong> среди ' + (r[3][k] + 1) + ' поставщиков' : '') : '') +
            (dl ? '. Изменение ' + y + ' к ' + (y - 1) + ': <strong>' + delta(r[1][k - 1], kzV) + '</strong> (статистика РК)' : '') + '.' +
            (first >= 0 ? ' Поставки по статистике РК есть с ' + YRS[first] + ' года.' : '') + '</p>' +
          (diff ? '<p>По данным самой страны-импортёра поставки из Казахстана в ' + y + ' году — <strong>' + mln(kzI) + '</strong>. ' +
            (kzV > 0 ? 'Расхождение источников объясняется разным учётом страны назначения, цен и сроков поставки.' :
              'В статистике РК поставок в эту страну нет: вероятно, товар учтён в РК под другой страной назначения (страной покупателя или транзита).') + '</p>' : '') +
          '<p>Импорт товара без поставок КЗ (ёмкость для роста) в 2025 году: <strong>' + mln(Math.max(0, r[2][5] - Math.max(r[1][5], impOf(r, 5)))) + '</strong>.</p>' +
        '</div>' +
        '<div class="brief__rec"><div class="brief__rec-label">Возможные шаги (общие рекомендации)</div><div class="brief__rec-text">' +
          (low ? '(1) Подтвердить соответствие ' + std + ' · (2) Развивать логистику (Транскаспийский маршрут) · (3) Искать местных дистрибьюторов и СП · (4) Участвовать в отраслевых выставках страны-импортёра'
               : '(1) Диверсифицировать покупателей в стране · (2) Увеличить долю продукции с высокой добавленной стоимостью · (3) Заключать долгосрочные контракты · (4) Поддерживать соответствие стандартам качества') +
        '</div></div></div>';

    if (hc) Charts.doughnut('ch1', 'leg1', doughnutItems(rivals, total, k, PAL, kz));
    Charts.bar('ch2', YRS.map(String), r[1].map(function (v) { return Math.round(v / 1e5) / 10; }),
      YRS.map(function (yy) { return yy === y ? '#003318' : '#00803d'; }), ' млн $', { labels: 1 });
    onCsv('csvSup', function () { supplierCsv(d, h, all, total, y); });
  }

  /* Кейс 2: потенциал входа */
  function renderCase2(d, r, y) {
    var h = r[0], k = yi(y), hc = hasC(d, k);
    var total = r[1][k], world = r[2][k], dt = chg(r[1], k);
    var rivals = rivalsOf(r[4], k);
    var lead = rivals[0];
    var pot = [0.01, 0.03, 0.05].map(function (p) { return Math.round(total * p / 1e5) / 10; });
    var top4 = rivals.slice(0, 4).map(function (s) { return s.name; }).join(', ');
    var std = stdText(d.c);
    if (!hc) {
      $('view').innerHTML = mirrorNote(d) + goodHeader(d, h, '<span class="badge badge--gold">Потенциал входа</span>') +
        '<div class="kpi-row">' + kpi('Импорт товара страной (' + y + ')', '—', NOC) + kpi('Экспорт КЗ в мир (' + y + ')', mln(world), 'в эту страну не поставляет (2025)') + '</div>' +
        '<p class="empty">Импорта ' + esc(d.gen || d.n) + ' за ' + y + ' год нет в UN Comtrade — выберите год ' + d.cy.join(', ') + ', чтобы увидеть поставщиков и оценку потенциала.</p>';
      return;
    }

    $('view').innerHTML = mirrorNote(d) +
      goodHeader(d, h, '<span class="badge badge--gold">Потенциал входа</span>') +
      '<div class="kpi-row">' +
        kpi('Импорт товара страной (' + y + ')', mln(total), dt && hasC(d, k - 1) ? dt[0] : '', dt && hasC(d, k - 1) ? dt[1] : '') +
        kpi('Экспорт КЗ в мир (' + y + ')', mln(world), 'в эту страну не поставляет') +
        kpi('Главный поставщик', lead ? esc(lead.name) : '—', lead ? 'доля ' + pctTxt(share(lead.v[k], total)) : '') +
        kpi('Поставщиков в ' + y, String(r[3][k])) +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="card"><div class="card__head"><div><div class="card__title">Текущие поставщики</div><div class="card__sub">Импорт ' + esc(d.gen || d.n) + ' по HS ' + h + ', ' + y + ' · КЗ отсутствует</div></div></div>' +
          '<div class="card__body"><div class="chart-split"><div class="chart-wrap"><canvas id="ch1"></canvas></div><ul class="legend" id="leg1"></ul></div></div></div>' +
        '<div class="card"><div class="card__head"><div><div class="card__title">Если занять долю рынка</div><div class="card__sub">Дополнительный экспорт КЗ от импорта ' + y + ', млн $</div></div></div>' +
          '<div class="card__body"><div class="chart-wrap chart-wrap--bar"><canvas id="ch2"></canvas></div></div></div>' +
      '</div>' +
      secTitle('Страны-поставщики', 'Топ-' + rivals.length + ' поставщиков · ' + esc(d.n) + ', ' + y) +
      supplierTable(rivals, total, y, cardHead('Поставщики товара', 'млн $ · UN Comtrade', csvBtn('csvSup', 'Скачать CSV', SUP_HINT))) +
      '<div class="opp" style="margin-top:20px"><b>КЗ не поставляет HS ' + h + ' в эту страну, но экспортирует его в мир на ' + mln(world) + '</b><strong>1–3% рынка = ' + U.nf1.format(pot[0]) + '–' + U.nf1.format(pot[1]) + ' млн $/год</strong></div>' +
      secTitle('Аналитическая справка') +
      '<div class="brief brief--light"><div class="brief__title">Потенциал входа · ' + esc(d.n) + ' · HS ' + h + '</div>' +
        '<div class="brief__body">' +
          '<p>Импорт ' + esc(d.gen || d.n) + ' по товару «' + esc(cut(nameOf(h), 120)) + '» (HS ' + h + ') в ' + y + ' году — <strong>' + mln(total) + '</strong>. Основные поставщики: <strong>' + esc(top4) + '</strong>.</p>' +
          '<p>Казахстан экспортирует этот товар в другие страны на <strong>' + mln(world) + '</strong> — производство и опыт экспорта уже есть, но в эту страну поставок нет.</p>' +
          '<p>Доля 1–3% рынка дала бы <strong>' + U.nf1.format(pot[0]) + '–' + U.nf1.format(pot[1]) + ' млн $</strong> дополнительного экспорта в год.</p>' +
        '</div>' +
        '<div class="brief__rec"><div class="brief__rec-label">Возможные шаги (общие рекомендации)</div><div class="brief__rec-text">' +
          '<strong>1:</strong> подтвердить соответствие ' + std + ' · <strong>2:</strong> пилотные поставки через дистрибьюторов · ' +
          '<strong>3:</strong> торговые миссии и B2B-встречи · <strong>4:</strong> сравнить цены с поставками ' + esc(lead ? lead.name : 'лидера рынка') +
        '</div></div></div>';

    Charts.doughnut('ch1', 'leg1', doughnutItems(rivals, total, k, PAL2, null));
    onCsv('csvSup', function () { supplierCsv(d, h, rivals, total, y); });
    Charts.bar('ch2', ['1% рынка', '3% рынка', '5% рынка'], pot, ['rgba(0,128,61,.3)', 'rgba(0,128,61,.6)', '#00803d'], ' млн $', { labels: 1 });
  }

  function renderGood() {
    var d = D(), y = yr();
    var a = findRow(d.A, state.good);
    if (a) return renderCase1(d, a, y);
    var b = findRow(d.B, state.good);
    if (b) return renderCase2(d, b, y);
  }

  function rerender() {
    if (!state.country || !D()) return;
    populateGoods();
    if (state.good) renderGood(); else renderCountry();
  }

  /* ---------- Общая картина экспорта (data/kzo.js — рейтинг и «Кто и что покупает», data/kzo2.js — итоги, покупатели, топ-30; БНС РК) ----------
     Устроена так же, как страница «Импорт Казахстана»; год — из «Года анализа» в шапке. */
  var nfPct = new Intl.NumberFormat('ru', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  function fmt1(v) { return v > 0 ? nfPct.format(v) : '—'; }
  function dlt(cur, prev) {
    if (!(prev > 0)) return cur > 0 ? 'новый' : '';
    var x = (cur / prev - 1) * 100;
    return (x >= 0 ? '+' : '−') + nfPct.format(Math.abs(x)) + '%';
  }
  function ovBar(sh, max) {
    return '<div class="bar"><div class="bar__track"><div class="bar__fill" style="width:' + Math.max(1, Math.min(sh / (max || 1) * 100, 100)) + '%"></div></div>' +
      '<span class="bar__val">' + nfPct.format(sh) + '%</span></div>';
  }
  function renderOverview() {
    Promise.all([loadScript('data/kzo.js'), loadScript('data/kzo2.js')]).then(function () {
      var O = window.KZO, box = $('kzOverview'); if (!O || !window.KZO2 || !box) return;
      box.innerHTML = '<div class="kpi-row" id="ovKpis"></div>' +
        '<div class="card" style="margin-top:20px"><div class="card__head"><div><div class="card__title">Экспорт Казахстана по годам</div><div class="card__sub">млрд $ · БНС РК, 2020–2025 · выбранный год выделен тёмным</div></div><span class="badge badge--green">Динамика</span></div>' +
          '<div class="card__body"><div class="chart-wrap chart-wrap--bar"><canvas id="chartExpYears"></canvas></div></div></div>' +
        '<div class="sec"><h2 class="sec__title" id="ovDashTitle">Дашборд экспорта</h2><p class="sec__sub">Распределение по странам-покупателям и отраслевой структуре</p></div>' +
        '<div class="grid-2">' +
          '<div class="card"><div class="card__head"><div><div class="card__title">Куда везут — Топ-10 покупателей</div><div class="card__sub" id="ovBuyChartSub"></div></div><span class="badge badge--green">Топ-10</span></div>' +
            '<div class="card__body"><div class="chart-split"><div class="chart-wrap"><canvas id="chartBuyers"></canvas></div><ul class="legend" id="legendBuyers"></ul></div></div></div>' +
          '<div class="card"><div class="card__head"><div><div class="card__title">Что везут — Структура по отраслям</div><div class="card__sub" id="ovIndChartSub"></div></div><span class="badge badge--gold">СВОД</span></div>' +
            '<div class="card__body"><div class="chart-split"><div class="chart-wrap"><canvas id="chartInd"></canvas></div><ul class="legend" id="legendInd"></ul></div></div></div>' +
        '</div>' +
        '<div class="sec"><h2 class="sec__title">Страны-покупатели</h2><p class="sec__sub" id="ovBuySub"></p></div>' +
        '<div class="card">' + cardHead('Поставки по годам', 'млн $ · выбранный год выделен',
            csvBtn('ovBuyCsv', 'Скачать CSV (все страны)', 'Скачать все страны-покупатели (не только топ-10) в CSV: экспорт КЗ за 2020–2025, изменение и доля (открывается в Excel)')) +
          '<div class="card__body card__body--flush"><table class="table"><thead><tr id="ovBuyHead"></tr></thead><tbody id="ovBuyBody"></tbody></table></div></div>' +
        '<div class="sec"><h2 class="sec__title">Отраслевая структура экспорта</h2><p class="sec__sub" id="ovIndSub"></p></div>' +
        '<div class="card"><div class="card__body card__body--flush"><table class="table"><thead><tr><th>#</th><th data-hint="Отрасль, к которой относятся вывозимые товары (классификация СВОД)">Отрасль</th>' +
          '<th class="num" id="ovIndCur"></th><th id="ovIndShare">Доля</th></tr></thead><tbody id="ovIndBody"></tbody></table></div></div>' +
        '<div id="kzTop30"></div>' +
        '<div class="sec"><h2 class="sec__title">Покупатели по товарам</h2><p class="sec__sub">Что именно закупают крупнейшие покупатели казахстанских товаров</p></div>' +
        '<div id="ovHeat"></div>';
      $('kzTop30').innerHTML =
        '<div class="sec"><h2 class="sec__title">Топ-30 товарных позиций HS6</h2><p class="sec__sub" id="ovHsSub"></p></div>' +
        '<div class="card"><div class="card__head"><div><div class="card__title">Детализация по кодам HS6</div><div class="card__sub">Поиск по 6-значному коду, названию товара или подотрасли</div></div>' +
          '<div class="toolbar" style="margin:0"><input class="filter" type="search" id="ovHsFilter" data-hint="Оставить в таблице только товары с этим кодом, словом в названии или подотрасли" placeholder="Код HS или название…" aria-label="Фильтр товаров">' +
          csvBtn('ovHsCsv', 'Скачать CSV (все позиции)', 'Скачать все товарные позиции HS6 экспорта (не только топ-30) в CSV: стоимость за 2020–2025, изменение и доля. Если в поиске есть текст — только подходящие позиции') + '</div></div>' +
          '<div class="card__body card__body--flush"><table class="table"><thead><tr><th>#</th><th data-hint="Код товара по ТН ВЭД: 6 знаков">Код HS6</th><th>Товар</th><th data-hint="Отрасль экономики, к которой относится товар (классификация СВОД)">Подотрасль</th>' +
          '<th class="num" id="ovHsPrev"></th><th class="num" id="ovHsCur"></th><th class="num" id="ovHsDelta">Δ</th><th id="ovHsShare">Доля</th></tr></thead><tbody id="ovHsBody"></tbody></table></div></div>';

      $('ovHeat').innerHTML = '<section class="card"><div class="card__head"><div><div class="card__title" id="ovHeatTitle">Кто и что покупает</div>' +
        '<div class="card__sub">Доля товарной группы в экспорте Казахстана в каждую страну, %. Восемь крупнейших покупателей выбранного года; чем насыщеннее цвет — тем больше доля.</div></div></div>' +
        '<div class="card__body card__body--flush" id="ovHeatBody"></div></section>';

      $('ovHsFilter').addEventListener('input', drawOvHs);
      onCsv('ovBuyCsv', function () {
        var P = window.KZO2, k = yi(yr());
        csvYears('kz_export_buyers_' + yr() + '.csv', ['Страна'],
          P.buy.map(function (r) { return [[r[0]], r.slice(1).map(function (v) { return v * 1000; })]; }), P.tot[k] * 1000);
      });
      onCsv('ovHsCsv', function () {
        return loadScript('data/kz_export_all.js').then(function () {
          var A = window.KZ_EXPORT_ALL, P = window.KZO2, k = yi(yr()), f = $('ovHsFilter').value.toLowerCase();
          csvYears('kz_export_hs6_' + yr() + '.csv', ['Код HS6', 'Товар', 'Подотрасль'],
            A.hs.filter(function (h) {
              return !f || h[0].indexOf(f) >= 0 || A.N[h[1]].toLowerCase().indexOf(f) >= 0 || h[2].toLowerCase().indexOf(f) >= 0;
            }).map(function (h) { return [[h[0], A.N[h[1]], h[2]], h.slice(3)]; }), P.tot[k] * 1000);
        });
      });
      drawOverview();
    }).catch(function () {});
  }

  function drawOverview() {
    var P = window.KZO2, O = window.KZO;
    if (!P || !O || !$('ovBuyBody')) return;
    var y = yr(), k = yi(y), p = k ? y - 1 : null, t = P.tot[k];
    // KPI и диаграммы-«бублики» (как на странице «Импорт Казахстана»)
    var srt = P.buy.slice().sort(function (a, b) { return b[k + 1] - a[k + 1]; }), top1 = srt[0], dk = k ? dlt(t, P.tot[k - 1]) : '';
    $('ovKpis').innerHTML =
      kpi('Экспорт ' + y, U.nf2.format(t / 1000) + ' млрд $', k ? (dk.charAt(0) === '+' ? '▲ ' : '▼ ') + dk + ' к ' + (y - 1) : 'первый год ряда', k ? (t >= P.tot[k - 1] ? 'pos' : 'neg') : '') +
      kpi('Покупателей', String(P.nBuy[k]), 'стран-партнёров') +
      kpi('Крупнейший', esc(top1[0]), nfPct.format(top1[k + 1] / t * 100) + '% доля экспорта', 'gold') +
      kpi('Товарных позиций', U.nf0.format(P.nHS[k]), 'кодов HS6');
    $('ovDashTitle').textContent = 'Дашборд экспорта · ' + y;
    $('ovBuyChartSub').textContent = 'Доля в общем экспорте ' + y + ' года';
    $('ovIndChartSub').textContent = 'Классификация СВОД, экспорт ' + y;
    var used = 0, items = srt.slice(0, 10).map(function (r, i) { var pp = Math.round(r[k + 1] / t * 1000) / 10; used += pp; return { name: r[0], value: pp, color: PAL_S[i] }; });
    items.push({ name: 'Остальные', value: Math.max(0, Math.round((100 - used) * 10) / 10), color: PAL_S[10] });
    Charts.doughnut('chartBuyers', 'legendBuyers', items, { cutout: '62%' });
    Charts.doughnut('chartInd', 'legendInd', P.ind.slice().sort(function (a, b) { return b[k + 1] - a[k + 1]; }).map(function (r, i) {
      return { name: r[0], value: Math.round(r[k + 1] / t * 1000) / 10, color: PAL_I[i] };
    }), { cutout: '62%' });

    Charts.bar('chartExpYears', YRS.map(String), P.tot.map(function (v) { return Math.round(v / 10) / 100; }),
      YRS.map(function (yy, i) { return i === k ? '#003318' : '#00803d'; }), ' млрд $', { labels: 2 });

    // покупатели
    var rows = P.buy.slice().sort(function (a, b) { return b[k + 1] - a[k + 1]; }).slice(0, 10);
    var mx = rows.length ? rows[0][k + 1] / t * 100 : 1;
    $('ovBuySub').textContent = 'Топ-10 крупнейших покупателей казахстанских товаров в ' + y + ' году · экспорт за 2020–2025, млн $ · всего стран-покупателей в ' + y + ': ' + P.nBuy[k];
    $('ovBuyHead').innerHTML = '<th>#</th><th>Страна</th>' + YRS.map(function (yy, i) { return '<th class="num' + (i === k ? ' is-cur' : '') + '">' + yy + '</th>'; }).join('') +
      '<th class="num" data-hint="' + esc(p ? 'Изменение ' + y + ' года к ' + p + ' году' : 'Нет предыдущего года для сравнения') + '">Δ ' + (p ? String(y).slice(2) + '/' + String(p).slice(2) : '') + '</th>' +
      '<th data-hint="Доля страны в общем экспорте Казахстана за ' + y + ' год">Доля ' + y + '</th>';
    $('ovBuyBody').innerHTML = rows.map(function (r, i) {
      var d = k ? dlt(r[k + 1], r[k]) : '';
      return '<tr><td><span class="rank ' + (RANK[i] || '') + '">' + (i + 1) + '</span></td><td>' + esc(r[0]) + '</td>' +
        YRS.map(function (yy, j) { return '<td class="num' + (j === k ? ' is-cur' : '') + '">' + (j === k ? '<strong>' + fmt1(r[j + 1]) + '</strong>' : fmt1(r[j + 1])) + '</td>'; }).join('') +
        '<td class="num ' + U.signClass(d) + '">' + esc(d) + '</td><td>' + ovBar(Math.round(r[k + 1] / t * 1000) / 10, mx) + '</td></tr>';
    }).join('');

    // отраслевая структура
    var irows = P.ind.slice().sort(function (a, b) { return b[k + 1] - a[k + 1]; }).filter(function (r) { return r[k + 1] > 0; });
    var imx = irows.length ? irows[0][k + 1] / t * 100 : 1;
    $('ovIndSub').textContent = 'Распределение по отраслям промышленности (СВОД), ' + y;
    $('ovIndCur').textContent = y + ', млн $';
    $('ovIndShare').setAttribute('data-hint', 'Доля в общем экспорте Казахстана за ' + y + ' год');
    $('ovIndBody').innerHTML = irows.map(function (r, i) {
      return '<tr><td><span class="rank ' + (RANK[i] || '') + '">' + (i + 1) + '</span></td><td>' + esc(r[0]) + '</td>' +
        '<td class="num"><strong>' + fmt1(r[k + 1]) + '</strong></td><td>' + ovBar(Math.round(r[k + 1] / t * 1000) / 10, imx) + '</td></tr>';
    }).join('');

    // кто и что покупает
    var ovYear = String(y);
    $('ovHeatTitle').textContent = 'Кто и что покупает · ' + ovYear;
    var brows = O.buy[ovYear] || [], G = O.groups, other = G.length - 1;
    var sums = G.map(function (g, i) { return brows.reduce(function (s, r) { return s + r[2][i]; }, 0); });
    var order = G.map(function (g, i) { return i; }).filter(function (i) { return i !== other && sums[i] > 0; })
      .sort(function (a, b) { return sums[b] - sums[a]; });
    var keep = order.slice(0, 10), rest = order.slice(10).concat([other]);
    function cell(v, tot) {
      if (!v) return '<td class="num heat">—</td>';
      var pp = v / tot * 100, a = Math.pow(Math.min(1, pp / 100), 0.55) * 0.9;
      return '<td class="num heat' + (a > 0.5 ? ' is-dark' : '') + '" style="background:rgba(0,128,61,' + a.toFixed(3) + ')" data-hint="Экспорт группы в эту страну: ' + U.money(v) + '">' +
        (pp < 0.1 ? '&lt;0,1' : U.nf1.format(pp)) + '</td>';
    }
    var h = '<table class="table heat-table"><thead><tr><th>Товарная группа</th>' + brows.map(function (r) {
      return '<th class="num">' + esc(r[0]) + '<span class="heat-tot">' + U.money(r[1]) + '</span></th>'; }).join('') + '</tr></thead><tbody>';
    keep.forEach(function (i) { h += '<tr><td class="name">' + esc(G[i]) + '</td>' + brows.map(function (r) { return cell(r[2][i], r[1]); }).join('') + '</tr>'; });
    h += '<tr class="heat-other"><td class="name">Прочая продукция</td>' + brows.map(function (r) {
      return cell(rest.reduce(function (s, i) { return s + r[2][i]; }, 0), r[1]); }).join('') + '</tr>';
    h += '</tbody></table>';
    $('ovHeatBody').innerHTML = '<div class="heat-wrap">' + h + '</div>' +
      '<p class="small heat-note">Группы составлены по кодам ТН ВЭД: нефть и нефтепродукты — 2707, 2709–2713; уран — 2612, 2844; газ, уголь и топливо — остальная группа 27; руды — 26; драгметаллы — 71; металлы — 72–83; агропродукция — 01–24; химия — 28–40; машины — 84, 85, 90–92; транспорт — 86–89; минеральные материалы — 25, 68–70. Наведите на ячейку, чтобы увидеть сумму.</p>';

    drawOvHs();
  }

  function drawOvHs() {
    var P = window.KZO2; if (!P || !$('ovHsBody')) return;
    var y = yr(), k = yi(y), p = k ? y - 1 : null, t = P.tot[k], f = ($('ovHsFilter').value || '').toLowerCase();
    var all = P.hs.filter(function (h) { return h[3 + k] > 0; }).sort(function (a, b) { return b[3 + k] - a[3 + k]; }).slice(0, 30);
    var rows = all.filter(function (h) { return !f || h[0].indexOf(f) >= 0 || h[1].toLowerCase().indexOf(f) >= 0 || h[2].toLowerCase().indexOf(f) >= 0; });
    var mx = all.length ? all[0][3 + k] / t * 100 : 1;
    $('ovHsSub').textContent = 'Крупнейшие товарные позиции экспорта Казахстана в ' + y + ' году · показано 30 из ' + U.nf0.format(P.nHS[k]);
    $('ovHsPrev').textContent = (p || '—') + ', млн $'; $('ovHsCur').textContent = y + ', млн $';
    $('ovHsDelta').setAttribute('data-hint', p ? 'Изменение ' + y + ' года к ' + p + ' году' : 'Нет предыдущего года для сравнения');
    $('ovHsShare').setAttribute('data-hint', 'Доля в общем экспорте Казахстана за ' + y + ' год');
    $('ovHsBody').innerHTML = rows.length ? rows.map(function (h, i) {
      var cur = h[3 + k], prev = k ? h[2 + k] : 0, d = k ? dlt(cur, prev) : '';
      return '<tr class="is-click" tabindex="0" data-code="' + esc(h[0]) + '" data-hint="Нажмите, чтобы увидеть, в какие страны Казахстан экспортирует этот товар"><td class="small">' + (i + 1) + '</td><td><span class="code">' + esc(h[0]) + '</span></td>' +
        '<td class="cell-name">' + esc(h[1]) + '</td><td class="cell-sub">' + esc(h[2]) + '</td>' +
        '<td class="num">' + (k ? fmt1(prev) : '—') + '</td><td class="num"><strong>' + fmt1(cur) + '</strong></td>' +
        '<td class="num ' + U.signClass(d) + '">' + esc(d) + '</td><td>' + ovBar(Math.round(cur / t * 1000) / 10, mx) + '</td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty">Ничего не найдено. Попробуйте другой код или слово.</td></tr>';
    ovOpen = null;
    $('ovHsBody').querySelectorAll('tr[data-code]').forEach(function (tr) {
      var item = P.hs.filter(function (h) { return h[0] === tr.getAttribute('data-code'); })[0];
      tr.addEventListener('click', function () { ovDetail(tr, item); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') ovDetail(tr, item); });
    });
  }

  /* Покупатели товара по клику на строку топ-30 — как на странице «Импорт Казахстана» */
  var ovOpen = null;
  function ovDetail(tr, item) {
    var P = window.KZO2, y = yr(), k = yi(y);
    var old = $('ovHsDetail'); if (old) old.remove();
    $('ovHsBody').querySelectorAll('tr.is-sel').forEach(function (r) { r.classList.remove('is-sel'); });
    if (ovOpen === item[0]) { ovOpen = null; return; }
    ovOpen = item[0];
    tr.classList.add('is-sel');
    var row = document.createElement('tr'); row.id = 'ovHsDetail'; row.className = 'hs-detail'; tr.after(row);
    var list = ((P.det || {})[item[0]] || [])[k] || [], total = item[3 + k];
    if (!list.length || !(total > 0)) { row.innerHTML = '<td colspan="8"><p class="small">Нет данных о покупателях за ' + y + ' год.</p></td>'; return; }
    function sh(v) { return Math.round(v / total * 1000) / 10; }
    function tn(x) { return x > 0 ? U.nf0.format(x) : '—'; }
    var topT = list.reduce(function (a, r) { return a + r[2]; }, 0);
    var items = list.slice(0, 8).map(function (r, i) { return { name: r[0], value: sh(r[1]), color: PAL_S[i] }; });
    var used = items.reduce(function (a, b) { return a + b.value; }, 0);
    if (used < 99.9) items.push({ name: 'Прочие', value: Math.round((100 - used) * 10) / 10, color: '#d5d2cd' });
    var mx = sh(list[0][1]) || 1;
    var table = '<table class="table"><thead><tr><th>Страна</th><th class="num">' + y + ', млн $</th><th class="num" data-hint="Физический объём в тоннах">Тонн</th>' +
      '<th class="num" data-hint="Средняя цена за тонну: стоимость вывоза ÷ объём в тоннах">$ за тонну</th><th data-hint="Доля страны в экспорте этого товара из Казахстана">Доля</th></tr></thead><tbody>' +
      list.map(function (r) {
        return '<tr><td>' + esc(r[0]) + '</td><td class="num"><strong>' + fmt1(r[1]) + '</strong></td><td class="num">' + tn(r[2]) + '</td>' +
          '<td class="num">' + (r[1] > 0 && r[2] > 0 ? U.nf0.format(r[1] * 1e6 / r[2]) : '—') + '</td><td>' + ovBar(sh(r[1]), mx) + '</td></tr>';
      }).join('') + '</tbody></table>';
    row.innerHTML = '<td colspan="8">' +
      '<div class="hs-detail__head"><b>Куда Казахстан экспортирует HS ' + esc(item[0]) + ', ' + y + '</b>' +
        '<span class="small">Всего: ' + fmt1(total) + ' млн $' + (topT > 0 ? ' · топ-10 покупателей: ' + tn(topT) + ' т' : '') + '</span></div>' +
      '<div class="hs-detail__grid"><div class="chart-split"><div class="chart-wrap"><canvas id="chartOvHs"></canvas></div><ul class="legend" id="legendOvHs"></ul></div>' +
        '<div class="card__body--flush">' + table + '</div></div>' +
      '<div class="hs-detail__dyn">' +
        '<div class="hs-detail__card"><div class="card__title">Экспорт товара по годам</div>' +
          '<div class="card__sub">HS ' + esc(item[0]) + ', млн $ · БНС РК, ' + YRS[0] + '–' + YRS[YRS.length - 1] + ' · выбранный год выделен тёмным</div>' +
          '<div class="chart-wrap chart-wrap--bar"><canvas id="chartOvHsYears"></canvas></div></div>' +
        '<div class="hs-detail__card" id="ovHsRank"><div class="card__title">Как менялся рейтинг покупателей</div>' +
          '<div class="card__sub">Место страны по объёму закупок этого товара в Казахстане, ' + YRS[0] + '–' + YRS[YRS.length - 1] + '. Показаны ведущие покупатели ' + YRS[YRS.length - 1] + ' года; пунктир — место ниже шкалы. Наведите на линию, чтобы выделить страну.</div></div>' +
      '</div></td>';
    Charts.doughnut('chartOvHs', 'legendOvHs', items, { cutout: '62%' });
    Charts.bar('chartOvHsYears', YRS.map(String), YRS.map(function (yy, i) { return Math.round(item[3 + i] * 10) / 10; }),
      YRS.map(function (yy, i) { return i === k ? '#003318' : '#00803d'; }), ' млн $', { labels: 1 });
    var rs = P.rk && P.rk[item[0]];
    if (rs && rs.length) $('ovHsRank').appendChild(U.rankChart(rs, YRS, { top: 5 })); else $('ovHsRank').remove();
  }

  /* ---------- Запуск ---------- */
  $('yearSelect').innerHTML = YRS.slice().reverse().map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
  var HAS_OV = !!$('kzOverview'), HAS_MKT = !!$('countrySelect');
  var initYr = +(new URLSearchParams(location.search).get('year') || 0);
  if (YRS.indexOf(initYr) >= 0) $('yearSelect').value = String(initYr);
  if (HAS_OV) renderOverview();
  $('yearSelect').addEventListener('change', function () {
    if (history.replaceState) {
      var sp = new URLSearchParams(location.search);
      if (yr() === YRS[YRS.length - 1]) sp.delete('year'); else sp.set('year', String(yr()));
      var qs = sp.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }
    if (HAS_MKT) rerender();
    if (HAS_OV) drawOverview();
  });
  // «Анализ по рынкам» — на странице «Анализ товарных позиций по категориям» (positions.html)
  if (HAS_MKT) {
    buildCountrySelect();
    $('countrySelect').addEventListener('change', onCountryChange);
    $('goodSelect').addEventListener('change', onGoodChange);
    var timer;
    $('goodFilter').addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.filter = $('goodFilter').value.trim().toLowerCase(); if (D()) populateGoods(); }, 150);
    });
    onCountryChange();
    // рынок, выбранный вверху страницы (категории A, B, C), открывается и здесь
    document.addEventListener('pos:country', function (e) {
      if (e.detail === state.country || !info(e.detail)) return;
      $('countrySelect').value = e.detail;
      onCountryChange();
    });
  }
})();

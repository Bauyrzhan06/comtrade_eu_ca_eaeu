/* ============================================================
   kz_export.js — страница «Экспорт Казахстана» (kz_export.html)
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
  function supplierTable(rows, total, y) {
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
    return '<div class="card"><div class="card__body card__body--flush"><table class="table"><thead><tr><th>#</th><th data-hint="Место страны среди поставщиков этого товара">Страна</th>' +
      (pk ? '<th class="num" data-hint="Сумма за год, млн долларов США">' + (y - 1) + ', млн $</th>' : '') + '<th class="num">' + y + ', млн $</th>' + (pk ? '<th class="num" data-hint="Изменение ' + y + ' года к ' + (y - 1) + '">Δ</th>' : '') + '<th data-hint="Доля страны в импорте этого товара">Доля ' + y + '</th></tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }

  function subOf(h) { var n = D().N[h] || []; return n[3] || industryOf(h); }
  function barCell(sh, max) {
    return '<div class="bar"><div class="bar__track"><div class="bar__fill" style="width:' + Math.max(1, Math.min(sh / (max || 1) * 100, 100)) + '%"></div></div>' +
      '<span class="bar__val">' + pctTxt(sh) + '</span></div>';
  }

  /** Список товаров (на экране страны) в стиле «Импорта КЗ»: #, код, товар, подотрасль, цифры.
      Нажатие на строку раскрывает под ней круговую диаграмму поставщиков. kind: 'A' | 'B' */
  function goodsTable(list, cols, y, kind) {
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
    return '<div class="card"><div class="card__body card__body--flush"><table class="table table--goods"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div></div>';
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
      (topA.length ? goodsTable(topA, colsA, y, 'A')
        : '<p class="empty">В ' + y + ' году Казахстан не поставлял товары в эту страну ни по статистике РК, ни по данным самой страны.</p>') +
      secTitle('Потенциал входа', 'Крупнейшие товары в импорте ' + esc(d.gen || d.n) + ' (2025), которые Казахстан туда не поставляет, но экспортирует в другие страны · нажмите на строку, чтобы увидеть поставщиков') +
      goodsTable(topB, [
        ['Импорт страны ' + y + ', млн $', function (r, k) { return hc ? '<strong>' + U.mln(r[1][k]) + '</strong>' : '<span class="small">—</span>'; }, 1],
        ['Экспорт КЗ в мир ' + y + ', млн $', function (r, k) { return U.mln(r[2][k]); }, 1],
        ['Поставщиков ' + y, function (r, k) { return hc ? String(r[3][k]) : '—'; }, 1]], y, 'B');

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
      (hc ? supplierTable(all, total, y) : noc) +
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
      YRS.map(function (yy) { return yy === y ? '#00803d' : 'rgba(0,128,61,.25)'; }), ' млн $');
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
      supplierTable(rivals, total, y) +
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
    Charts.bar('ch2', ['1% рынка', '3% рынка', '5% рынка'], pot, ['rgba(0,128,61,.3)', 'rgba(0,128,61,.6)', '#00803d'], ' млн $');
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

  /* ---------- Общая картина: рейтинг партнёров и «Кто и что покупает» (data/kzo.js, статистика РК) ---------- */
  var ovYear = '2025';
  function renderOverview() {
    loadScript('data/kzo.js').then(function () {
      var O = window.KZO, box = $('kzOverview'); if (!O || !box) return;
      box.innerHTML = '<div class="kzo__head"><h2>Общая картина экспорта Казахстана</h2>' +
        '<p>Весь экспорт Казахстана по национальной статистике РК (СВОД 2020–2025): кто главные покупатели и что именно они покупают.</p></div>';
      // рейтинг
      var c1 = U.el('section', { class: 'card' }, [
        U.el('div', { class: 'card__head' }, [U.el('div', null, [U.el('div', { class: 'card__title', text: 'Как менялся рейтинг партнёров' }),
          U.el('div', { class: 'card__sub', text: 'Место страны по объёму экспорта Казахстана, 2020–2025. Показаны ведущие покупатели 2025 года; пунктир — место ниже шкалы. Наведите на линию, чтобы выделить страну.' })])]),
        U.el('div', { class: 'card__body' }, [U.rankChart(O.rank, O.years, { top: 5 })])]);
      box.appendChild(c1);
      // кто и что покупает
      var body = U.el('div', { class: 'card__body card__body--flush' });
      var seg = U.el('div', { class: 'rk-seg' });
      Object.keys(O.buy).sort().forEach(function (yy) {
        seg.appendChild(U.el('button', { type: 'button', text: yy, "data-hint": "Показать данные за " + yy + " год", 'aria-pressed': String(yy === ovYear), onclick: function () { ovYear = yy; drawBuy(); } }));
      });
      var c2 = U.el('section', { class: 'card' }, [
        U.el('div', { class: 'card__head' }, [U.el('div', null, [U.el('div', { class: 'card__title', text: 'Кто и что покупает' }),
          U.el('div', { class: 'card__sub', text: 'Доля товарной группы в экспорте Казахстана в каждую страну, %. Восемь крупнейших покупателей выбранного года; чем насыщеннее цвет — тем больше доля.' })]), seg]),
        body]);
      box.appendChild(c2);
      function drawBuy() {
        [].forEach.call(seg.children, function (b) { b.setAttribute('aria-pressed', String(b.textContent === ovYear)); });
        var rows = O.buy[ovYear] || [], G = O.groups, other = G.length - 1;
        var sums = G.map(function (g, i) { return rows.reduce(function (s, r) { return s + r[2][i]; }, 0); });
        var order = G.map(function (g, i) { return i; }).filter(function (i) { return i !== other && sums[i] > 0; })
          .sort(function (a, b) { return sums[b] - sums[a]; });
        var keep = order.slice(0, 10), rest = order.slice(10).concat([other]);
        function cell(v, tot) {
          if (!v) return '<td class="num heat">—</td>';
          var p = v / tot * 100, a = Math.pow(Math.min(1, p / 100), 0.55) * 0.9;
          return '<td class="num heat' + (a > 0.5 ? ' is-dark' : '') + '" style="background:rgba(0,128,61,' + a.toFixed(3) + ')" data-hint="Экспорт группы в эту страну: ' + U.money(v) + '">' +
            (p < 0.1 ? '&lt;0,1' : U.nf1.format(p)) + '</td>';
        }
        var h = '<table class="table heat-table"><thead><tr><th>Товарная группа</th>' + rows.map(function (r) {
          return '<th class="num">' + esc(r[0]) + '<span class="heat-tot">' + U.money(r[1]) + '</span></th>'; }).join('') + '</tr></thead><tbody>';
        keep.forEach(function (i) { h += '<tr><td class="name">' + esc(G[i]) + '</td>' + rows.map(function (r) { return cell(r[2][i], r[1]); }).join('') + '</tr>'; });
        h += '<tr class="heat-other"><td class="name">Прочая продукция</td>' + rows.map(function (r) {
          return cell(rest.reduce(function (s, i) { return s + r[2][i]; }, 0), r[1]); }).join('') + '</tr>';
        h += '</tbody></table>';
        body.innerHTML = '<div class="heat-wrap">' + h + '</div>' +
          '<p class="small heat-note">Группы составлены по кодам ТН ВЭД: нефть и нефтепродукты — 2707, 2709–2713; уран — 2612, 2844; газ, уголь и топливо — остальная группа 27; руды — 26; драгметаллы — 71; металлы — 72–83; агропродукция — 01–24; химия — 28–40; машины — 84, 85, 90–92; транспорт — 86–89; минеральные материалы — 25, 68–70. Наведите на ячейку, чтобы увидеть сумму.</p>';
      }
      drawBuy();
    }).catch(function () {});
  }

  /* ---------- Запуск ---------- */
  $('yearSelect').innerHTML = YRS.slice().reverse().map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
  renderOverview();
  buildCountrySelect();
  $('countrySelect').addEventListener('change', onCountryChange);
  $('goodSelect').addEventListener('change', onGoodChange);
  $('yearSelect').addEventListener('change', rerender);
  var timer;
  $('goodFilter').addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { state.filter = $('goodFilter').value.trim().toLowerCase(); if (D()) populateGoods(); }, 150);
  });

  $('countrySelect').value = '40';   // по умолчанию — Австрия
  onCountryChange();
})();

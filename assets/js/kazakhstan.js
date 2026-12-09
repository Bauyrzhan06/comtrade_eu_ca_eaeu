/* ============================================================
   kazakhstan.js — страница «Импорт Казахстана»
   Данные берутся из data/kz_import.js (window.KZ_IMPORT)
   ============================================================ */
(function () {
  'use strict';

  var D = window.KZ_IMPORT;
  var esc = Util.esc;

  var PALETTE_SUPPLIERS = ['#00803d', '#003318', '#cca25e', '#17a259', '#2563eb', '#7c3aed', '#0891b2', '#b4915a', '#d97706', '#6b7280', '#d5d2cd'];
  var PALETTE_INDUSTRY  = ['#00803d', '#003318', '#cca25e', '#2563eb', '#7c3aed', '#0891b2', '#65a30d', '#d97706', '#db2777', '#0f766e', '#b45309'];

  var RANK_CLASS = ['rank--1', 'rank--2', 'rank--3'];
  function rankBadge(i) { return '<span class="rank ' + (RANK_CLASS[i] || '') + '">' + (i + 1) + '</span>'; }
  function fmt(v) { return v ? v.toLocaleString('ru') : '—'; }

  function barCell(share, max, color) {
    var w = Math.max(1, Math.min(share / max * 100, 100));
    return '<div class="bar"><div class="bar__track"><div class="bar__fill" style="width:' + w + '%' +
      (color ? ';background:' + color : '') + '"></div></div>' +
      '<span class="bar__val"' + (color ? ' style="color:' + color + '"' : '') + '>' + Number(share).toLocaleString('ru') + '%</span></div>';
  }

  /* ---------- KPI ---------- */
  function renderKpis() {
    document.getElementById('kpis').innerHTML = D.kpis.map(function (k) {
      return '<div class="kpi"><div class="kpi__label">' + esc(k.label) + '</div>' +
        '<div class="kpi__value">' + esc(k.value) + '</div>' +
        '<div class="kpi__note ' + esc(k.tone) + '">' + esc(k.note) + '</div></div>';
    }).join('');
  }

  /* ---------- Диаграммы ---------- */
  function renderCharts() {
    Charts.doughnut('chartSuppliers', 'legendSuppliers', D.suppliers.map(function (s, i) {
      return { name: s.name, value: s.share, color: PALETTE_SUPPLIERS[i] };
    }), { cutout: '62%' });
    Charts.doughnut('chartIndustry', 'legendIndustry', D.industries.map(function (s, i) {
      return { name: s.name, value: s.share, color: PALETTE_INDUSTRY[i] };
    }), { cutout: '62%' });
  }

  /* ---------- Таблицы ---------- */
  function renderSuppliers() {
    var rows = D.suppliers.filter(function (s) { return s.name !== 'Остальные'; });
    document.getElementById('suppliersBody').innerHTML = rows.map(function (s, i) {
      return '<tr><td>' + rankBadge(i) + '</td><td>' + esc(s.name) + '</td>' +
        '<td class="num">' + fmt(s.v24) + '</td><td class="num"><strong>' + fmt(s.v25) + '</strong></td>' +
        '<td class="num ' + Util.signClass(s.delta) + '">' + esc(s.delta) + '</td>' +
        '<td>' + barCell(s.share, 30) + '</td></tr>';
    }).join('');
  }

  function renderIndustry() {
    var max = D.industries[0].share;
    document.getElementById('industryBody').innerHTML = D.industries.map(function (r, i) {
      var color = PALETTE_INDUSTRY[i];
      return '<tr><td>' + rankBadge(i) + '</td><td>' + esc(r.name) + '</td>' +
        '<td class="num"><strong>' + fmt(r.v25) + '</strong></td>' +
        '<td>' + barCell(r.share, max, color) + '</td></tr>';
    }).join('');
  }

  /* ---------- Поставщики товара (по клику на строку топ-30) ----------
     Данные: data/common.js (справочник HS6) и data/c_398.js (импорт Казахстана),
     S[индекс товара_1] = [[партнёр, $, кг] …] — 10 крупнейших поставщиков 2025 года. */
  var KZ = '398', loaded = {}, openCode = null;
  // версия данных = ?v= этого скрипта, чтобы после обновления браузер не брал старые data/*.js из кэша
  var DATA_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (loaded[src]) return resolve();
      var s = document.createElement('script');
      s.src = DATA_V ? src + '?v=' + DATA_V : src;
      s.onload = function () { loaded[src] = 1; resolve(); };
      s.onerror = function () { reject(new Error('Не удалось загрузить ' + src)); };
      document.head.appendChild(s);
    });
  }
  function ensureData() {
    return loadScript('data/common.js').then(function () { return loadScript('data/c_' + KZ + '.js'); })
      .then(function () { return window.DATA[KZ]; });
  }
  function tons(kg) { return kg > 0 ? Util.nf0.format(kg / 1000) : '—'; }
  function perTon(usd, kg) { return usd > 0 && kg > 0 ? Util.nf0.format(usd / (kg / 1000)) : '—'; }

  function toggleDetail(tr, item) {
    var old = document.getElementById('hsDetail');
    if (old) old.remove();
    document.querySelectorAll('#hsBody tr.is-sel').forEach(function (r) { r.classList.remove('is-sel'); });
    if (openCode === item.code) { openCode = null; return; }
    openCode = item.code;
    tr.classList.add('is-sel');
    var row = document.createElement('tr');
    row.id = 'hsDetail';
    row.className = 'hs-detail';
    row.innerHTML = '<td colspan="8"><p class="small">Загрузка поставщиков…</p></td>';
    tr.after(row);

    ensureData().then(function (K) {
      if (openCode !== item.code || !document.getElementById('hsDetail')) return;
      var H = window.COMMON.H, hidx = -1;
      for (var i = 0; i < H.length; i++) if (H[i][0] === item.code) { hidx = i; break; }
      // S[h] = [[партнёр, $24, $25, кг24, кг25, место24, место25]] -> топ-10 за 2025 в виде [партнёр, $, кг]
      var list = ((hidx >= 0 && K.S[hidx]) || []).filter(function (r) { return r[6] > 0 && r[6] <= 10; })
        .sort(function (a, b) { return a[6] - b[6]; }).map(function (r) { return [r[0], r[2], r[4]]; });
      var all = (K.T['0_1'] || []).filter(function (r) { return r[0] === hidx; })[0];
      var total = all ? all[2] : item.v25 * 1e6;
      var totalKg = all ? all[4] : 0;
      if (!list.length) { row.firstChild.innerHTML = '<p class="small">Нет данных о поставщиках за 2025 год.</p>'; return; }

      var items = list.slice(0, 8).map(function (r, i) {
        return { name: K.P[r[0]][0], value: Math.round(r[1] / total * 1000) / 10, color: PALETTE_SUPPLIERS[i] };
      });
      var used = items.reduce(function (a, b) { return a + b.value; }, 0);
      if (used < 99.9) items.push({ name: 'Прочие', value: Math.round((100 - used) * 10) / 10, color: '#d5d2cd' });

      var mx = Math.round(list[0][1] / total * 1000) / 10 || 1;
      var table = '<table class="table"><thead><tr><th>Страна</th><th class="num">2025, млн $</th><th class="num" data-hint="Физический объём в тоннах">Тонн</th><th class="num" data-hint="Средняя цена за тонну: стоимость ввоза ÷ объём в тоннах">$ за тонну</th><th data-hint="Доля страны в импорте этого товара">Доля</th></tr></thead><tbody>' +
        list.map(function (r) {
          var sh = Math.round(r[1] / total * 1000) / 10;
          return '<tr><td>' + esc(K.P[r[0]][0]) + '</td><td class="num"><strong>' + Util.mln(r[1]) + '</strong></td>' +
            '<td class="num">' + tons(r[2]) + '</td><td class="num">' + perTon(r[1], r[2]) + '</td>' +
            '<td>' + barCell(sh, mx) + '</td></tr>';
        }).join('') + '</tbody></table>';

      row.firstChild.innerHTML =
        '<div class="hs-detail__head"><b>Кто поставляет HS ' + esc(item.code) + ' в Казахстан, 2025</b>' +
          '<span class="small">Всего: ' + Util.mln(total) + ' млн $ · ' + tons(totalKg) + ' т · ' + perTon(total, totalKg) + ' $ за тонну</span></div>' +
        '<div class="hs-detail__grid">' +
          '<div class="chart-split"><div class="chart-wrap"><canvas id="chartHs"></canvas></div><ul class="legend" id="legendHs"></ul></div>' +
          '<div class="card__body--flush">' + table + '</div>' +
        '</div>';
      Charts.doughnut('chartHs', 'legendHs', items, { cutout: '62%' });
    }).catch(function (e) { row.firstChild.innerHTML = '<p class="small">' + esc(e.message) + '</p>'; });
  }

  function renderHS(filter) {
    var f = (filter || '').toLowerCase();
    var rows = D.hs6.filter(function (h) {
      return !f || h.code.indexOf(f) >= 0 || h.name.toLowerCase().indexOf(f) >= 0 || h.sub.toLowerCase().indexOf(f) >= 0;
    });
    openCode = null;
    var body = document.getElementById('hsBody');
    body.innerHTML = rows.length ? rows.map(function (h, i) {
      return '<tr class="is-click" tabindex="0" data-code="' + esc(h.code) + '" data-hint="Нажмите, чтобы увидеть, какие страны поставляют этот товар в Казахстан"><td class="small">' + (i + 1) + '</td>' +
        '<td><span class="code">' + esc(h.code) + '</span></td>' +
        '<td class="cell-name">' + esc(h.name) + '</td>' +
        '<td class="cell-sub">' + esc(h.sub) + '</td>' +
        '<td class="num">' + fmt(h.v24) + '</td><td class="num"><strong>' + fmt(h.v25) + '</strong></td>' +
        '<td class="num ' + Util.signClass(h.delta) + '">' + esc(h.delta) + '</td>' +
        '<td>' + barCell(h.share, 2.2) + '</td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty">Ничего не найдено. Попробуйте другой код или слово.</td></tr>';
    body.querySelectorAll('tr[data-code]').forEach(function (tr) {
      var item = D.hs6.filter(function (h) { return h.code === tr.getAttribute('data-code'); })[0];
      tr.addEventListener('click', function () { toggleDetail(tr, item); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') toggleDetail(tr, item); });
    });
  }

  /* ---------- Запуск ---------- */
  document.getElementById('hsSub').textContent =
    'Крупнейшие товарные позиции импорта Казахстана · показано ' + D.hs6.length + ' из ' + Util.nf0.format(D.hsTotal);
  renderKpis();
  renderCharts();
  renderSuppliers();
  renderIndustry();
  renderHS();
  document.getElementById('hsFilter').addEventListener('input', function (e) { renderHS(e.target.value); });
})();

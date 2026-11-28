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
      '<span class="bar__val"' + (color ? ' style="color:' + color + '"' : '') + '>' + share + '%</span></div>';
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

  function renderHS(filter) {
    var f = (filter || '').toLowerCase();
    var rows = D.hs6.filter(function (h) {
      return !f || h.code.indexOf(f) >= 0 || h.name.toLowerCase().indexOf(f) >= 0 || h.sub.toLowerCase().indexOf(f) >= 0;
    });
    document.getElementById('hsBody').innerHTML = rows.length ? rows.map(function (h, i) {
      return '<tr><td class="small">' + (i + 1) + '</td>' +
        '<td><span class="code">' + esc(h.code) + '</span></td>' +
        '<td class="cell-name">' + esc(h.name) + '</td>' +
        '<td class="cell-sub">' + esc(h.sub) + '</td>' +
        '<td class="num">' + fmt(h.v24) + '</td><td class="num"><strong>' + fmt(h.v25) + '</strong></td>' +
        '<td class="num ' + Util.signClass(h.delta) + '">' + esc(h.delta) + '</td>' +
        '<td>' + barCell(h.share, 2.2) + '</td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty">Ничего не найдено. Попробуйте другой код или слово.</td></tr>';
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

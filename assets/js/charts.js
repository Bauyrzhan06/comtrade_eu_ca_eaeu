/* ============================================================
   charts.js — обёртки над Chart.js для страниц Казахстана
   Charts.doughnut(canvasId, legendId, items, opts)
        items: [{ name, value, color, highlight? }]
   Charts.bar(canvasId, labels, values, colors, tooltipSuffix, opts)
        opts.labels: N — подписать значения над столбцами (N знаков после запятой)
   Требует подключённый Chart.js (CDN).
   ============================================================ */
(function () {
  'use strict';
  var registry = {};

  function ready(canvasId) {
    var canvas = document.getElementById(canvasId);
    if (typeof Chart === 'undefined') {
      if (canvas && canvas.parentNode) {
        canvas.parentNode.innerHTML = '<p class="empty">Не удалось загрузить библиотеку графиков (Chart.js). Проверьте интернет-соединение.</p>';
      }
      return null;
    }
    if (registry[canvasId]) { registry[canvasId].destroy(); delete registry[canvasId]; }
    Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
    return canvas.getContext('2d');
  }

  function doughnut(canvasId, legendId, items, opts) {
    opts = opts || {};
    var ctx = ready(canvasId);
    var ul = document.getElementById(legendId);
    if (ul) ul.innerHTML = '';
    if (!ctx) return;
    registry[canvasId] = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: items.map(function (i) { return i.name; }),
        datasets: [{
          data: items.map(function (i) { return i.value; }),
          backgroundColor: items.map(function (i) { return i.color; }),
          borderWidth: 3, borderColor: '#ffffff', hoverOffset: 6
        }]
      },
      options: {
        cutout: opts.cutout || '64%',
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function (c) { return ' ' + (items[c.dataIndex].tip || c.label + ': ' + c.parsed.toLocaleString('ru') + '%'); } } }
        },
        animation: { duration: 700 }
      }
    });
    if (!ul) return;
    var html = items.map(function (i) {
      return '<li class="legend__item' + (i.highlight ? ' is-hl' : '') + '">' +
        '<span class="legend__dot" style="background:' + i.color + '"></span>' +
        '<span class="legend__name">' + Util.esc(i.name) + '</span>' +
        '<span class="legend__pct">' + Util.esc(Number(i.value).toLocaleString('ru')) + '%</span></li>';
    }).join('');
    ul.innerHTML = html;
  }

  // подписи значений над столбцами (без наведения)
  function valueLabels(dec) {
    var f = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return {
      id: 'valueLabels',
      afterDatasetsDraw: function (chart) {
        var c = chart.ctx, meta = chart.getDatasetMeta(0), data = chart.data.datasets[0].data;
        c.save();
        c.font = "600 13px 'Inter', system-ui, sans-serif";
        c.fillStyle = '#1a1d1b'; c.textAlign = 'center'; c.textBaseline = 'bottom';
        meta.data.forEach(function (b, i) { if (data[i] != null) c.fillText(f.format(data[i]), b.x, b.y - 6); });
        c.restore();
      }
    };
  }

  function bar(canvasId, labels, values, colors, suffix, opts) {
    opts = opts || {};
    var ctx = ready(canvasId);
    if (!ctx) return;
    registry[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: { labels: labels, datasets: [{ data: values, backgroundColor: colors, borderRadius: 10, borderSkipped: false }] },
      plugins: opts.labels != null ? [valueLabels(opts.labels)] : [],
      options: {
        maintainAspectRatio: false,
        layout: { padding: { top: opts.labels != null ? 24 : 0 } },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function (c) { return c.parsed.y.toLocaleString('ru') + (suffix || ''); } } }
        },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,.05)' },
               ticks: { callback: function (v) { return v.toLocaleString('ru'); } } }
        },
        animation: { duration: 700 }
      }
    });
  }

  /* «Что везут» по отраслям (страницы импорта и экспорта ЕС, ЕАЭС и ЦА): диаграмма и список отраслей с суммами.
     indBox() — разметка для карточки; indDraw(rows, total) — нарисовать, когда разметка уже на странице.
     rows: [[индекс отрасли в COMMON.IND, $]]. Цвет закреплён за отраслью: одинаков для всех стран и лет */
  var IND_PAL = ['#b45309', '#8a938d', '#db2777', '#00803d', '#003318', '#cca25e', '#65a30d', '#0f766e', '#2563eb', '#7c3aed', '#0891b2', '#d5d2cd'];
  function indBox() {
    var d = document.createElement('div');
    d.className = 'ind-split';
    d.innerHTML = '<div class="ind-split__chart"><canvas id="chartInd" role="img" aria-label="Структура по отраслям"></canvas></div><ul class="ind-list" id="indList"></ul>';
    return d;
  }
  function indDraw(rows, total) {
    var ul = document.getElementById('indList'); if (!ul) return;
    var list = rows.filter(function (r) { return r[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
    if (!list.length || !(total > 0)) { ul.parentNode.innerHTML = '<p class="empty">Нет данных за этот год.</p>'; return; }
    var items = list.map(function (r) {
      var n = COMMON.IND[r[0]] || '—', sh = r[1] / total;
      n = n.charAt(0) + n.slice(1).toLowerCase();
      var pct = sh < 0.0005 ? '<0,1%' : Util.pct(sh);
      return { name: n, value: sh * 100, color: IND_PAL[r[0]] || '#d5d2cd', pct: pct, mln: Util.mln(r[1]), tip: n + ': ' + Util.mln(r[1]) + ' млн $ · ' + pct };
    });
    doughnut('chartInd', null, items, { cutout: '62%' });
    ul.innerHTML = '<li class="ind-list__head"><span></span><span>Промышленность</span><span>млн $</span><span>Доля</span></li>' + items.map(function (i) {
      return '<li><span class="ind-list__dot" style="background:' + i.color + '"></span><span>' + Util.esc(i.name.replace(/(ая) (отрасль|промышленность)$/, '$1').replace('Деревообрабатывающая', 'Деревообраба\u00adтывающая')) + '</span><span>' + i.mln + '</span><b>' + Util.esc(i.pct) + '</b></li>';
    }).join('');
  }

  /* факт и прогноз с диапазоном: years — все годы, fact и fc — значения, band — полуширина диапазона в логарифмах */
  function fan(canvasId, years, fact, fc, band) {
    var ctx = ready(canvasId); if (!ctx) return;
    var n = fact.length, last = fact[n - 1], pad = new Array(n - 1).fill(null);
    var fmt = function (v) { return v.toLocaleString('ru', { maximumFractionDigits: Math.abs(v) < 1000 ? 1 : 0 }); };
    var ln = function (label, data, o) { return Object.assign({ label: label, data: data, borderColor: '#00803d', backgroundColor: '#00803d', borderWidth: 3, pointRadius: 4, tension: 0 }, o); };
    var edge = { borderColor: 'transparent', pointRadius: 0, pointHoverRadius: 0, borderWidth: 0 };
    registry[canvasId] = new Chart(ctx, {
      type: 'line',
      data: { labels: years, datasets: [
        ln('Факт', fact),
        ln('Прогноз', pad.concat([last], fc), { borderColor: '#cca25e', backgroundColor: '#cca25e', borderDash: [7, 5] }),
        ln('Верх диапазона', pad.concat([last], fc.map(function (v, i) { return v * Math.exp(band[i]); })), Object.assign({ fill: '+1' }, edge, { backgroundColor: 'rgba(204,162,94,.22)' })),
        ln('Низ диапазона', pad.concat([last], fc.map(function (v, i) { return v * Math.exp(-band[i]); })), edge)] },
      options: { maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: { filter: function (c) { return c.datasetIndex === 0 || c.dataIndex >= n; }, callbacks: { label: function (c) { return ' ' + c.dataset.label + ': ' + fmt(c.parsed.y) + ' млрд $'; } } } },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,.05)' }, ticks: { callback: fmt } } } }
    });
  }

  window.Charts = { fan: fan, doughnut: doughnut, bar: bar, indBox: indBox, indDraw: indDraw };
})();

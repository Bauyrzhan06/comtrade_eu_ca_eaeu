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
          tooltip: { callbacks: { label: function (c) { return ' ' + c.label + ': ' + c.parsed.toLocaleString('ru') + '%'; } } }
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

  window.Charts = { doughnut: doughnut, bar: bar };
})();

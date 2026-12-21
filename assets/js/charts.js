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

  window.Charts = { doughnut: doughnut, bar: bar, indBox: indBox, indDraw: indDraw };
})();

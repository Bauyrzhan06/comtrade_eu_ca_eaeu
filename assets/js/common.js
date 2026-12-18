/* ============================================================
   common.js — общие функции для всех страниц
   Util.el(...)       создать DOM-элемент
   Util.esc(...)      экранировать текст для innerHTML
   Util.mln/money/pct форматирование чисел
   Util.deltaEl(a,b)  значок изменения 2024 → 2025
   Util.downloadCsv   скачать таблицу в CSV
   ============================================================ */
(function () {
  'use strict';

  var nf0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
  var nf1 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  var nf2 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

  /** el('div', {class:'x', text:'..', onclick:fn}, [children]) */
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      });
    }
    (kids || []).forEach(function (c) {
      if (c == null) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function mln(usd) { return nf1.format(usd / 1e6); }
  function pct(x)   { return nf1.format(x * 100) + '%'; }
  function money(usd) {
    var a = Math.abs(usd);
    if (a >= 1e9) return nf2.format(usd / 1e9) + ' млрд $';
    if (a >= 1e6) return nf1.format(usd / 1e6) + ' млн $';
    if (a >= 1e3) return nf0.format(usd / 1e3) + ' тыс. $';
    return nf0.format(usd) + ' $';
  }

  /* ---------- График «Как менялся рейтинг партнёров» ----------
     rankChart(series, years, opts) -> DOM
       series: [[название, [место по годам], [$ по годам]], …] — уже отсортированы по последнему году
       место 0 — нет данных (разрыв линии); места ниже шкалы рисуются пунктиром внизу */
  var RANK_COLORS = ['#00803d', '#cca25e', '#2563eb', '#7c3aed', '#0891b2', '#d97706', '#db2777', '#65a30d'];
  function rankSvg(series, years, show) {
    var M = show + 2, rowH = 34, top = 24, left = 44, right = 210, W = 980;
    var plotW = W - left - right, H = top + (M + 1) * rowH + 34;
    var x = function (i) { return left + (years.length > 1 ? i * plotW / (years.length - 1) : plotW / 2); };
    var yOf = function (r) { return top + (Math.min(r, M + 1) - 1) * rowH; };
    var g = [];
    // сетка: номера мест слева, годы снизу
    for (var r = 1; r <= M; r++) {
      g.push('<line x1="' + left + '" x2="' + (left + plotW) + '" y1="' + yOf(r) + '" y2="' + yOf(r) + '" class="rk-grid"/>');
      g.push('<text x="' + (left - 14) + '" y="' + (yOf(r) + 4) + '" class="rk-axis" text-anchor="end">' + r + '</text>');
    }
    g.push('<text x="' + (left - 14) + '" y="' + (yOf(M + 1) + 4) + '" class="rk-axis" text-anchor="end">…</text>');
    years.forEach(function (yy, i) {
      g.push('<text x="' + x(i) + '" y="' + (H - 8) + '" class="rk-year" text-anchor="middle">' + yy + '</text>');
    });
    series.slice(0, show).reverse().forEach(function (sr, jj) {
      var j = Math.min(show, series.length) - 1 - jj, col = RANK_COLORS[j % RANK_COLORS.length], pts = [];
      sr[1].forEach(function (rk, i) { pts.push(rk > 0 ? { x: x(i), y: yOf(rk), rk: rk, out: rk > M, v: sr[2] ? sr[2][i] : 0, yy: years[i] } : null); });
      var s = ['<g class="rk-s" style="--c:' + col + '">'];
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i];
        if (a && b) s.push('<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" class="rk-line' + (a.out || b.out ? ' is-out' : '') + '"/>');
      }
      pts.forEach(function (p) {
        if (!p) return;
        s.push('<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (p.out ? 4 : 6) + '" class="rk-dot' + (p.out ? ' is-out' : '') + '"><title>' +
          esc(sr[0]) + ', ' + p.yy + ': ' + p.rk + '-е место' + (p.v ? ', ' + money(p.v) : '') + '</title></circle>');
        if (p.out) s.push('<text x="' + p.x + '" y="' + (p.y + 18) + '" class="rk-out" text-anchor="middle">' + p.rk + '-е</text>');
      });
      var last = pts[pts.length - 1];
      if (last && !last.out) s.push('<text x="' + (last.x + 14) + '" y="' + (last.y + 4) + '" class="rk-label">' + last.rk + '. ' + esc(sr[0]) + '</text>');
      s.push('</g>');
      g.push(s.join(''));
    });
    return '<svg class="rk" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Места партнёров по годам">' + g.join('') + '</svg>';
  }
  function rankChart(series, years, opts) {
    opts = opts || {};
    var show = Math.min(opts.top || 5, series.length), box = el('div', { class: 'rk-box' });
    var seg = el('div', { class: 'rk-seg', role: 'group', 'aria-label': 'Сколько партнёров' });
    var chart = el('div', { class: 'rk-chart' });
    function draw() {
      chart.innerHTML = rankSvg(series, years, show);
      [].forEach.call(seg.children, function (b) { b.setAttribute('aria-pressed', String(+b.dataset.n === show)); });
    }
    [5, 8].forEach(function (n) {
      if (n > 5 && series.length <= 5) return;
      seg.appendChild(el('button', { type: 'button', 'data-n': String(n), text: 'Топ-' + n, onclick: function () { show = Math.min(n, series.length); draw(); } }));
    });
    if (seg.children.length > 1) box.appendChild(seg);
    box.appendChild(chart);
    // таблица мест
    var t = '<table class="table rk-table"><thead><tr><th>Партнёр</th>' + years.map(function (yy) { return '<th class="num">' + yy + '</th>'; }).join('') + '</tr></thead><tbody>' +
      series.map(function (sr, j) {
        return '<tr><td class="name"><i class="rk-swatch" style="background:' + RANK_COLORS[j % RANK_COLORS.length] + '"></i>' + esc(sr[0]) + '</td>' +
          sr[1].map(function (rk) { return '<td class="num">' + (rk ? rk : '—') + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
    var det = el('details', { class: 'rk-details' }, [el('summary', { text: 'Таблица мест по годам' })]);
    var wrap = el('div', { class: 'card__body--flush' }); wrap.innerHTML = t; det.appendChild(wrap);
    box.appendChild(det);
    draw();
    return box;
  }

  /** Изменение a → b (например, 2024 → 2025) */
  /** Изменение b к a: «+12,3%», «рост в 2,5 раза» (от +100%), «прекратились», «новый» */
  function deltaText(a, b) {
    if (!(a > 0)) return b > 0 ? 'новый' : '—';
    if (!(b > 0)) return 'прекратились';
    var r = b / a;
    if (r >= 2) { var k = Math.round(r * 10) / 10, whole = k % 1 === 0; return 'рост в ' + (whole ? nf0.format(k) : nf1.format(k)) + (whole && k >= 5 ? ' раз' : ' раза'); }
    var d = r - 1;
    return (d >= 0 ? '+' : '−') + nf1.format(Math.abs(d) * 100) + '%';
  }
  function deltaEl(a, b) {
    if (!(a > 0)) return el('span', { class: 'small', text: deltaText(a, b) });
    return el('span', { class: b >= a ? 'pos' : 'neg', text: deltaText(a, b) });
  }

  /** CSS-класс по знаку строки вида '+7,1%' или '−3,7%' */
  function signClass(str) {
    if (!str) return '';
    if (str.charAt(0) === '+') return 'pos';
    if (str.charAt(0) === '−') return 'neg';
    return '';
  }

  function downloadCsv(name, head, rows) {
    var text = '﻿' + [head].concat(rows).map(function (r) {
      return r.map(function (c) {
        c = String(c == null ? '' : c);
        return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
      }).join(';');
    }).join('\r\n');
    var a = el('a', {
      href: URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })),
      download: name
    });
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /** Подсказка для заголовка столбца по его тексту (null, если термин и так понятен) */
  function thHint(t) {
    t = String(t || '');
    if (/^Δ/.test(t)) return /2023/.test(t) ? 'Изменение 2025 года к 2023 году' : /тонн/.test(t) ? 'Изменение физического объёма (тонн): 2025 к 2024' : 'Изменение 2025 года к 2024 году';
    if (/^Изменение/.test(t)) return 'Насколько изменилась сумма: 2025 к 2024 году';
    if (/^Рост/.test(t)) return 'Во сколько раз выросли поставки';
    if (/^Доля Казахстана/.test(t)) return 'Какую часть импорта рынка по этому товару занимает Казахстан';
    if (/^Доля КЗ/.test(t)) return 'Какую часть импорта рынка занимает Казахстан';
    if (/^Доля/.test(t)) return 'Доля в общем объёме (в $) за выбранный год';
    if (/^Цена Казахстана/.test(t)) return 'Средняя цена поставок Казахстана: стоимость ÷ тонны';
    if (/^Цена рынка/.test(t)) return 'Средняя цена, по которой рынок ввозит товар у всех поставщиков';
    if (/^(Цена|\$ за тонну)/.test(t)) return 'Средняя цена за тонну: стоимость ввоза ÷ объём в тоннах';
    if (/^(Тонн|\d{4}, тонн)/.test(t)) return 'Физический объём в тоннах';
    if (/^(Крупнейший|Главный) поставщик/.test(t)) return 'Страна, которая поставляет больше всех, и её доля в импорте';
    if (/^Поставщиков/.test(t)) return 'Сколько стран поставляют этот товар на рынок';
    if (/^Место/.test(t)) return 'Место страны среди поставщиков этого товара на рынке';
    if (/^Подотрасль/.test(t)) return 'Отрасль экономики, к которой относится товар (классификация СВОД)';
    if (/^Промышленность/.test(t)) return 'Отрасль, к которой относятся ввозимые товары (классификация СВОД)';
    if (/^Ввозили/.test(t)) return 'Сколько стран региона ввозили товар, из скольких всего';
    if (/^Код HS6/.test(t)) return 'Код товара по ТН ВЭД: 6 знаков';
    if (/^\d{4}, млн \$/.test(t)) return 'Сумма за год, млн долларов США';
    return null;
  }

  /** Строка таблицы, по которой можно кликать мышью и Enter-ом */
  function clickable(tr, fn, hint) {
    if (hint) tr.setAttribute('data-hint', hint);
    tr.classList.add('is-click');
    tr.tabIndex = 0;
    tr.addEventListener('click', fn);
    tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') fn(); });
    return tr;
  }

  /** Плашка выбора страны над страницей (импорт и экспорт ЕС, ЕАЭС и ЦА): регион + выпадающий список стран.
      o = { regions: [[код, подпись, подсказка]], region, onRegion(код), label, hint, groups: [[название, [[код, страна]]]],
            first: подпись пункта «все», value: код открытой страны, '' — сводка, null — ничего не выбрано, onPick(код | ''), extra } */
  function picker(box, o) {
    var had = box.contains(document.activeElement) && document.activeElement.tagName === 'SELECT';
    var seg = el('div', { class: 'year-seg', role: 'group', 'aria-label': 'Регион' }, o.regions.map(function (r) {
      return el('button', { type: 'button', text: r[1], 'data-hint': r[2], 'aria-pressed': String(r[0] === o.region), onclick: function () { o.onRegion(r[0]); } });
    }));
    var sel = el('select', { 'aria-label': o.label, 'data-hint': o.hint });
    if (o.value == null) sel.appendChild(el('option', { value: '-', text: '— Выберите страну —' }));
    sel.appendChild(el('option', { value: '', text: o.first }));
    o.groups.forEach(function (g) {
      sel.appendChild(el('optgroup', { label: g[0] }, g[1].map(function (c) { return el('option', { value: c[0], text: c[1] }); })));
    });
    sel.value = o.value == null ? '-' : o.value;
    sel.addEventListener('change', function () { if (sel.value !== '-') o.onPick(sel.value); });
    box.replaceChildren.apply(box, [seg, el('label', null, [o.label, sel])].concat(o.extra || []));
    if (had) sel.focus({ preventScroll: true });
  }

  window.Util = {
    picker: picker, el: el, esc: esc, mln: mln, pct: pct, money: money, deltaEl: deltaEl, deltaText: deltaText, rankChart: rankChart,
    signClass: signClass, downloadCsv: downloadCsv, clickable: clickable, thHint: thHint,
    nf0: nf0, nf1: nf1, nf2: nf2
  };
})();

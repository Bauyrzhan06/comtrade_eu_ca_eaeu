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

  /** Строка таблицы, по которой можно кликать мышью и Enter-ом */
  function clickable(tr, fn) {
    tr.classList.add('is-click');
    tr.tabIndex = 0;
    tr.addEventListener('click', fn);
    tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') fn(); });
    return tr;
  }

  window.Util = {
    el: el, esc: esc, mln: mln, pct: pct, money: money, deltaEl: deltaEl, deltaText: deltaText,
    signClass: signClass, downloadCsv: downloadCsv, clickable: clickable,
    nf0: nf0, nf1: nf1, nf2: nf2
  };
})();

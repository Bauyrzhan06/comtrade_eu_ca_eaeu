/* ============================================================
   hints.js — всплывающие подсказки по атрибуту data-hint="текст"
   Работает через делегирование на document, поэтому подходит и для
   элементов, которые перерисовываются скриптами. На сенсорных
   устройствах (hover: none) подсказки не показываются.
   ============================================================ */
(function () {
  'use strict';
  if (window.__hintsInit) return;
  window.__hintsInit = true;
  var touch = window.matchMedia && window.matchMedia('(hover: none)').matches;

  var tip = document.createElement('div');
  tip.className = 'hint-tip';
  tip.setAttribute('role', 'tooltip');
  tip.innerHTML = '<span class="hint-tip__text"></span><span class="hint-tip__arrow"></span>';
  var txt = tip.firstChild, arrow = tip.lastChild;
  var cur = null, timer = 0;

  function mount() { if (!tip.parentNode) document.body.appendChild(tip); }

  function place() {
    if (!cur) return;
    var r = cur.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight, m = 8, gap = 10;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var below = r.top - h - gap < m;
    var top = below ? r.bottom + gap : r.top - h - gap;
    if (below && top + h > vh - m) top = Math.max(m, r.top - h - gap);
    var left = r.left + r.width / 2 - w / 2;
    left = Math.max(m, Math.min(left, vw - w - m));
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
    var ax = Math.max(12, Math.min(r.left + r.width / 2 - left, w - 12));
    arrow.style.left = Math.round(ax) + 'px';
    tip.classList.toggle('is-below', below);
  }

  function show(target) {
    var t = target.getAttribute('data-hint');
    if (!t) return;
    cur = target;
    mount();
    txt.textContent = t;
    tip.style.left = '0px'; tip.style.top = '0px';
    place();
    tip.classList.add('is-on');
  }

  function hide() {
    cur = null;
    clearTimeout(timer);
    tip.classList.remove('is-on');
  }

  function find(node) {
    return node && node.closest ? node.closest('[data-hint]') : null;
  }

  if (touch) {
    // На сенсорных экранах показываем подсказки по тапу на неинтерактивных элементах (заголовки таблиц, бейджи, термины)
    document.addEventListener('click', function (e) {
      var t = find(e.target);
      if (!t || t.closest('a, button, input, select, textarea, tr[tabindex]')) {
        if (cur) hide();
        return;
      }
      if (t === cur) { hide(); return; }
      show(t);
    });
  } else {
    document.addEventListener('mouseover', function (e) {
      var t = find(e.target);
      if (t === cur) return;
      if (!t) { hide(); return; }
      clearTimeout(timer);
      show(t);
    });
    document.addEventListener('mouseout', function (e) {
      if (!cur) return;
      var to = e.relatedTarget;
      if (to && cur.contains(to)) return;
      hide();
    });
    document.addEventListener('focusin', function (e) { var t = find(e.target); if (t) show(t); else hide(); });
    document.addEventListener('focusout', hide);
    document.addEventListener('mousedown', hide);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', function () { if (cur) hide(); }, true);
  window.addEventListener('resize', function () { if (cur) place(); });
  /* элемент мог быть перерисован — убираем «осиротевшую» подсказку */
  setInterval(function () { if (cur && !document.body.contains(cur)) hide(); }, 500);

  window.Hints = { show: show, hide: hide };
})();

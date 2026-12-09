/* ============================================================
   markets.js — дашборд рынков (markets.html)
   Данные подгружаются из папки data/:
     data/common.js   справочники (товары HS, отрасли, подотрасли)
     data/index.js    список рынков
     data/c_<код>.js  данные одной страны (грузятся по клику)
     data/ht.js       товары по всем рынкам (грузится при поиске)
   Экраны: overview (все рынки) → market (страна) → product (товар)
   ============================================================ */
(function () {
  'use strict';

  var U = Util, el = U.el;
  var YEARS = [2025, 2024, 2023];   // порядок кнопок: 2025 слева
  // Казахстан как рынок здесь не показывается: картина рынков ЕС, ЦА и ЕАЭС — без Казахстана
  // (его импорт — на странице «Импорт Казахстана», data/c_398.js остаётся для неё)
  var COMMON = window.COMMON, INDEX = (window.INDEX || []).filter(function (x) { return x.c !== '398'; });
  var H = COMMON.H, IND = COMMON.IND, SUB = COMMON.SUB, H4 = COMMON.H4;
  var GROUPS = [['ca', 'Центральная Азия', 'ЦА'], ['eu', 'Европейский союз', 'ЕС'], ['eaeu', 'ЕАЭС', 'ЕАЭС']];   // порядок: ЦА, ЕС, ЕАЭС

  var state = { view: 'overview', cc: null, year: 2025, partner: 0, hs: null, filter: '', region: 'ca', inc: {} };
  /* Кыргызстан входит и в Центральную Азию, и в ЕАЭС. В каждом из этих регионов
     его можно включить или исключить галочкой (state.inc["регион|код"] === false — исключён).
     В строке «Все три региона» и в списке «Все рынки» каждая страна учитывается один раз. */
  var DUAL = [['417', 'Кыргызстан', 'Кыргызстана']];
  var DUAL_G = ['ca', 'eaeu'];
  function dual(c) { return DUAL.filter(function (d) { return d[0] === c; })[0]; }
  function incl(g, c) { return state.inc[g + '|' + c] !== false; }
  function inReg(x, g) { return dual(x.c) ? DUAL_G.indexOf(g) >= 0 && incl(g, x.c) : x.g === g; }
  function regionsOf(x) { return GROUPS.filter(function (g) { return inReg(x, g[0]); }).map(function (g) { return g[0]; }); }
  // подпись об исключённых странах: «без Казахстана в ЦА, без Кыргызстана»
  function offTxt(pre, post) {
    var parts = [];
    DUAL.forEach(function (d) {
      var out = DUAL_G.filter(function (g) { return !incl(g, d[0]); });
      if (out.length === DUAL_G.length) parts.push('без ' + d[2]);
      else if (out.length) parts.push('без ' + d[2] + ' в ' + shortRegion(out[0]));
    });
    return parts.length ? pre + parts.join(', ') + (post || '') : '';
  }
  var loaded = {}, htMaps = {}, scrollToSuppliers = false;
  var view = document.getElementById('view');
  var rail = document.getElementById('rail');
  var q = document.getElementById('q');

  /* ---------- Вспомогательное ---------- */
  function yi(y) { return y === 2024 ? 0 : y === 2023 ? 2 : 1; }   // индекс года: 2024 → 0, 2025 → 1, 2023 → 2
  /* 2023 год лежит в данных в других позициях, чем 2024–2025:
       INDEX.v = [$24, $25, $23]                       — индекс y подходит напрямую
       P[i]    = [имя, $24, $25, кг24, кг25, HS24, HS25, $23, кг23, HS23]
       HT      = [$24, $25, кг24, кг25, $23, кг23]
       T[p_y]  = [товар, $24, $25, кг24, кг25, $23, кг23]  (y = 2 — топ-30 за 2023)
       S[h]    = [партнёр, $24, $25, кг24, кг25, место24, место25, $23, кг23, место23]
       KZS.m   = [рынок, $24, $25, кг24, кг25, $23, кг23]
       I и SN  — 2023 год под индексом y = 2. */
  var Y23 = 2;
  function pV(r, y) { return y === Y23 ? r[7] || 0 : r[1 + y]; }
  function pN(r, y) { return y === Y23 ? r[9] || 0 : r[5 + y]; }
  function hV(m, y) { return y === Y23 ? m[4] || 0 : m[y]; }
  function hK(m, y) { return y === Y23 ? m[5] || 0 : m[2 + y]; }
  function kV(v, y) { return !v ? 0 : (y === Y23 ? v[4] : v[y]) || 0; }
  function kK(v, y) { return !v ? 0 : (y === Y23 ? v[5] : v[2 + y]) || 0; }
  function tV(r, y) { return y === Y23 ? r[5] || 0 : r[1 + y]; }          // строка T (топ-товары страны)
  function tK(r, y) { return y === Y23 ? r[6] || 0 : r[3 + y]; }
  function sV(r, y) { return y === Y23 ? r[7] || 0 : r[1 + y]; }          // строка S (поставщики товара)
  function sK(r, y) { return y === Y23 ? r[8] || 0 : r[3 + y]; }
  function sR(r, y) { return y === Y23 ? r[9] || 0 : r[5 + y]; }
  /** Экспорт КЗ в мир за год: [$, кг]. 2023 — из ряда 2020–2025 (тот же СВОД РК) */
  function kzW(code, y) {
    if (y === Y23) { var Hh = window.KZS && KZS.h && KZS.h[code]; return Hh ? [Hh[0][3] || 0, Hh[1][3] || 0] : [0, 0]; }
    var W = (window.KZS && KZS.w[code]) || [0, 0, 0, 0];
    return [W[y] || 0, W[2 + y] || 0];
  }
  function info(cc) { return INDEX.filter(function (x) { return x.c === cc; })[0]; }
  // рынки, которые учтены хотя бы в одном регионе (каждая страна один раз)
  function markets() { return INDEX.filter(function (x) { return regionsOf(x).length > 0; }); }
  function cap(s) { return s.charAt(0) + s.slice(1).toLowerCase(); }
  function plural(n, one, few, many) {
    var m10 = n % 10, m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? one : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many);
  }
  /** Русское название товара (позиция HS4, как в Excel) и английское описание Comtrade */
  function ruName(h) { return H4[h[0].slice(0, 4)] || h[1]; }
  function nameCell(h) {
    return el('div', null, [el('div', { text: ruName(h) }), el('div', { class: 'small', text: h[1] })]);
  }
  /** Вес: кг → тонны; цена за тонну */
  function tons(kg) {
    if (!(kg > 0)) return '—';
    var t = kg / 1000;
    return t < 10 ? U.nf1.format(t) : U.nf0.format(t);
  }
  function perTon(usd, kg) { return usd > 0 && kg > 0 ? U.nf0.format(usd / (kg / 1000)) : '—'; }
  function regionName(g) { var r = GROUPS.filter(function (x) { return x[0] === g; })[0]; return r ? r[1] : ''; }

  // версия данных = ?v= этого скрипта, чтобы после обновления браузер не брал старые data/*.js из кэша
  var DATA_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (loaded[src]) return resolve();
      var s = document.createElement('script');
      s.src = DATA_V ? src + '?v=' + DATA_V : src;
      s.onload = function () { loaded[src] = 1; resolve(); };
      s.onerror = function () { reject(new Error('Не удалось загрузить ' + src + '. Проверьте, что рядом с сайтом лежит папка data.')); };
      document.head.appendChild(s);
    });
  }
  function ensureCountry(cc) {
    if (window.DATA && window.DATA[cc]) return Promise.resolve(window.DATA[cc]);
    return loadScript('data/c_' + cc + '.js').then(function () { return window.DATA[cc]; });
  }
  function ensureHT() { return window.HT ? Promise.resolve() : loadScript('data/ht.js'); }

  /** Индексируем отрасли страны: «поставщик_год» → [[отрасль, сумма]] */
  function prepared(D) {
    if (D._I) return D;
    D._I = {};
    D.I.forEach(function (r) {
      var k = r[0] + '_' + (r[1] > 1000 ? yi(r[1]) : r[1]);
      (D._I[k] = D._I[k] || []).push([r[2], r[3]]);
    });
    return D;
  }

  function setView(v) {
    state.view = v;
    if (location.hash !== '#' + v) location.hash = v; else render(true);
  }
  function openMarket(cc) {
    state.cc = cc; state.partner = 0; state.filter = '';
    var x = info(cc); if (x && !inReg(x, state.region)) state.region = regionsOf(x)[0] || x.g;   // регион открытой страны; дальше можно переключать
    rail.classList.add('closed');
    setView('market');
  }
  function openProduct(h, cc) { state.hs = h; if (cc) state.cc = cc; setView('product'); }
  function goOverview() { state.cc = null; state.hs = null; setView('overview'); }

  function yearSeg() {
    var s = el('div', { class: 'year-seg', role: 'group', 'aria-label': 'Год', "data-hint": "Год, за который показаны суммы и доли" });
    YEARS.forEach(function (y) {
      s.appendChild(el('button', { type: 'button', 'aria-pressed': String(state.year === y), text: String(y), "data-hint": "Показать данные за " + y + " год",
        onclick: function () { state.year = y; render(false); } }));
    });
    return s;
  }
  function crumb(parts) {
    var box = el('div', { class: 'crumb' });
    parts.forEach(function (p, i) {
      if (i) box.appendChild(document.createTextNode(' / '));
      box.appendChild(p.fn ? el('button', { type: 'button', text: p.text, onclick: p.fn }) : document.createTextNode(p.text));
    });
    return box;
  }
  function csvButton(label, fn) { return el("button", { class: "btn btn--outline btn--sm", type: "button", "data-hint": "Скачать таблицу целиком в CSV (открывается в Excel)", text: label, onclick: fn }); }
  function card(title, sub, body, flush) {
    return el('section', { class: 'card' }, [
      el('div', { class: 'card__head' }, [el('div', null, [el('div', { class: 'card__title', text: title }), sub ? el('div', { class: 'card__sub', text: sub }) : null])]),
      el('div', { class: 'card__body' + (flush ? ' card__body--flush' : '') }, [body])
    ]);
  }
  function th(text, cls) { return el("th", { class: cls || null, text: text, "data-hint": U.thHint(text) }); }
  function td(content, cls) {
    return typeof content === 'string' ? el('td', { class: cls || null, text: content }) : el('td', { class: cls || null }, [content]);
  }

  /* ---------- Список рынков (слева) ---------- */
  function renderRail() {
    rail.innerHTML = '';
    var toggle = el('button', { type: 'button', class: 'btn btn--outline rail__toggle', "data-hint": "Показать или скрыть список рынков",
      'aria-expanded': String(!rail.classList.contains('closed')), text: 'Выбрать рынок',
      onclick: function () {
        rail.classList.toggle('closed');
        toggle.setAttribute('aria-expanded', String(!rail.classList.contains('closed')));
      } });
    rail.appendChild(toggle);
    var groups = el('div', { class: 'rail__groups' });
    rail.appendChild(groups);

    groups.appendChild(el('button', { type: 'button', class: 'rail__item', text: 'Все рынки', "data-hint": "Сводка по всем рынкам выбранного региона",
      'aria-current': String(state.view === 'overview'), onclick: goOverview }));

    // Переключатель региона: показываем страны только выбранной группы
    var seg = el('div', { class: 'rail__regions', role: 'group', 'aria-label': 'Регион' });
    GROUPS.forEach(function (gr) {
      seg.appendChild(el('button', { type: 'button', text: gr[2], "data-hint": "Показать рынки региона: " + gr[1], 'aria-pressed': String(state.region === gr[0]),
        onclick: function () {
          state.region = gr[0];
          if (state.view === 'product' && state.hs != null) render(false);   // товар: показать рынки выбранного региона
          else renderRail();
        } }));
    });
    groups.appendChild(seg);

    // Кыргызстан: включить / исключить в выбранном регионе (ЦА или ЕАЭС)
    if (DUAL_G.indexOf(state.region) >= 0) {
      var other = shortRegion(DUAL_G.filter(function (g) { return g !== state.region; })[0]);
      groups.appendChild(el('div', { class: 'rail__inc-title', text: 'Учитывать в ' + shortRegion(state.region) + ' (входит и в ' + other + '):' }));
      DUAL.forEach(function (d) {
        var id = 'inc' + state.region + d[0];
        var cb = el('input', { type: 'checkbox', id: id, "data-hint": "Включить или исключить страну из итогов этого региона" });
        cb.checked = incl(state.region, d[0]);
        cb.addEventListener('change', function () { state.inc[state.region + '|' + d[0]] = cb.checked; render(false); });
        groups.appendChild(el('label', { class: 'rail__nokz', for: id }, [cb, d[1]]));
      });
    }

    var y = yi(state.year);
    GROUPS.filter(function (gr) { return gr[0] === state.region; }).forEach(function (gr) {
      var items = markets().filter(function (x) { return inReg(x, gr[0]); });
      if (!items.length) return;
      var mx = Math.max.apply(null, items.map(function (x) { return x.v[y] || 0; }).concat([1]));
      groups.appendChild(el('div', { class: 'rail__title', text: gr[1] + ' · ' + items.length }));
      items.sort(function (a, b) { return a.n.localeCompare(b.n, 'ru'); }).forEach(function (x) {
        var current = state.view === 'market' && state.cc === x.c;
        groups.appendChild(el('button', { type: 'button', class: 'rail__item', 'aria-current': String(current), "data-hint": "Открыть импорт этой страны: поставщики и товары",
          onclick: function () { openMarket(x.c); } }, [
          x.n,
          x.m ? el('span', { class: 'rail__mirror', "data-hint": "Зеркальные данные: импорт оценён по экспорту партнёров", text: 'зеркально' }) : null,
          el('span', { class: 'rail__bar', style: 'width:' + Math.max(2, (x.v[y] || 0) / mx * 100) + '%' })
        ]));
      });
    });
  }

  /* ---------- Экран 1: все рынки ---------- */
  function renderOverview() {
    var y = yi(state.year);
    var rows = markets().slice().sort(function (a, b) { return (b.v[y] || 0) - (a.v[y] || 0); });
    var mx = Math.max.apply(null, rows.map(function (x) { return x.v[y] || 0; }).concat([1]));
    var total = rows.reduce(function (s, x) { return s + (x.v[y] || 0); }, 0);

    var table = el('table', { class: 'table' });
    table.appendChild(el('thead', null, [el('tr', null, [
      th('Рынок'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Δ 2025 к 2023', 'num'), th('Крупнейший поставщик'), th('Доля', 'num')
    ])]));
    // Таблица по регионам: ЦА, ЕС, ЕАЭС — каждый блоком со своей строкой-заголовком и фоном.
    // Кыргызстан показывается и в ЦА, и в ЕАЭС (если не сняты галочкой слева).
    var tbody = el('tbody');
    GROUPS.forEach(function (gr) {
      var gRows = rows.filter(function (x) { return inReg(x, gr[0]); });
      if (!gRows.length) return;
      var gmx = Math.max.apply(null, gRows.map(function (x) { return x.v[y] || 0; }).concat([1]));
      var s = [0, 1, 2].map(function (k) { return gRows.reduce(function (a, x) { return a + (x.v[k] || 0); }, 0); });
      var hr = el('tr', { class: 'grp-head grp-' + gr[0] });
      hr.appendChild(td(el('span', null, [el('b', { text: gr[1] }), el('span', { class: 'grp-n', text: ' · ' + gRows.length + ' ' + plural(gRows.length, 'страна', 'страны', 'стран') })]), 'name'));
      hr.lastChild.colSpan = 2;   // название региона занимает и колонку с полосой — в одну строку
      hr.appendChild(td(s[2] ? U.mln(s[2]) : '—', 'num'));
      hr.appendChild(td(s[0] ? U.mln(s[0]) : '—', 'num'));
      hr.appendChild(td(s[1] ? U.mln(s[1]) : '—', 'num'));
      hr.appendChild(td(U.deltaEl(s[0], s[1]), 'num'));
      hr.appendChild(td(s[2] ? U.deltaEl(s[2], s[1]) : '—', 'num'));
      hr.appendChild(td(''));
      hr.appendChild(td('', 'num'));
      tbody.appendChild(hr);
      gRows.forEach(function (x) { tbody.appendChild(marketRow(x, gr[0], gmx)); });
    });
    function marketRow(x, g, mx) {
      var tr = U.clickable(el('tr', { class: 'grp-row grp-' + g }), function () { openMarket(x.c); }, "Нажмите, чтобы открыть импорт этой страны: поставщики и товары");
      tr.appendChild(td(el('b', { text: x.n }), 'name'));
      tr.lastChild.appendChild(x.m ? el("span", { class: "small", "data-hint": "У страны нет своих данных об импорте: он оценён по экспорту её партнёров", text: " · зеркальные данные" }) : document.createTextNode(''));
      tr.appendChild(td(el('i', { class: 'mini', style: 'width:' + Math.max(1, (x.v[y] || 0) / mx * 100) + '%' }), 'bar-cell'));
      tr.appendChild(td(x.v[2] ? U.mln(x.v[2]) : '—', 'num'));
      tr.appendChild(td(x.v[0] ? U.mln(x.v[0]) : '—', 'num'));
      tr.appendChild(td(x.v[1] ? U.mln(x.v[1]) : '—', 'num'));
      tr.appendChild(td(U.deltaEl(x.v[0], x.v[1]), 'num'));
      tr.appendChild(td(x.v[2] ? U.deltaEl(x.v[2], x.v[1]) : '—', 'num'));
      var tp = x.tp && x.tp[y];
      tr.appendChild(td(tp ? tp[0] : '—'));
      tr.appendChild(td(tp ? U.pct(tp[1]) : '—', 'num'));
      return tr;
    }
    table.appendChild(tbody);

    var head = el('div', null, [
      el('h2', { class: 'view-title', text: 'Какие рынки есть' }),
      el('p', { class: 'lead', text: 'Выберите страну слева или найдите товар в строке поиска сверху. Здесь — размер импорта каждого рынка в ' +
        state.year + ' году; по клику откроются поставщики, структура и товары HS6.' }),
      el('div', { class: 'toolbar' }, [yearSeg(), el('span', { class: 'small', text: 'Рынков: ' + rows.length + offTxt(' (', ')') + ' · общий импорт: ' + U.money(total) })])
    ]);
    view.replaceChildren(head, el('section', { class: 'card' }, [el('div', { class: 'card__body card__body--flush' }, [table])]));
  }

  /* ---------- Экран 2: страна ---------- */
  function renderMarket() {
    var x = info(state.cc);
    if (!x) { goOverview(); return; }
    view.replaceChildren(el('p', { class: 'empty', text: 'Загружаю данные: ' + x.n + '…' }));
    ensureCountry(state.cc)
      .then(function (D) { prepared(D); drawMarket(x, D); })
      .catch(function (e) { view.replaceChildren(el('p', { class: 'empty', text: e.message })); });
  }

  function drawMarket(x, D) {
    var y = yi(state.year), P = D.P, p = state.partner;
    var total = pV(P[p], y);
    var prevTotal = y === 1 ? P[p][1] : 0;
    var market = pV(P[0], y);
    var frag = document.createDocumentFragment();

    frag.appendChild(crumb([{ text: 'Все рынки', fn: goOverview }, { text: x.n }]));
    frag.appendChild(el('h2', { class: 'view-title', text: 'Импорт ' + (x.gen || x.n) + (p ? ' · поставщик: ' + P[p][0] : '') }));

    var sentence = 'В ' + state.year + ' году — ' + U.money(total);
    if (y === 1 && prevTotal > 0) {
      sentence += ', на ' + U.nf1.format(Math.abs(total / prevTotal - 1) * 100) + '% ' + (total >= prevTotal ? 'больше' : 'меньше') + ', чем в 2024';
    }
    if (y !== Y23 && P[p][7] > 0) sentence += ' (в 2023 году — ' + U.money(P[p][7]) + ')';
    if (y === Y23 && P[p][1] > 0) sentence += ' (в 2024 году — ' + U.money(P[p][1]) + ')';
    sentence += '.';
    if (p === 0) {
      var cnt = 0, big = null;
      for (var i = 1; i < P.length; i++) {
        if (pV(P[i], y) > 0) { cnt++; if (!big || pV(P[i], y) > pV(P[big], y)) big = i; }
      }
      sentence += ' Поставщиков: ' + cnt + (big ? '; крупнейший — ' + P[big][0] + ' (' + U.pct(pV(P[big], y) / market) + ').' : '.') +
        ' Товарных позиций HS6: ' + U.nf0.format(pN(P[0], y)) + '.';
    } else {
      sentence += ' Это ' + U.pct(market ? total / market : 0) + ' всего импорта ' + (x.gen || x.n) + '. Товарных позиций HS6: ' + U.nf0.format(pN(P[p], y)) + '.';
    }
    frag.appendChild(el('p', { class: 'lead', text: sentence }));
    if (x.m) {
      frag.appendChild(el('p', { class: 'note', style: 'margin-top:16px', "data-hint": "Зеркальные данные: импорт оценён по экспорту других стран", text: 'Зеркальные данные. У Comtrade нет собственных данных об импорте ' + (x.gen || x.n) +
        ', поэтому показан экспорт других стран в ' + x.n + ' (цены FOB, не все страны отчитываются). Это оценка, а не точная сумма импорта.' }));
    }

    /* Управление: год, поставщик */
    var sel = el('select', { id: 'psel', 'aria-label': 'Поставщик', "data-hint": "Показать товары только от одного поставщика", onchange: function () { state.partner = +this.value; state.filter = ''; render(true); } });
    sel.appendChild(el('option', { value: '0', text: 'Все поставщики' }));
    var order = [];
    for (var j = 1; j < P.length; j++) order.push(j);
    order.sort(function (a, b) { return P[a][0].localeCompare(P[b][0], 'ru'); });
    order.forEach(function (j) {
      if (P[j][1] + P[j][2] + (P[j][7] || 0) > 0) sel.appendChild(el('option', { value: String(j), selected: j === p, text: P[j][0] }));
    });
    frag.appendChild(el('div', { class: 'toolbar' }, [
      yearSeg(),
      el('label', null, ['Поставщик', sel]),
      p ? el('button', { class: 'btn btn--outline btn--sm', type: 'button', text: 'Сбросить поставщика', "data-hint": "Вернуться к импорту от всех поставщиков", onclick: function () { state.partner = 0; render(true); } }) : null
    ]));

    /* Откуда везут */
    var ps = [];
    for (var k = 1; k < P.length; k++) if (pV(P[k], y) > 0) ps.push(k);
    ps.sort(function (a, b) { return pV(P[b], y) - pV(P[a], y); });
    ps = ps.slice(0, 10);
    var mxp = Math.max(1, ps.length ? pV(P[ps[0]], y) : 1);
    var t1 = el('table', { class: 'table' });
    t1.appendChild(el('thead', null, [el('tr', null, [th('Страна'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Доля', 'num')])]));
    var b1 = el('tbody');
    ps.forEach(function (k) {
      var tr = U.clickable(el('tr', { class: k === p ? 'is-sel' : null }), function () { state.partner = k; state.filter = ''; render(true); }, "Нажмите, чтобы показать товары только от этого поставщика");
      tr.appendChild(td(P[k][0], 'name'));
      tr.appendChild(td(el('div', null, [
        el('i', { class: 'mini', style: 'width:' + Math.max(1, pV(P[k], y) / mxp * 100) + '%' }),
        y === 1 ? el('i', { class: 'mini prev', style: 'width:' + Math.max(1, P[k][1] / mxp * 100) + '%' }) : null
      ]), 'bar-cell'));
      tr.appendChild(td(P[k][7] ? U.mln(P[k][7]) : '—', 'num'));
      tr.appendChild(td(P[k][1] ? U.mln(P[k][1]) : '—', 'num'));
      tr.appendChild(td(P[k][2] ? U.mln(P[k][2]) : '—', 'num'));
      tr.appendChild(td(U.deltaEl(P[k][1], P[k][2]), 'num'));
      tr.appendChild(td(U.pct(pV(P[k], y) / market), 'num'));
      b1.appendChild(tr);
    });
    t1.appendChild(b1);

    /* Что везут */
    var ind = (D._I[p + '_' + y] || []).slice().sort(function (a, b) { return b[1] - a[1]; });
    var mxi = Math.max(1, ind.length ? ind[0][1] : 1);
    var t2 = el('table', { class: 'table' });
    t2.appendChild(el('thead', null, [el('tr', null, [th('Промышленность'), th('', 'bar-cell'), th('млн $', 'num'), th('Доля', 'num')])]));
    var b2 = el('tbody');
    ind.slice(0, 12).forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(td(cap(IND[r[0]]), 'name'));
      tr.appendChild(td(el('i', { class: 'mini', style: 'width:' + Math.max(1, r[1] / mxi * 100) + '%' }), 'bar-cell'));
      tr.appendChild(td(U.mln(r[1]), 'num'));
      tr.appendChild(td(U.pct(total ? r[1] / total : 0), 'num'));
      b2.appendChild(tr);
    });
    t2.appendChild(b2);

    frag.appendChild(el('div', { class: 'grid-2 grid-market' }, [
      card('Откуда везут', 'Десять крупнейших поставщиков в ' + state.year + '. Нажмите на страну, чтобы увидеть, что именно она поставляет.', t1, true),
      card('Что везут', 'Структура импорта по промышленности, ' + state.year + (p ? ' (поставщик — ' + P[p][0] + ')' : '') + '. Классификация СВОД.', t2, true)
    ]));

    /* Какие товары */
    var list = D.T[p + '_' + y] || [];
    var filterInput = el('input', { class: 'filter', type: 'search', placeholder: 'Фильтр по коду или названию', value: state.filter, "data-hint": "Оставить в таблице только товары с этим кодом или словом в названии", 'aria-label': 'Фильтр товаров' });
    var tableWrap = el('div', { class: 'card__body--flush' });
    var counter = el('span', { class: 'small' });

    function drawTable() {
      var term = filterInput.value.trim().toLowerCase();
      state.filter = filterInput.value;
      var rows = list.filter(function (r) {
        var h = H[r[0]];
        return !term || h[0].indexOf(term) === 0 || (h[1] + ' ' + SUB[h[3]]).toLowerCase().indexOf(term) >= 0;
      });
      counter.textContent = 'Показано ' + rows.length + ' из ' + list.length;
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('Код HS6'), th('Товар'), th('Подотрасль'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'),
        th('Тонн ' + state.year, 'num'), th('$ за тонну', 'num'), th('Доля', 'num')])]));
      var b = el('tbody');
      rows.forEach(function (r) {
        var h = H[r[0]];
        var tr = U.clickable(el('tr'), function () { openProduct(r[0], state.cc); }, "Нажмите, чтобы увидеть этот товар по всем рынкам");
        tr.appendChild(td(el('span', { class: 'code', text: h[0] })));
        tr.appendChild(td(nameCell(h)));
        tr.appendChild(td(SUB[h[3]], 'small'));
        tr.appendChild(td(r[5] ? U.mln(r[5]) : '—', 'num'));
        tr.appendChild(td(r[1] ? U.mln(r[1]) : '—', 'num'));
        tr.appendChild(td(r[2] ? U.mln(r[2]) : '—', 'num'));
        tr.appendChild(td(U.deltaEl(r[1], r[2]), 'num'));
        tr.appendChild(td(tons(tK(r, y)), 'num'));
        tr.appendChild(td(perTon(tV(r, y), tK(r, y)), 'num'));
        tr.appendChild(td(U.pct(total ? tV(r, y) / total : 0), 'num'));
        b.appendChild(tr);
      });
      t.appendChild(b);
      tableWrap.replaceChildren(rows.length ? t : el('p', { class: 'empty', style: 'padding:24px', text: 'Ничего не найдено среди крупнейших позиций. Попробуйте поиск сверху — он ищет по всем товарам.' }));
    }
    filterInput.addEventListener('input', drawTable);

    var productsCard = el('section', { class: 'card' }, [
      el('div', { class: 'card__head' }, [
        el('div', null, [
          el('div', { class: 'card__title', text: 'Какие товары (HS6)' }),
          el('div', { class: 'card__sub', text: 'До 30 крупнейших позиций в ' + state.year + (p ? ' (поставщик — ' + P[p][0] + ')' : '') + '. Нажмите на строку, чтобы увидеть товар по всем рынкам.' })
        ]),
        el('div', { class: 'toolbar', style: 'margin:0' }, [filterInput, counter, csvButton('Скачать CSV', function () {
          U.downloadCsv('import_' + x.c + '_' + (p ? P[p][0] : 'all') + '_' + state.year + '.csv',
            ['Код HS6', 'Товар (HS4, рус.)', 'Товар (Comtrade, англ.)', 'Подотрасль', '2023, $', '2024, $', '2025, $', '2023, кг', '2024, кг', '2025, кг'],
            list.map(function (r) { var h = H[r[0]]; return [h[0], ruName(h), h[1], SUB[h[3]], r[5] || 0, r[1], r[2], r[6] || 0, r[3], r[4]]; }));
        })])
      ]),
      tableWrap
    ]);
    frag.appendChild(productsCard);
    drawTable();
    view.replaceChildren(frag);
  }

  /* ---------- Экран 3: поиск и товар ---------- */
  function searchProducts(text) {
    var t = text.trim().toLowerCase();
    if (!t) return [];
    var digits = /^\d+$/.test(t), out = [];
    for (var i = 0; i < H.length; i++) {
      var r = H[i], ok;
      if (digits) ok = r[0].indexOf(t) === 0;
      else {
        var hay = (r[1] + ' ' + SUB[r[3]] + ' ' + IND[r[2]] + ' ' + (H4[r[0].slice(0, 4)] || '')).toLowerCase();
        ok = t.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
      }
      if (ok) { out.push(i); if (out.length >= 60) break; }
    }
    return out;
  }

  function renderSearch(text) {
    var res = searchProducts(text);
    var frag = document.createDocumentFragment();
    frag.appendChild(el('h2', { class: 'view-title', text: 'Товары: «' + text + '»' }));
    if (!res.length) {
      frag.appendChild(el('p', { class: 'empty', text: 'Ничего не найдено. Введите код HS (например 870380 или 0306) либо слова из названия на английском (wine, medicaments) или название подотрасли по-русски.' }));
    } else {
      frag.appendChild(el('p', { class: 'lead', text: 'Найдено ' + (res.length >= 60 ? '60+' : res.length) + '. Выберите товар, чтобы увидеть, какие рынки его ввозят.' }));
      var ul = el('ul', { class: 'results' });
      res.forEach(function (i) {
        var r = H[i];
        ul.appendChild(el('li', null, [el('button', { type: 'button', "data-hint": "Нажмите, чтобы увидеть, какие рынки ввозят этот товар", onclick: function () { openProduct(i, state.cc); } }, [
          el('b', { text: r[0] }), ruName(r), el('div', { class: 'small', text: r[1] + ' · ' + SUB[r[3]] })
        ])]));
      });
      frag.appendChild(el('div', { class: 'card' }, [el('div', { class: 'card__body' }, [ul])]));
    }
    view.replaceChildren(frag);
  }

  function htMap(cc) {
    if (htMaps[cc]) return htMaps[cc];
    var m = {};
    (window.HT[cc] || []).forEach(function (r) { m[r[0]] = [r[1], r[2], r[3] || 0, r[4] || 0, r[5] || 0, r[6] || 0]; });   // $24, $25, кг24, кг25, $23, кг23
    return (htMaps[cc] = m);
  }


  /* ---------- Итоги по регионам и экспорт Казахстана (экран товара) ----------
     KZS.w[hs6] = [экспорт КЗ в мир $2024, $2025]  (UN Comtrade, отчёт Казахстана)
     KZS.m[hs6] = [[рынок, $2024, $2025, кг2024, кг2025, $2023, кг2023] …] — экспорт КЗ на рынки (статистика РК) */
  var KZ_CODE = '398';
  function kzSupply(code) {
    var m = {};
    ((window.KZS && KZS.m[code]) || []).forEach(function (r) { m[r[0]] = r.slice(1); });
    return m;
  }
  // цена за тонну считается только по строкам, где указан вес
  function acc0() { return { usd: 0, pu: 0, kg: 0, n: 0, usd0: 0, usd1: 0, usd23: 0, kg0: 0, kg1: 0, kg23: 0, kz: 0, base: 0, members: 0 }; }
  function priced(a, usd, kg) { a.usd += usd; if (kg > 0) { a.pu += usd; a.kg += kg; } if (usd > 0) a.n++; return a; }
  function priceOf(a) { return a.kg > 0 ? a.pu / (a.kg / 1000) : 0; }
  function fmtPrice(v) { return v > 0 ? U.nf0.format(v) : '—'; }
  function shortRegion(g) { var r = GROUPS.filter(function (x) { return x[0] === g; })[0]; return r ? r[2] : ''; }

  function regionAgg(hidx, y, kzMap) {
    var out = { all: acc0() };
    GROUPS.forEach(function (g) { out[g[0]] = acc0(); });
    markets().forEach(function (x) {
      var gs = regionsOf(x).concat(['all']);
      gs.forEach(function (g) { out[g].members++; });   // все страны региона, даже без импорта товара
      var m = htMap(x.c)[hidx]; if (!m) return;
      gs.forEach(function (g) {
        var a = out[g];
        priced(a, hV(m, y), hK(m, y));
        a.usd0 += m[0]; a.usd1 += m[1]; a.usd23 += m[4] || 0; a.kg0 += m[2]; a.kg1 += m[3]; a.kg23 += m[5] || 0;
        if (x.c !== KZ_CODE) { a.base += hV(m, y); a.kz += Math.min(hV(m, y), kV(kzMap[x.c], y)); }
      });
    });
    return out;
  }

  function regionTotalsCard(hidx, y, kzMap) {
    var R = regionAgg(hidx, y, kzMap);
    var t = el('table', { class: 'table' });
    t.appendChild(el('thead', null, [el('tr', null, [th('Регион'), th('Ввозили ' + state.year + ' / стран', 'num'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ, $', 'num'),
      th('2023, тонн', 'num'), th('2024, тонн', 'num'), th('2025, тонн', 'num'), th('Δ, тонн', 'num'), th('Цена импорта ' + state.year + ', $/т', 'num'), th('Доля Казахстана ' + state.year, 'num')])]));
    var b = el('tbody');
    GROUPS.concat([['all', 'Все три региона']]).forEach(function (g) {
      var a = R[g[0]], tr = el('tr', { class: g[0] === 'all' ? 'is-total' : (g[0] === state.region ? 'is-sel' : null) });
      tr.appendChild(td(g[1], 'name'));
      tr.appendChild(td(a.n + ' из ' + a.members, 'num'));
      tr.appendChild(td(a.usd23 ? U.mln(a.usd23) : '—', 'num'));
      tr.appendChild(td(a.usd0 ? U.mln(a.usd0) : '—', 'num'));
      tr.appendChild(td(a.usd1 ? U.mln(a.usd1) : '—', 'num'));
      tr.appendChild(td(U.deltaEl(a.usd0, a.usd1), 'num'));
      tr.appendChild(td(a.kg23 ? tons(a.kg23) : '—', 'num'));
      tr.appendChild(td(a.kg0 ? tons(a.kg0) : '—', 'num'));
      tr.appendChild(td(a.kg1 ? tons(a.kg1) : '—', 'num'));
      tr.appendChild(td(a.kg0 && a.kg1 ? U.deltaEl(a.kg0, a.kg1) : '—', 'num'));
      tr.appendChild(td(fmtPrice(priceOf(a)), 'num'));
      tr.appendChild(td(a.base ? U.pct(a.kz / a.base) : '—', 'num'));
      b.appendChild(tr);
    });
    t.appendChild(b);
    var twice = DUAL.filter(function (d) { var x = info(d[0]); return x && regionsOf(x).length > 1 && htMap(d[0])[hidx]; }).map(function (d) { return d[1]; });
    return card('Итого по регионам' + offTxt(' · '), 'Импорт этого товара всеми рынками ЕС, ЦА и ЕАЭС, ' + state.year + '. «Ввозили / стран» — сколько стран региона ввозили этот товар в ' + state.year + ' году из всех стран региона. «Доля Казахстана» — экспорт Казахстана на эти рынки (статистика РК) к их импорту (UN Comtrade); сам Казахстан как рынок не учитывается.' +
      (twice.length ? ' ' + twice.join(' и ') + (twice.length > 1 ? ' входят' : ' входит') + ' и в ЦА, и в ЕАЭС: в строке «Все три региона» каждая страна учтена один раз, поэтому она меньше суммы строк регионов. Убрать страну из ЦА или ЕАЭС можно галочкой слева.' : ''), t, true);
  }

  function kpi(label, value, note, tone) {
    return el('div', { class: 'kpi' }, [el('div', { class: 'kpi__label', text: label }), el('div', { class: 'kpi__value', text: value }),
      note ? el('div', { class: 'kpi__note ' + (tone || ''), text: note }) : null]);
  }

  /* ---- Экспорт Казахстана: по годам, по странам мира, причины роста и снижения (статистика РК) ---- */
  var HIST_Y = [2020, 2021, 2022, 2023, 2024, 2025];
  function kzHistory(code) {
    var Hh = window.KZS && KZS.h && KZS.h[code], box = el('div', { class: 'kz-block' });
    box.appendChild(el('div', { class: 'kz-sub', text: 'Экспорт Казахстана в мир по годам, 2020–2025' }));
    if (!Hh) { box.appendChild(el('p', { class: 'small', text: 'В 2020–2025 годах Казахстан не экспортировал этот товар.' })); return box; }
    var U$ = Hh[0], K = Hh[1], mx = Math.max.apply(null, U$.concat([1]));
    var ch = el('div', { class: 'kz-hist' });
    HIST_Y.forEach(function (yy, i) {
      var p = K[i] > 0 ? U$[i] / (K[i] / 1000) : 0;
      ch.appendChild(el('div', { class: 'kz-hist__col' + (yy === state.year ? ' is-sel' : '') }, [
        el('div', { class: 'kz-hist__val', text: U$[i] ? U.mln(U$[i]) : '—' }),
        el('div', { class: 'kz-hist__bar-wrap' }, [el('div', { class: 'kz-hist__bar', style: 'height:' + Math.max(U$[i] ? 2 : 0, U$[i] / mx * 100) + '%' })]),
        el('div', { class: 'kz-hist__year', text: String(yy) }),
        el('div', { class: 'kz-hist__meta', text: K[i] ? tons(K[i]) + ' т' : '—' }),
        el('div', { class: 'kz-hist__meta', text: p ? fmtPrice(p) + ' $/т' : '' }),
        el('div', { class: 'kz-hist__meta ' + (i && U$[i - 1] ? (U$[i] >= U$[i - 1] ? 'pos' : 'neg') : ''), text: i ? U.deltaText(U$[i - 1], U$[i]) : '' })
      ]));
    });
    box.appendChild(ch);
    box.appendChild(el('p', { class: 'small', text: 'Столбцы — стоимость, млн $; под ними — тонны, цена за тонну и изменение к прошлому году.' }));
    return box;
  }
  function kzWorld(code) {
    var D = (window.KZS && KZS.d && KZS.d[code]) || [], C = (window.KZS && KZS.dc && KZS.dc[code]) || [0, 0, 0, 0];
    var box = el('div', { class: 'kz-block' });
    var list = D.filter(function (r) { return r[2] > 0; }).sort(function (a, b) { return b[2] - a[2]; }).slice(0, 15);
    box.appendChild(el('div', { class: 'kz-sub', text: 'Куда экспортирует Казахстан — все страны мира, 2024–2025' }));
    if (!list.length) { box.appendChild(el('p', { class: 'small', text: 'В 2025 году экспорта не было.' })); return box; }
    var tot = (window.KZS.w[code] || [0, 0]);
    var t = el('table', { class: 'table' });
    t.appendChild(el('thead', null, [el('tr', null, [th('№', 'num'), th('Страна'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Доля 2025', 'num'),
      th('Изменение, млн $', 'num'), th('Рост', 'num'), th('2025, тонн', 'num'), th('Цена 2025, $/т', 'num')])]));
    var b = el('tbody');
    list.forEach(function (r, i) {
      var tr = el('tr', { class: info(nameToCode(r[0])) ? 'is-site' : null });
      tr.appendChild(td(String(i + 1), 'num'));
      tr.appendChild(td(r[0], 'name'));
      tr.appendChild(td(r[1] ? U.mln(r[1]) : '—', 'num'));
      tr.appendChild(td(U.mln(r[2]), 'num'));
      tr.appendChild(td(U.pct(tot[1] ? r[2] / tot[1] : 0), 'num'));
      var dv = r[2] - r[1];
      tr.appendChild(td(el('span', { class: dv >= 0 ? 'pos' : 'neg', text: (dv >= 0 ? '+' : '−') + U.mln(Math.abs(dv)) }), 'num'));
      tr.appendChild(td(U.deltaEl(r[1], r[2]), 'num'));
      tr.appendChild(td(r[4] ? tons(r[4]) : '—', 'num'));
      tr.appendChild(td(perTon(r[2], r[4]), 'num'));
      b.appendChild(tr);
    });
    t.appendChild(b);
    box.appendChild(el('div', { class: 'card__body--flush kz-table' }, [t]));
    box.appendChild(el('p', { class: 'small', text: 'Стран-покупателей: ' + C[3] + ' в 2025 году (' + C[2] + ' в 2024). Показаны до 15 крупнейших; жирным — рынки сайта (ЕС, ЦА, ЕАЭС).' }));
    return box;
  }
  function kzDrivers(code) {
    var D = (window.KZS && KZS.d && KZS.d[code]) || [], C = (window.KZS && KZS.dc && KZS.dc[code]) || [0, 0, 0, 0];
    var box = el('div', { class: 'kz-block' });
    var up = D.filter(function (r) { return r[2] > r[1]; }).sort(function (a, b) { return (b[2] - b[1]) - (a[2] - a[1]); }).slice(0, 7);
    var dn = D.filter(function (r) { return r[2] < r[1]; }).sort(function (a, b) { return (a[2] - a[1]) - (b[2] - b[1]); }).slice(0, 7);
    if (!up.length && !dn.length) return box;
    box.appendChild(el('div', { class: 'kz-sub', text: 'Причины роста и снижения экспорта Казахстана, 2025 к 2024' }));
    var mx = Math.max.apply(null, up.concat(dn).map(function (r) { return Math.abs(r[2] - r[1]); }).concat([1]));
    function col(title, total, rows, cls) {
      var c = el('div', { class: 'drv__col drv__col--' + cls }, [el('div', { class: 'drv__head' }, [
        el('div', null, [el('div', { class: 'drv__title', text: title }), rows.length ? el('div', { class: 'drv__leader', text: 'Лидер: ' + rows[0][0] }) : null]),
        el('div', { class: 'drv__total ' + cls, text: (total >= 0 ? '+' : '−') + U.money(Math.abs(total)) })])]);
      rows.forEach(function (r, i) {
        var dv = r[2] - r[1];
        c.appendChild(el('div', { class: 'drv__row' }, [
          el('div', { class: 'drv__line' }, [el('span', { class: 'drv__name' }, [el('span', { class: 'drv__num', text: String(i + 1) }), r[0]]), el('b', { class: cls, text: (dv >= 0 ? '+' : '−') + U.money(Math.abs(dv)) })]),
          el('div', { class: 'drv__bar' }, [el('i', { class: cls, style: 'width:' + Math.max(1, Math.abs(dv) / mx * 100) + '%' })]),
          el('div', { class: 'small', text: 'С ' + U.money(r[1]) + ' до ' + U.money(r[2]) + ' (' + (r[1] > 0 && r[2] > 0 ? U.deltaText(r[1], r[2]) : r[1] > 0 ? 'поставки прекратились' : 'ранее поставок не было') + ')' })
        ]));
      });
      if (!rows.length) c.appendChild(el('p', { class: 'small', text: '—' }));
      return c;
    }
    box.appendChild(el('div', { class: 'drv' }, [col('Снижение', C[1], dn, 'neg'), col('Рост', C[0], up, 'pos')]));
    box.appendChild(el('p', { class: 'small', text: 'Вклад стран-покупателей в изменение экспорта: до семи крупнейших с каждой стороны. Итоги «Снижение» и «Рост» — по всем странам. Полосы обеих колонок в одной шкале.' }));
    return box;
  }
  function kzRank(code) {
    var R = window.KZS && KZS.r && KZS.r[code], box = el('div', { class: 'kz-block' });
    if (!R || R.length < 2) return box;
    box.appendChild(el('div', { class: 'kz-sub', text: 'Как менялся рейтинг стран-покупателей, 2020–2025' }));
    box.appendChild(el('p', { class: 'small', style: 'margin:-4px 0 10px', text: 'Место страны среди покупателей казахстанского экспорта этого товара по годам. Показаны крупнейшие покупатели 2025 года; пунктир — место ниже шкалы, разрыв — в этот год экспорта не было. Наведите на точку, чтобы увидеть сумму.' }));
    box.appendChild(U.rankChart(R, HIST_Y, { top: 5 }));
    return box;
  }
  var nameCodes = null;
  function nameToCode(n) {
    if (!nameCodes) { nameCodes = {}; INDEX.forEach(function (x) { nameCodes[x.n] = x.c; }); }
    return nameCodes[n] || '';
  }

  function kzCard(h, hidx, y, kzMap) {
    var code = h[0], is23 = y === Y23;
    var WY = kzW(code, y), wy = WY[0], wk = WY[1];   // экспорт КЗ в мир за выбранный год: $, кг
    var R = regionAgg(hidx, y, kzMap);
    var rows = [], sup = acc0();
    Object.keys(kzMap).forEach(function (cc) {
      var x = info(cc), v = kzMap[cc]; if (!x || !kV(v, y)) return;
      var m = htMap(cc)[hidx] || [0, 0, 0, 0, 0, 0];
      rows.push({ x: x, usd: kV(v, y), kg: kK(v, y), tot: hV(m, y), mprice: hK(m, y) > 0 ? hV(m, y) / (hK(m, y) / 1000) : 0 });
      priced(sup, kV(v, y), kK(v, y));
    });
    rows.sort(function (a, b) { return b.usd - a.usd; });
    var pW = wk > 0 ? wy / (wk / 1000) : 0;   // цена всего экспорта КЗ в мир
    var pKZ = priceOf(sup), pAll = priceOf(R.all), reg = R[state.region], yr = state.year;

    var box = el('div');
    // изменение экспорта КЗ: для 2024–2025 — 2025 к 2024, для 2023 — 2023 к 2022
    var Hh0 = window.KZS && KZS.h && KZS.h[code], WP = is23 ? (Hh0 ? Hh0[0][2] || 0 : 0) : kzW(code, 0)[0], WN = is23 ? wy : kzW(code, 1)[0];
    var dW = WP && WN ? (WN / WP - 1) : null, dLbl = is23 ? '% 2023 к 2022' : '% 2025 к 2024';
    box.appendChild(el('div', { class: 'kpi-row', style: 'margin-top:0' }, [
      kpi('Экспорт Казахстана в мир, ' + yr, wy ? U.mln(wy) + ' млн $' : '—',
        (wk ? tons(wk) + ' т · ' : '') + (dW === null ? (WP || WN ? '' : 'нет экспорта') : (dW >= 0 ? '+' : '') + U.nf1.format(dW * 100) + dLbl),
        dW === null ? '' : (dW >= 0 ? 'pos' : 'neg')),
      kpi('Поставки Казахстана на рынки ЕС, ЦА, ЕАЭС', sup.usd ? U.mln(sup.usd) + ' млн $' : '—', sup.kg ? tons(sup.kg) + ' т' : ''),
      kpi('Цена экспорта Казахстана, $ за тонну', fmtPrice(pW || pKZ), '', 'gold'),
      kpi('Доля Казахстана в импорте трёх регионов', R.all.base ? U.pct(R.all.kz / R.all.base) : '—', R.all.base ? 'из ' + U.mln(R.all.base) + ' млн $' : '')
    ]));

    box.appendChild(kzHistory(code));
    box.appendChild(kzWorld(code));
    box.appendChild(kzRank(code));
    box.appendChild(kzDrivers(code));

    var shown = rows.filter(function (r) { return r.usd >= 50000; });   // поставки меньше 0,05 млн $ в таблице не показываем
    if (shown.length) box.appendChild(el('div', { class: 'kz-sub', text: 'Поставки Казахстана на рынки ЕС, ЦА и ЕАЭС, ' + yr + ': цена Казахстана и цена рынка' }));
    if (shown.length) {
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('Куда поставляет Казахстан'), th('Регион'), th('млн $', 'num'), th('Тонн', 'num'),
        th('Цена Казахстана, $/т', 'num'), th('Цена рынка, $/т', 'num'), th('Доля Казахстана', 'num')])]));
      var b = el('tbody');
      shown.forEach(function (r) {
        var tr = el('tr');
        tr.appendChild(td(r.x.n, 'name'));
        tr.appendChild(td(regionsOf(r.x).map(shortRegion).join(' / ')));
        tr.appendChild(td(U.mln(r.usd), 'num'));
        tr.appendChild(td(tons(r.kg), 'num'));
        tr.appendChild(td(perTon(r.usd, r.kg), 'num'));
        tr.appendChild(td(fmtPrice(r.mprice), 'num'));
        tr.appendChild(td(r.tot ? U.pct(Math.min(1, r.usd / r.tot)) : '—', 'num'));
        b.appendChild(tr);
      });
      t.appendChild(b);
      box.appendChild(el('div', { class: 'card__body--flush kz-table' }, [t]));
    }

    // ---- вывод ----
    var P = [];
    if (!wy && !sup.usd) {
      P.push('В ' + yr + ' году Казахстан не экспортировал этот товар (по данным статистики РК).' +
        (R.all.usd ? ' При этом рынки ЕС, ЦА и ЕАЭС ввезли его на ' + U.mln(R.all.usd) + ' млн $' + (R.all.kg ? ' (' + tons(R.all.kg) + ' т)' : '') + '.' : ''));
      if (pAll) P.push('Ориентир цены для будущего экспорта — средняя цена импорта ' + fmtPrice(pAll) + ' $ за тонну' +
        (reg.kg ? ', в регионе «' + regionName(state.region) + '» — ' + fmtPrice(priceOf(reg)) + ' $/т.' : '.'));
    } else {
      P.push('В ' + yr + ' году Казахстан экспортировал этот товар в мир на ' + (wy ? U.mln(wy) + ' млн $' : 'небольшую сумму') +
        (sup.usd ? ', из них на рынки ЕС, ЦА и ЕАЭС пришло ' + U.mln(sup.usd) + ' млн $' + (sup.kg ? ' (' + tons(sup.kg) + ' т)' : '') : ', но на рынки ЕС, ЦА и ЕАЭС не поставлял') + '.');
      var pCmp = pW || pKZ;
      if (pCmp && pAll) {
        var d = pCmp / pAll - 1;
        P.push('Средняя цена экспорта Казахстана — ' + fmtPrice(pCmp) + ' $ за тонну' + (pKZ && pW ? ' (на рынки ЕС, ЦА и ЕАЭС — ' + fmtPrice(pKZ) + ' $/т)' : '') + ': ' + (Math.abs(d) < 0.05 ? 'на уровне средней цены импорта' :
          (d < 0 ? 'на ' + U.nf0.format(-d * 100) + '% ниже' : 'на ' + U.nf0.format(d * 100) + '% выше') + ' средней цены импорта') +
          ' трёх регионов (' + fmtPrice(pAll) + ' $/т).' + (d < -0.05 ? ' Казахстан конкурирует ценой.' : d > 0.05 ? ' Казахстан продаёт дороже среднего.' : ''));
      }
      if (rows.length) {
        var top = rows[0];
        P.push('Крупнейший покупатель — ' + top.x.n + ': ' + U.mln(top.usd) + ' млн $' + (top.tot ? ', доля Казахстана на этом рынке ' + U.pct(Math.min(1, top.usd / top.tot)) : '') + '.');
      }
      if (wy && sup.usd < wy * 0.5) P.push('Большая часть экспорта (около ' + U.nf0.format((1 - sup.usd / wy) * 100) + '%) уходит на рынки за пределами ЕС, ЦА и ЕАЭС.');
    }

    // потенциал: рынки выбранного региона, где КЗ почти нет (доля < 1%)
    var gaps = [];
    markets().forEach(function (x) {
      if (!inReg(x, state.region) || x.c === KZ_CODE) return;
      var m = htMap(x.c)[hidx]; if (!m || !hV(m, y)) return;
      if (kV(kzMap[x.c], y) / hV(m, y) < 0.01) gaps.push({ x: x, usd: hV(m, y), kg: hK(m, y) });
    });
    gaps.sort(function (a, b) { return b.usd - a.usd; });
    var rec;
    if (gaps.length) {
      rec = 'Рынки региона «' + regionName(state.region) + '», где Казахстана почти нет: ' +
        gaps.slice(0, 4).map(function (g) { return g.x.n + ' — ' + U.mln(g.usd) + ' млн $' + (g.kg ? ' по ' + perTon(g.usd, g.kg) + ' $/т' : ''); }).join('; ') + '.';
      var gu = gaps.reduce(function (s, g) { return s + g.usd; }, 0), gk = gaps.reduce(function (s, g) { return s + g.kg; }, 0);
      var price = pW || pKZ || (gk ? gu / (gk / 1000) : 0);
      rec += ' Если Казахстан займёт 5% импорта этих рынков, это около ' + U.mln(gu * 0.05) + ' млн $ в год' +
        (price ? ' — примерно ' + U.nf0.format(gu * 0.05 / price) + ' т по ' + fmtPrice(price) + ' $ за тонну' + (pW || pKZ ? ' (текущая цена экспорта Казахстана)' : ' (средняя цена этих рынков)') : '') + '.';
    } else if (reg.usd) {
      rec = 'В регионе «' + regionName(state.region) + '» Казахстан уже поставляет товар на все рынки, которые его ввозят. Резерв роста — увеличение доли на крупнейших из них.';
    } else {
      rec = 'Рынки региона «' + regionName(state.region) + '» этот товар не ввозят — переключите регион слева.';
    }

    lastVerdict = { P: P, rec: rec, sup: sup, pW: pW, pKZ: pKZ, pAll: pAll };
    box.appendChild(el('div', { class: 'verdict' }, [
      el('div', { class: 'verdict__title', text: 'Вывод: потенциал Казахстана' }),
      el('div', { class: 'verdict__body' }, P.map(function (x) { return el('p', { text: x }); })),
      el('div', { class: 'verdict__rec' }, [el('div', { class: 'verdict__label', text: 'Где искать рост' }), el('p', { text: rec })])
    ]));

    return card('Экспорт Казахстана · ' + code, 'Экспорт Казахстана (доллары, тонны, цены) — национальная статистика РК, СВОД 2020–2025. «Цена рынка» и импорт рынков — UN Comtrade, данные стран-импортёров, ' + yr + '.', box);
  }

  /* ---------- Справка по товару в формате Word (.doc) ----------
     Собирается в браузере из тех же данных, что на странице: импорт рынков (UN Comtrade)
     и экспорт Казахстана (статистика РК). Word открывает такой файл как обычный документ. */
  var lastVerdict = null;
  function briefDoc(h, hidx, y, kzMap) {
    var E = U.esc, yr = state.year, code = h[0], name = ruName(h);
    var R = regionAgg(hidx, y, kzMap), W = (window.KZS && KZS.w[code]) || [0, 0, 0, 0], WY = kzW(code, y), is23 = y === Y23;
    var Hh = window.KZS && KZS.h && KZS.h[code], D = (window.KZS && KZS.d && KZS.d[code]) || [], C = (window.KZS && KZS.dc && KZS.dc[code]) || [0, 0, 0, 0];
    var V = lastVerdict || { P: [], rec: '' };
    function pr(u, k) { return u > 0 && k > 0 ? U.nf0.format(u / (k / 1000)) : '—'; }
    function tbl(head, rows, total) {
      return '<table class="t"><tr>' + head.map(function (x, i) { return '<th' + (i ? ' class="n"' : '') + '>' + E(x) + '</th>'; }).join('') + '</tr>' +
        rows.map(function (r, j) { return '<tr' + (total && j === rows.length - 1 ? ' class="tot"' : '') + '>' + r.map(function (c, i) { return '<td' + (i ? ' class="n"' : '') + '>' + E(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    }
    // рынки-импортёры (все регионы, каждая страна один раз)
    var mk = [];
    markets().forEach(function (x) { var m = htMap(x.c)[hidx]; if (m && (m[0] || m[1] || m[4])) mk.push({ x: x, m: m }); });
    mk.sort(function (a, b) { return hV(b.m, y) - hV(a.m, y); });
    var world = D.filter(function (r) { return r[2] > 0; }).sort(function (a, b) { return b[2] - a[2]; });
    var dW = W[0] && W[1] ? U.deltaText(W[0], W[1]) : '';
    // главное
    var key = [];
    if (R.all.usd) key.push('Импорт товара рынками ЕС, ЦА и ЕАЭС в ' + yr + ' году — ' + U.money(R.all.usd) + (R.all.kg ? ' (' + tons(R.all.kg) + ' т, в среднем ' + fmtPrice(priceOf(R.all)) + ' $ за тонну)' : '') +
      '; изменение 2025 к 2024 — ' + U.deltaText(R.all.usd0, R.all.usd1) + '.');
    else key.push('Рынки ЕС, ЦА и ЕАЭС в ' + yr + ' году этот товар не ввозили.');
    if (mk.length && hV(mk[0].m, y)) key.push('Крупнейший рынок-импортёр — ' + mk[0].x.n + ': ' + U.money(hV(mk[0].m, y)) + (R.all.usd ? ' (' + U.pct(hV(mk[0].m, y) / R.all.usd) + ' импорта трёх регионов)' : '') + '.');
    if (WY[0]) key.push('Экспорт Казахстана в мир в ' + yr + ' году — ' + U.money(WY[0]) + (WY[1] ? ', ' + tons(WY[1]) + ' т' : '') + (V.pW ? ', средняя цена ' + fmtPrice(V.pW) + ' $ за тонну' : '') + (dW && !is23 ? '; 2025 к 2024 — ' + dW : '') + '.');
    else key.push('В ' + yr + ' году Казахстан этот товар не экспортировал (статистика РК).');
    if (R.all.base) key.push('Доля Казахстана в импорте рынков ЕС, ЦА и ЕАЭС — ' + U.pct(R.all.kz / R.all.base) + '.');
    if (world.length && W[1]) key.push('Главный покупатель казахстанского товара в 2025 году — ' + world[0][0] + ' (' + U.pct(world[0][2] / W[1]) + ' экспорта); всего стран-покупателей — ' + C[3] + '.');

    var html = [];
    html.push('<p class="org">АО «НИХ «Байтерек» · Аналитика торговли ЕС · ЦА · ЕАЭС</p>');
    html.push('<h1>Справка по товару ' + E(code) + '</h1>');
    html.push('<p class="sub"><b>' + E(name) + '</b><br>' + E(h[1]) + '<br>' + E(SUB[h[3]] + ' · ' + cap(IND[h[2]])) + '</p>');
    html.push('<p class="meta">Год анализа: ' + yr + ' · сформировано ' + new Date().toLocaleDateString('ru-RU') + offTxt(' · ') + '</p>');
    html.push('<h2>1. Главное</h2><ul>' + key.map(function (k) { return '<li>' + E(k) + '</li>'; }).join('') + '</ul>');

    html.push('<h2>2. Импорт по регионам, ' + yr + '</h2>');
    html.push(tbl(['Регион', 'Ввозили / стран', '2023, млн $', '2024, млн $', '2025, млн $', 'Изменение', yr + ', т', 'Цена импорта, $/т', 'Доля Казахстана'],
      GROUPS.concat([['all', 'Все три региона']]).map(function (g) {
        var a = R[g[0]];
        return [g[1], a.n + ' из ' + a.members, a.usd23 ? U.mln(a.usd23) : '—', a.usd0 ? U.mln(a.usd0) : '—', a.usd1 ? U.mln(a.usd1) : '—', U.deltaText(a.usd0, a.usd1),
          (y === Y23 ? a.kg23 : y ? a.kg1 : a.kg0) ? tons(y === Y23 ? a.kg23 : y ? a.kg1 : a.kg0) : '—', fmtPrice(priceOf(a)), a.base ? U.pct(a.kz / a.base) : '—'];
      }), true));
    if (DUAL.some(function (d) { var x = info(d[0]); return x && regionsOf(x).length > 1; }))
      html.push('<p class="note">Кыргызстан входит и в ЦА, и в ЕАЭС; в строке «Все три региона» каждая страна учтена один раз.</p>');

    if (mk.length) {
      html.push('<h2>3. Крупнейшие рынки-импортёры</h2>');
      html.push(tbl(['Рынок', 'Регион', '2023, млн $', '2024, млн $', '2025, млн $', 'Изменение', yr + ', т', 'Цена импорта, $/т', 'Доля Казахстана'],
        mk.slice(0, 10).map(function (r) {
          var kz = kV(kzMap[r.x.c], y), mv = hV(r.m, y), mk2 = hK(r.m, y);
          return [r.x.n, regionsOf(r.x).map(shortRegion).join(' / '), r.m[4] ? U.mln(r.m[4]) : '—', r.m[0] ? U.mln(r.m[0]) : '—', r.m[1] ? U.mln(r.m[1]) : '—', U.deltaText(r.m[0], r.m[1]),
            mk2 ? tons(mk2) : '—', pr(mv, mk2), r.x.c === KZ_CODE ? '—' : mv ? U.pct(Math.min(1, kz / mv)) : '—'];
        })));
    }

    html.push('<h2>4. Экспорт Казахстана по годам</h2>');
    if (Hh) html.push(tbl(['Год', 'Экспорт, млн $', 'Тонн', 'Цена, $/т', 'К прошлому году'],
      HIST_Y.map(function (yy, i) { return [String(yy), Hh[0][i] ? U.mln(Hh[0][i]) : '—', Hh[1][i] ? tons(Hh[1][i]) : '—', pr(Hh[0][i], Hh[1][i]), i ? U.deltaText(Hh[0][i - 1], Hh[0][i]) : '']; })));
    else html.push('<p>В 2020–2025 годах Казахстан не экспортировал этот товар.</p>');

    if (world.length) {
      html.push('<h2>5. Куда экспортирует Казахстан, 2025</h2>');
      html.push(tbl(['Страна', '2024, млн $', '2025, млн $', 'Доля', 'Изменение', '2025, т', 'Цена, $/т'],
        world.slice(0, 10).map(function (r) { return [r[0], r[1] ? U.mln(r[1]) : '—', U.mln(r[2]), U.pct(W[1] ? r[2] / W[1] : 0), U.deltaText(r[1], r[2]), r[4] ? tons(r[4]) : '—', pr(r[2], r[4])]; })));
      var up = D.filter(function (r) { return r[2] > r[1]; }).sort(function (a, b) { return (b[2] - b[1]) - (a[2] - a[1]); }).slice(0, 5);
      var dn = D.filter(function (r) { return r[2] < r[1]; }).sort(function (a, b) { return (a[2] - a[1]) - (b[2] - b[1]); }).slice(0, 5);
      function chg(r) { var d = r[2] - r[1]; return r[0] + ': ' + (d >= 0 ? '+' : '−') + U.money(Math.abs(d)) + ' (с ' + U.money(r[1]) + ' до ' + U.money(r[2]) + ')'; }
      html.push('<h2>6. Что изменилось в 2025 году</h2>');
      html.push('<p><b>Рост: ' + (C[0] >= 0 ? '+' : '−') + E(U.money(Math.abs(C[0]))) + '</b></p><ul>' + (up.length ? up.map(function (r) { return '<li>' + E(chg(r)) + '</li>'; }).join('') : '<li>—</li>') + '</ul>');
      html.push('<p><b>Снижение: −' + E(U.money(Math.abs(C[1]))) + '</b></p><ul>' + (dn.length ? dn.map(function (r) { return '<li>' + E(chg(r)) + '</li>'; }).join('') : '<li>—</li>') + '</ul>');
    }

    html.push('<h2>' + (world.length ? '7' : '5') + '. Вывод: потенциал Казахстана</h2>');
    html.push(V.P.map(function (x) { return '<p>' + E(x) + '</p>'; }).join(''));
    if (V.rec) html.push('<p class="rec"><b>Где искать рост.</b> ' + E(V.rec) + '</p>');

    html.push('<h2>Источники</h2><p class="note">Импорт рынков ЕС, Центральной Азии и ЕАЭС — UN Comtrade, данные стран-импортёров, HS6, 2024–2025 ' +
      '(для части стран — зеркальные данные партнёров). Экспорт Казахстана — национальная статистика РК (СВОД 2020–2025). ' +
      'Данные двух источников могут расходиться: у стран разный учёт страны назначения, цен и сроков. Цена за тонну — стоимость, делённая на вес нетто.</p>');

    var css = '@page{size:21cm 29.7cm;margin:2cm 1.8cm 2cm 2cm}body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#1f2a24;line-height:1.35}' +
      '.org{color:#00803d;font-size:9pt;font-weight:bold;text-transform:uppercase;letter-spacing:1pt;margin:0}' +
      'h1{font-size:20pt;color:#003318;margin:6pt 0 4pt}h2{font-size:13pt;color:#00803d;margin:16pt 0 6pt;border-bottom:1pt solid #cfe3d6;padding-bottom:2pt}' +
      '.sub{margin:0 0 4pt}.meta{color:#6b706c;font-size:9pt;margin:0 0 8pt}ul{margin:0 0 6pt}li{margin-bottom:3pt}' +
      'table.t{border-collapse:collapse;width:100%;font-size:9pt;margin:2pt 0 6pt}table.t th{background:#00803d;color:#fff;padding:4pt 5pt;text-align:left;border:1pt solid #00803d}' +
      'table.t td{padding:3pt 5pt;border:1pt solid #d8d4cd}table.t .n{text-align:right}table.t tr.tot td{font-weight:bold;background:#e7f2eb}' +
      '.note{color:#6b706c;font-size:9pt}.rec{background:#fff6dc;padding:6pt;border:1pt solid #ecd9a0}';
    return '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta charset="utf-8"><title>Справка ' + E(code) + '</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->' +
      '<style>' + css + '</style></head><body>' + html.join('') + '</body></html>';
  }
  function downloadBrief(h, hidx, y, kzMap) {
    var doc = briefDoc(h, hidx, y, kzMap);
    var a = el('a', { href: URL.createObjectURL(new Blob(['﻿', doc], { type: 'application/msword' })), download: 'Справка_' + h[0] + '_' + state.year + '.doc' });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function renderProduct() {
    if (state.hs == null) { renderSearch(q.value || ''); return; }
    var h = H[state.hs];
    if (window.HT && window.KZS) { drawProduct(h); return; }   // данные уже есть — перерисовываем без «Загрузка…», страница не прыгает
    view.replaceChildren(el('p', { class: 'empty', text: 'Загружаю данные…' }));
    ensureHT().then(function () { return loadScript('data/kzs.js'); }).then(function () { drawProduct(h); })
      .catch(function (e) { view.replaceChildren(el('p', { class: 'empty', text: e.message })); });
  }

  function drawProduct(h) {
    var y = yi(state.year), frag = document.createDocumentFragment();
    frag.appendChild(crumb([{ text: 'Все рынки', fn: goOverview }, { text: 'товар ' + h[0] }]));
    var hidx0 = H.indexOf(h);
    frag.appendChild(el('div', { class: 'view-head' }, [
      el('h2', { class: 'view-title', text: h[0] + ' · ' + ruName(h) }),
      el('button', { type: 'button', class: 'btn btn--brief', "data-hint": "Скачать короткую справку по товару в Word: рынки, цены, экспорт Казахстана и вывод",
        onclick: function () { downloadBrief(h, hidx0, yi(state.year), kzSupply(h[0])); } }, [
        el('span', { class: 'btn--brief__ico', 'aria-hidden': 'true', text: 'W' }), 'Загрузить справку'])
    ]));
    frag.appendChild(el('p', { class: 'lead', text: h[1] }));
    frag.appendChild(el('p', { class: 'small', text: SUB[h[3]] + ' · ' + cap(IND[h[2]]) }));
    frag.appendChild(el('div', { class: 'toolbar' }, [yearSeg(),
      el('span', { class: 'small', text: 'Регион: ' + regionName(state.region) + ' — переключите ЦА / ЕС / ЕАЭС слева' })]));

    var hidx = H.indexOf(h), rows = [];
    var kzMap = kzSupply(h[0]);
    frag.appendChild(regionTotalsCard(hidx, y, kzMap));
    markets().forEach(function (x) {
      if (!inReg(x, state.region)) return;
      var m = htMap(x.c)[hidx];
      if (m && (m[0] > 0 || m[1] > 0 || m[4] > 0)) rows.push({ x: x, v: m });
    });
    rows.sort(function (a, b) { return hV(b.v, y) - hV(a.v, y); });
    var mx = Math.max(1, rows.length ? hV(rows[0].v, y) : 1);

    var body;
    if (!rows.length) {
      body = el('p', { class: 'empty', text: 'Этот код не встречается в импорте рынков региона «' + regionName(state.region) + '». Переключите регион слева.' });
    } else {
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('Рынок'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ, $', 'num'),
        th('2023, тонн', 'num'), th('2024, тонн', 'num'), th('2025, тонн', 'num'), th('Δ, тонн', 'num'), th('Цена импорта ' + state.year + ', $/т', 'num')])]));
      var b = el('tbody');
      rows.forEach(function (r) {
        // без перехода наверх: остаёмся на месте и показываем поставщиков ниже
        var tr = U.clickable(el('tr', { class: r.x.c === state.cc ? 'is-sel' : null }), function () {
          scrollToSuppliers = true; state.cc = r.x.c; render(false);
        }, "Нажмите, чтобы увидеть поставщиков этого товара на этом рынке");
        tr.appendChild(td(r.x.n + (r.x.m ? ' · зеркально' : ''), 'name'));
        tr.appendChild(td(el('i', { class: 'mini', style: 'width:' + Math.max(1, hV(r.v, y) / mx * 100) + '%' }), 'bar-cell'));
        tr.appendChild(td(r.v[4] ? U.mln(r.v[4]) : '—', 'num'));
        tr.appendChild(td(r.v[0] ? U.mln(r.v[0]) : '—', 'num'));
        tr.appendChild(td(r.v[1] ? U.mln(r.v[1]) : '—', 'num'));
        tr.appendChild(td(U.deltaEl(r.v[0], r.v[1]), 'num'));
        tr.appendChild(td(r.v[5] ? tons(r.v[5]) : '—', 'num'));
        tr.appendChild(td(r.v[2] ? tons(r.v[2]) : '—', 'num'));
        tr.appendChild(td(r.v[3] ? tons(r.v[3]) : '—', 'num'));
        tr.appendChild(td(r.v[2] && r.v[3] ? U.deltaEl(r.v[2], r.v[3]) : '—', 'num'));
        tr.appendChild(td(perTon(hV(r.v, y), hK(r.v, y)), 'num'));
        b.appendChild(tr);
      });
      t.appendChild(b);
      body = t;
    }
    var marketsCard = card('Какие рынки ввозят этот товар · ' + regionName(state.region), 'Импорт по каждому рынку региона. Цена импорта — средняя цена, по которой рынок ввозит товар (стоимость ввоза ÷ тонны, ' + state.year + '). Нажмите на строку, чтобы увидеть поставщиков.', body, !!rows.length);
    if (rows.length) {
      marketsCard.querySelector('.card__head').appendChild(csvButton('Скачать CSV', function () {
        U.downloadCsv('hs' + h[0] + '_markets.csv', ['Рынок', '2023, $', '2024, $', '2025, $', '2023, кг', '2024, кг', '2025, кг'],
          rows.map(function (r) { return [r.x.n, r.v[4], r.v[0], r.v[1], r.v[5], r.v[2], r.v[3]]; }));
      }));
    }
    frag.appendChild(marketsCard);

    var supBox = el('div');
    var supCard = el('section', { class: 'card' }, [
      el('div', { class: 'card__head' }, [el('div', null, [el('div', { class: 'card__title', text: 'Поставщики этого товара на выбранный рынок' })])]),
      el('div', { class: 'card__body' }, [supBox])
    ]);
    frag.appendChild(supCard);
    frag.appendChild(kzCard(h, hidx, y, kzMap));
    view.replaceChildren(frag);

    var cur = state.cc && info(state.cc);
    if (cur && !inReg(cur, state.region)) cur = null;   // рынок из другого региона — не показываем
    if (!cur) {
      supBox.appendChild(el('p', { class: 'empty', style: 'padding:0', text: 'Выберите рынок в таблице выше, чтобы увидеть его поставщиков этого товара.' }));
      return;
    }
    supBox.appendChild(el('p', { class: 'small', style: 'margin-bottom:12px', text: 'Рынок: ' + cur.n + '. Десять крупнейших поставщиков в ' + state.year + ' году и Казахстан. Данные страны-импортёра (UN Comtrade). Цена импорта — стоимость ввоза ÷ тонны.' }));
    ensureCountry(cur.c).then(function (D) {
      // S[h] = [[партнёр, $24, $25, кг24, кг25, место24, место25, $23, кг23, место23]]; SN[h] = [поставщиков 2024, 2025, 2023]
      var all = D.S[hidx] || [], nSup = (D.SN[hidx] || [0, 0, 0])[y] || 0;
      var list = all.filter(function (r) { return sR(r, y) > 0 && sR(r, y) <= 10; }).sort(function (a, b) { return sR(a, y) - sR(b, y); });
      if (!list.length) { supBox.appendChild(el('p', { class: 'empty', style: 'padding:0', text: 'В ' + state.year + ' году этот рынок не ввозил товар.' })); return; }
      var kzId = -1;
      for (var i = 0; i < D.P.length; i++) if (D.P[i][0] === 'Казахстан') { kzId = i; break; }
      var kz = all.filter(function (r) { return r[0] === kzId; })[0];
      var tot = hV(htMap(cur.c)[hidx] || [0, 0, 0, 0, 0, 0], y), mxs = Math.max(1, sV(list[0], y));
      var t = el('table', { class: 'table' });
      t.appendChild(el('thead', null, [el('tr', null, [th('Место', 'num'), th('Страна'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ, $', 'num'),
        th('2023, тонн', 'num'), th('2024, тонн', 'num'), th('2025, тонн', 'num'), th('Δ, тонн', 'num'), th('Цена импорта ' + state.year + ', $/т', 'num'), th('Доля ' + state.year, 'num')])]));
      var b = el('tbody');
      function row(r, cls) {
        var tr = el('tr', { class: cls || null });
        tr.appendChild(td(sR(r, y) ? String(sR(r, y)) : '—', 'num'));
        tr.appendChild(td(D.P[r[0]][0], 'name'));
        tr.appendChild(td(el('i', { class: 'mini', style: 'width:' + Math.max(1, sV(r, y) / mxs * 100) + '%' }), 'bar-cell'));
        tr.appendChild(td(r[7] ? U.mln(r[7]) : '—', 'num'));
        tr.appendChild(td(r[1] ? U.mln(r[1]) : '—', 'num'));
        tr.appendChild(td(r[2] ? U.mln(r[2]) : '—', 'num'));
        tr.appendChild(td(U.deltaEl(r[1], r[2]), 'num'));
        tr.appendChild(td(r[8] ? tons(r[8]) : '—', 'num'));
        tr.appendChild(td(r[3] ? tons(r[3]) : '—', 'num'));
        tr.appendChild(td(r[4] ? tons(r[4]) : '—', 'num'));
        tr.appendChild(td(r[3] && r[4] ? U.deltaEl(r[3], r[4]) : '—', 'num'));
        tr.appendChild(td(perTon(sV(r, y), sK(r, y)), 'num'));
        tr.appendChild(td(U.pct(tot ? sV(r, y) / tot : 0), 'num'));
        return tr;
      }
      list.forEach(function (r) { b.appendChild(row(r, r[0] === kzId ? 'is-kz' : null)); });
      if (kz && sR(kz, y) > 10) {
        var gap = el('tr', { class: 'is-gap' }); gap.appendChild(el('td', { colspan: '13', text: '…' })); b.appendChild(gap);
        b.appendChild(row(kz, 'is-kz'));
      }
      t.appendChild(b);
      supBox.appendChild(el('div', { class: 'card__body--flush' }, [t]));
      // итог по Казахстану
      var ks = kzMap[cur.c], txt;
      if (cur.c === KZ_CODE) txt = null;
      else if (kz && sR(kz, y) > 0) txt = 'Казахстан в ' + state.year + ' году — на ' + sR(kz, y) + '-м месте из ' + nSup + ' поставщиков: ' + U.money(sV(kz, y)) + ', ' + tons(sK(kz, y)) + ' т, доля ' + U.pct(tot ? sV(kz, y) / tot : 0) + ' (по данным страны-импортёра).';
      else txt = 'Казахстан в ' + state.year + ' году не поставлял этот товар на рынок ' + cur.n + ' по данным страны-импортёра (всего поставщиков: ' + nSup + ').';
      if (txt && kV(ks, y) > 0) txt += ' По статистике РК экспорт Казахстана в эту страну — ' + U.money(kV(ks, y)) + ', ' + tons(kK(ks, y)) + ' т.';
      if (txt) supBox.appendChild(el('p', { class: 'note kz-note', text: txt }));
      if (scrollToSuppliers) { scrollToSuppliers = false; supCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    }).catch(function (e) { supBox.appendChild(el('p', { class: 'empty', text: e.message })); });
  }

  /* ---------- Маршрутизация ---------- */
  function render(scrollTop) {
    renderRail();
    if (state.view === 'market' && state.cc) renderMarket();
    else if (state.view === 'product') renderProduct();
    else { state.view = 'overview'; renderRail(); renderOverview(); }
    if (scrollTop) window.scrollTo(0, 0);
  }

  function fromHash() {
    var v = (location.hash || '').replace('#', '');
    state.view = (v === 'market' || v === 'product') ? v : 'overview';
    if (state.view === 'market' && !state.cc) state.view = 'overview';
    render(true);
  }

  window.addEventListener('hashchange', fromHash);
  document.getElementById('searchform').addEventListener('submit', function (e) {
    e.preventDefault();
    // Enter: точный код HS6 (или единственный найденный товар) открывается сразу
    var t = q.value.trim(), exact = -1;
    for (var i = 0; i < H.length; i++) if (H[i][0] === t) { exact = i; break; }
    var res = exact >= 0 ? [exact] : searchProducts(t);
    if (t && res.length === 1) { q.blur(); openProduct(res[0], state.cc); return; }
    state.hs = null;
    if (location.hash === '#product') render(false); else location.hash = 'product';
  });
  q.addEventListener('input', function () {
    if (q.value.trim().length >= 2) {
      state.hs = null; state.view = 'product';
      if (location.hash !== '#product') history.replaceState(null, '', '#product');
      render(false);
    }
  });

  /* ---------- Старт ---------- */
  if (!INDEX.length) {
    view.replaceChildren(el('p', { class: 'empty', text: 'Нет данных. Сначала запустите 3_build_site.py.' }));
  } else {
    // ссылка вида markets.html?hs=100199 (например, со страницы «Экспорт ЕС») открывает товар сразу
    var hsq = (location.search.match(/[?&]hs=(\d{6})/) || [])[1], hi = -1;
    if (hsq) for (var k = 0; k < H.length; k++) if (H[k][0] === hsq) { hi = k; break; }
    if (hi >= 0) { state.hs = hi; history.replaceState(null, '', location.pathname + '#product'); }
    fromHash();
  }
})();

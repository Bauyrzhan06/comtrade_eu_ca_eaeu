/* «Экспорт Казахстана» → «Общий анализ по экспорту товара в динамике»: экспорт одного товара Казахстаном во все страны мира.
   Данные: data/kzs.js (национальная статистика РК, СВОД 2020–2025) и data/common.js (названия товаров).
   Грузятся только при первом поиске. Ссылка kz_export.html?hs=220300 открывает товар сразу.
   Раньше этот анализ был внизу страницы «Импорт ЕС, ЕАЭС и ЦА» — теперь он живёт здесь, а там короткая сводка со ссылкой. */
(function () {
  'use strict';
  var U = Util, el = U.el;
  var box = document.getElementById('kzProduct'); if (!box) return;
  var YRS = [2020, 2021, 2022, 2023, 2024, 2025];
  var cur = null, loading = null;

  function ver() { var s = document.querySelector('script[src*="kz_product.js"]'); var m = s && s.src.match(/v=([\w]+)/); return m ? m[1] : ''; }
  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src + '?v=' + ver();
      s.onload = res; s.onerror = function () { rej(new Error('Не удалось загрузить ' + src)); }; document.head.appendChild(s);
    });
  }
  function ensure() {
    if (window.KZS && window.COMMON) return Promise.resolve();
    return loading || (loading = Promise.all([window.COMMON ? 0 : load('data/common.js'), window.KZS ? 0 : load('data/kzs.js')]));
  }
  function yrSel() { var s = document.getElementById('yearSelect'); return s && +s.value || 2025; }
  function th(t, c) { return el('th', { class: c || null, text: t, 'data-hint': U.thHint(t) }); }
  function td(x, c) { var e = el('td', { class: c || null }); if (x && x.nodeType) e.appendChild(x); else e.textContent = x == null ? '' : x; return e; }
  function tons(kg) { if (!(kg > 0)) return '—'; var t = kg / 1000; return t < 10 ? U.nf1.format(t) : U.nf0.format(t); }
  function perTon(usd, kg) { return usd > 0 && kg > 0 ? U.nf0.format(usd / (kg / 1000)) : '—'; }
  function kpi(label, value, note, tone) {
    return el('div', { class: 'kpi' }, [el('div', { class: 'kpi__label', text: label }), el('div', { class: 'kpi__value', text: value }),
      note ? el('div', { class: 'kpi__note ' + (tone || ''), text: note }) : null]);
  }
  function hRow(code) { var H = COMMON.H; for (var i = 0; i < H.length; i++) if (H[i][0] === code) return H[i]; return null; }
  function ruName(h) { return (COMMON.H4 && COMMON.H4[h[0].slice(0, 4)]) || h[1]; }

  function search(text) {
    var t = text.trim().toLowerCase(), H = COMMON.H, out = [];
    if (t.length < 2) return out;
    var digits = /^\d+$/.test(t);
    for (var i = 0; i < H.length && out.length < 40; i++) {
      var r = H[i], ok;
      if (digits) ok = r[0].indexOf(t) === 0;
      else {
        var hay = (r[1] + ' ' + COMMON.SUB[r[3]] + ' ' + COMMON.IND[r[2]] + ' ' + (COMMON.H4[r[0].slice(0, 4)] || '')).toLowerCase();
        ok = t.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
      }
      if (ok) out.push(r);
    }
    // сначала товары, которые Казахстан экспортировал
    return out.sort(function (a, b) { return (KZS.h[b[0]] ? 1 : 0) - (KZS.h[a[0]] ? 1 : 0); });
  }

  /* ---------- поиск ---------- */
  var input = el('input', { class: 'select select--input', type: 'search', id: 'kzpSearch', placeholder: 'Код ТН ВЭД (например 220300) или слово из названия',
    'data-hint': 'Найдите товар по коду (6 знаков) или по названию — откроется экспорт Казахстана этого товара во все страны мира' });
  var results = el('ul', { class: 'results kzp-results' });
  var out = el('div', { class: 'kzp-out' });
  box.replaceChildren(el('div', { class: 'card__body' }, [el('label', { class: 'kzp-label', for: 'kzpSearch', text: 'Найти товар' }), input, results, out]));
  var tmr;
  input.addEventListener('focus', function () { ensure(); });
  input.addEventListener('input', function () {
    clearTimeout(tmr); tmr = setTimeout(function () {
      var t = input.value;
      ensure().then(function () {
        var exact = /^\d{6}$/.test(t.trim()) && hRow(t.trim());
        if (exact) { open(exact[0]); return; }
        var res = search(t);
        results.replaceChildren.apply(results, t.trim().length < 2 ? [] : res.length ? res.map(function (r) {
          return el('li', null, [el('button', { type: 'button', onclick: function () { open(r[0]); } }, [el('b', { text: r[0] }), ruName(r),
            el('span', { class: 'small', text: KZS.h[r[0]] ? '' : ' · Казахстан не экспортировал' }), el('div', { class: 'small kzp-en', text: r[1] })])]);
        }) : [el('li', { class: 'small', style: 'padding:12px 8px', text: 'Ничего не найдено. Введите код (6 знаков или начало кода) или слово из названия — по-русски или по-английски.' })]);
      }).catch(function (e) { results.replaceChildren(el('li', { class: 'small', text: e.message })); });
    }, 200);
  });
  document.getElementById('yearSelect') && document.getElementById('yearSelect').addEventListener('change', function () { if (cur) draw(cur); });

  function open(code, scroll) {
    ensure().then(function () {
      cur = code; results.replaceChildren(); input.value = code;
      if (history.replaceState) {
        var sp = new URLSearchParams(location.search);
        sp.set('hs', code);
        history.replaceState(null, '', location.pathname + '?' + sp.toString() + '#kzProductSec');
      }
      draw(code);
      if (scroll) { var s = document.getElementById('kzProductSec'); s && s.scrollIntoView(); }
    });
  }

  /* ---------- товар ---------- */
  function draw(code) {
    var h = hRow(code) || [code, ''], y = yrSel(), k = YRS.indexOf(y);
    var Hh = KZS.h[code], frag = [];
    frag.push(el('div', { class: 'kzp-head' }, [
      el('div', null, [el('h3', { class: 'kzp-title', text: code + ' · ' + ruName(h) }), h[1] ? el('div', { class: 'small', text: h[1] }) : null]),
      el('a', { class: 'btn btn--outline btn--sm kzp-link', href: 'markets.html?hs=' + code, 'data-hint': 'Какие рынки ЕС, Центральной Азии и ЕАЭС ввозят этот товар, по какой цене и у кого покупают' }, ['Кто ввозит этот товар — Импорт ЕС, ЕАЭС и ЦА →'])
    ]));
    if (!Hh) {
      frag.push(el('p', { class: 'empty', style: 'padding:16px 0', text: 'В 2020–2025 годах Казахстан не экспортировал этот товар (статистика РК). Посмотрите, кто его ввозит, — по ссылке выше.' }));
      out.replaceChildren.apply(out, frag); return;
    }
    var v = Hh[0][k] || 0, kg = Hh[1][k] || 0, pv = k > 0 ? Hh[0][k - 1] || 0 : 0;
    var C = KZS.dc[code] || [0, 0, 0, 0];
    var D = (KZS.d[code] || []).slice();
    var top = D.slice().sort(function (a, b) { return b[2] - a[2]; })[0];
    frag.push(el('div', { class: 'kpi-row', style: 'margin:18px 0 6px' }, [
      kpi('Экспорт в мир, ' + y, v ? U.mln(v) + ' млн $' : '—', (kg ? tons(kg) + ' т' : '') + (pv && v ? ' · ' + U.deltaText(pv, v) + ' к ' + (y - 1) : ''), pv && v ? (v >= pv ? 'pos' : 'neg') : ''),
      kpi('Цена экспорта, $ за тонну', perTon(v, kg), y + ' год', 'gold'),
      kpi('Стран-покупателей, 2025', String(C[3] || 0), '2024: ' + (C[2] || 0)),
      kpi('Крупнейший покупатель, 2025', top && top[2] ? top[0] : '—', top && top[2] ? U.mln(top[2]) + ' млн $' : '')
    ]));
    frag.push(histBlock(Hh, y));
    frag.push(world(code, D));
    frag.push(rank(code));
    frag.push(drivers(D, C));
    frag.push(el('p', { class: 'small', style: 'margin-top:14px', text: 'Источник: национальная статистика РК (СВОД 2020–2025), экспорт Казахстана. По странам-покупателям — 2024–2025.' }));
    out.replaceChildren.apply(out, frag);
  }

  function histBlock(Hh, y) {
    var b = el('div', { class: 'kz-block' }, [el('div', { class: 'kz-sub', text: 'Экспорт по годам, 2020–2025' })]);
    var V = Hh[0], K = Hh[1], mx = Math.max.apply(null, V.concat([1])), ch = el('div', { class: 'kz-hist' });
    YRS.forEach(function (yy, i) {
      ch.appendChild(el('div', { class: 'kz-hist__col' + (yy === y ? ' is-sel' : '') }, [
        el('div', { class: 'kz-hist__val', text: V[i] ? U.mln(V[i]) : '—' }),
        el('div', { class: 'kz-hist__bar-wrap' }, [el('div', { class: 'kz-hist__bar', style: 'height:' + Math.max(V[i] ? 2 : 0, V[i] / mx * 100) + '%' })]),
        el('div', { class: 'kz-hist__year', text: String(yy) }),
        el('div', { class: 'kz-hist__meta', text: K[i] ? tons(K[i]) + ' т' : '—' }),
        el('div', { class: 'kz-hist__meta', text: K[i] && V[i] ? perTon(V[i], K[i]) + ' $/т' : '' }),
        el('div', { class: 'kz-hist__meta ' + (i && V[i - 1] ? (V[i] >= V[i - 1] ? 'pos' : 'neg') : ''), text: i ? U.deltaText(V[i - 1], V[i]) : '' })
      ]));
    });
    b.appendChild(ch);
    b.appendChild(el('p', { class: 'small', text: 'Столбцы — стоимость, млн $; под ними — тонны, цена за тонну и изменение к прошлому году.' }));
    return b;
  }

  function world(code, D) {
    var b = el('div', { class: 'kz-block' });
    var list = D.filter(function (r) { return r[1] > 0 || r[2] > 0; }).sort(function (a, b) { return b[2] - a[2] || b[1] - a[1]; });
    var tot25 = list.reduce(function (s, r) { return s + r[2]; }, 0);
    var head = el('div', { class: 'kzp-subhead' }, [el('div', { class: 'kz-sub', text: 'Куда экспортирует Казахстан — все страны мира, 2024–2025' })]);
    if (list.length) {
      var btn = el('button', { type: 'button', class: 'btn btn--outline btn--sm', text: 'Скачать CSV (все страны)', 'data-hint': 'Все страны-покупатели этого товара: стоимость и вес за 2024 и 2025 годы' });
      btn.addEventListener('click', function () {
        U.downloadCsv('kz_export_' + code + '_countries.csv', ['Место 2025', 'Страна', '2024, $', '2025, $', '2024, кг', '2025, кг', 'Изменение, $', 'Доля 2025, %', 'Цена 2025, $/т'],
          list.map(function (r, i) { return [i + 1, r[0], r[1], r[2], r[3] || '', r[4] || '', r[2] - r[1], tot25 ? U.nf2.format(r[2] / tot25 * 100) : '', r[2] && r[4] ? Math.round(r[2] / (r[4] / 1000)) : '']; }));
      });
      head.appendChild(btn);
    }
    b.appendChild(head);
    if (!list.length) { b.appendChild(el('p', { class: 'small', text: 'В 2024–2025 годах экспорта не было.' })); return b; }
    var t = el('table', { class: 'table' });
    t.appendChild(el('thead', null, [el('tr', null, [th('№', 'num'), th('Страна'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Доля 2025', 'num'),
      th('Изменение, млн $', 'num'), th('Рост', 'num'), th('2025, тонн', 'num'), th('Цена 2025, $/т', 'num')])]));
    var tb = el('tbody');
    list.slice(0, 15).forEach(function (r, i) {
      var dv = r[2] - r[1], tr = el('tr');
      [td(String(i + 1), 'num'), td(r[0], 'name'), td(r[1] ? U.mln(r[1]) : '—', 'num'), td(r[2] ? U.mln(r[2]) : '—', 'num'), td(tot25 ? U.pct(r[2] / tot25) : '—', 'num'),
        td(el('span', { class: dv >= 0 ? 'pos' : 'neg', text: (dv >= 0 ? '+' : '−') + U.mln(Math.abs(dv)) }), 'num'), td(U.deltaEl(r[1], r[2]), 'num'),
        td(r[4] ? tons(r[4]) : '—', 'num'), td(perTon(r[2], r[4]), 'num')].forEach(function (c) { tr.appendChild(c); });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    b.appendChild(el('div', { class: 'table-wrap' }, [t]));
    b.appendChild(el('p', { class: 'small', text: 'Показаны ' + Math.min(15, list.length) + ' крупнейших из ' + list.length + '; полный список — в CSV.' }));
    return b;
  }

  function rank(code) {
    var R = KZS.r && KZS.r[code], b = el('div', { class: 'kz-block' });
    if (!R || R.length < 2) return b;
    b.appendChild(el('div', { class: 'kz-sub', text: 'Как менялся рейтинг стран-покупателей, 2020–2025' }));
    b.appendChild(el('p', { class: 'small', style: 'margin:-4px 0 10px', text: 'Место страны среди покупателей этого товара по годам. Показаны крупнейшие покупатели 2025 года; пунктир — место ниже шкалы, разрыв — в этот год экспорта не было. Наведите на точку, чтобы увидеть сумму.' }));
    b.appendChild(U.rankChart(R, YRS, { top: 5 }));
    return b;
  }

  function drivers(D, C) {
    var b = el('div', { class: 'kz-block' });
    var up = D.filter(function (r) { return r[2] > r[1]; }).sort(function (a, c) { return (c[2] - c[1]) - (a[2] - a[1]); }).slice(0, 7);
    var dn = D.filter(function (r) { return r[2] < r[1]; }).sort(function (a, c) { return (a[2] - a[1]) - (c[2] - c[1]); }).slice(0, 7);
    if (!up.length && !dn.length) return b;
    b.appendChild(el('div', { class: 'kz-sub', text: 'Причины роста и снижения экспорта, 2025 к 2024' }));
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
    b.appendChild(el('div', { class: 'drv' }, [col('Снижение', C[1], dn, 'neg'), col('Рост', C[0], up, 'pos')]));
    b.appendChild(el('p', { class: 'small', text: 'Вклад стран-покупателей в изменение экспорта: до семи крупнейших с каждой стороны. Итоги «Снижение» и «Рост» — по всем странам.' }));
    return b;
  }

  // ссылка kz_export.html?hs=XXXXXX — открыть товар сразу
  var hsq = (location.search.match(/[?&]hs=(\d{6})/) || [])[1];
  if (hsq) open(hsq, true);
})();

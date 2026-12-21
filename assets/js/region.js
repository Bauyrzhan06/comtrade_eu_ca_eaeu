/* ============================================================
   region.js — сводка региона на странице «Импорт ЕС, ЕАЭС и ЦА»:
   поставщики и отрасли региона, подотрасли, прогноз на 2026–2028.
   Данные: data/region.js (window.REGD), собирает forecast/3_build.py
     K = [[отрасль, подотрасль, сырьевой индекс | -1, эластичность]], bg — эластичность по ВВП в долларах
     C[код] = { v: [[k, $тыс. 2020…2025]], g: [[рост ВВП, цены и курс] × 2026–2028], s: [[партнёр, $тыс. 2023…2025]] }
   ============================================================ */
(function () {
  'use strict';
  var U = window.Util, el = U.el;
  var GEN = { eu: 'Европейского союза', ca: 'Центральной Азии', eaeu: 'ЕАЭС' };
  var SCEN = [['base', 'Базовый', [0, 0, 0]], ['high', 'Высокий спрос', [1, 10, -5]], ['low', 'Слабый спрос', [-1.5, -15, 5]]];
  var adj = [0, 0, 0], open = {}, fopen = {};   // поправки к факторам; раскрытые отрасли
  function td(c, k) { return el('td', k ? { class: k } : null, [c]); }
  function th(t, k) { return el('th', k ? { class: k } : null, [t]); }
  function cap(n) { return n.charAt(0) + n.slice(1).toLowerCase(); }
  function ind(i) { return cap(COMMON.IND[i]); }
  function sub(s) { var n = COMMON.SUB[s]; return n === n.toUpperCase() ? cap(n) : n; }
  function mln(v) { return v ? U.mln(v * 1e3) : '—'; }
  function sum(a, f) { return a.reduce(function (x, y) { return x + f(y); }, 0); }
  function sg(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + (d ? U.nf1 : U.nf0).format(Math.abs(v)); }
  function card(title, subt, body, flush, tools) {
    return el('section', { class: 'card' }, [
      el('div', { class: 'card__head' }, [el('div', null, [el('div', { class: 'card__title', text: title }), el('div', { class: 'card__sub', text: subt })]), tools || null]),
      el('div', { class: 'card__body' + (flush ? ' card__body--flush' : '') }, [body])]);
  }

  /* сумма стран региона: k → [2020…2025] */
  function total(codes) {
    var R = REGD, m = {};
    codes.forEach(function (c) {
      R.C[c].v.forEach(function (r) { var a = m[r[0]] = m[r[0]] || [0, 0, 0, 0, 0, 0]; for (var j = 0; j < 6; j++) a[j] += r[j + 1]; });
    });
    return m;
  }
  /* отрасль → { i, v: [...], subs: [{ s, v }] }, по убыванию столбца col */
  function tree(m, n, col) {
    var g = {};
    Object.keys(m).forEach(function (k) {
      var K = REGD.K[k], a = g[K[0]] = g[K[0]] || { i: K[0], v: new Array(n).fill(0), subs: [] };
      a.subs.push({ s: K[1], v: m[k] });
      for (var j = 0; j < n; j++) a.v[j] += m[k][j];
    });
    var by = function (a, b) { return b.v[col] - a.v[col]; };
    return Object.keys(g).map(function (i) { g[i].subs.sort(by); return g[i]; }).sort(by);
  }

  /* ---------- Прогноз ----------
     ln(импорт t) = ln(импорт 2025) + bg·(рост ВВП + цены и курс) + b·(изменение сырьевого индекса)
     x = [рост ВВП, п.п. в год; сырьё, %; доллар, %]. Вклад факторов — логарифмическое разложение, сумма вкладов = изменение */
  function forecast(codes, x) {
    var R = REGD, m = {}, fx = [0, 1, 2].map(function () { return [0, 0, 0]; });
    codes.forEach(function (c) {
      var C = R.C[c], real = 0, usd = 0;
      var G = C.g.map(function (g) { real += g[0] + x[0] / 100; usd += g[1]; return [R.bg * real, R.bg * (usd - Math.log(1 + x[2] / 100))]; });
      C.v.forEach(function (r) {
        var b = r[6]; if (!b) return;
        var K = R.K[r[0]], a = m[r[0]] = m[r[0]] || [0, 0, 0, 0]; a[0] += b;
        for (var h = 0; h < 3; h++) {
          var p = K[2] < 0 ? 0 : K[3] * (Math.log(R.CP[K[2]][h + 1] / R.CP[K[2]][0]) + Math.log(1 + x[1] / 100));
          var e = G[h][0] + G[h][1] + p, f = b * Math.exp(e), L = Math.abs(e) < 1e-9 ? b : (f - b) / e;
          a[h + 1] += f; fx[h][0] += L * G[h][0]; fx[h][1] += L * G[h][1]; fx[h][2] += L * p;
        }
      });
    });
    return { m: m, fx: fx };
  }

  /* таблица отрасль → подотрасли с раскрытием */
  function treeTable(T, st, heads, cells) {
    var t = el('table', { class: 'table reg-tree' }), b = el('tbody');
    t.appendChild(el('thead', null, [el('tr', null, heads)]));
    T.forEach(function (g) {
      var subs = [], tr = el('tr', { class: 'reg-ind' });
      var btn = el('button', { type: 'button', class: 'reg-tree__btn', 'aria-expanded': String(!!st[g.i]), 'data-hint': 'Показать или скрыть подотрасли' }, [el('i', { class: 'reg-tree__car' }), ind(g.i)]);
      tr.addEventListener('click', function () {
        st[g.i] = !st[g.i]; btn.setAttribute('aria-expanded', String(st[g.i]));
        subs.forEach(function (r) { r.hidden = !st[g.i]; });
      });
      tr.appendChild(td(btn, 'name')); cells(g).forEach(function (c) { tr.appendChild(c); }); b.appendChild(tr);
      g.subs.forEach(function (s) {
        var r = el('tr', { class: 'reg-sub' }, [td(sub(s.s), 'name')].concat(cells(s, true)));
        r.hidden = !st[g.i]; subs.push(r); b.appendChild(r);
      });
    });
    t.appendChild(b); return t;
  }
  function allBtn(T, st, redraw) {
    var b = el('button', { type: 'button', class: 'btn btn--outline btn--sm', 'data-hint': 'Показать подотрасли сразу у всех отраслей или скрыть их' });
    function all() { return T.every(function (g) { return st[g.i]; }); }
    function lab() { b.textContent = all() ? 'Свернуть все' : 'Раскрыть все'; }
    b.addEventListener('click', function () { var v = !all(); T.forEach(function (g) { st[g.i] = v; }); redraw(); lab(); });
    lab(); return b;
  }
  function csvBtn(fn) { return el('button', { type: 'button', class: 'btn btn--outline btn--sm', text: 'Скачать CSV', 'data-hint': 'Скачать таблицу со всеми подотраслями', onclick: fn }); }

  /* ---------- Экран региона. o = { reg, codes, names, year, bar, table } ---------- */
  function draw(view, o) {
    var R = REGD, yc = o.year - 2020, M = total(o.codes), T = tree(M, 6, yc);
    var tot = [0, 1, 2, 3, 4, 5].map(function (j) { return sum(T, function (g) { return g.v[j]; }); });
    /* поставщики региона */
    var sm = {}, sy = o.year - 2023;
    o.codes.forEach(function (c) { R.C[c].s.forEach(function (r) { var a = sm[r[0]] = sm[r[0]] || [0, 0, 0]; a[0] += r[1]; a[1] += r[2]; a[2] += r[3]; }); });
    var S = Object.keys(sm).map(function (k) { return { n: R.P[k], v: sm[k] }; }).filter(function (s) { return s.v[sy] > 0; }).sort(function (a, b) { return b.v[sy] - a.v[sy]; });
    var home = o.names.concat(o.reg === 'eu' ? [] : ['Казахстан']);
    var inner = sum(S.filter(function (s) { return home.indexOf(s.n) >= 0; }), function (s) { return s.v[sy]; });
    var frag = document.createDocumentFragment(), t = tot[yc], pv = tot[yc - 1];
    frag.appendChild(el('h2', { class: 'view-title', text: 'Импорт ' + GEN[o.reg] }));
    frag.appendChild(el('p', { class: 'lead', text: 'В ' + o.year + ' году — ' + U.money(t * 1e3) +
      (o.year > 2023 && pv > 0 ? ', на ' + U.nf1.format(Math.abs(t / pv - 1) * 100) + '% ' + (t >= pv ? 'больше' : 'меньше') + ', чем в ' + (o.year - 1) : '') +
      '. Поставщиков: ' + S.length + (S[0] ? '; крупнейший — ' + S[0].n + ' (' + U.pct(S[0].v[sy] / t) + ')' : '') +
      '. Торговля внутри региона' + (o.reg === 'eu' ? '' : ' (вместе с Казахстаном)') + ' — ' + U.pct(inner / t) + ' импорта.' }));
    var jump = [['regInd', 'Подотрасли'], ['regFc', 'Прогноз до 2028']].map(function (j) {
      return el('button', { type: 'button', class: 'btn btn--outline btn--sm', text: j[1] + ' ↓', 'data-hint': 'Перейти к этой части страницы',
        onclick: function () { document.getElementById(j[0]).scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
    });
    frag.appendChild(el('div', { class: 'toolbar' }, o.bar.concat(jump)));

    var mx = S[0] ? S[0].v[sy] : 1, st = el('table', { class: 'table' });
    st.appendChild(el('thead', null, [el('tr', null, [th('Страна'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Доля', 'num')])]));
    st.appendChild(el('tbody', null, S.slice(0, 10).map(function (s) {
      return el('tr', { class: s.n === 'Казахстан' ? 'is-kz' : null }, [td(s.n, 'name'),
        td(el('i', { class: 'mini', style: 'width:' + Math.max(1, s.v[sy] / mx * 100) + '%' }), 'bar-cell'),
        td(mln(s.v[0]), 'num'), td(mln(s.v[1]), 'num'), td(mln(s.v[2]), 'num'), td(U.deltaEl(s.v[1], s.v[2]), 'num'), td(U.pct(s.v[sy] / t), 'num')]);
    })));
    frag.appendChild(el('div', { class: 'grid-2 grid-market' }, [
      card('Откуда везут', 'Десять крупнейших поставщиков региона в ' + o.year + ' (сумма по всем его странам).', st, true),
      card('Что везут', 'Структура импорта региона по промышленности, ' + o.year + '. Классификация СВОД.', Charts.indBox())]));
    frag.appendChild(card('Страны региона', 'Нажмите на страну, чтобы открыть её поставщиков, структуру и товары HS6.', o.table, true));

    /* отрасли и подотрасли */
    var iw = el('div');
    function drawInd() {
      iw.replaceChildren(treeTable(T, open, [th('Отрасль / подотрасль'), th('', 'bar-cell'), th('2023, млн $', 'num'), th('2024, млн $', 'num'), th('2025, млн $', 'num'), th('Δ 2025 к 2024', 'num'), th('Δ 2025 к 2023', 'num'), th('Доля ' + o.year, 'num')],
        function (x, isSub) {
          return [td(el('i', { class: 'mini' + (isSub ? ' reg-mini' : ''), style: 'width:' + Math.max(1, x.v[yc] / T[0].v[yc] * 100) + '%' }), 'bar-cell'),
            td(mln(x.v[3]), 'num'), td(mln(x.v[4]), 'num'), td(mln(x.v[5]), 'num'), td(U.deltaEl(x.v[4], x.v[5]), 'num'), td(U.deltaEl(x.v[3], x.v[5]), 'num'), td(U.pct(x.v[yc] / t), 'num')];
        }));
    }
    drawInd();
    var ic = card('Отрасли и подотрасли, ' + o.year, 'Нажмите на отрасль, чтобы раскрыть её подотрасли. Доля — от всего импорта региона.', iw, true,
      el('div', { class: 'reg-tools' }, [allBtn(T, open, drawInd), csvBtn(function () {
        var rows = [];
        T.forEach(function (g) { g.subs.forEach(function (s) { rows.push([ind(g.i), sub(s.s)].concat(s.v.map(function (v) { return v * 1000; }))); }); });
        U.downloadCsv('import_' + o.reg + '_podotrasli.csv', ['Отрасль', 'Подотрасль', '2020, $', '2021, $', '2022, $', '2023, $', '2024, $', '2025, $'], rows);
      })]));
    ic.id = 'regInd'; frag.appendChild(ic);

    /* прогноз */
    var fb = el('div', { class: 'reg-fc' });
    var fc = card('Прогноз импорта на 2026–2028', 'Расчёт по модели: рост ВВП, цены и курс доллара (МВФ) и сырьевые цены (Всемирный банк). Это оценка, а не факт.', fb);
    fc.id = 'regFc'; frag.appendChild(fc);
    view.replaceChildren(frag);
    Charts.indDraw(T.map(function (g) { return [g.i, g.v[yc] * 1e3]; }), t * 1e3);
    drawForecast(fb, o, tot);
  }

  function drawForecast(box, o, tot) {
    var R = REGD, SG = R.E[o.reg], Z = 1.28, FT;
    var seg = el('div', { class: 'year-seg', role: 'group', 'aria-label': 'Сценарий' }), sl = el('div', { class: 'reg-sl' }), kpi = el('div', { class: 'reg-kpi' });
    var fxw = el('div'), tw = el('div'), tools = el('div', { class: 'reg-tools' });
    var CTL = [['Рост ВВП', 'п.п. в год к прогнозу МВФ', -3, 3, 0.5, 'Насколько экономики региона растут быстрее или медленнее, чем ждёт МВФ'],
      ['Сырьевые цены', '% к прогнозу Всемирного банка', -40, 40, 5, 'Нефть, газ, металлы, продовольствие и другое сырьё — все сразу'],
      ['Курс доллара', '% к прогнозу; плюс — доллар дороже', -15, 15, 1, 'Дорогой доллар уменьшает импорт, выраженный в долларах']];
    var inp = CTL.map(function (c, i) {
      var out = el('b'), r = el('input', { type: 'range', min: c[2], max: c[3], step: c[4], 'aria-label': c[0], 'data-hint': c[5] });
      r.addEventListener('input', function () { adj[i] = +r.value; upd(); });
      sl.appendChild(el('label', null, [el('span', null, [c[0] + ' ', out]), r, el('small', { text: c[1] })]));
      return [r, out];
    });
    SCEN.forEach(function (s) {
      seg.appendChild(el('button', { type: 'button', text: s[1], 'data-hint': 'ВВП ' + sg(s[2][0], 1) + ' п.п., сырьё ' + sg(s[2][1]) + '%, доллар ' + sg(s[2][2]) + '% к базовым прогнозам',
        onclick: function () { adj = s[2].slice(); upd(); } }));
    });
    function drawT() {
      var s = Z * SG[1][2];
      tw.replaceChildren(treeTable(FT, fopen, [th('Отрасль / подотрасль'), th('2025, млн $', 'num'), th('2026, прогноз', 'num'), th('2027, прогноз', 'num'), th('2028, прогноз', 'num'), th('Δ 2028 к 2025', 'num'), th('Диапазон 2028, млн $', 'num')],
        function (x, isSub) {
          return x.v.slice(0, 4).map(function (v) { return td(mln(v), 'num'); }).concat([td(U.deltaEl(x.v[0], x.v[3]), 'num'),
            td(isSub ? '' : mln(x.v[3] * Math.exp(-s)) + ' – ' + mln(x.v[3] * Math.exp(s)), 'num small')]);
        }));
    }
    function upd() {
      var F = forecast(o.codes, adj); FT = tree(F.m, 4, 0);
      var f = [0, 1, 2, 3].map(function (j) { return sum(FT, function (g) { return g.v[j]; }); });
      inp.forEach(function (p, i) { p[0].value = adj[i]; p[1].textContent = adj[i] ? sg(adj[i], i === 0) + (i ? '%' : ' п.п.') : 'базовый прогноз'; });
      [].forEach.call(seg.children, function (b, i) { b.setAttribute('aria-pressed', String(SCEN[i][2].join() === adj.join())); });
      kpi.replaceChildren.apply(kpi, [1, 2, 3].map(function (h) {
        var s = Z * SG[0][h - 1];
        return el('div', null, [el('span', { text: String(2025 + h) }), el('b', { text: U.money(f[h] * 1e3) }), el('span', null, [U.deltaEl(f[h - 1], f[h]), ' к ' + (2024 + h)]),
          el('small', { text: 'диапазон ' + U.money(f[h] * Math.exp(-s) * 1e3) + ' – ' + U.money(f[h] * Math.exp(s) * 1e3) })]);
      }));
      var body = ['Рост экономики (ВВП)', 'Внутренние цены и курс', 'Сырьевые цены'].map(function (n, i) {
        return el('tr', null, [td(n)].concat([0, 1, 2].map(function (h) { return td(sg(F.fx[h][i] / f[0] * 100, 1) + '%', 'num'); })));
      });
      body.push(el('tr', { class: 'is-total' }, [td('Всего')].concat([1, 2, 3].map(function (h) { return td(sg((f[h] / f[0] - 1) * 100, 1) + '%', 'num'); }))));
      fxw.replaceChildren(el('table', { class: 'table' }, [el('thead', null, [el('tr', null, [th('Что меняет импорт к 2025'), th('2026', 'num'), th('2027', 'num'), th('2028', 'num')])]), el('tbody', null, body)]));
      drawT();
      tools.replaceChildren(allBtn(FT, fopen, drawT), csvBtn(function () {
        var rows = [];
        FT.forEach(function (g) { g.subs.forEach(function (s) { rows.push([ind(g.i), sub(s.s)].concat(s.v.map(function (v) { return Math.round(v * 1000); }))); }); });
        U.downloadCsv('forecast_' + o.reg + '_2026-2028.csv', ['Отрасль', 'Подотрасль', '2025, $ (факт)', '2026, $ (прогноз)', '2027, $ (прогноз)', '2028, $ (прогноз)'], rows);
      }));
      Charts.fan('chartFc', R.Y.concat(R.F), tot.map(function (v) { return v / 1e6; }), f.slice(1).map(function (v) { return v / 1e6; }), SG[0].map(function (s) { return Z * s; }));
    }
    function bt(h) { return R.BT.filter(function (b) { return b[1] === h; }); }
    function av(h, k) { var a = bt(h); return U.nf1.format(sum(a, function (b) { return b[k]; }) / a.length); }
    var cv = el('div', { class: 'reg-chart' });
    cv.innerHTML = '<canvas id="chartFc" role="img" aria-label="Импорт региона: факт 2020–2025 и прогноз 2026–2028, млрд $"></canvas>';
    var brent = R.K.filter(function (k) { return R.CN[k[2]] === 'brent'; })[0][3];
    box.replaceChildren(
      el('div', { class: 'toolbar', style: 'margin-top:0' }, [el('span', { class: 'small', text: 'Сценарий' }), seg]), sl, kpi,
      el('div', { class: 'reg-two' }, [el('div', null, [el('div', { class: 'reg-h', text: 'Импорт региона, млрд $: факт и прогноз' }), cv]), fxw]),
      el('div', { class: 'reg-headrow' }, [el('div', { class: 'reg-h', text: 'Прогноз по отраслям и подотраслям' }), tools]), tw,
      el('details', { class: 'reg-how' }, [el('summary', { text: 'Как считается прогноз и насколько ему верить' }),
        el('p', { text: 'Модель оценена на импорте 34 стран по подотраслям за 2020–2025 годы. Импорт подотрасли меняется вслед за ВВП страны в долларах (на ' + U.nf2.format(R.bg) + '% на каждый 1% ВВП) и за ценой своего сырья: например, нефть и нефтепродукты — на ' + U.nf2.format(brent) +
          '% на каждый 1% цены Brent. Прогнозы ВВП и курса — МВФ, World Economic Outlook, октябрь 2026; сырья — Всемирный банк, Commodity Markets Outlook, октябрь 2026.' }),
        el('p', { text: 'Проверка на прошлых годах: средняя ошибка по отраслям регионов на год вперёд — ' + av(1, 2) + '% против ' + av(1, 3) + '%, если считать, что импорт не изменится (' +
          bt(1).map(function (b) { return b[0] + ': ' + U.nf1.format(b[2]) + '% и ' + U.nf1.format(b[3]) + '%'; }).join('; ') + '). На два года — ' + av(2, 2) + '% против ' + av(2, 3) + '%, на три — ' + av(3, 2) + '% против ' + av(3, 3) +
          '%: на такой срок модель не точнее простого правила, смотрите прежде всего на диапазон. В проверке использованы фактические ВВП и цены, поэтому реальная ошибка может быть больше.' }),
        el('p', { text: 'Диапазон — примерно 80%, по размеру прошлых ошибок; лет для проверки мало, поэтому он приблизительный.' +
          (o.reg === 'eaeu' ? ' По ЕАЭС прогноз наименее надёжен: импорт России и Беларуси оценён по данным партнёров, а в 2022–2025 годах на него сильно влияли санкции и реэкспорт.' : o.reg === 'ca' ? ' Импорт Таджикистана и Туркменистана оценён по данным партнёров.' : '') }),
        el('p', { text: 'Не учтены: новые пошлины и санкции, логистика, квоты, крупные разовые проекты и закупки, смена поставщиков. Данных об импорте за 2026 год в расчёте нет.' })]));
    upd();
  }
  window.RegionView = { draw: draw };
})();

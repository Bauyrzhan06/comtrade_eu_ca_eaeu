/* ============================================================
   kazakhstan.js — страница «Импорт Казахстана»
   Данные: data/kz_import.js (window.KZ_IMPORT, БНС РК 2020–2025, млн $),
   файл создаёт 8_build_kz_import.py. Массивы по годам: индекс 0 = 2020 … 5 = 2025.
   ============================================================ */
(function () {
  'use strict';

  var D = window.KZ_IMPORT;
  var esc = Util.esc;
  var YRS = D.years;

  var PALETTE_SUPPLIERS = ['#00803d', '#003318', '#cca25e', '#17a259', '#2563eb', '#7c3aed', '#0891b2', '#b4915a', '#d97706', '#6b7280', '#d5d2cd'];
  var PALETTE_INDUSTRY  = ['#00803d', '#003318', '#cca25e', '#2563eb', '#7c3aed', '#0891b2', '#65a30d', '#d97706', '#db2777', '#0f766e', '#b45309'];

  var RANK_CLASS = ['rank--1', 'rank--2', 'rank--3'];
  function rankBadge(i) { return '<span class="rank ' + (RANK_CLASS[i] || '') + '">' + (i + 1) + '</span>'; }
  var nf1 = new Intl.NumberFormat('ru', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var nf2 = new Intl.NumberFormat('ru', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function fmt(v) { return v > 0 ? nf1.format(v) : '—'; }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 1000) / 10 : 0; }
  function delta(cur, prev) {
    if (!(prev > 0)) return cur > 0 ? 'новый' : '';
    var d = (cur / prev - 1) * 100;
    return (d >= 0 ? '+' : '−') + nf1.format(Math.abs(d)) + '%';
  }
  function tons(t) { return t > 0 ? Util.nf0.format(t) : '—'; }
  function perTon(mln, t) { return mln > 0 && t > 0 ? Util.nf0.format(mln * 1e6 / t) : '—'; }

  function barCell(share, max, color) {
    var w = Math.max(1, Math.min(share / max * 100, 100));
    return '<div class="bar"><div class="bar__track"><div class="bar__fill" style="width:' + w + '%' +
      (color ? ';background:' + color : '') + '"></div></div>' +
      '<span class="bar__val"' + (color ? ' style="color:' + color + '"' : '') + '>' + Number(share).toLocaleString('ru') + '%</span></div>';
  }

  var k = YRS.length - 1;          // индекс выбранного года
  function Y() { return YRS[k]; }
  function setText(id, s) { var el = document.getElementById(id); if (el) el.textContent = s; }

  /* ---------- KPI ---------- */
  function renderKpis() {
    var t = D.tot[k], tp = k ? D.tot[k - 1] : 0;
    var top = D.sup.slice().sort(function (a, b) { return b[k + 1] - a[k + 1]; })[0];
    var dl = delta(t, tp);
    var kpis = [
      { label: 'Импорт ' + Y(), value: nf2.format(t / 1000) + ' млрд $', note: tp ? (dl.charAt(0) === '+' ? '▲ ' : '▼ ') + dl + ' к ' + YRS[k - 1] : 'первый год ряда', tone: tp ? (t >= tp ? 'pos' : 'neg') : '' },
      { label: 'Поставщиков', value: String(D.nSup[k]), note: 'стран-партнёров', tone: '' },
      { label: 'Крупнейший', value: top[0], note: nf1.format(pct(top[k + 1], t)) + '% доля рынка', tone: 'gold' },
      { label: 'Товарных позиций', value: Util.nf0.format(D.nHS[k]), note: 'кодов HS6', tone: '' }
    ];
    document.getElementById('kpis').innerHTML = kpis.map(function (x) {
      return '<div class="kpi"><div class="kpi__label">' + esc(x.label) + '</div>' +
        '<div class="kpi__value">' + esc(x.value) + '</div>' +
        '<div class="kpi__note ' + esc(x.tone) + '">' + esc(x.note) + '</div></div>';
    }).join('');
  }

  /* ---------- Диаграммы ---------- */
  function topSup() {
    return D.sup.slice().sort(function (a, b) { return b[k + 1] - a[k + 1]; }).slice(0, 10);
  }
  function inds() { return D.ind.slice().sort(function (a, b) { return b[k + 1] - a[k + 1]; }); }
  function renderCharts() {
    var t = D.tot[k], top = topSup(), used = 0;
    var items = top.map(function (s, i) { var p = pct(s[k + 1], t); used += p; return { name: s[0], value: p, color: PALETTE_SUPPLIERS[i] }; });
    items.push({ name: 'Остальные', value: Math.round((100 - used) * 10) / 10, color: PALETTE_SUPPLIERS[10] });
    Charts.doughnut('chartSuppliers', 'legendSuppliers', items, { cutout: '62%' });
    Charts.doughnut('chartIndustry', 'legendIndustry', inds().map(function (s, i) {
      return { name: s[0], value: pct(s[k + 1], t), color: PALETTE_INDUSTRY[i] };
    }), { cutout: '62%' });
    Charts.bar('chartYears', YRS.map(String), D.tot.map(function (v) { return Math.round(v / 10) / 100; }),
      YRS.map(function (y, i) { return i === k ? '#003318' : '#00803d'; }), ' млрд $', { labels: 2 });
  }

  /* ---------- Таблицы ---------- */
  function renderSuppliers() {
    var t = D.tot[k], rows = topSup(), mx = pct(rows[0][k + 1], t) || 1, p = k ? YRS[k - 1] : null;
    document.getElementById('supHead').innerHTML = '<th>#</th><th>Страна</th>' +
      YRS.map(function (y, i) { return '<th class="num' + (i === k ? ' is-cur' : '') + '">' + y + '</th>'; }).join('') +
      '<th class="num" data-hint="' + esc(p ? 'Изменение ' + Y() + ' года к ' + p + ' году' : 'Нет предыдущего года для сравнения') + '">Δ ' + (p ? String(Y()).slice(2) + '/' + String(p).slice(2) : '') + '</th>' +
      '<th data-hint="Доля страны в общем импорте Казахстана за ' + Y() + ' год">Доля ' + Y() + '</th>';
    document.getElementById('suppliersBody').innerHTML = rows.map(function (s, i) {
      var dl = k ? delta(s[k + 1], s[k]) : '';
      return '<tr><td>' + rankBadge(i) + '</td><td>' + esc(s[0]) + '</td>' +
        YRS.map(function (y, j) {
          return '<td class="num' + (j === k ? ' is-cur' : '') + '">' + (j === k ? '<strong>' + fmt(s[j + 1]) + '</strong>' : fmt(s[j + 1])) + '</td>';
        }).join('') +
        '<td class="num ' + Util.signClass(dl) + '">' + esc(dl) + '</td>' +
        '<td>' + barCell(pct(s[k + 1], t), mx) + '</td></tr>';
    }).join('');
  }

  function renderIndustry() {
    var t = D.tot[k], rows = inds(), max = pct(rows[0][k + 1], t);
    document.getElementById('industryBody').innerHTML = rows.map(function (r, i) {
      var color = PALETTE_INDUSTRY[i];
      return '<tr><td>' + rankBadge(i) + '</td><td>' + esc(r[0]) + '</td>' +
        '<td class="num"><strong>' + fmt(r[k + 1]) + '</strong></td>' +
        '<td>' + barCell(pct(r[k + 1], t), max, color) + '</td></tr>';
    }).join('');
  }

  /* ---------- Поставщики товара (по клику на строку топ-30) ---------- */
  var openCode = null;
  function toggleDetail(tr, item) {
    var old = document.getElementById('hsDetail');
    if (old) old.remove();
    document.querySelectorAll('#hsBody tr.is-sel').forEach(function (r) { r.classList.remove('is-sel'); });
    if (openCode === item[0]) { openCode = null; return; }
    openCode = item[0];
    tr.classList.add('is-sel');
    var row = document.createElement('tr');
    row.id = 'hsDetail';
    row.className = 'hs-detail';
    tr.after(row);

    var list = (D.det[item[0]] || [])[k] || [];
    var total = item[3 + k];
    if (!list.length || !(total > 0)) { row.innerHTML = '<td colspan="8"><p class="small">Нет данных о поставщиках за ' + Y() + ' год.</p></td>'; return; }
    var topT = 0;
    list.forEach(function (r) { topT += r[2]; });

    var items = list.slice(0, 8).map(function (r, i) {
      return { name: r[0], value: pct(r[1], total), color: PALETTE_SUPPLIERS[i] };
    });
    var used = items.reduce(function (a, b) { return a + b.value; }, 0);
    if (used < 99.9) items.push({ name: 'Прочие', value: Math.round((100 - used) * 10) / 10, color: '#d5d2cd' });

    var mx = pct(list[0][1], total) || 1;
    var table = '<table class="table"><thead><tr><th>Страна</th><th class="num">' + Y() + ', млн $</th><th class="num" data-hint="Физический объём в тоннах">Тонн</th><th class="num" data-hint="Средняя цена за тонну: стоимость ввоза ÷ объём в тоннах">$ за тонну</th><th data-hint="Доля страны в импорте этого товара">Доля</th></tr></thead><tbody>' +
      list.map(function (r) {
        return '<tr><td>' + esc(r[0]) + '</td><td class="num"><strong>' + fmt(r[1]) + '</strong></td>' +
          '<td class="num">' + tons(r[2]) + '</td><td class="num">' + perTon(r[1], r[2]) + '</td>' +
          '<td>' + barCell(pct(r[1], total), mx) + '</td></tr>';
      }).join('') + '</tbody></table>';

    row.innerHTML = '<td colspan="8">' +
      '<div class="hs-detail__head"><b>Кто поставляет HS ' + esc(item[0]) + ' в Казахстан, ' + Y() + '</b>' +
        '<span class="small">Всего: ' + fmt(total) + ' млн $' + (topT > 0 ? ' · топ-10 поставщиков: ' + tons(topT) + ' т' : '') + '</span></div>' +
      '<div class="hs-detail__grid">' +
        '<div class="chart-split"><div class="chart-wrap"><canvas id="chartHs"></canvas></div><ul class="legend" id="legendHs"></ul></div>' +
        '<div class="card__body--flush">' + table + '</div>' +
      '</div>' +
      '<div class="hs-detail__dyn">' +
        '<div class="hs-detail__card"><div class="card__title">Импорт товара по годам</div>' +
          '<div class="card__sub">HS ' + esc(item[0]) + ', млн $ · БНС РК, ' + YRS[0] + '–' + YRS[YRS.length - 1] + ' · выбранный год выделен тёмным</div>' +
          '<div class="chart-wrap chart-wrap--bar"><canvas id="chartHsYears"></canvas></div></div>' +
        '<div class="hs-detail__card" id="hsRank"><div class="card__title">Как менялся рейтинг поставщиков</div>' +
          '<div class="card__sub">Место страны по объёму поставок этого товара в Казахстан, ' + YRS[0] + '–' + YRS[YRS.length - 1] + '. Показаны ведущие поставщики ' + YRS[YRS.length - 1] + ' года; пунктир — место ниже шкалы. Наведите на линию, чтобы выделить страну.</div></div>' +
      '</div></td>';
    Charts.doughnut('chartHs', 'legendHs', items, { cutout: '62%' });
    Charts.bar('chartHsYears', YRS.map(String), YRS.map(function (y, i) { return Math.round(item[3 + i] * 10) / 10; }),
      YRS.map(function (y, i) { return i === k ? '#003318' : '#00803d'; }), ' млн $', { labels: 1 });
    var rs = D.rk && D.rk[item[0]];
    if (rs && rs.length) document.getElementById('hsRank').appendChild(Util.rankChart(rs, YRS, { top: 5 }));
    else document.getElementById('hsRank').remove();
  }

  function topHS() {
    return D.hs.filter(function (h) { return h[3 + k] > 0; })
      .sort(function (a, b) { return b[3 + k] - a[3 + k]; }).slice(0, 30);
  }

  function renderHS(filter) {
    var f = (filter || '').toLowerCase(), t = D.tot[k];
    var all = topHS();
    var rows = all.filter(function (h) {
      return !f || h[0].indexOf(f) >= 0 || h[1].toLowerCase().indexOf(f) >= 0 || h[2].toLowerCase().indexOf(f) >= 0;
    });
    var mx = all.length ? pct(all[0][3 + k], t) : 1;
    openCode = null;
    var body = document.getElementById('hsBody');
    body.innerHTML = rows.length ? rows.map(function (h, i) {
      var cur = h[3 + k], prev = k ? h[2 + k] : 0, dl = k ? delta(cur, prev) : '';
      return '<tr class="is-click" tabindex="0" data-code="' + esc(h[0]) + '" data-hint="Нажмите, чтобы увидеть, какие страны поставляют этот товар в Казахстан"><td class="small">' + (i + 1) + '</td>' +
        '<td><span class="code">' + esc(h[0]) + '</span></td>' +
        '<td class="cell-name">' + esc(h[1]) + '</td>' +
        '<td class="cell-sub">' + esc(h[2]) + '</td>' +
        '<td class="num">' + (k ? fmt(prev) : '—') + '</td><td class="num"><strong>' + fmt(cur) + '</strong></td>' +
        '<td class="num ' + Util.signClass(dl) + '">' + esc(dl) + '</td>' +
        '<td>' + barCell(pct(cur, t), mx) + '</td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty">Ничего не найдено. Попробуйте другой код или слово.</td></tr>';
    body.querySelectorAll('tr[data-code]').forEach(function (tr) {
      var item = D.hs.filter(function (h) { return h[0] === tr.getAttribute('data-code'); })[0];
      tr.addEventListener('click', function () { toggleDetail(tr, item); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') toggleDetail(tr, item); });
    });
  }

  /* ---------- «Кто и что поставляет»: доля товарных групп в импорте из восьми крупнейших стран (как «Кто и что покупает» на странице экспорта) ---------- */
  function renderMatrix() {
    var box = document.getElementById('mxBody'); if (!box || !D.mx) return;
    var y = String(Y()), rows = D.mx[y] || [], G = D.groups, other = G.length - 1;
    setText('mxTitle', 'Кто и что поставляет · ' + y);
    var sums = G.map(function (g, i) { return rows.reduce(function (s, r) { return s + r[2][i]; }, 0); });
    var order = G.map(function (g, i) { return i; }).filter(function (i) { return i !== other && sums[i] > 0; })
      .sort(function (a, b) { return sums[b] - sums[a]; });
    var keep = order.slice(0, 10), rest = order.slice(10).concat([other]);
    function cell(v, tot) {
      if (!v) return '<td class="num heat">—</td>';
      var pp = v / tot * 100, a = Math.pow(Math.min(1, pp / 100), 0.55) * 0.9;
      return '<td class="num heat' + (a > 0.5 ? ' is-dark' : '') + '" style="background:rgba(0,128,61,' + a.toFixed(3) + ')" data-hint="Импорт группы из этой страны: ' + Util.money(v) + '">' +
        (pp < 0.1 ? '&lt;0,1' : Util.nf1.format(pp)) + '</td>';
    }
    var h = '<table class="table heat-table"><thead><tr><th>Товарная группа</th>' + rows.map(function (r) {
      return '<th class="num">' + esc(r[0]) + '<span class="heat-tot">' + Util.money(r[1]) + '</span></th>'; }).join('') + '</tr></thead><tbody>';
    keep.forEach(function (i) { h += '<tr><td class="name">' + esc(G[i]) + '</td>' + rows.map(function (r) { return cell(r[2][i], r[1]); }).join('') + '</tr>'; });
    h += '<tr class="heat-other"><td class="name">Прочая продукция</td>' + rows.map(function (r) {
      return cell(rest.reduce(function (s, i) { return s + r[2][i]; }, 0), r[1]); }).join('') + '</tr></tbody></table>';
    box.innerHTML = '<div class="heat-wrap">' + h + '</div>' +
      '<p class="small heat-note">Группы составлены по кодам ТН ВЭД: нефть и нефтепродукты — 2707, 2709–2713; уран — 2612, 2844; газ, уголь и топливо — остальная группа 27; руды — 26; драгметаллы — 71; металлы — 72–83; агропродукция — 01–24; химия — 28–40; машины — 84, 85, 90–92; транспорт — 86–89; минеральные материалы — 25, 68–70. Наведите на ячейку, чтобы увидеть сумму.</p>';
  }

  /* ---------- Подписи с годами ---------- */
  function renderLabels() {
    var y = Y(), p = k ? YRS[k - 1] : null;
    setText('dashTitle', 'Дашборд импорта · ' + y);
    setText('supChartSub', 'Доля в общем импорте ' + y + ' года');
    setText('indChartSub', 'Классификация СВОД, импорт ' + y);
    setText('supSub', 'Топ-10 крупнейших экспортёров в Казахстан в ' + y + ' году · поставки за ' + YRS[0] + '–' + YRS[YRS.length - 1] + ', млн $');
    setText('indSub', 'Распределение по отраслям промышленности (СВОД), ' + y);
    setText('indCur', y + ', млн $');
    setText('hsPrev', (p || '—') + ', млн $'); setText('hsCur', y + ', млн $');
    function hint(id, t) { var el = document.getElementById(id); if (el) el.setAttribute('data-hint', t); }
    var dh = p ? 'Изменение ' + y + ' года к ' + p + ' году' : 'Нет предыдущего года для сравнения (ряд начинается с ' + y + ')';
    hint('hsDelta', dh);
    hint('indShare', 'Доля в общем объёме импорта за ' + y + ' год'); hint('hsShare', 'Доля в общем объёме импорта за ' + y + ' год');
    setText('hsSub', 'Крупнейшие товарные позиции импорта Казахстана в ' + y + ' году · показано 30 из ' + Util.nf0.format(D.nHS[k]));
  }

  function renderAll() {
    renderLabels();
    renderKpis();
    renderCharts();
    renderSuppliers();
    renderIndustry();
    renderHS(document.getElementById('hsFilter').value);
    renderMatrix();
  }

  /* ---------- Запуск ---------- */
  function syncUrl() {
    if (!history.replaceState) return;
    var p = new URLSearchParams();
    if (k !== YRS.length - 1) p.set('year', String(Y()));
    var qv = (document.getElementById('hsFilter').value || '').trim();
    if (qv) p.set('q', qv);
    var qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  }
  var ys = document.getElementById('yearSelect');
  ys.innerHTML = YRS.slice().reverse().map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
  var initParams = new URLSearchParams(location.search);
  var qYear = +(initParams.get('year') || 0);
  if (YRS.indexOf(qYear) >= 0) k = YRS.indexOf(qYear);
  var qFilter = initParams.get('q') || '';
  if (qFilter) document.getElementById('hsFilter').value = qFilter;
  ys.value = String(Y());
  ys.addEventListener('change', function () { k = YRS.indexOf(+ys.value); syncUrl(); renderAll(); });
  var filterTmr;
  document.getElementById('hsFilter').addEventListener('input', function (e) {
    renderHS(e.target.value);
    clearTimeout(filterTmr);
    filterTmr = setTimeout(syncUrl, 300);
  });
  /* ---------- CSV: полные списки (все поставщики, все позиции HS6) из data/kz_import_all.js ---------- */
  var DATA_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
  var allP = null;
  function loadAll() {
    if (allP) return allP;
    allP = new Promise(function (resolve, reject) {
      if (window.KZ_IMPORT_ALL) return resolve(window.KZ_IMPORT_ALL);
      var s = document.createElement('script');
      s.src = 'data/kz_import_all.js' + (DATA_V ? '?v=' + DATA_V : '');
      s.onload = function () { resolve(window.KZ_IMPORT_ALL); };
      s.onerror = function () { allP = null; reject(new Error('Не удалось загрузить данные для CSV')); };
      document.head.appendChild(s);
    });
    return allP;
  }
  // rows: [[...текстовые поля], [v×6 тыс. $]] -> CSV, отсортировано по выбранному году
  function csvAll(fileName, textHead, rows) {
    var t = D.tot[k] * 1000, p = k ? YRS[k - 1] : null, place = 0;
    var num = function (v) { return v > 0 ? String(v >= 0.1 ? Math.round(v * 10) / 10 : v).replace('.', ',') : ''; };
    rows.sort(function (a, b) {
      for (var j = k; j >= 0; j--) { if (b[1][j] !== a[1][j]) return b[1][j] - a[1][j]; }
      for (j = k + 1; j < YRS.length; j++) { if (b[1][j] !== a[1][j]) return b[1][j] - a[1][j]; }
      return 0;
    });
    Util.downloadCsv(fileName,
      ['Место ' + Y()].concat(textHead, YRS.map(function (y) { return y + ', тыс. $'; }),
        [p ? 'Изменение ' + Y() + ' к ' + p : 'Изменение', 'Доля в импорте ' + Y() + ', %']),
      rows.map(function (r) {
        var v = r[1], cur = v[k];
        return [cur > 0 ? ++place : ''].concat(r[0], v.map(num),
          [k ? delta(cur, v[k - 1]) : '', cur > 0 ? String(Math.round(cur / t * 10000) / 100).replace('.', ',') : '']);
      }));
  }
  function csvButton(btn, run) {
    btn.addEventListener('click', function () {
      var label = btn.textContent;
      btn.disabled = true; btn.textContent = 'Загрузка…';
      loadAll().then(run).catch(function (e) { alert(e.message); })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  }
  csvButton(document.getElementById('supCsv'), function (A) {
    csvAll('kz_import_suppliers_' + Y() + '.csv', ['Страна'],
      A.sup.map(function (r) { return [[r[0]], r.slice(1)]; }));
  });
  csvButton(document.getElementById('hsCsv'), function (A) {
    var f = document.getElementById('hsFilter').value.toLowerCase();
    csvAll('kz_import_hs6_' + Y() + '.csv', ['Код HS6', 'Товар', 'Подотрасль'],
      A.hs.filter(function (h) {
        return !f || h[0].indexOf(f) >= 0 || A.N[h[1]].toLowerCase().indexOf(f) >= 0 || h[2].toLowerCase().indexOf(f) >= 0;
      }).map(function (h) { return [[h[0], A.N[h[1]], h[2]], h.slice(3)]; }));
  });
  renderAll();
})();

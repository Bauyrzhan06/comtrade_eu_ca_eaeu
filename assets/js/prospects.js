/* ============================================================
   prospects.js — «ТОП-30 и выборка перспективных товаров»
   Вкладки:
     1. top30     — ТОП-30 по каждой отрасли (РФ, Узбекистан, Экспорт КЗ, ЕС-27)
     2. ru        — Рынок России (отдельный разбор, выборка, протекционизм птицы, резерв)
     3. uz        — Рынок Узбекистана (отдельный разбор, выборка, автопром и мукомолье, резерв)
     4. china_sub — Замещение поставок Китая в РФ, Узбекистан и страны ЦА
     5. china_eu  — Привлечение китайских производителей в РК → экспорт в ЕС-27
     6. fish      — Спецблок: Рыбное филе (ТН ВЭД 0304)
     7. method    — Санкционные списки (Alta.ru, TARIC, eCFR 746, OFAC, Adata) и бенчмарк Всемирного банка
   ============================================================ */
(function () {
  'use strict';

  var U = window.Util, el = U.el;
  var P = window.PROSPECTS;
  var C = window.COMMON;
  var SDB = window.SANCTIONS_DB || { codes: {}, sources: [], protectionism: {} };
  var H = {}, H4 = C.H4 || {}, IND = C.IND || [], SUB = C.SUB || [];
  (C.H || []).forEach(function (h) { H[h[0]] = h; });

  var LVL_LABEL = { R: 'Сырьё', L: 'Низкий передел', M: 'Средний передел', H: 'Высокий передел', O: 'Прочие' };
  var CAT_NAME = { A: 'А (рост)', B: 'Б (новый рынок)', V: 'В (новый товар)', D: 'D (новое пр-во)' };

  var TABS = [
    ['top30',     'ТОП-30 по отраслям', '11 отраслей'],
    ['ru',        'Рынок России', 'РФ'],
    ['uz',        'Рынок Узбекистана', 'УЗ'],
    ['china_sub', 'Замещение Китая (РФ и ЦА)', 'КНР → КЗ'],
    ['china_eu',  'Локализация КНР → ЕС', 'FDI → ЕС'],
    ['fish',      'Рыбное филе (0304)', 'Приоритет'],
    ['method',    'Санкции и Всемирный банк', 'Методика']
  ];

  var state = {
    tab: 'top30',
    // Tab 1: TOP-30 by industry
    t30_mkt: 'ru',    // ru | uz | kz_exp | eu
    t30_ind: 'all',   // 'all' or '0'..'10'
    t30_sanc: 'all',  // all | clean | reserve
    t30_lvl: '',
    t30_q: '',
    // Tab 2 & 3: RU / UZ
    ru_mode: 'all',   // all | active | catD | reserve | prot
    ru_ind: '',
    ru_cat: '',
    ru_q: '',
    uz_mode: 'all',
    uz_ind: '',
    uz_cat: '',
    uz_q: '',
    // Tab 4: China sub
    cs_mkt: 'all',    // all | ru | uz | ca3
    cs_ready: 'all',  // all | quick | catD | reserve
    cs_ind: '',
    cs_q: '',
    // Tab 5: China -> EU
    ce_ind: '',
    ce_lvl: '',
    ce_sanc: 'all',
    ce_q: '',
    // Tab 7: sanctions checker
    sanc_q: '854231'
  };

  var charts = [];
  function destroyCharts() {
    charts.forEach(function (ch) { try { ch.destroy(); } catch (e) {} });
    charts = [];
  }

  function mln(v) { return v ? U.mln(v) : '—'; }
  function money(v) { return v ? U.money(v) : '—'; }
  function pct(v) { return v || v === 0 ? U.pct(v) : '—'; }
  function ruName(code) { return H4[code.slice(0, 4)] || (H[code] ? H[code][1] : code); }
  function enName(code) { return H[code] ? H[code][1] : ''; }
  function indName(idx) {
    var s = IND[idx] || '';
    return s ? s.charAt(0) + s.slice(1).toLowerCase() : '—';
  }
  function shortInd(idx) {
    var map = {
      0: 'Деревообработка и мебель',
      1: 'Другие отрасли',
      2: 'Лёгкая промышленность',
      3: 'Машиностроение',
      4: 'Металлургия',
      5: 'Нефтехимия',
      6: 'Пищевая промышленность',
      7: 'Строительные товары',
      8: 'Транспортные средства',
      9: 'Фармацевтика',
      10: 'Химическая промышленность'
    };
    return map[idx] || indName(idx);
  }

  function getSanc(code) { return SDB.codes[code] || null; }
  function getProt(cc, code) {
    var list = (SDB.protectionism && SDB.protectionism[cc]) || [];
    for (var i = 0; i < list.length; i++) {
      if (code.indexOf(list[i][0]) === 0) return list[i];
    }
    return null;
  }

  function nameCell(code) {
    var ru = ruName(code), en = enName(code);
    return el('div', { class: 'cell-name', 'data-hint': ru + (en ? ' / ' + en : '') }, [
      el('div', { class: 'cell-name__ru', text: ru }),
      en ? el('div', { class: 'cell-name__en', text: en }) : ''
    ]);
  }

  function codeLink(code) {
    return el('a', {
      class: 'code', href: 'markets.html?hs=' + code,
      'data-hint': 'Открыть товар HS ' + code + ' в разделе «Импорт ЕС, ЕАЭС и ЦА»',
      text: code
    });
  }

  function catBadge(cat) {
    var hintMap = {
      A: 'Категория А: Казахстан уже поставляет на этот рынок (рост действующих поставок)',
      B: 'Категория Б: Казахстан экспортирует в другие страны, но сюда ещё не поставляет',
      V: 'Категория В: товар производится в Казахстане, но пока не экспортируется',
      D: 'Категория D: нет ни экспорта, ни действующего производства в КЗ — потенциал создания нового производства / привлечения инвесторов'
    };
    return el('span', { class: 'b-cat b-cat--' + cat, 'data-hint': hintMap[cat] || '', text: cat === 'V' ? 'В' : (cat === 'A' ? 'А' : (cat === 'B' ? 'Б' : 'D')) });
  }

  function flagsCell(code, cc) {
    var wrap = el('div', { class: 'cell-flags' });
    var s = getSanc(code);
    var p = cc ? getProt(cc, code) : null;
    if (s) {
      var cls = s[0] === 'high' ? 'b-flag--sanc-high' : (s[0] === 'eu_imp' ? 'b-flag--sanc-eu' : 'b-flag--sanc-med');
      wrap.appendChild(el('span', {
        class: 'b-flag ' + cls,
        'data-hint': s[2] + ' — ' + s[3],
        text: 'Резерв: ' + s[1]
      }));
    }
    if (p) {
      wrap.appendChild(el('span', {
        class: 'b-flag ' + (p[1] === 'high' ? 'b-flag--prot-high' : 'b-flag--prot-med'),
        'data-hint': p[3],
        text: 'Барьер: ' + p[2]
      }));
    }
    if (!s && !p) {
      wrap.appendChild(el('span', { class: 'b-flag b-flag--ok', text: 'Открыто' }));
    }
    return wrap;
  }

  function scoreBadge(sc) {
    var cls = sc >= 70 ? 'score-hi' : (sc >= 50 ? 'score-md' : 'score-lo');
    return el('span', { class: 'score-pill ' + cls, 'data-hint': 'Интегральный балл перспективности (0–100): объём/рост рынка + замещение Китая + готовность производства КЗ + передел − барьеры', text: String(sc) });
  }

  function matchesQuery(code, q) {
    if (!q) return true;
    q = q.trim().toLowerCase();
    if (!q) return true;
    return code.indexOf(q) === 0 || (ruName(code) + ' ' + enName(code)).toLowerCase().indexOf(q) !== -1;
  }

  function th(t, cls, hint) { return el('th', { class: cls || null, text: t, 'data-hint': hint || null }); }
  function td(c, cls) { return typeof c === 'string' ? el('td', { class: cls || null, text: c }) : el('td', { class: cls || null }, [c]); }

  function kpi(lbl, val, sub, mod) {
    return el('div', { class: 'pr-kpi' + (mod ? ' pr-kpi--' + mod : '') }, [
      el('div', { class: 'pr-kpi__lbl', text: lbl }),
      el('div', { class: 'pr-kpi__val', text: val }),
      el('div', { class: 'pr-kpi__sub', text: sub })
    ]);
  }

  /* ============================================================
     TAB 1: ТОП-30 по каждой отрасли (РФ, УЗ, Экспорт КЗ, ЕС-27)
     ============================================================ */
  function renderTop30(root) {
    var mktLabels = [
      ['ru', 'Россия (643)'],
      ['uz', 'Узбекистан (860)'],
      ['kz_exp', 'Экспорт Казахстана (мир)'],
      ['eu', 'Европейский союз (ЕС-27)']
    ];

    var mktSel = el('div', { class: 'pr-pills', style: 'margin-bottom:10px' }, mktLabels.map(function (m) {
      return el('button', {
        type: 'button',
        class: 'pr-pill' + (state.t30_mkt === m[0] ? ' is-active' : ''),
        text: m[1],
        onclick: function () { state.t30_mkt = m[0]; render(); }
      });
    }));

    var indPills = [['all', 'Все отрасли (общий ТОП-30)']].concat(
      [6, 4, 3, 10, 5, 7, 8, 2, 0, 9, 1].map(function (i) { return [String(i), shortInd(i)]; })
    );
    var indBar = el('div', { class: 'pr-pills' }, indPills.map(function (ip) {
      return el('button', {
        type: 'button',
        class: 'pr-pill' + (state.t30_ind === ip[0] ? ' is-active' : ''),
        text: ip[1],
        onclick: function () { state.t30_ind = ip[0]; render(); }
      });
    }));

    // Fetch raw rows for selected market & industry
    var mkt = state.t30_mkt;
    var raw = [];
    if (mkt === 'ru' || mkt === 'uz') {
      var prof = P[mkt];
      raw = state.t30_ind === 'all' ? prof.top30_imp : (prof.by_ind[state.t30_ind] || []);
    } else if (mkt === 'kz_exp') {
      raw = state.t30_ind === 'all' ? P.kz_exp.top30_overall : (P.kz_exp.by_ind[state.t30_ind] || []);
    } else {
      raw = state.t30_ind === 'all' ? P.eu.top30_overall : (P.eu.by_ind[state.t30_ind] || []);
    }

    var filtered = raw.filter(function (r) {
      var code = r[0];
      var lvl = (mkt === 'ru' || mkt === 'uz') ? r[3] : r[2];
      var sanc = getSanc(code);
      if (state.t30_sanc === 'clean' && sanc) return false;
      if (state.t30_sanc === 'reserve' && !sanc) return false;
      if (state.t30_lvl === 'P' && lvl === 'R') return false;
      if (state.t30_lvl && state.t30_lvl !== 'P' && lvl !== state.t30_lvl) return false;
      if (!matchesQuery(code, state.t30_q)) return false;
      return true;
    });

    var sancSel = el('select', { onchange: function () { state.t30_sanc = this.value; render(); } }, [
      el('option', { value: 'all', selected: state.t30_sanc === 'all', text: 'Все (включая санкц. резерв)' }),
      el('option', { value: 'clean', selected: state.t30_sanc === 'clean', text: 'Без санкционных ограничений' }),
      el('option', { value: 'reserve', selected: state.t30_sanc === 'reserve', text: 'Только санкционный резерв' })
    ]);
    var lvlSel = el('select', { onchange: function () { state.t30_lvl = this.value; render(); } }, [
      el('option', { value: '', selected: !state.t30_lvl, text: 'Все переделы' }),
      el('option', { value: 'P', selected: state.t30_lvl === 'P', text: 'Обработанные (не сырьё)' }),
      el('option', { value: 'H', selected: state.t30_lvl === 'H', text: 'Высокий передел' }),
      el('option', { value: 'M', selected: state.t30_lvl === 'M', text: 'Средний передел' }),
      el('option', { value: 'L', selected: state.t30_lvl === 'L', text: 'Низкий передел' }),
      el('option', { value: 'R', selected: state.t30_lvl === 'R', text: 'Сырьё' })
    ]);
    var qInp = el('input', {
      type: 'search', placeholder: 'Поиск по коду или названию…', value: state.t30_q,
      oninput: function () { state.t30_q = this.value; render(); }
    });

    var csvBtn = el('button', {
      class: 'btn btn--outline btn--sm', type: 'button', text: 'Скачать CSV (' + filtered.length + ')',
      onclick: function () {
        if (mkt === 'ru' || mkt === 'uz') {
          U.downloadCsv('top30_' + mkt + '_' + state.t30_ind + '.csv',
            ['#', 'HS6', 'Товар (РУ)', 'Товар (EN)', 'Отрасль', 'Категория', 'Передел', 'Импорт 2024, $', 'Импорт 2025, $', 'Китай 2025, $', 'КЗ 2025, $', 'Балл', 'Санкции', 'Протекционизм'],
            filtered.map(function (r, i) { return [i+1, r[0], ruName(r[0]), enName(r[0]), shortInd(r[1]), r[2], LVL_LABEL[r[3]], r[4], r[5], r[6], r[7], r[9], r[10], r[11]]; }));
        } else if (mkt === 'kz_exp') {
          U.downloadCsv('top30_kz_export_' + state.t30_ind + '.csv',
            ['#', 'HS6', 'Товар (РУ)', 'Товар (EN)', 'Отрасль', 'Передел', 'Экспорт КЗ 2024, $', 'Экспорт КЗ 2025, $', 'Санкции'],
            filtered.map(function (r, i) { return [i+1, r[0], ruName(r[0]), enName(r[0]), shortInd(r[1]), LVL_LABEL[r[2]], r[3], r[4], r[5]]; }));
        } else {
          U.downloadCsv('top30_eu27_' + state.t30_ind + '.csv',
            ['#', 'HS6', 'Товар (РУ)', 'Товар (EN)', 'Отрасль', 'Передел', 'Импорт ЕС 2024, $', 'Импорт ЕС 2025, $', 'Китай→ЕС 2025, $', 'КЗ→ЕС 2025, $', 'Санкции'],
            filtered.map(function (r, i) { return [i+1, r[0], ruName(r[0]), enName(r[0]), shortInd(r[1]), LVL_LABEL[r[2]], r[3], r[4], r[5], r[6], r[8]]; }));
        }
      }
    });

    var filters = el('div', { class: 'pr-filters' }, [
      el('label', null, ['Санкции', sancSel]),
      el('label', null, ['Передел', lvlSel]),
      qInp,
      el('div', { class: 'pr-spacer' }, [csvBtn])
    ]);

    var tbl = el('table', { class: 'pr-table' });
    var theadRow = el('tr');
    var tbody = el('tbody');

    if (mkt === 'ru' || mkt === 'uz') {
      var cc = mkt === 'ru' ? '643' : '860';
      [th('#'), th('Код HS6'), th('Товар'), th('Отрасль'), th('Кат.'), th('Импорт 2025, млн $', 'num'), th('Δ 25/24', 'num'), th('Китай 2025, млн $', 'num'), th('КЗ 2025, млн $', 'num'), th('Балл', 'num'), th('Статус / барьеры')].forEach(function (x) { theadRow.appendChild(x); });
      filtered.forEach(function (r, i) {
        tbody.appendChild(el('tr', null, [
          td(String(i + 1), 'small'),
          td(codeLink(r[0])),
          td(nameCell(r[0])),
          td(shortInd(r[1]), 'small'),
          td(catBadge(r[2])),
          td(el('b', { text: mln(r[5]) }), 'num'),
          td(U.deltaEl(r[4], r[5]), 'num'),
          td(mln(r[6]), 'num'),
          td(mln(r[7]), 'num'),
          td(scoreBadge(r[9]), 'num'),
          td(flagsCell(r[0], cc))
        ]));
      });
    } else if (mkt === 'kz_exp') {
      [th('#'), th('Код HS6'), th('Товар'), th('Отрасль'), th('Передел'), th('Экспорт КЗ 2024, млн $', 'num'), th('Экспорт КЗ 2025, млн $', 'num'), th('Δ 25/24', 'num'), th('Санкц. статус')].forEach(function (x) { theadRow.appendChild(x); });
      filtered.forEach(function (r, i) {
        tbody.appendChild(el('tr', null, [
          td(String(i + 1), 'small'),
          td(codeLink(r[0])),
          td(nameCell(r[0])),
          td(shortInd(r[1]), 'small'),
          td(LVL_LABEL[r[2]] || '—', 'small'),
          td(mln(r[3]), 'num'),
          td(el('b', { text: mln(r[4]) }), 'num'),
          td(U.deltaEl(r[3], r[4]), 'num'),
          td(flagsCell(r[0], null))
        ]));
      });
    } else {
      [th('#'), th('Код HS6'), th('Товар'), th('Отрасль'), th('Передел'), th('Импорт ЕС 2025, млн $', 'num'), th('Δ 25/24', 'num'), th('Китай→ЕС 2025, млн $', 'num'), th('КЗ→ЕС 2025, млн $', 'num'), th('Статус')].forEach(function (x) { theadRow.appendChild(x); });
      filtered.forEach(function (r, i) {
        tbody.appendChild(el('tr', null, [
          td(String(i + 1), 'small'),
          td(codeLink(r[0])),
          td(nameCell(r[0])),
          td(shortInd(r[1]), 'small'),
          td(LVL_LABEL[r[2]] || '—', 'small'),
          td(el('b', { text: mln(r[4]) }), 'num'),
          td(U.deltaEl(r[3], r[4]), 'num'),
          td(mln(r[5]), 'num'),
          td(mln(r[6]), 'num'),
          td(flagsCell(r[0], null))
        ]));
      });
    }

    if (!filtered.length) {
      tbody.appendChild(el('tr', null, [el('td', { colspan: '11', class: 'empty', text: 'По выбранным фильтрам позиций нет.' })]));
    }
    tbl.appendChild(el('thead', null, [theadRow]));
    tbl.appendChild(tbody);

    var indTitle = state.t30_ind === 'all' ? 'Общий ТОП-30 товаров' : 'ТОП-30 отрасли: ' + shortInd(Number(state.t30_ind));
    root.replaceChildren(
      el('div', { class: 'pr-banner' }, [
        el('b', { text: 'ТОП-30 товаров по каждой отрасли: ' }),
        'выберите рынок (Россия, Узбекистан, Экспорт Казахстана или ЕС-27) и любую из 11 отраслей СВОД. Санкционные товары не удаляются — они маркируются как «Резерв» и могут быть отфильтрованы в один клик.'
      ]),
      mktSel,
      indBar,
      filters,
      el('section', { class: 'card' }, [
        el('div', { class: 'card__head' }, [
          el('div', null, [
            el('div', { class: 'card__title', text: indTitle }),
            el('div', { class: 'card__sub', text: 'Показано ' + filtered.length + ' товарных позиций (ТН ВЭД 6 знаков, 2024–2025)' })
          ])
        ]),
        el('div', { class: 'card__body card__body--flush pr-table-wrap' }, [tbl])
      ])
    );
  }

  /* ============================================================
     TAB 2 & 3: Отдельный разбор рынка России (643) и Узбекистана (860)
     ============================================================ */
  function renderCountryFocus(root, key) {
    var D = P[key];
    var cc = D.c;
    var isRu = (key === 'ru');
    var modeKey = key + '_mode', indKey = key + '_ind', catKey = key + '_cat', qKey = key + '_q';

    var kpis = el('div', { class: 'pr-kpis' }, [
      kpi('Импорт ' + D.gen + ' (2025)', money(D.imp25), D.m ? 'Зеркальные данные UN Comtrade' : 'Данные импортёра UN Comtrade'),
      kpi('Поставки Китая (2025)', money(D.cn25), 'Доля КНР: ' + pct(D.cn25 / D.imp25) + ' — потенциал замещения', 'gold'),
      kpi('Поставки Казахстана (2025)', money(D.kz25), 'Доля КЗ: ' + pct(D.kz25 / D.imp25), 'blue'),
      kpi('Классификация А·Б·В·D', D.cnt[0] + ' / ' + D.cnt[1] + ' / ' + D.cnt[2] + ' / ' + D.cnt[3], 'D (' + D.cnt[3] + ') — новые производства', 'purple'),
      kpi('Санкционный резерв', D.sanc_cnt + ' поз.', 'Импорт ' + money(D.sanc_vol) + ' · сохранены в резерве', 'warn')
    ]);

    var barrierBanner = isRu
      ? el('div', { class: 'pr-banner pr-banner--warn' }, [
          el('b', { text: 'Учёт протекционизма и санкций по рынку России: ' }),
          '1) РФ жёстко защищает собственное производство ', el('b', { text: 'мяса птицы (HS 0207, 160231–160239)' }),
          ' (самообеспеченность >100%, квоты, ветконтроль Россельхознадзора), свинины (0203) и автопрома (утилизационный сбор) — эти товары отмечены оранжевым бейджем «Барьер». ',
          '2) Товары под санкциями ЕС/США (CHPL, EAR Part 746, TARIC — ', String(D.sanc_cnt), ' кодов) ', el('b', { text: 'не исключены' }),
          ', а сохранены в ', el('b', { text: 'Санкционном резерве' }), ' на случай отмены ограничений.'
        ])
      : el('div', { class: 'pr-banner pr-banner--warn' }, [
          el('b', { text: 'Учёт протекционизма по рынку Узбекистана: ' }),
          'Узбекистан системно защищает ', el('b', { text: 'автомобилестроение (HS 8702–8708 — UzAuto / локальные СП, пошлины и утильсбор)' }),
          ' и ', el('b', { text: 'мукомольную промышленность (HS 1101–1103 — ввозит пшеницу из КЗ, но защищает собственный помол)' }),
          ', а также цементную отрасль. Все защищённые позиции помечены бейджем «Барьер», чтобы фокус отбора шёл на реально открытые ниши и замещение импорта из Китая ($14,4 млрд).'
        ]);

    var modes = [
      ['all', 'Вся выборка (' + D.curated.length + ')'],
      ['active', 'Активные (без санкций и барьеров)'],
      ['catD', 'Новые производства (Категория D)'],
      ['reserve', 'Санкционный резерв (на случай отмены)'],
      ['prot', isRu ? 'Защищённые отрасли РФ (мясо птицы и др.)' : 'Защищённые отрасли РУз (автопром, мука)']
    ];
    var modeBar = el('div', { class: 'pr-pills' }, modes.map(function (m) {
      return el('button', {
        type: 'button',
        class: 'pr-pill' + (state[modeKey] === m[0] ? ' is-active' : ''),
        text: m[1],
        onclick: function () { state[modeKey] = m[0]; render(); }
      });
    }));

    var list = D.curated.filter(function (r) {
      var mode = state[modeKey];
      if (mode === 'active' && (r[10] || r[11])) return false;
      if (mode === 'catD' && r[2] !== 'D') return false;
      if (mode === 'reserve' && !r[10]) return false;
      if (mode === 'prot' && !r[11]) return false;
      if (state[indKey] !== '' && String(r[1]) !== state[indKey]) return false;
      if (state[catKey] && r[2] !== state[catKey]) return false;
      if (!matchesQuery(r[0], state[qKey])) return false;
      return true;
    });

    var indSel = el('select', { onchange: function () { state[indKey] = this.value; render(); } },
      [el('option', { value: '', selected: state[indKey] === '', text: 'Все отрасли' })].concat(
        [6, 4, 3, 10, 5, 7, 8, 2, 0, 9, 1].map(function (i) {
          return el('option', { value: String(i), selected: state[indKey] === String(i), text: shortInd(i) });
        })
      ));
    var catSel = el('select', { onchange: function () { state[catKey] = this.value; render(); } }, [
      el('option', { value: '', selected: !state[catKey], text: 'Все категории (А·Б·В·D)' }),
      el('option', { value: 'A', selected: state[catKey] === 'A', text: 'А — рост поставок' }),
      el('option', { value: 'B', selected: state[catKey] === 'B', text: 'Б — новые рынки' }),
      el('option', { value: 'V', selected: state[catKey] === 'V', text: 'В — новые товары' }),
      el('option', { value: 'D', selected: state[catKey] === 'D', text: 'D — новые производства' })
    ]);
    var qInp = el('input', {
      type: 'search', placeholder: 'Поиск: код HS6 или слово…', value: state[qKey],
      oninput: function () { state[qKey] = this.value; render(); }
    });
    var csvBtn = el('button', {
      class: 'btn btn--outline btn--sm', type: 'button', text: 'Скачать CSV (' + list.length + ')',
      onclick: function () {
        U.downloadCsv('vyborka_' + key + '_' + state[modeKey] + '.csv',
          ['#', 'HS6', 'Товар (РУ)', 'Товар (EN)', 'Отрасль', 'Категория', 'Передел', 'Импорт 2024, $', 'Импорт 2025, $', 'Китай 2025, $', 'КЗ в страну 2025, $', 'Экспорт КЗ в мир 2025, $', 'Балл', 'Санкции', 'Протекционизм', 'Главный поставщик'],
          list.map(function (r, i) {
            return [i+1, r[0], ruName(r[0]), enName(r[0]), shortInd(r[1]), CAT_NAME[r[2]], LVL_LABEL[r[3]], r[4], r[5], r[6], r[7], r[8], r[9], r[10] ? 'Резерв (' + r[10] + ')' : 'Нет', r[11] || 'Нет', r[12]];
          }));
      }
    });

    var tbl = el('table', { class: 'pr-table' });
    tbl.appendChild(el('thead', null, [el('tr', null, [
      th('#'), th('Код HS6'), th('Товар'), th('Отрасль'), th('Кат.'),
      th('Импорт 2025, млн $', 'num'), th('Δ', 'num'),
      th('Китай 2025, млн $', 'num'), th('КЗ 2025, млн $', 'num'),
      th('КЗ в мир, млн $', 'num'), th('Балл', 'num'), th('Санкции / барьеры')
    ])]));
    var tb = el('tbody');
    list.slice(0, 80).forEach(function (r, i) {
      tb.appendChild(el('tr', null, [
        td(String(i + 1), 'small'),
        td(codeLink(r[0])),
        td(nameCell(r[0])),
        td(shortInd(r[1]), 'small'),
        td(catBadge(r[2])),
        td(el('b', { text: mln(r[5]) }), 'num'),
        td(U.deltaEl(r[4], r[5]), 'num'),
        td(mln(r[6]), 'num'),
        td(mln(r[7]), 'num'),
        td(mln(r[8]), 'num'),
        td(scoreBadge(r[9]), 'num'),
        td(flagsCell(r[0], cc))
      ]));
    });
    if (!list.length) tb.appendChild(el('tr', null, [el('td', { colspan: '12', class: 'empty', text: 'По выбранным фильтрам товаров нет.' })]));
    tbl.appendChild(tb);

    root.replaceChildren(
      kpis,
      barrierBanner,
      modeBar,
      el('div', { class: 'pr-filters' }, [
        el('label', null, ['Отрасль', indSel]),
        el('label', null, ['Категория', catSel]),
        qInp,
        el('div', { class: 'pr-spacer' }, [
          el('a', { class: 'btn btn--outline btn--sm', href: 'positions.html?c=' + cc, text: 'Все позиции А·Б·В·D (' + D.n + ') →' }),
          csvBtn
        ])
      ]),
      el('section', { class: 'card' }, [
        el('div', { class: 'card__head' }, [
          el('div', null, [
            el('div', { class: 'card__title', text: 'Конкретная выборка перспективных товаров для рынка ' + D.gen }),
            el('div', { class: 'card__sub', text: 'Показано ' + Math.min(80, list.length) + ' из ' + list.length + ' позиций · критерии: объём/рост импорта, поставки Китая, производство в КЗ (или новое пр-во D), санкции и протекционизм' })
          ])
        ]),
        el('div', { class: 'card__body card__body--flush pr-table-wrap' }, [tbl])
      ])
    );
  }

  /* ============================================================
     TAB 4: Замещение Китая (РФ, Узбекистан и страны ЦА)
     ============================================================ */
  function renderChinaSub(root) {
    var CS = P.china_sub;
    var totCn = CS.countries.reduce(function (a, x) { return a + x.cn25; }, 0);
    var totKz = CS.countries.reduce(function (a, x) { return a + x.kz25; }, 0);

    var cards = el('div', { class: 'pr-kpis' }, CS.countries.map(function (c) {
      return kpi(
        c.n,
        money(c.cn25),
        'Китай: ' + pct(c.cn25 / c.imp25) + ' импорта · КЗ: ' + money(c.kz25),
        c.c === '643' || c.c === '860' ? 'gold' : ''
      );
    }));

    var list = CS.items.filter(function (r) {
      if (state.cs_mkt === 'ru' && r[5] <= 0) return false;
      if (state.cs_mkt === 'uz' && r[6] <= 0) return false;
      if (state.cs_mkt === 'ca3' && r[7] <= 0) return false;
      if (state.cs_ready === 'quick' && (r[11] < 1000000 || r[12])) return false;
      if (state.cs_ready === 'catD' && r[3] !== 'D') return false;
      if (state.cs_ready === 'reserve' && !r[12]) return false;
      if (state.cs_ind !== '' && String(r[1]) !== state.cs_ind) return false;
      if (!matchesQuery(r[0], state.cs_q)) return false;
      return true;
    }).slice().sort(function (a, b) {
      if (state.cs_mkt === 'ru') return b[5] - a[5];
      if (state.cs_mkt === 'uz') return b[6] - a[6];
      if (state.cs_mkt === 'ca3') return b[7] - a[7];
      return b[4] - a[4];
    });

    var mktSel = el('select', { onchange: function () { state.cs_mkt = this.value; render(); } }, [
      el('option', { value: 'all', selected: state.cs_mkt === 'all', text: 'Все рынки (РФ + УЗ + КГ/ТЖ/ТМ)' }),
      el('option', { value: 'ru', selected: state.cs_mkt === 'ru', text: 'Фокус: Россия (643)' }),
      el('option', { value: 'uz', selected: state.cs_mkt === 'uz', text: 'Фокус: Узбекистан (860)' }),
      el('option', { value: 'ca3', selected: state.cs_mkt === 'ca3', text: 'Фокус: КГ + ТЖ + ТМ' })
    ]);
    var readySel = el('select', { onchange: function () { state.cs_ready = this.value; render(); } }, [
      el('option', { value: 'all', selected: state.cs_ready === 'all', text: 'Все товары (вкл. новые пр-ва и резерв)' }),
      el('option', { value: 'quick', selected: state.cs_ready === 'quick', text: 'Быстрые победы (КЗ уже экспортирует ≥$1 млн, без санкций)' }),
      el('option', { value: 'catD', selected: state.cs_ready === 'catD', text: 'Новые производства (Категория D)' }),
      el('option', { value: 'reserve', selected: state.cs_ready === 'reserve', text: 'Санкционный резерв' })
    ]);
    var indSel = el('select', { onchange: function () { state.cs_ind = this.value; render(); } },
      [el('option', { value: '', selected: state.cs_ind === '', text: 'Все отрасли' })].concat(
        [6, 4, 3, 10, 5, 7, 8, 2, 0, 9, 1].map(function (i) {
          return el('option', { value: String(i), selected: state.cs_ind === String(i), text: shortInd(i) });
        })
      ));
    var qInp = el('input', {
      type: 'search', placeholder: 'Поиск товара…', value: state.cs_q,
      oninput: function () { state.cs_q = this.value; render(); }
    });
    var csvBtn = el('button', {
      class: 'btn btn--outline btn--sm', type: 'button', text: 'Скачать CSV (' + list.length + ')',
      onclick: function () {
        U.downloadCsv('zameschenie_kitaya_ru_ca.csv',
          ['HS6', 'Товар', 'Отрасль', 'Кат.', 'Китай всего (РФ+ЦА), $', 'Китай→РФ, $', 'Китай→УЗ, $', 'Китай→КГ/ТЖ/ТМ, $', 'КЗ→РФ, $', 'КЗ→УЗ, $', 'КЗ в мир, $', 'Санкции'],
          list.map(function (r) { return [r[0], ruName(r[0]), shortInd(r[1]), r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[11], r[12]]; }));
      }
    });

    var tbl = el('table', { class: 'pr-table' });
    tbl.appendChild(el('thead', null, [el('tr', null, [
      th('#'), th('HS6'), th('Товар'), th('Отрасль'), th('Кат.'),
      th('Китай всего, млн $', 'num'), th('КНР→РФ', 'num'), th('КНР→УЗ', 'num'), th('КНР→КГ/ТЖ/ТМ', 'num'),
      th('КЗ в мир, млн $', 'num'), th('Статус / барьеры')
    ])]));
    var tb = el('tbody');
    list.slice(0, 80).forEach(function (r, i) {
      var ccFlag = state.cs_mkt === 'uz' ? '860' : '643';
      tb.appendChild(el('tr', null, [
        td(String(i + 1), 'small'),
        td(codeLink(r[0])),
        td(nameCell(r[0])),
        td(shortInd(r[1]), 'small'),
        td(catBadge(r[3])),
        td(el('b', { text: mln(r[4]) }), 'num'),
        td(mln(r[5]), 'num'),
        td(mln(r[6]), 'num'),
        td(mln(r[7]), 'num'),
        td(mln(r[11]), 'num'),
        td(flagsCell(r[0], ccFlag))
      ]));
    });
    tbl.appendChild(tb);

    var canvas = el('canvas', { id: 'chartChinaSub' });

    root.replaceChildren(
      el('div', { class: 'pr-banner' }, [
        el('b', { text: 'Что Китай поставляет в Россию, Узбекистан и Центральную Азию (2025): ' }),
        'суммарный экспорт КНР на эти 5 рынков составил ', el('b', { text: money(totCn) }),
        ' против ', el('b', { text: money(totKz) }), ' у Казахстана. Используйте фильтр «Быстрые победы», чтобы увидеть товары, которые Казахстан уже экспортирует в мир (≥$1 млн) и может быстро масштабировать вместо Китая, либо «Категория D» для новых производств.'
      ]),
      cards,
      el('section', { class: 'card', style: 'margin-bottom:18px' }, [
        el('div', { class: 'card__head' }, [
          el('div', null, [
            el('div', { class: 'card__title', text: 'Сравнение поставок Китая и Казахстана на рынки РФ и ЦА (2025, млрд $)' }),
            el('div', { class: 'card__sub', text: 'Источник: UN Comtrade (2025)' })
          ])
        ]),
        el('div', { class: 'card__body' }, [el('div', { class: 'pr-chart-box', style: 'height:230px' }, [canvas])])
      ]),
      el('div', { class: 'pr-filters' }, [
        el('label', null, ['Рынок', mktSel]),
        el('label', null, ['Готовность КЗ', readySel]),
        el('label', null, ['Отрасль', indSel]),
        qInp,
        el('div', { class: 'pr-spacer' }, [csvBtn])
      ]),
      el('section', { class: 'card' }, [
        el('div', { class: 'card__head' }, [
          el('div', null, [
            el('div', { class: 'card__title', text: 'Товарная матрица замещения китайского импорта' }),
            el('div', { class: 'card__sub', text: 'Показано ' + Math.min(80, list.length) + ' из ' + list.length + ' позиций HS6' })
          ])
        ]),
        el('div', { class: 'card__body card__body--flush pr-table-wrap' }, [tbl])
      ])
    );

    if (window.Chart) {
      charts.push(new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: CS.countries.map(function (c) { return c.n; }),
          datasets: [
            { label: 'Китай (2025, млрд $)', data: CS.countries.map(function (c) { return +(c.cn25 / 1e9).toFixed(2); }), backgroundColor: '#cca25e', borderRadius: 6 },
            { label: 'Казахстан (2025, млрд $)', data: CS.countries.map(function (c) { return +(c.kz25 / 1e9).toFixed(2); }), backgroundColor: '#00803d', borderRadius: 6 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'top' } },
          scales: { y: { beginAtZero: true, title: { display: true, text: 'млрд $' } } }
        }
      }));
    }
  }

  /* ============================================================
     TAB 5: Привлечение китайских производителей в РК → экспорт в ЕС
     ============================================================ */
  function renderChinaToEu(root) {
    var CE = P.china_to_eu;
    var kpis = el('div', { class: 'pr-kpis pr-kpis--4' }, [
      kpi('Импорт ЕС-27 из Китая (2025)', money(CE.total_cn_eu25), 'Обработанные и промышленные товары', 'gold'),
      kpi('Импорт ЕС-27 из Казахстана', money(P.eu.kz25), 'Доля КЗ в импорте ЕС: ' + pct(P.eu.kz25 / P.eu.imp25), ''),
      kpi('Отобрано ниш локализации', String(CE.items.length), 'Импорт ЕС из КНР ≥$50 млн и доля КНР ≥15%', 'purple'),
      kpi('Ключевой драйвер', 'China + 1', 'Пошлины ЕС, CBAM, Срединный коридор и СЭЗ РК', 'blue')
    ]);

    var rationale = el('div', { class: 'pr-grid3' }, [
      el('div', { class: 'wb-card' }, [
        el('h3', { text: '1. Торговые барьеры ЕС против КНР' }),
        el('p', { class: 'small', text: 'Антисубсидиарные пошлины ЕС (до 35–45% на электромобили/компоненты), антидемпинговые меры по стали, алюминию, химии и политический de-risking стимулируют китайские заводы искать производственные площадки за пределами КНР.' })
      ]),
      el('div', { class: 'wb-card' }, [
        el('h3', { text: '2. Преимущества Казахстана' }),
        el('p', { class: 'small', text: 'Прямая граница с Китаем, СЭЗ (Хоргос, Астана, Павлодар, Тараз), конкурентная электроэнергия и сырьевая база (металлы, химия, АПК), а также выход в ЕС через Срединный коридор (ТМТМ).' })
      ]),
      el('div', { class: 'wb-card' }, [
        el('h3', { text: '3. Критерий происхождения (Rules of Origin)' }),
        el('p', { class: 'small', text: 'Для легального экспорта в ЕС требуется реальная глубокая локализация (не реэкспорт): достаточная переработка в РК, сертификат происхождения, соблюдение CBAM и комплаенс по санкциям.' })
      ])
    ]);

    var list = CE.items.filter(function (r) {
      if (state.ce_ind !== '' && String(r[1]) !== state.ce_ind) return false;
      if (state.ce_lvl && r[2] !== state.ce_lvl) return false;
      if (state.ce_sanc === 'clean' && r[8]) return false;
      if (state.ce_sanc === 'reserve' && !r[8]) return false;
      if (!matchesQuery(r[0], state.ce_q)) return false;
      return true;
    });

    var indSel = el('select', { onchange: function () { state.ce_ind = this.value; render(); } },
      [el('option', { value: '', selected: state.ce_ind === '', text: 'Все отрасли' })].concat(
        [3, 8, 4, 10, 5, 2, 0, 7, 6, 9, 1].map(function (i) {
          return el('option', { value: String(i), selected: state.ce_ind === String(i), text: shortInd(i) });
        })
      ));
    var lvlSel = el('select', { onchange: function () { state.ce_lvl = this.value; render(); } }, [
      el('option', { value: '', selected: !state.ce_lvl, text: 'Все переделы (L/M/H)' }),
      el('option', { value: 'H', selected: state.ce_lvl === 'H', text: 'Высокий передел (H)' }),
      el('option', { value: 'M', selected: state.ce_lvl === 'M', text: 'Средний передел (M)' }),
      el('option', { value: 'L', selected: state.ce_lvl === 'L', text: 'Низкий передел (L)' })
    ]);
    var qInp = el('input', {
      type: 'search', placeholder: 'Поиск товара…', value: state.ce_q,
      oninput: function () { state.ce_q = this.value; render(); }
    });
    var csvBtn = el('button', {
      class: 'btn btn--outline btn--sm', type: 'button', text: 'Скачать CSV (' + list.length + ')',
      onclick: function () {
        U.downloadCsv('lokalizaciya_knr_kz_eu.csv',
          ['HS6', 'Товар', 'Отрасль', 'Передел', 'Импорт ЕС 2025, $', 'Китай→ЕС 2025, $', 'Доля КНР в ЕС', 'КЗ→ЕС 2025, $', 'Драйвер локализации'],
          list.map(function (r) { return [r[0], ruName(r[0]), shortInd(r[1]), LVL_LABEL[r[2]], r[3], r[4], (r[5]*100).toFixed(1)+'%', r[6], r[9]]; }));
      }
    });

    var tbl = el('table', { class: 'pr-table' });
    tbl.appendChild(el('thead', null, [el('tr', null, [
      th('#'), th('HS6'), th('Товар'), th('Отрасль'),
      th('Импорт ЕС-27, млн $', 'num'), th('КНР → ЕС, млн $', 'num'), th('Доля КНР', 'num'),
      th('КЗ → ЕС, млн $', 'num'), th('Драйвер локализации в РК')
    ])]));
    var tb = el('tbody');
    list.slice(0, 80).forEach(function (r, i) {
      tb.appendChild(el('tr', null, [
        td(String(i + 1), 'small'),
        td(codeLink(r[0])),
        td(nameCell(r[0])),
        td(shortInd(r[1]), 'small'),
        td(mln(r[3]), 'num'),
        td(el('b', { text: mln(r[4]) }), 'num'),
        td(pct(r[5]), 'num'),
        td(mln(r[6]), 'num'),
        td(el('span', { class: 'small', text: r[9] }))
      ]));
    });
    tbl.appendChild(tb);

    root.replaceChildren(
      kpis,
      rationale,
      el('div', { class: 'pr-filters' }, [
        el('label', null, ['Отрасль', indSel]),
        el('label', null, ['Передел', lvlSel]),
        qInp,
        el('div', { class: 'pr-spacer' }, [csvBtn])
      ]),
      el('section', { class: 'card' }, [
        el('div', { class: 'card__head' }, [
          el('div', null, [
            el('div', { class: 'card__title', text: 'Приоритетные ниши для привлечения китайских заводов в Казахстан (экспорт в ЕС-27)' }),
            el('div', { class: 'card__sub', text: 'Отсортировано по объёму поставок Китая в ЕС-27 в 2025 г. · обработанная продукция (не сырьё)' })
          ])
        ]),
        el('div', { class: 'card__body card__body--flush pr-table-wrap' }, [tbl])
      ])
    );
  }

  /* ============================================================
     TAB 6: Спецблок — Рыбное филе (ТН ВЭД 0304)
     ============================================================ */
  function renderFish(root) {
    var F = P.fish_fillet;
    var kpis = el('div', { class: 'pr-kpis' }, [
      kpi('Импорт ЕС-27 (HS 0304)', money(F.eu_total25), 'Рыбное филе, 2025 (UN Comtrade)'),
      kpi('Поставки КЗ в ЕС-27', money(F.eu_kz25), 'По данным импортёров ЕС (БНС РК: ' + money(F.kz_world25) + ')', 'gold'),
      kpi('Поставки Китая в ЕС-27', money(F.eu_cn25), 'Доля КНР в ЕС: ' + pct(F.eu_cn25 / F.eu_total25), 'blue'),
      kpi('Импорт России (0304)', money(F.ru_total25), 'Поставки КЗ в РФ: ' + money(F.ru_kz25), 'purple'),
      kpi('Импорт Узбекистана (0304)', money(F.uz_total25), 'Поставки КЗ в УЗ: ' + money(F.uz_kz25) + ' (свободная ниша)', 'warn')
    ]);

    var note = el('div', { class: 'pr-banner' }, [
      el('b', { text: 'Почему рыбное филе (ТН ВЭД 0304) — приоритетное экспортное направление Казахстана: ' }),
      'Казахстан уже доказал конкурентоспособность на премиальном рынке ЕС-27 (', el('b', { text: money(F.eu_kz25) }),
      ' поставок по данным европейских импортёров, прежде всего филе пресноводной рыбы — судака, окуня, форели — в Германию, Нидерланды, Литву и Польшу). ',
      'При общем объёме рынка ЕС ', el('b', { text: money(F.eu_total25) }), ' и практически нулевой доле КЗ в Узбекистане и низкой доле в РФ (', money(F.ru_kz25), '), ',
      'масштабирование аквакультуры (УЗВ/садков), глубокой заморозки (IQF) и еврономеров перерабатывающих предприятий позволяет кратно нарастить несырьевой экспорт среднего передела.'
    ]);

    var canvas = el('canvas', { id: 'chartFishEu' });
    var topBuyersTbl = el('table', { class: 'pr-table' });
    topBuyersTbl.appendChild(el('thead', null, [el('tr', null, [th('Страна ЕС'), th('Импорт 0304, млн $', 'num'), th('КЗ, млн $', 'num'), th('Китай, млн $', 'num')])]));
    var tbB = el('tbody');
    F.top_eu_buyers.slice(0, 10).forEach(function (b) {
      tbB.appendChild(el('tr', null, [
        td(el('a', { href: 'markets.html?c=' + b.c, text: b.n })),
        td(el('b', { text: mln(b.imp25) }), 'num'),
        td(b.kz25 ? el('b', { style: 'color:var(--green)', text: mln(b.kz25) }) : '—', 'num'),
        td(mln(b.cn25), 'num')
      ]));
    });
    topBuyersTbl.appendChild(tbB);

    var hsTbl = el('table', { class: 'pr-table' });
    hsTbl.appendChild(el('thead', null, [el('tr', null, [
      th('HS6'), th('Позиция рыбного филе (0304)'),
      th('ЕС-27 2025, млн $', 'num'), th('Δ ЕС', 'num'),
      th('КЗ → ЕС, млн $', 'num'), th('КНР → ЕС, млн $', 'num'),
      th('РФ 2025, млн $', 'num'), th('УЗ 2025, млн $', 'num'), th('Экспорт КЗ в мир, млн $', 'num')
    ])]));
    var tbH = el('tbody');
    F.by_hs6.forEach(function (r) {
      tbH.appendChild(el('tr', null, [
        td(codeLink(r[0])),
        td(nameCell(r[0])),
        td(el('b', { text: mln(r[3]) }), 'num'),
        td(U.deltaEl(r[2], r[3]), 'num'),
        td(r[4] ? el('b', { style: 'color:var(--green)', text: mln(r[4]) }) : '—', 'num'),
        td(mln(r[5]), 'num'),
        td(mln(r[6]), 'num'),
        td(mln(r[8]), 'num'),
        td(mln(r[9]), 'num')
      ]));
    });
    hsTbl.appendChild(tbH);

    var csvBtn = el('button', {
      class: 'btn btn--outline btn--sm', type: 'button', text: 'Скачать CSV (0304)',
      onclick: function () {
        U.downloadCsv('rybnoe_file_0304.csv',
          ['HS6', 'Название (EN)', 'ЕС 2024, $', 'ЕС 2025, $', 'КЗ→ЕС 2025, $', 'КНР→ЕС 2025, $', 'РФ 2025, $', 'КЗ→РФ 2025, $', 'УЗ 2025, $', 'Экспорт КЗ мир 2025, $'],
          F.by_hs6);
      }
    });

    root.replaceChildren(
      kpis,
      note,
      el('div', { class: 'pr-grid2' }, [
        el('section', { class: 'card' }, [
          el('div', { class: 'card__head' }, [el('div', { class: 'card__title', text: 'Крупнейшие покупатели рыбного филе в ЕС-27 (2025)' })]),
          el('div', { class: 'card__body' }, [el('div', { class: 'pr-chart-box' }, [canvas])])
        ]),
        el('section', { class: 'card' }, [
          el('div', { class: 'card__head' }, [el('div', { class: 'card__title', text: 'Топ-10 стран ЕС и присутствие Казахстана' })]),
          el('div', { class: 'card__body card__body--flush pr-table-wrap' }, [topBuyersTbl])
        ])
      ]),
      el('section', { class: 'card' }, [
        el('div', { class: 'card__head' }, [
          el('div', null, [
            el('div', { class: 'card__title', text: 'Детализация по кодам ТН ВЭД 0304 (рыбное филе и прочее мясо рыбы)' }),
            el('div', { class: 'card__sub', text: 'Все подпозиции группы 0304 по данным UN Comtrade и БНС РК (2024–2025)' })
          ]),
          csvBtn
        ]),
        el('div', { class: 'card__body card__body--flush pr-table-wrap' }, [hsTbl])
      ])
    );

    if (window.Chart) {
      var top8 = F.top_eu_buyers.slice(0, 8);
      charts.push(new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: top8.map(function (b) { return b.n; }),
          datasets: [
            { label: 'Общий импорт 0304 (млн $)', data: top8.map(function (b) { return +(b.imp25 / 1e6).toFixed(1); }), backgroundColor: '#cbd5e1', borderRadius: 5 },
            { label: 'Поставки КЗ (млн $)', data: top8.map(function (b) { return +(b.kz25 / 1e6).toFixed(1); }), backgroundColor: '#00803d', borderRadius: 5 }
          ]
        },
        options: {
          indexAxis: 'y', responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: 'top' } },
          scales: { x: { beginAtZero: true } }
        }
      }));
    }
  }

  /* ============================================================
     TAB 7: Санкционные списки (Alta, TARIC, eCFR 746, OFAC, Adata)
            и Бенчмарк аналитических продуктов Всемирного банка
     ============================================================ */
  function renderMethod(root) {
    // 1. Live HS6 Sanctions Checker
    var qCode = (state.sanc_q || '').replace(/\D/g, '').slice(0, 6);
    var resBox = el('div');

    function updateChecker(val) {
      var code = val.replace(/\D/g, '').slice(0, 6);
      state.sanc_q = code;
      var s = code.length === 6 ? getSanc(code) : null;
      var pRu = code.length >= 4 ? getProt('643', code) : null;
      var pUz = code.length >= 4 ? getProt('860', code) : null;
      var links = code.length >= 4 ? el('div', { class: 'sanc-links' }, [
        el('a', { class: 'sanc-link', target: '_blank', rel: 'noopener', href: 'https://www.alta.ru/tnved/forbidden_codes/', text: 'Alta.ru — Запрещённые коды ↗' }),
        el('a', { class: 'sanc-link', target: '_blank', rel: 'noopener', href: 'https://ec.europa.eu/taxation_customs/dds2/taric/taric_consultation.jsp?Lang=en', text: 'EU TARIC Consultation ↗' }),
        el('a', { class: 'sanc-link', target: '_blank', rel: 'noopener', href: 'https://www.ecfr.gov/current/title-15/subtitle-B/chapter-VII/subchapter-C/part-746', text: 'US eCFR 15 CFR Part 746 ↗' }),
        el('a', { class: 'sanc-link', target: '_blank', rel: 'noopener', href: 'https://sanctionssearch.ofac.treas.gov/', text: 'US OFAC Sanctions Search ↗' }),
        el('a', { class: 'sanc-link', target: '_blank', rel: 'noopener', href: 'https://adata.kz/', text: 'Adata.kz (проверка БИН/ИНН) ↗' })
      ]) : '';

      if (code.length < 6) {
        resBox.replaceChildren(el('p', { class: 'small', text: 'Введите 6-значный код ТН ВЭД (например: 854231 — микросхемы CHPL, 848210 — подшипники, 020714 — мясо птицы, 870323 — автомобили, 110100 — мука, 030489 — рыбное филе).' }), links);
        return;
      }
      var title = ruName(code) + (enName(code) ? ' · ' + enName(code) : '');
      var items = [el('div', { style: 'font-weight:700;margin-bottom:6px', text: 'HS ' + code + ' — ' + title })];
      if (s) {
        items.push(el('div', { class: 'pr-banner pr-banner--warn', style: 'margin:8px 0' }, [
          el('b', { text: 'Санкционный резерв (' + s[1] + '): ' }), s[2], ' — ', s[3]
        ]));
      } else {
        items.push(el('div', { class: 'pr-banner', style: 'margin:8px 0' }, [
          el('b', { text: 'Прямых товарных ограничений в базовом реестре не выявлено. ' }),
          'Рекомендуется финальная сверка по полному 10-значному коду в TARIC / Alta.ru и проверка контрагента в OFAC и Adata.kz.'
        ]));
      }
      if (pRu) items.push(el('div', { class: 'small', style: 'color:#9a3412;margin-top:4px', text: 'Протекционизм РФ: ' + pRu[2] + ' — ' + pRu[3] }));
      if (pUz) items.push(el('div', { class: 'small', style: 'color:#9a3412;margin-top:4px', text: 'Протекционизм Узбекистана: ' + pUz[2] + ' — ' + pUz[3] }));
      if (links) items.push(links);
      resBox.replaceChildren.apply(resBox, items);
    }

    var inp = el('input', {
      type: 'search', value: qCode, placeholder: 'Код HS6 (напр. 854231)',
      oninput: function () { updateChecker(this.value); }
    });
    var presets = [['854231', 'CHPL 854231'], ['848210', 'Подшипники 848210'], ['020714', 'Птица РФ 020714'], ['870323', 'Авто УЗ 870323'], ['110100', 'Мука УЗ 110100'], ['030489', 'Филе 030489']];
    var presetBtns = el('div', { class: 'pr-pills', style: 'margin:0' }, presets.map(function (pr) {
      return el('button', { type: 'button', class: 'pr-pill', text: pr[1], onclick: function () { inp.value = pr[0]; updateChecker(pr[0]); } });
    }));
    updateChecker(qCode);

    // 2. Sanctions Sources Table
    var sTbl = el('table', { class: 'pr-table' });
    sTbl.appendChild(el('thead', null, [el('tr', null, [th('Источник'), th('Покрытие и нормативная база'), th('Механизм интеграции в платформу')])]));
    var sTb = el('tbody');
    (SDB.sources || []).forEach(function (src) {
      sTb.appendChild(el('tr', null, [
        td(el('a', { href: src.url, target: '_blank', rel: 'noopener', style: 'font-weight:700;color:var(--green)', text: src.name + ' ↗' })),
        td(src.scope),
        td(src.sync, 'small')
      ]));
    });
    sTbl.appendChild(sTb);

    // 3. World Bank Analytical Products Benchmark
    var wbRows = [
      ['WITS (World Integrated Trade Solution)', 'UN Comtrade, UNCTAD TRAINS (тарифы), WTO IDB/CTS, нетарифные меры (NTM)', 'Зеркальная статистика (mirror data), расчёт адвалорных эквивалентов (AVE), анализ добавленной стоимости (EVA), симуляция снижения тарифов', 'Пошаговый конструктор запросов (Quick Search, Tariff & NTM View), фильтры по HS/SITC/BEC, странам, годам, экспорт CSV/Excel'],
      ['Data360 / TCdata360', 'World Bank Group, WTO, ITC, OECD, IMF, WEF (единая мета-платформа)', 'Гармонизация макро- и микроиндикаторов конкурентоспособности, единая схема метаданных и сопоставление стран по группам доходов', 'Современный дашборд: тематические карточки, фасетная панель фильтров, интерактивные карты, встроенные пояснения методик и API/MCP (data360-mcp)'],
      ['World Development Indicators (WDI)', 'Национальные статслужбы, ЦБ, МВФ, ООН (вкл. индикаторы ПИИ: BX.KLT.DINV.CD.WD)', 'Стандартизированные временные ряды с 1960 г., сопоставление в текущих/постоянных $ и % от ВВП', 'Простой поиск индикаторов, быстрое сравнение стран, открытый REST API и Python-клиенты (wbgapi, wbdata)'],
      ['Внедрено в нашем Preview v2', 'UN Comtrade (2023–2025) + БНС РК (2020–2025) + реестры санкций (Alta/TARIC/eCFR/OFAC)', 'Расширенная классификация А·Б·В·D, мультикритериальный скоринг, сохранение санкционного резерва, учёт протекционизма РФ/УЗ', 'Видимый ТОП-30 на главной и по 11 отраслям, фасетные фильтры, бейджи рисков и барьеров, интерактивная проверка HS6, выгрузка CSV']
    ];
    var wbTbl = el('table', { class: 'pr-table' });
    wbTbl.appendChild(el('thead', null, [el('tr', null, [th('Продукт / платформа'), th('Источники данных'), th('Методология'), th('Интерфейс, фильтры и функционал')])]));
    var wbTb = el('tbody');
    wbRows.forEach(function (r) {
      wbTb.appendChild(el('tr', null, [td(el('b', { text: r[0] })), td(r[1]), td(r[2]), td(r[3])]));
    });
    wbTbl.appendChild(wbTb);

    root.replaceChildren(
      el('div', { class: 'wb-card' }, [
        el('h3', { text: 'Интерактивная проверка кода ТН ВЭД (HS6) на санкции и протекционизм' }),
        el('div', { class: 'sanc-box', style: 'box-shadow:none;padding:0;margin:10px 0 12px' }, [inp, presetBtns]),
        resBox
      ]),
      el('section', { class: 'card', style: 'margin-bottom:20px' }, [
        el('div', { class: 'card__head' }, [
          el('div', null, [
            el('div', { class: 'card__title', text: 'Архитектура интеграции санкционных списков (Adata, ЕС, США / OFAC, Alta.ru)' }),
            el('div', { class: 'card__sub', text: 'Двухуровневый контроль: товарный уровень (HS6/CN10 — TARIC, eCFR Part 746, Alta.ru) + уровень контрагентов и бенефициаров (OFAC SDN + Adata.kz по БИН/ИНН)' })
          ])
        ]),
        el('div', { class: 'card__body card__body--flush pr-table-wrap' }, [sTbl])
      ]),
      el('section', { class: 'card' }, [
        el('div', { class: 'card__head' }, [
          el('div', null, [
            el('div', { class: 'card__title', text: 'Бенчмарк аналитических продуктов Всемирного банка (WITS, Data360, WDI)' }),
            el('div', { class: 'card__sub', text: 'Сравнение методологии, оформления, фильтров и источников данных + перенос лучших практик в портал Холдинга «Байтерек»' })
          ])
        ]),
        el('div', { class: 'card__body card__body--flush pr-table-wrap' }, [wbTbl])
      ])
    );
  }

  /* ============================================================
     Main render dispatcher
     ============================================================ */
  function renderTabs() {
    var nav = document.getElementById('prTabs');
    nav.replaceChildren.apply(nav, TABS.map(function (t) {
      return el('button', {
        type: 'button',
        class: 'pr-tab' + (state.tab === t[0] ? ' is-active' : ''),
        onclick: function () {
          state.tab = t[0];
          history.replaceState(null, '', '?tab=' + t[0]);
          render();
        }
      }, [t[1], el('span', { class: 'pr-tab__badge', text: t[2] })]);
    }));
  }

  function render() {
    destroyCharts();
    renderTabs();
    var root = document.getElementById('prRoot');
    if (state.tab === 'top30') renderTop30(root);
    else if (state.tab === 'ru') renderCountryFocus(root, 'ru');
    else if (state.tab === 'uz') renderCountryFocus(root, 'uz');
    else if (state.tab === 'china_sub') renderChinaSub(root);
    else if (state.tab === 'china_eu') renderChinaToEu(root);
    else if (state.tab === 'fish') renderFish(root);
    else if (state.tab === 'method') renderMethod(root);
  }

  // Init from URL query (?tab=...&mkt=...&ind=...)
  var sp = new URLSearchParams(location.search);
  var wantTab = sp.get('tab');
  if (wantTab && TABS.some(function (t) { return t[0] === wantTab; })) state.tab = wantTab;
  if (sp.get('mkt')) state.t30_mkt = sp.get('mkt');
  if (sp.get('ind')) state.t30_ind = sp.get('ind');
  render();
})();

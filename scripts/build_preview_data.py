# -*- coding: utf-8 -*-
"""
build_preview_data.py
Generates real data-driven JS datasets for the preview fork (site_preview):
  1. data/sanctions.js       — Sanctions (Alta.ru, EU TARIC 833/2014, US EAR 15 CFR Part 746 / CHPL, OFAC, Adata)
                               & Protectionism registry (RU poultry/pork/auto, UZ auto/flour/cement)
  2. data/pos/c_*.js & index.js — Adds Category D (New production / Greenfield) to all 34 markets
  3. data/prospects.js       — Precomputed TOP-30 overall & by industry, RU & UZ separate deep-dives,
                               China -> RU/UZ/CA substitution, China -> KZ -> EU localization,
                               and Fish Fillet (HS 0304) spotlight.
"""
import json
import os
import math

ROOT = r'C:\Users\Bauyrzhan\Desktop\site_preview'
DATA = os.path.join(ROOT, 'data')

def load_js(path):
    with open(path, 'r', encoding='utf-8') as f:
        s = f.read().strip()
    if s.startswith('('):
        idx = s.find(']={')
        body = s[idx+2:].rstrip(';')
    else:
        idx = s.find('=')
        body = s[idx+1:].rstrip(';')
    return json.loads(body)

def save_js(path, prefix, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(prefix + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ';')

# ---------------------------------------------------------------------------
# 1. Sanctions & Protectionism Rules (grounded in EU 833/2014, US 15 CFR 746, Alta.ru, OFAC)
# ---------------------------------------------------------------------------
CHPL_CODES = {
    # Tier 1: Integrated Circuits
    '854231': ('CHPL Tier 1', 'Интегральные схемы (процессоры/контроллеры)'),
    '854232': ('CHPL Tier 1', 'Интегральные схемы (память)'),
    '854233': ('CHPL Tier 1', 'Интегральные схемы (усилители)'),
    '854239': ('CHPL Tier 1', 'Интегральные схемы прочие (FPGA и др.)'),
    # Tier 2: Electronic components (comms & nav)
    '851762': ('CHPL Tier 2', 'Аппаратура приёма/передачи данных и связи'),
    '852691': ('CHPL Tier 2', 'Аппаратура радионавигационная (GNSS/GPS)'),
    '853221': ('CHPL Tier 2', 'Конденсаторы танталовые'),
    '853224': ('CHPL Tier 2', 'Конденсаторы керамические многослойные (MLCC)'),
    '854800': ('CHPL Tier 2', 'Части электрические оборудования'),
    # Tier 3.A: Electronic components
    '850440': ('CHPL Tier 3A', 'Преобразователи статические'),
    '851769': ('CHPL Tier 3A', 'Аппаратура связи прочая'),
    '852581': ('CHPL Tier 3A', 'Высокоскоростные теле- и видеокамеры'),
    '852582': ('CHPL Tier 3A', 'Камеры с тепловизионной чувствительностью'),
    '852583': ('CHPL Tier 3A', 'Прочие камеры ночного видения'),
    '852589': ('CHPL Tier 3A', 'Прочие видеокамеры и модули'),
    '852910': ('CHPL Tier 3A', 'Антенны и антенные отражатели'),
    '852990': ('CHPL Tier 3A', 'Части радиолокационной и навигационной аппаратуры'),
    '853310': ('CHPL Tier 3A', 'Резисторы постоянные угольные'),
    '853321': ('CHPL Tier 3A', 'Резисторы постоянные <= 20 Вт'),
    '853329': ('CHPL Tier 3A', 'Резисторы постоянные прочие'),
    '853331': ('CHPL Tier 3A', 'Резисторы переменные проволочные <= 20 Вт'),
    '853669': ('CHPL Tier 3A', 'Штепсели, розетки и коаксиальные разъёмы'),
    '854110': ('CHPL Tier 3A', 'Диоды полупроводниковые'),
    '854121': ('CHPL Tier 3A', 'Транзисторы < 1 Вт'),
    '854129': ('CHPL Tier 3A', 'Транзисторы прочие'),
    '854149': ('CHPL Tier 3A', 'Фоточувствительные полупроводники и светодиоды'),
    # Tier 3.B: Mechanical & optical
    '841391': ('CHPL Tier 3B', 'Части жидкостных насосов'),
    '841459': ('CHPL Tier 3B', 'Вентиляторы осевые/центробежные'),
    '842123': ('CHPL Tier 3B', 'Фильтры масляные/топливные для ДВС'),
    '848210': ('CHPL Tier 3B', 'Подшипники шариковые'),
    '848220': ('CHPL Tier 3B', 'Подшипники роликовые конические'),
    '848240': ('CHPL Tier 3B', 'Подшипники игольчатые'),
    '848250': ('CHPL Tier 3B', 'Подшипники роликовые цилиндрические'),
    '848280': ('CHPL Tier 3B', 'Прочие подшипники качения'),
    '848340': ('CHPL Tier 3B', 'Зубчатые передачи, редукторы, ШВП'),
    '901310': ('CHPL Tier 3B', 'Оптические прицелы, перископы, телескопы'),
    '901420': ('CHPL Tier 3B', 'Приборы аэронавигации'),
    '901480': ('CHPL Tier 3B', 'Навигационные приборы прочие'),
    '903149': ('CHPL Tier 3B', 'Оптические измерительные приборы'),
    # Tier 4.A: Electronics manufacturing & testing
    '845690': ('CHPL Tier 4A', 'Станки лазерной/фотонной обработки'),
    '847989': ('CHPL Tier 4A', 'Специализированное оборудование (в т.ч. линии SMT/PCB)'),
    '851511': ('CHPL Tier 4A', 'Паяльники и пистолеты электрические'),
    '851519': ('CHPL Tier 4A', 'Машины для пайки/сварки'),
    '903020': ('CHPL Tier 4A', 'Осциллографы'),
    '903031': ('CHPL Tier 4A', 'Мультиметры без записывающего устройства'),
    '903032': ('CHPL Tier 4A', 'Мультиметры с записывающим устройством'),
    '903039': ('CHPL Tier 4A', 'Приборы измерения электрических величин'),
    '903082': ('CHPL Tier 4A', 'Приборы контроля полупроводниковых пластин'),
    '903089': ('CHPL Tier 4A', 'Прочие электроизмерительные приборы'),
}

# Prefix-based sanctions regimes (EU Reg 833/2014 + US 15 CFR Part 746 Supp. 4/5/6/7 + Alta.ru)
SANCTION_PREFIXES = [
    # CNC machine tools (CHPL Tier 4B)
    ('8458', 'high', 'CHPL Tier 4B / EU 833/2014 Прил. XL / US EAR Part 746', 'Токарные станки с ЧПУ и металлообработка'),
    ('8459', 'high', 'CHPL Tier 4B / EU 833/2014 Прил. XL / US EAR Part 746', 'Станки сверлильные, расточные, фрезерные с ЧПУ'),
    ('8460', 'high', 'CHPL Tier 4B / EU 833/2014 Прил. XL / US EAR Part 746', 'Станки шлифовальные и заточные с ЧПУ'),
    ('8461', 'high', 'CHPL Tier 4B / EU 833/2014 Прил. XL / US EAR Part 746', 'Станки зуборезные и строгальные'),
    ('8462', 'high', 'CHPL Tier 4B / EU 833/2014 Прил. XL / US EAR Part 746', 'Кузнечно-прессовое оборудование с ЧПУ'),
    # Aviation, drones, turbines
    ('8802', 'high', 'EU 833/2014 Прил. XI / US EAR §746.8 / Alta.ru', 'Летательные аппараты и авиатехника'),
    ('8806', 'high', 'EU 833/2014 Прил. VII / US EAR Part 746 / Alta.ru', 'Беспилотные летательные аппараты (БПЛА)'),
    ('8807', 'high', 'EU 833/2014 Прил. XI / US EAR §746.8 / Alta.ru', 'Части летательных аппаратов'),
    ('8411', 'high', 'EU 833/2014 Прил. XI, XXIII / US EAR Part 746', 'Газовые турбины, турбореактивные и турбовинтовые двигатели'),
    # Computing, servers, telecom
    ('8471', 'med',  'US EAR Part 746 Supp. 4 / EU 833/2014 Прил. XXIII / Alta.ru', 'Вычислительные машины, серверы и блоки обработки данных'),
    ('8517', 'med',  'US EAR Part 746 Supp. 4 / EU 833/2014 Прил. XXIII / Alta.ru', 'Телекоммуникационное и сетевое оборудование'),
    # Industrial machinery, pumps, compressors, energy equipment
    ('8413', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Насосы промышленные и нефтегазовое оборудование'),
    ('8414', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Компрессоры и вакуумные насосы'),
    ('8419', 'med',  'EU 833/2014 Прил. X, XXIII / US EAR Part 746 Supp. 4', 'Теплообменники и оборудование нефтепереработки/СПГ'),
    ('8429', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Строительная и дорожная спецтехника'),
    ('8430', 'med',  'EU 833/2014 Прил. II, XXIII / US EAR §746.5', 'Буровое и горнодобывающее оборудование'),
    ('8481', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Трубопроводная арматура и клапаны высокого давления'),
    ('8501', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Электродвигатели и генераторы промышленные'),
    ('8502', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Электрогенераторные установки'),
    ('8504', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Трансформаторы и силовые преобразователи'),
    # Luxury / vehicles
    ('8703', 'med',  'EU 833/2014 Прил. XVIII (>€50k, >1.9л) / US EAR Part 746 Supp. 5', 'Легковые автомобили (ограничения по объёму/стоимости)'),
    ('8704', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Грузовые автомобили и спецтранспорт'),
    # Optics, measuring, medical/precision
    ('9013', 'high', 'EU 833/2014 Прил. VII / US EAR Part 746', 'Лазеры и оптические системы'),
    ('9014', 'high', 'EU 833/2014 Прил. VII, XL / US EAR Part 746', 'Навигационные приборы и автопилоты'),
    ('9015', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Геодезические и геофизические приборы'),
    ('9027', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 6', 'Приборы для физического и химического анализа'),
    ('9030', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Измерительная электроаппаратура'),
    ('9032', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Приборы автоматического регулирования и АСУ ТП'),
    # Steel & metals (EU import sanctions + dual-use/export restrictions)
    ('7208', 'eu_imp', 'EU 833/2014 Прил. XVII (TARIC) / Alta.ru', 'Прокат плоский горячекатаный (ограничения импорта в ЕС из РФ/происхождения)'),
    ('7209', 'eu_imp', 'EU 833/2014 Прил. XVII (TARIC) / Alta.ru', 'Прокат плоский холоднокатаный (ограничения происхождения РФ в ЕС)'),
    ('7210', 'eu_imp', 'EU 833/2014 Прил. XVII (TARIC) / Alta.ru', 'Прокат плоский с покрытием (контроль происхождения сырья в ЕС)'),
    ('7219', 'eu_imp', 'EU 833/2014 Прил. XVII (TARIC) / Alta.ru', 'Прокат из нержавеющей стали (санкционный контроль происхождения)'),
    ('7304', 'med',    'EU 833/2014 Прил. XVII, XXIII / US EAR §746.5', 'Бесшовные трубы (в т.ч. нефтегазовые OCTG)'),
    # Energy / oil products
    ('2710', 'eu_imp', 'EU 833/2014 Прил. XXV / OFAC Price Cap / Alta.ru', 'Нефтепродукты (ценовой потолок G7/OFAC и ограничения импорта в ЕС)'),
    ('2709', 'eu_imp', 'EU 833/2014 ст. 3m / OFAC / Alta.ru', 'Нефть сырая (эмбарго ЕС на российскую нефть, КЗ идёт по КТК/Дружба с сертификатом)'),
    # Industrial chemicals & polymers
    ('2917', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Поликарбоновые кислоты и химсырьё'),
    ('3907', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Полиацетали, полиэфиры и эпоксидные смолы'),
    ('3908', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Полиамиды в первичных формах'),
    ('8507', 'med',  'EU 833/2014 Прил. XXIII / US EAR Part 746 Supp. 4', 'Электрические аккумуляторы (в т.ч. литий-ионные)'),
]

def get_sanction(code):
    if code in CHPL_CODES:
        tier, desc = CHPL_CODES[code]
        return {
            'lvl': 'high',
            'tag': tier,
            'src': 'EU 833/2014 Прил. XL · US BIS 15 CFR Part 746 · Alta.ru',
            'note': desc + ' — приоритетный санкционный список (CHPL, риск вторичных санкций OFAC; сохранено в резерве).'
        }
    for pref, lvl, src, desc in SANCTION_PREFIXES:
        if code.startswith(pref):
            return {
                'lvl': lvl,
                'tag': 'ЕС импорт / контроль' if lvl == 'eu_imp' else ('Высокий риск' if lvl == 'high' else 'Ограничения РФ/РБ'),
                'src': src,
                'note': desc + ' — в санкционном резерве на случай смягчения/отмены ограничений.'
            }
    return None

# Protectionism rules by (country_code, hs_prefix)
PROTECTIONISM = {
    '643': [
        ('0207', 'high', 'Мясо птицы (РФ)', 'Россия полностью защищает собственное птицеводство (самообеспеченность >100%, тарифные квоты, жёсткий ветконтроль Россельхознадзора).'),
        ('160231', 'high', 'Продукция из птицы (РФ)', 'Защита внутреннего рынка мяса птицы и переработки в РФ.'),
        ('160232', 'high', 'Продукция из птицы (РФ)', 'Защита внутреннего рынка мяса птицы и переработки в РФ.'),
        ('160239', 'high', 'Продукция из птицы (РФ)', 'Защита внутреннего рынка мяса птицы и переработки в РФ.'),
        ('0203', 'med',  'Свинина (РФ)', 'Высокая самообеспеченность РФ по свинине (>100%) и экспортный профицит российских производителей.'),
        ('8703', 'high', 'Автомобили (РФ)', 'Прогрессивный утилизационный сбор в РФ и защита локальной сборки.'),
        ('8701', 'med',  'Сельхозтехника (РФ)', 'Утилизационный сбор и программы субсидирования российской сельхозтехники.'),
    ],
    '860': [
        ('8703', 'high', 'Автомобилестроение (РУз)', 'Узбекистан жёстко защищает собственный автопром (UzAuto Motors, локальные СП): высокие пошлины, акцизы и утилизационный сбор.'),
        ('8704', 'high', 'Грузовые авто (РУз)', 'Тарифная и нетарифная защита национального автопрома Узбекистана.'),
        ('8702', 'high', 'Автобусы (РУз)', 'Защита локальных производителей пассажирского транспорта в Узбекистане.'),
        ('8708', 'med',  'Автокомпоненты (РУз)', 'Протекционизм и требования локализации в автопроме РУз (возможна кооперация по OEM-компонентам).'),
        ('1101', 'high', 'Мукомольная отрасль (РУз)', 'Узбекистан защищает собственную мукомольную промышленность: импортирует зерно пшеницы из КЗ, но ограничивает ввоз готовой муки.'),
        ('1102', 'high', 'Мукомольная отрасль (РУз)', 'Тарифная защита мукомольного сектора Узбекистана.'),
        ('1103', 'high', 'Крупы и мука (РУз)', 'Защита внутренних переработчиков зерна в Узбекистане.'),
        ('2523', 'med',  'Цемент (РУз)', 'Быстрый рост собственных цементных мощностей в Узбекистане и периодические защитные меры.'),
    ]
}

def get_protectionism(cc, code):
    rules = PROTECTIONISM.get(cc, [])
    for pref, lvl, label, note in rules:
        if code.startswith(pref):
            return {'lvl': lvl, 'label': label, 'note': note}
    return None

def main():
    print("Loading base datasets...")
    common = load_js(os.path.join(DATA, 'common.js'))
    H = common['H']
    H4 = common['H4']
    IND = common['IND']
    SUB = common['SUB']
    h_idx_by_code = {h[0]: i for i, h in enumerate(H)}
    pos_lvl = load_js(os.path.join(DATA, 'pos', 'lvl.js'))
    pos_index = load_js(os.path.join(DATA, 'pos', 'index.js'))
    kzs = load_js(os.path.join(DATA, 'kzs.js'))['w']

    # -----------------------------------------------------------------------
    # 1. Build data/sanctions.js
    # -----------------------------------------------------------------------
    sanction_map = {}
    for h in H:
        code = h[0]
        s = get_sanction(code)
        if s:
            sanction_map[code] = [s['lvl'], s['tag'], s['src'], s['note']]

    sanctions_db = {
        'updated': '2026-12',
        'sources': [
            {
                'id': 'alta',
                'name': 'Alta.ru — Запрещённые коды ТН ВЭД',
                'url': 'https://www.alta.ru/tnved/forbidden_codes/',
                'scope': 'Сводный реестр санкционных кодов ТН ВЭД (ЕС, США, Великобритания, Швейцария, Япония, контрсанкции РФ)',
                'sync': 'Еженедельный парсинг / обновление справочника по 6–10 знакам ТН ВЭД'
            },
            {
                'id': 'taric',
                'name': 'EU TARIC Consultation (Регламент ЕС 833/2014)',
                'url': 'https://ec.europa.eu/taxation_customs/dds2/taric/taric_consultation.jsp?Lang=en',
                'scope': 'Официальная база тарифных и санкционных мер ЕС по кодам CN/HS (Приложения VII, XI, XVII, XVIII, XXI, XXIII, XL)',
                'sync': 'Официальные выгрузки EC Taxation & Customs Union / EUR-Lex'
            },
            {
                'id': 'ecfr',
                'name': 'US BIS / EAR — 15 CFR Part 746 (eCFR)',
                'url': 'https://www.ecfr.gov/current/title-15/subtitle-B/chapter-VII/subchapter-C/part-746',
                'scope': 'Экспортный контроль США в отношении РФ и РБ: Supplement No. 4 (промтовары), 5 (роскошь), 6 (химия/технологии), 7 и Common High Priority List (50 кодов HS6)',
                'sync': 'REST API eCFR (ecfr.gov/api/versioner/v1) + BIS CHPL JSON/CSV'
            },
            {
                'id': 'ofac',
                'name': 'US Treasury OFAC (SDN & Sectoral Sanctions)',
                'url': 'https://sanctionssearch.ofac.treas.gov/',
                'scope': 'Персональные и секторальные санкции США (EO 14024, EO 14114 — риск вторичных санкций для банков и поставщиков из третьих стран)',
                'sync': 'Официальный OFAC Consolidated Sanctions List (XML/CSV) + автоматический скрининг контрагентов'
            },
            {
                'id': 'adata',
                'name': 'Adata.kz — Проверка контрагентов РК и ЕАЭС',
                'url': 'https://adata.kz/',
                'scope': 'Проверка казахстанских и региональных юридических лиц по БИН/ИНН: аффилированность, бенефициары, санкционные риски, налоговая благонадёжность',
                'sync': 'REST API Adata.kz (интеграция на уровне карточки поставщика/проекта по БИН)'
            }
        ],
        'codes': sanction_map,
        'protectionism': PROTECTIONISM
    }
    save_js(os.path.join(DATA, 'sanctions.js'), 'window.SANCTIONS_DB=', sanctions_db)
    print(f"Saved data/sanctions.js: {len(sanction_map)} HS6 codes flagged across sanctions regimes.")

    # -----------------------------------------------------------------------
    # 2. Extend ALL 34 markets in data/pos/c_*.js and data/pos/index.js with Category D
    # -----------------------------------------------------------------------
    print("Adding Category D to all 34 markets in data/pos/...")
    new_pos_index = []
    # Also cache market S data for RU, UZ, CA, EU
    ca_codes = ['860', '417', '762', '795'] # UZ, KG, TJ, TM (CA ex-KZ)
    eu_codes = [x['c'] for x in pos_index if x['g'] == 'eu']

    # Accumulators for EU-27 and CA
    eu_tot25 = {}
    eu_tot24 = {}
    eu_cn25 = {}
    eu_cn24 = {}
    eu_kz25 = {}
    eu_fish_by_country = []
    eu_fish_by_hs = {}

    ca_cn_by_country = {}
    ca_items = {} # code -> {imp25, cn25, kz25, markets: {cc: [imp25, cn25, kz25]}}

    ru_data = None
    uz_data = None

    for idx_item in pos_index:
        cc = idx_item['c']
        s_path = os.path.join(DATA, f's_{cc}.js')
        p_path = os.path.join(DATA, 'pos', f'c_{cc}.js')
        s_obj = load_js(s_path)
        p_obj = load_js(p_path)
        pn = s_obj['PN']
        S = s_obj['S']

        cn_idx = pn.index('Китай') if 'Китай' in pn else -1
        kz_idx = pn.index('Казахстан') if 'Казахстан' in pn else -1
        all_idx = pn.index('Все страны') if 'Все страны' in pn else -1

        in_abv = set(r[0] for r in p_obj['A']) | set(r[0] for r in p_obj['B']) | set(r[0] for r in p_obj['V'])
        cat_lookup = {}
        for k_cat in ('A', 'B', 'V'):
            for r in p_obj[k_cat]:
                cat_lookup[r[0]] = k_cat

        D_rows = []
        d_sum25 = 0

        # Also track per-HS6 metrics for RU, UZ, CA, EU
        is_eu = (idx_item['g'] == 'eu')
        is_ca = (cc in ca_codes)
        is_ru = (cc == '643')
        is_uz = (cc == '860')

        country_cn25 = 0
        country_cn24 = 0
        country_imp25 = idx_item['imp']
        country_kz25 = 0
        country_fish_tot25 = 0
        country_fish_kz25 = 0
        country_fish_cn25 = 0

        # Build fast lookup from pos A/B/V for exact total market import
        pos_tot_map = {}
        for k_cat in ('A', 'B', 'V'):
            for r in p_obj[k_cat]:
                pos_tot_map[r[0]] = (r[1], r[2])

        per_hs_market = {} # only filled for RU and UZ

        for hidx_str, rows in S.items():
            hidx = int(hidx_str)
            code = H[hidx][0]
            if code == '999999':
                continue

            # Extract totals and partner values
            tot24 = 0
            tot25 = 0
            cn24 = 0
            cn25 = 0
            kz24 = 0
            kz25 = 0
            top_name = ''
            top_val = 0
            n_sup = 0

            for r in rows:
                p_i = r[0]
                if p_i == all_idx:
                    tot24 = r[1]
                    tot25 = r[2]
                    continue
                if r[2] > 0:
                    n_sup += 1
                    if r[2] > top_val:
                        top_val = r[2]
                        top_name = pn[p_i]
                if p_i == cn_idx:
                    cn24 = r[1]
                    cn25 = r[2]
                if p_i == kz_idx:
                    kz24 = r[1]
                    kz25 = r[2]

            if code in pos_tot_map:
                tot24, tot25 = pos_tot_map[code]
            elif tot25 == 0:
                tot25 = sum(r[2] for r in rows if r[0] != all_idx)
                tot24 = sum(r[1] for r in rows if r[0] != all_idx)

            if tot25 <= 0:
                continue

            country_cn25 += cn25
            country_cn24 += cn24
            country_kz25 += kz25

            # Category D: not in A, B, V
            if code not in in_abv:
                share = round(top_val / tot25, 4) if tot25 > 0 else 0
                D_rows.append([code, tot24, tot25, n_sup, top_name, share])
                d_sum25 += tot25
                cat_lookup[code] = 'D'

            # EU-27 aggregation
            if is_eu:
                eu_tot25[code] = eu_tot25.get(code, 0) + tot25
                eu_tot24[code] = eu_tot24.get(code, 0) + tot24
                if cn25 > 0:
                    eu_cn25[code] = eu_cn25.get(code, 0) + cn25
                if cn24 > 0:
                    eu_cn24[code] = eu_cn24.get(code, 0) + cn24
                if kz25 > 0:
                    eu_kz25[code] = eu_kz25.get(code, 0) + kz25

            # Fish fillet (0304*)
            if code.startswith('0304'):
                country_fish_tot25 += tot25
                country_fish_kz25 += kz25
                country_fish_cn25 += cn25
                if is_eu:
                    rec = eu_fish_by_hs.setdefault(code, [0, 0, 0, 0])
                    rec[0] += tot24
                    rec[1] += tot25
                    rec[2] += kz25
                    rec[3] += cn25

            # CA + RU China substitution tracking
            if is_ca or is_ru:
                if cn25 > 0:
                    rec = ca_items.setdefault(code, {'imp25': 0, 'cn25': 0, 'kz25': 0, 'mkts': {}})
                    rec['imp25'] += tot25
                    rec['cn25'] += cn25
                    rec['kz25'] += kz25
                    rec['mkts'][cc] = [tot25, cn25, kz25, cat_lookup.get(code, 'D')]

            if is_ru or is_uz:
                per_hs_market[code] = {
                    'c': code,
                    'i24': tot24,
                    'i25': tot25,
                    'cn24': cn24,
                    'cn25': cn25,
                    'kz24': kz24,
                    'kz25': kz25,
                    'cat': cat_lookup.get(code, 'D'),
                    'top': top_name,
                    'tsh': round(top_val / tot25, 3) if tot25 > 0 else 0,
                    'ns': n_sup
                }

        D_rows.sort(key=lambda x: -x[2])
        p_obj['D'] = D_rows
        save_js(p_path, f'(window.POS=window.POS||{{}})["{cc}"]=', p_obj)

        updated_idx = dict(idx_item)
        updated_idx['cnt'] = [len(p_obj['A']), len(p_obj['B']), len(p_obj['V']), len(D_rows)]
        updated_idx['sum'] = [
            sum(r[4] for r in p_obj['A']),
            sum(r[2] for r in p_obj['B']),
            sum(r[2] for r in p_obj['V']),
            d_sum25
        ]
        new_pos_index.append(updated_idx)

        if is_eu and country_fish_tot25 > 0:
            eu_fish_by_country.append({
                'c': cc, 'n': idx_item['n'],
                'imp25': country_fish_tot25,
                'kz25': country_fish_kz25,
                'cn25': country_fish_cn25
            })

        if is_ca or is_ru:
            ca_cn_by_country[cc] = {
                'c': cc, 'n': idx_item['n'], 'g': idx_item['g'],
                'imp25': country_imp25,
                'cn24': country_cn24,
                'cn25': country_cn25,
                'kz25': country_kz25,
                'fish_imp25': country_fish_tot25,
                'fish_kz25': country_fish_kz25,
                'cnt': updated_idx['cnt']
            }

        if is_ru:
            ru_data = (updated_idx, per_hs_market, country_cn25, country_kz25)
        if is_uz:
            uz_data = (updated_idx, per_hs_market, country_cn25, country_kz25)

    save_js(os.path.join(DATA, 'pos', 'index.js'), 'window.POS_INDEX=', new_pos_index)
    print("Updated all 34 pos/c_*.js files and pos/index.js with Category D.")

    # -----------------------------------------------------------------------
    # 3. Multi-criteria scoring & concrete prospective selections for RU & UZ
    # -----------------------------------------------------------------------
    def score_item(cc, item):
        code = item['c']
        i25 = item['i25']
        i24 = item['i24']
        cn25 = item['cn25']
        kz25 = item['kz25']
        cat = item['cat']
        kzw = kzs.get(code, [0, 0, 0, 0])[1]
        lvl = pos_lvl.get(code, 'O')
        sanc = get_sanction(code)
        prot = get_protectionism(cc, code)

        # 1. Market size & growth (0..35)
        size_pts = min(25, math.log10(max(i25, 1)) * 3.1 - 12) if i25 > 10000 else 0
        size_pts = max(0, size_pts)
        growth = (i25 - i24) / i24 if i24 > 0 else 0
        growth_pts = 10 if growth > 0.25 else (7 if growth > 0.05 else (4 if growth >= -0.05 else 1))

        # 2. China displacement potential (0..25)
        cn_sh = cn25 / i25 if i25 > 0 else 0
        cn_pts = min(15, math.log10(max(cn25, 1)) * 2.0 - 8) if cn25 > 10000 else 0
        cn_pts = max(0, cn_pts) + (10 if cn_sh >= 0.4 else (6 if cn_sh >= 0.2 else (3 if cn_sh >= 0.05 else 0)))

        # 3. KZ production/export readiness OR greenfield value-add (0..25)
        if cat == 'A':
            # Already exporting to this market, room to scale if KZ share < 30%
            kz_sh = kz25 / i25 if i25 > 0 else 0
            prod_pts = 24 if kz_sh < 0.25 else 18
        elif cat == 'B':
            # KZ already exports to world!
            prod_pts = 22 if kzw > 1e6 else 17
        elif cat == 'V':
            # Produced in KZ, not yet exported
            prod_pts = 16
        else:
            # Category D: new production / greenfield opportunity
            prod_pts = 14 if lvl in ('M', 'H') else 10

        # 4. Value-add bonus (0..15)
        lvl_pts = 15 if lvl == 'H' else (12 if lvl == 'M' else (8 if lvl == 'L' else 4))

        raw_score = size_pts + growth_pts + cn_pts + prod_pts + lvl_pts

        # Protectionism penalty (not removed, clearly flagged)
        if prot:
            raw_score -= (22 if prot['lvl'] == 'high' else 10)
        # Sanctions penalty for active ranking (still kept in Sanctions Reserve!)
        if sanc:
            raw_score -= (18 if sanc['lvl'] == 'high' else 10)

        return max(5, min(99, round(raw_score)))

    def build_country_profile(cc, info_tuple):
        idx_item, per_hs, cn_tot25, kz_tot25 = info_tuple
        scored_all = []
        sanc_cnt = 0
        sanc_vol = 0
        prot_cnt = 0
        prot_vol = 0

        for code, item in per_hs.items():
            sanc = get_sanction(code)
            prot = get_protectionism(cc, code)
            if sanc:
                sanc_cnt += 1
                sanc_vol += item['i25']
            if prot:
                prot_cnt += 1
                prot_vol += item['i25']

            sc = score_item(cc, item)
            kzw = kzs.get(code, [0, 0, 0, 0])[1]
            h = H[h_idx_by_code[code]]
            # Compact array format:
            # [0:code, 1:ind_idx, 2:cat, 3:lvl, 4:imp24, 5:imp25, 6:cn25, 7:kz25, 8:kz_world25, 9:score, 10:sanc_lvl, 11:prot_lvl, 12:top_sup, 13:top_sh]
            row = [
                code, h[2], item['cat'], pos_lvl.get(code, 'O'),
                round(item['i24']), round(item['i25']),
                round(item['cn25']), round(item['kz25']), round(kzw),
                sc,
                sanc['lvl'] if sanc else '',
                prot['lvl'] if prot else '',
                item['top'], item['tsh']
            ]
            scored_all.append(row)

        # Top 30 overall (non-raw preferred or all by score+volume, excluding 999999)
        # Curated prospective selection: top 100 active + top 40 sanctions reserve + top 30 Category D
        active = [r for r in scored_all if not r[10] and r[5] >= 500000]
        active.sort(key=lambda r: (-r[9], -r[5]))

        reserve = [r for r in scored_all if r[10] and r[5] >= 500000]
        reserve.sort(key=lambda r: -r[5])

        cat_d = [r for r in scored_all if r[2] == 'D' and r[5] >= 100000]
        cat_d.sort(key=lambda r: -r[5])

        # Protected items top 20 so user can explicitly see RU poultry & UZ auto/flour
        protected = [r for r in scored_all if r[11] and r[5] >= 100000]
        protected.sort(key=lambda r: -r[5])

        # Merge unique curated list
        seen = set()
        curated = []
        for bucket in (active[:110], reserve[:45], cat_d[:35], protected[:20]):
            for r in bucket:
                if r[0] not in seen:
                    seen.add(r[0])
                    curated.append(r)

        # TOP-30 by industry (for all 11 real industries, ind_idx 0..10)
        by_ind = {}
        for ind_i in range(len(IND)):
            if IND[ind_i] == 'Не классифицировано':
                continue
            ind_rows = [r for r in scored_all if r[1] == ind_i and r[5] > 0]
            # Sort by import volume 2025 desc (standard TOP-30 by industry)
            ind_rows.sort(key=lambda r: -r[5])
            by_ind[str(ind_i)] = ind_rows[:30]

        # Overall TOP-30 by import volume (excluding unclassified)
        top30_imp = sorted([r for r in scored_all if r[1] != 11], key=lambda r: -r[5])[:30]
        # Overall TOP-30 most prospective (active, non-protected high score)
        top30_prosp = [r for r in active if not r[11]][:30]

        return {
            'c': cc,
            'n': idx_item['n'],
            'gen': idx_item['gen'],
            'm': idx_item['m'],
            'imp25': idx_item['imp'],
            'cn25': round(cn_tot25),
            'kz25': round(kz_tot25),
            'cnt': idx_item['cnt'],
            'sanc_cnt': sanc_cnt,
            'sanc_vol': round(sanc_vol),
            'prot_cnt': prot_cnt,
            'prot_vol': round(prot_vol),
            'top30_prosp': top30_prosp,
            'top30_imp': top30_imp,
            'curated': curated,
            'by_ind': by_ind
        }

    ru_profile = build_country_profile('643', ru_data)
    uz_profile = build_country_profile('860', uz_data)

    # -----------------------------------------------------------------------
    # 4. TOP-30 by Industry for Kazakhstan Export (world) & EU-27 Import
    # -----------------------------------------------------------------------
    kz_exp_all = []
    for code, vals in kzs.items():
        if code not in h_idx_by_code or code == '999999':
            continue
        v24, v25 = vals[0], vals[1]
        if v25 <= 0:
            continue
        h = H[h_idx_by_code[code]]
        sanc = get_sanction(code)
        # [code, ind_idx, lvl, v24, v25, sanc_lvl]
        kz_exp_all.append([code, h[2], pos_lvl.get(code, 'O'), round(v24), round(v25), sanc['lvl'] if sanc else ''])

    kz_top30_overall = sorted([r for r in kz_exp_all if r[1] != 11], key=lambda r: -r[4])[:30]
    kz_top30_by_ind = {}
    for ind_i in range(len(IND)):
        if IND[ind_i] == 'Не классифицировано':
            continue
        rows = [r for r in kz_exp_all if r[1] == ind_i]
        rows.sort(key=lambda r: -r[4])
        kz_top30_by_ind[str(ind_i)] = rows[:30]

    # EU-27 TOP-30 by industry
    eu_all = []
    for code, tot25 in eu_tot25.items():
        if code not in h_idx_by_code or code == '999999' or tot25 <= 0:
            continue
        h = H[h_idx_by_code[code]]
        sanc = get_sanction(code)
        # [code, ind_idx, lvl, tot24, tot25, cn25, kz25, kzw25, sanc_lvl]
        eu_all.append([
            code, h[2], pos_lvl.get(code, 'O'),
            round(eu_tot24.get(code, 0)), round(tot25),
            round(eu_cn25.get(code, 0)), round(eu_kz25.get(code, 0)),
            round(kzs.get(code, [0, 0, 0, 0])[1]),
            sanc['lvl'] if sanc else ''
        ])
    eu_top30_overall = sorted([r for r in eu_all if r[1] != 11], key=lambda r: -r[4])[:30]
    eu_top30_by_ind = {}
    for ind_i in range(len(IND)):
        if IND[ind_i] == 'Не классифицировано':
            continue
        rows = [r for r in eu_all if r[1] == ind_i]
        rows.sort(key=lambda r: -r[4])
        eu_top30_by_ind[str(ind_i)] = rows[:30]

    # -----------------------------------------------------------------------
    # 5. China Substitution in RU, UZ, and Central Asia (KG, TJ, TM)
    # -----------------------------------------------------------------------
    china_sub_rows = []
    for code, rec in ca_items.items():
        if code not in h_idx_by_code or code == '999999':
            continue
        if rec['cn25'] < 1000000: # >= $1M from China across RU+CA
            continue
        h = H[h_idx_by_code[code]]
        kzw = kzs.get(code, [0, 0, 0, 0])[1]
        sanc = get_sanction(code)
        prot_ru = get_protectionism('643', code)
        prot_uz = get_protectionism('860', code)
        ru_m = rec['mkts'].get('643', [0, 0, 0, 'D'])
        uz_m = rec['mkts'].get('860', [0, 0, 0, 'D'])
        ca3_cn = sum(rec['mkts'].get(c, [0, 0, 0, 'D'])[1] for c in ('417', '762', '795'))
        ca3_kz = sum(rec['mkts'].get(c, [0, 0, 0, 'D'])[2] for c in ('417', '762', '795'))
        # Best category across RU/UZ
        cats = [ru_m[3], uz_m[3]]
        best_cat = 'A' if 'A' in cats else ('B' if 'B' in cats else ('V' if 'V' in cats else 'D'))
        # [0:code, 1:ind, 2:lvl, 3:best_cat, 4:cn_tot, 5:cn_ru, 6:cn_uz, 7:cn_ca3, 8:kz_ru, 9:kz_uz, 10:kz_ca3, 11:kzw, 12:sanc, 13:prot_ru, 14:prot_uz, 15:imp_tot]
        china_sub_rows.append([
            code, h[2], pos_lvl.get(code, 'O'), best_cat,
            round(rec['cn25']), round(ru_m[1]), round(uz_m[1]), round(ca3_cn),
            round(ru_m[2]), round(uz_m[2]), round(ca3_kz), round(kzw),
            sanc['lvl'] if sanc else '',
            prot_ru['lvl'] if prot_ru else '',
            prot_uz['lvl'] if prot_uz else '',
            round(rec['imp25'])
        ])

    # Keep top 180 by China volume + top 60 where KZ already exports >$1M to world (quick wins)
    china_sub_rows.sort(key=lambda r: -r[4])
    quick_wins = sorted([r for r in china_sub_rows if r[11] >= 1000000 and not r[12]], key=lambda r: -r[4])[:80]
    seen_cs = set()
    china_sub_final = []
    for r in china_sub_rows[:160] + quick_wins:
        if r[0] not in seen_cs:
            seen_cs.add(r[0])
            china_sub_final.append(r)

    # -----------------------------------------------------------------------
    # 6. Attracting Chinese Manufacturers to KZ -> Export to EU-27
    # -----------------------------------------------------------------------
    # Focus on manufactured/processed goods (L, M, H) where EU imports heavily from China (> $50M)
    # and China has significant EU share (>= 15%)
    china_eu_candidates = []
    for r in eu_all:
        code, ind_i, lvl, t24, t25, cn25, kz25, kzw25, sanc_lvl = r
        if lvl == 'R' or ind_i == 11:
            continue
        if cn25 < 50_000_000:
            continue
        cn_sh = cn25 / t25 if t25 > 0 else 0
        if cn_sh < 0.15:
            continue
        # Driver tag based on HS chapter
        ch = code[:2]
        if ch in ('85', '84'):
            driver = 'De-risking ЕС · сборочные и компонентные производства (КНР → КЗ → ЕС)'
        elif ch in ('87',):
            driver = 'Антисубсидиарные пошлины ЕС на электромобили/компоненты из КНР'
        elif ch in ('72', '73', '76', '81'):
            driver = 'CBAM ЕС · металлургия на сырьевой и зелёной энергобазе РК'
        elif ch in ('28', '29', '31', '38', '39'):
            driver = 'Нефтехимия и химия · доступ к сырью РК + выход на рынок ЕС'
        elif ch in ('61', '62', '63', '64', '94'):
            driver = 'Лёгкая промышленность и мебель · низкие издержки и логистика Срединного коридора'
        elif ch in ('03', '16', '20', '21'):
            driver = 'Пищевая переработка · агросырьевая база РК и сертификация ЕС'
        else:
            driver = 'Диверсификация цепочек поставок ЕС (China+1) через СЭЗ Казахстана'

        # [0:code, 1:ind, 2:lvl, 3:eu_tot25, 4:cn_eu25, 5:cn_sh, 6:kz_eu25, 7:kzw25, 8:sanc, 9:driver]
        china_eu_candidates.append([
            code, ind_i, lvl, t25, cn25, round(cn_sh, 3), kz25, kzw25, sanc_lvl, driver
        ])
    china_eu_candidates.sort(key=lambda x: -x[4])

    # -----------------------------------------------------------------------
    # 7. Fish Fillet Spotlight (HS 0304*)
    # -----------------------------------------------------------------------
    eu_fish_by_country.sort(key=lambda x: -x['imp25'])
    fish_hs_rows = []
    for code, vals in eu_fish_by_hs.items():
        h = H[h_idx_by_code[code]]
        kzw = kzs.get(code, [0, 0, 0, 0])[1]
        ru_i = ru_data[1].get(code, {})
        uz_i = uz_data[1].get(code, {})
        # [0:code, 1:en, 2:eu24, 3:eu25, 4:eu_kz25, 5:eu_cn25, 6:ru25, 7:ru_kz25, 8:uz25, 9:kzw25]
        fish_hs_rows.append([
            code, h[1], round(vals[0]), round(vals[1]), round(vals[2]), round(vals[3]),
            round(ru_i.get('i25', 0)), round(ru_i.get('kz25', 0)),
            round(uz_i.get('i25', 0)), round(kzw)
        ])
    fish_hs_rows.sort(key=lambda x: -x[3])

    fish_fillet = {
        'eu_total25': round(sum(x['imp25'] for x in eu_fish_by_country)),
        'eu_kz25': round(sum(x['kz25'] for x in eu_fish_by_country)),
        'eu_cn25': round(sum(x['cn25'] for x in eu_fish_by_country)),
        'ru_total25': round(ca_cn_by_country['643']['fish_imp25']),
        'ru_kz25': round(ca_cn_by_country['643']['fish_kz25']),
        'uz_total25': round(ca_cn_by_country['860']['fish_imp25']),
        'uz_kz25': round(ca_cn_by_country['860']['fish_kz25']),
        'kz_world25': round(sum(kzs.get(h[0], [0, 0, 0, 0])[1] for h in H if h[0].startswith('0304'))),
        'top_eu_buyers': eu_fish_by_country[:15],
        'by_hs6': fish_hs_rows
    }

    prospects = {
        'ru': ru_profile,
        'uz': uz_profile,
        'kz_exp': {
            'top30_overall': kz_top30_overall,
            'by_ind': kz_top30_by_ind
        },
        'eu': {
            'imp25': round(sum(eu_tot25.values())),
            'cn25': round(sum(eu_cn25.values())),
            'kz25': round(sum(eu_kz25.values())),
            'top30_overall': eu_top30_overall,
            'by_ind': eu_top30_by_ind
        },
        'china_sub': {
            'countries': [ca_cn_by_country[c] for c in ('643', '860', '417', '762', '795')],
            'items': china_sub_final
        },
        'china_to_eu': {
            'total_cn_eu25': round(sum(eu_cn25.values())),
            'items': china_eu_candidates[:120]
        },
        'fish_fillet': fish_fillet
    }

    out_path = os.path.join(DATA, 'prospects.js')
    save_js(out_path, 'window.PROSPECTS=', prospects)
    sz = os.path.getsize(out_path) / 1024
    print(f"Saved data/prospects.js ({sz:.1f} KB).")
    print(f"  RU curated: {len(ru_profile['curated'])}, sanc_cnt={ru_profile['sanc_cnt']}, prot_cnt={ru_profile['prot_cnt']}")
    print(f"  UZ curated: {len(uz_profile['curated'])}, sanc_cnt={uz_profile['sanc_cnt']}, prot_cnt={uz_profile['prot_cnt']}")
    print(f"  China sub items: {len(china_sub_final)}")
    print(f"  China->EU localization items: {len(china_eu_candidates[:120])}")
    print(f"  Fish fillet EU25=${fish_fillet['eu_total25']/1e9:.2f}B, KZ->EU=${fish_fillet['eu_kz25']/1e6:.1f}M, KZ world=${fish_fillet['kz_world25']/1e6:.1f}M")

if __name__ == '__main__':
    main()

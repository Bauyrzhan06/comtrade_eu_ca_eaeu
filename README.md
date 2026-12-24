# Аналитика торговли ЕС, Центральной Азии и ЕАЭС

Статический аналитический портал АО «НИХ «Байтерек» на данных **UN Comtrade (2023–2025)** и **БНС РК (2020–2025)**. Работает на GitHub Pages и локально без бэкенда.

## Структура
```
index.html        главная (обзор разделов и ключевые показатели)
markets.html      импорт ЕС, ЕАЭС и ЦА: 34 рынка, поставщики, товары HS6, справка Word
eu_export.html    экспорт ЕС, ЕАЭС и ЦА: покупатели, поиск товаров HS6, поставки в КЗ
kz_export.html    экспорт Казахстана: общая картина и анализ по товару в динамике
kazakhstan.html   импорт Казахстана: поставщики, отрасли СВОД, товары HS6 (2020–2025)
positions.html    анализ товарных позиций по категориям (A, B, C, D) и анализ по рынкам
howto.html        инструкция пользователя и ссылка на PDF
assets/
  css/            base.css (общие стили + печать), landing.css, markets.css, eu_export.css,
                  kz.css, export.css, positions.css, howto.css
  js/             common.js, components.js, hints.js, charts.js, markets.js, eu_export.js,
                  kazakhstan.js, kz_export.js, kz_product.js, positions.js
  js/vendor/      chart.umd.min.js (локальная копия Chart.js 4.4.0)
  img/            логотип, favicon, фоновое изображение
data/
  common.js, index.js, m_<код>.js, s_<код>.js, ht.js   данные рынков (3_build_site.py)
  eux.js, eux_d.js, eux_full/              экспорт ЕС, ЦА и ЕАЭС (6_build_eu_export.py)
  kz_import.js, kz_import_all.js           импорт Казахстана (8_build_kz_import.py)
  kzo.js, kzo2.js, kzs.js                  экспорт Казахстана (5_build_kz_supply.py)
  kzx/index.js, kzx/c_<код>.js             экспорт КЗ по рынкам (4_build_kz_export.py)
  pos/index.js, pos/lvl.js, pos/c_<код>.js категории A, B, C, D (build_positions)
docs/
  instrukciya_polzovatelya.pdf             полная инструкция пользователя (PDF)
```

Шапка и подвал подключаются из `assets/js/components.js` — меню меняется в одном месте (массив `NAV`).
Цвета, шрифты и стили печати (`@media print`) — в `assets/css/base.css`.

## Обновление
```bash
git add .
git commit -m "update"
git push
```

## Пересборка данных
Из папки пайплайна (`comtrade_eu_ca`):
- Экспорт КЗ по рынкам: `py 4_build_kz_export.py --svod "<путь к СВОД.xlsx>" --out <путь к сайту>\data`
- Экспорт КЗ по HS6 (`data/kzs.js`): `py 5_build_kz_supply.py --svod "<путь к СВОД.xlsx>" --out <путь к сайту>\data`

Поставки Казахстана на странице «Экспорт Казахстана» и в блоке «Казахстан» — по национальной статистике РК (БНС РК, СВОД 2020–2025); импорт и экспорт 34 рынков — UN Comtrade (2023–2025).

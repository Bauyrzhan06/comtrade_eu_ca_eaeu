# Импорт ЕС, Центральной Азии и ЕАЭС

Статический сайт на данных UN Comtrade (2024–2025). Работает на GitHub Pages и локально.

## Структура
```
index.html        главная (лендинг)
markets.html      рынки: страны, поставщики, товары HS6
kazakhstan.html   импорт Казахстана
kz_export.html    экспорт Казахстана
assets/
  css/   base.css (общие стили), landing.css, markets.css, kz.css, export.css
  js/    common.js (утилиты), components.js (шапка и подвал),
         charts.js, markets.js, kazakhstan.js, kz_export.js
  img/   логотип и favicon
data/
  common.js, index.js, c_<код>.js, ht.js   данные рынков (создаёт 3_build_site.py)
  kz_import.js                             данные страницы «Импорт Казахстана»
  kzx/index.js, kzx/c_<код>.js             экспорт КЗ по HS6 (создаёт 4_build_kz_export.py)
```
Шапка и подвал подключаются из `assets/js/components.js` — меню меняется в одном месте (массив NAV).
Цвета и шрифты — в начале `assets/css/base.css`.

## Обновление
```
git add .
git commit -m "update"
git push
```

## Данные «Экспорт Казахстана»
Пересобрать из папки пайплайна (comtrade_eu_ca):
```
py 4_build_kz_export.py --svod "<путь к СВОД.xlsx>" --out <путь к сайту>\data
```
Берёт data/<код>.csv (импорт стран по партнёрам и HS6) и kz_export_hs6.csv (экспорт КЗ в мир).

### data/kzs.js — Казахстан на экране товара
Экспорт Казахстана по HS6 — в мир и на каждый рынок сайта (доллары и тонны) — из национальной статистики РК («01-СВОД за 2020-2025 гг.xlsx», лист massive). Используется в блоках «Итого по регионам» и «Экспорт Казахстана» на markets.html.
Пересборка: `py 5_build_kz_supply.py --svod "<путь к СВОД.xlsx>" --out <папка сайта>\data`

Поставки Казахстана на странице «Экспорт КЗ» и в блоке «Экспорт Казахстана» — по национальной статистике РК (СВОД 2020–2025); импорт стран — UN Comtrade. Рядом показана цифра КЗ по данным самой страны-импортёра.

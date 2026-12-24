/* ============================================================
   components.js — общая шапка и подвал для всех страниц
   На странице нужны два пустых блока:
     <div id="app-header" data-active="markets"></div>
     <div id="app-footer"></div>
   data-active: index | markets | kazakhstan | kz_export | eu_export | positions | howto
   Чтобы добавить пункт меню — допишите его в массив NAV.
   ============================================================ */
(function () {
  'use strict';

  var NAV = [
    ['index',      'index.html',      'Главная', 'Обзор разделов сайта, ТОП-30 товаров и источники данных'],
    ['prospects',  'prospects.html',  'ТОП-30 и выборка', 'ТОП-30 по отраслям, рынки РФ и Узбекистана, замещение Китая, локализация КНР→ЕС, рыбное филе, санкции и бенчмарк ВБ'],
    ['markets',    'markets.html',    'Импорт ЕС, ЕАЭС&nbsp;и&nbsp;ЦА', 'Что и откуда ввозят страны ЕС, ЕАЭС и Центральной Азии: поставщики, товары, цены'],
    ['eu_export',  'eu_export.html',  'Экспорт ЕС, ЕАЭС&nbsp;и&nbsp;ЦА', 'Что и куда экспортируют страны ЕС, ЕАЭС и Центральной Азии'],
    ['kz_export',  'kz_export.html',  'Экспорт Казахстана', 'Куда и что Казахстан поставляет: покупатели, отрасли, товары в динамике'],
    ['kazakhstan', 'kazakhstan.html', 'Импорт Казахстана', 'Что и из каких стран ввозит Казахстан: поставщики, отрасли, товары'],
    ['positions',  'positions.html',  'Позиции A·B·C·D', 'Расширенная классификация A, B, C и D (новые производства), санкционный резерв и анализ по рынкам'],
    ['howto',      'howto.html',      'Инструкция', 'Как пользоваться сайтом, откуда данные и как считаются показатели']
  ];

  function header(active) {
    var links = NAV.map(function (n) {
      return '<a href="' + n[1] + '"' + ' data-hint="' + n[3] + '"' + (n[0] === active ? ' aria-current="page"' : '') + '>' + n[2] + '</a>';
    }).join('');
    return '' +
      '<header class="site-header"><div class="container site-header__inner">' +
        '<a class="brand" href="index.html" aria-label="Холдинг «Байтерек» — на главную">' +
          '<img class="brand__logo" src="assets/img/baiterek_logo.png" alt="Холдинг «Байтерек»">' +
          '<span class="brand__sep" aria-hidden="true"></span>' +
          '<span class="brand__prod"><b>Аналитика торговли</b>ЕС · ЦА · ЕАЭС</span>' +
        '</a>' +
        '<nav class="nav" id="main-nav" aria-label="Основное меню">' + links + '</nav>' +
        '<button class="burger" type="button" aria-label="Меню" aria-expanded="false" aria-controls="main-nav"><span></span></button>' +
      '</div></header>';
  }

  function footer() {
    return '' +
      '<footer class="site-footer"><div class="container site-footer__inner">' +
        '<span>Источники данных: <b>UN Comtrade</b> · 2023–2025, <b>БНС РК</b> · 2020–2025</span>' +
        '<nav aria-label="Разделы">' +
          NAV.map(function (n) { return '<a href="' + n[1] + '" data-hint="' + n[3] + '">' + n[2] + '</a>'; }).join('') +
        '</nav>' +
        '<p class="site-footer__note"><b>Дисклеймер.</b> Материалы сайта носят информационно-аналитический характер и не являются официальной позицией АО «НИХ «Байтерек», официальной статистикой или рекомендацией к принятию коммерческих и инвестиционных решений. Данные получены из открытых источников и могут пересматриваться. Расчётные показатели носят оценочный характер. <a href="howto.html#disclaimer">Подробнее</a></p>' +
        '<div class="site-footer__copy">© 2026 АО «НИХ «Байтерек». Все права защищены</div>' +
      '</div></footer>';
  }

  var h = document.getElementById('app-header');
  if (h) {
    h.outerHTML = header(h.getAttribute('data-active'));
    var burger = document.querySelector('.burger');
    var nav = document.getElementById('main-nav');
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', String(open));
    });
  }
  var f = document.getElementById('app-footer');
  if (f) f.outerHTML = footer();
})();

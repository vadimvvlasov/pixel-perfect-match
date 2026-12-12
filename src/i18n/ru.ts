// Every UI string, in Russian; numbers and dates through Intl (ru-RU).
import type { Price } from "@/lib/estimate";
import type { Figures, Role, VariantId } from "@/services/api";

export const ru = {
  about: "О проекте",
  entry: {
    title: "Границы полей из космоса",
    description: "Контуры каждого поля по снимкам Sentinel-2 — для любого региона, за минуты на ячейку 10 × 10 км",
    demo: "Смотреть демо",
    facts: [["N", "ячеек посчитано"], ["N", "полей найдено"], ["3", "страны"]],
    usesTitle: "Поля для ваших задач",
    uses: ["Мониторинг посевов", "Страхование и оценка рисков", "Кадастр и учёт земель"],
    key: "Ключ доступа",
    keyDisclosure: "Вход по ключу",
    login: "Войти",
    author: "Автор — <имя>",
    email: "Почта",
    satelliteCredit: "Спутниковые снимки © Esri и поставщики данных",
    stack: "React, MapLibre, Cloudflare Workers, PostGIS, Python, PyTorch on GPU",
    how: "Как это работает.",
    pipeline: "Конвейер fieldsr — собственная разработка.",
    steps: [
      ["Снимки.", "За выбранный сезон собираем все снимки Sentinel-2 над ячейкой и отбрасываем облачные."],
      ["Детализация.", "Повышаем разрешение снимков с 10 до 2,5 м, чтобы различать узкие поля и межи."],
      ["Границы.", "Нейросеть находит границы полей на каждом снимке, результаты сводятся по всему сезону: поле видно, даже если на части дат оно скрыто облаками или выглядит иначе."],
      ["Контуры.", "Границы превращаются в чистые полигоны с площадью; их можно скачать в GeoJSON, GeoPackage или Parquet."],
    ],
    methods: "Способов расчёта несколько: точнее или быстрее, их можно сравнить на одной ячейке.",
  },
  notFound: "Страница не найдена",
  notFoundText: "Этой страницы нет или она была перемещена.",
  home: "На карту",
  loadError: "Не удалось открыть страницу",
  loadErrorText: "Попробуйте ещё раз или вернитесь на карту.",
  title: "Поля по клику",
  subtitle: "Границы полей из космоса",
  /** After «Понятно»: one line instead of the steps. `[[term|text]]` is a term with an explanation on hover. */
  explanation:
    "Кликните по карте — по безоблачным снимкам [[sentinel|Sentinel-2]] за [[season|сезон]] найдём контуры полей в [[cell|ячейке 10 км]] вокруг точки",
  /** The first visit: how it works, in three steps (`[[term|text]]` as in `explanation`). */
  onboarding: {
    title: "Как это работает",
    steps: [
      ["Выберите место", "Кликните по карте или найдите город, штат или регион в поиске (⌘K)."],
      [
        "Запустите расчёт",
        "Выберите [[season|сезон]] и нажмите «Найти поля». [[cell|Ячейка 10 км]] считается на сервере несколько минут: вкладку можно закрыть, о готовности сообщим.",
      ],
      [
        "Смотрите поля",
        "Контуры появятся на карте, их можно скачать. Уже посчитанное — в «Посчитано», ваши запросы — в «Мои расчёты».",
      ],
    ] as [string, string][],
    done: "Понятно",
    reopen: "Как это работает?",
  },
  guestExplanation: "Откройте пример в «Посчитано», сравните способы расчёта и оставьте заявку на свой регион",
  guestOnboarding: {
    steps: [
      ["Откройте пример", "Во вкладке «Посчитано» выберите регион и [[cell|ячейку]]: её поля появятся на карте."],
      ["Посмотрите и сравните", "Изучите контуры, площади и размеры полей. Сравните разные способы расчёта одной ячейки."],
      ["Оставьте заявку", "Расскажите, какой регион нужен вам: выбранные точка и [[season|сезон]] уже будут в заявке."],
    ] as [string, string][],
  },
  /** What a term means: a tooltip on the dotted words. */
  terms: {
    cell: "Карта поделена на квадраты 10 × 10 км. Считается вся ячейка: найдутся все поля в ней, а не только то, по которому кликнули.",
    season:
      "Время роста культур: в северном полушарии 1 марта – 30 сентября, в южном 1 сентября – 31 марта. Из сезона берутся самые безоблачные снимки.",
    sentinel: "Спутники Европейского космического агентства: снимают каждое место раз в несколько дней, 10 м на пиксель. Снимки бесплатные.",
    catalog: "Ячейки, которые уже посчитаны: их поля открываются сразу, без нового расчёта.",
    estimate: "Сколько стоило бы посчитать весь регион на своих серверах в AWS: число ячеек × время расчёта одной ячейки.",
    method: "Как снимки превращаются в контуры полей: модель и подготовка снимков. По умолчанию — проверенный способ, менять его не нужно.",
  },
  mapHint: "Кликните по карте, чтобы выбрать место",
  /** Under the variant cards, for the chosen one: where its quality is known. */
  qualityNote: {
    fieldsr: "Глобальная модель fieldsr обучена на полях США, Бразилии и России: в других регионах качество не проверено.",
    "sen2sr-da": "Качество проверялось только на полях США: в других регионах оно может быть другим.",
    "tci-da": "Качество проверялось только на полях США: в других регионах оно может быть другим.",
  } as Record<VariantId, string>,
  where: "Где",
  when: "Когда",
  point: "Точка (широта, долгота)",
  placeholder: "кликните по карте или вставьте 44.91280, -90.77650",
  coordinateError: "Не понял координаты: нужно «широта, долгота», например 44.91280, -90.77650",
  seasonField: "Сезон",
  seasonHint: {
    north: "Северное полушарие: 1 марта – 30 сентября. Берутся самые безоблачные снимки сезона.",
    south: "Южное полушарие: 1 сентября – 31 марта. Берутся самые безоблачные снимки сезона.",
  },
  customDates: "Свои даты",
  customDatesHint: "Вместо сезона — одна дата или свой интервал.",
  backToSeason: "Вернуть сезон",
  single: "Одна дата",
  interval: "Интервал",
  start: "Начало",
  end: "Конец",
  intervalDisabled: "Интервал появится, когда раннер научится выбирать лучший снимок за период",
  dateOrder: "Начало интервала позже конца",
  dateLength: "Интервал — не больше года",
  dateInvalid: "Даты — с 2017-01-01 по сегодня",
  dateRequired: "Укажите даты",
  rateLimit: "Слишком много запросов: дождитесь завершения текущих и повторите",
  submit: "Найти поля",
  guestSubmit: "Посчитать эту точку",
  guestSubmitHint: "В демо расчёт не запускается: точка и сезон перейдут в заявку.",
  guestCell: "Ячейка 10 × 10 км вокруг точки",
  guestCellTime: (duration: string) => `≈ ${duration} на ячейку`,
  calculating: "Идёт расчёт…",
  choosePoint: "Сначала выберите точку на карте",
  empty: "Кликните по карте, чтобы выбрать точку",
  emptyHistory: "Здесь появятся ваши расчёты",
  history: "Мои расчёты",
  tabsLabel: "Разделы",
  tabCalc: "Расчёт",
  tabCatalog: "Посчитано",
  tabJobs: "Мои расчёты",
  back: "Назад",
  backHint: "Назад к разделу (Esc): поля уберутся с карты",
  detailJob: "Расчёт",
  detailResult: "Результат",
  activeJobs: (n: number) => `${n} в работе`,
  jobReady: (cell: string) => `Готово: ${cell}`,
  jobFailed: (cell: string) => `Не удалось: ${cell}`,
  showJob: "Показать",
  activeTitle: (n: number) => `Расчётов в работе: ${n}`,
  activeSplit: (running: number, queued: number) => `считается ${running} · в очереди ${queued}`,
  activeShow: "Показать расчёты в работе",
  activeHint: "Вкладку можно закрыть: расчёт идёт на сервере, результат появится в «Мои расчёты»",
  catalog: "Посчитано",
  guestCatalogIntro: "Примеры: поля, найденные по снимкам Sentinel-2. Откройте ячейку, чтобы увидеть контуры и цифры.",
  catalogCounter: "Рассчитанных ячеек всего",
  catalogEmpty: "Пока ничего не посчитано. Выберите точку на карте и запустите расчёт — ячейка появится здесь.",
  catalogElsewhere: "Вне регионов",
  catalogOfRegion: "Рассчитано ячеек из всех ячеек 10 км в регионе",
  of: "из",
  catalogSelect: "Выбрать",
  catalogSelectHint: "Отметить ячейки, чтобы удалить их результаты",
  catalogSelectDone: "Готово",
  catalogDelete: (n: number) => `Удалить: ${formatCells(n)}`,
  deleteResult: "Удалить результат",
  deleteHint: "Результат скроется у всех: с карты, из «Посчитано» и из «Мои расчёты». Его можно вернуть в течение 30 дней.",
  deleted: (n: number) => (n === 1 ? "Результат удалён" : `Удалено результатов: ${n}`),
  restore: "Вернуть",
  restored: (n: number) => (n === 1 ? "Результат возвращён" : `Возвращено результатов: ${n}`),
  deleteFailed: "Не удалось удалить",
  hideJob: "Убрать из списка",
  hideJobHint: "Расчёт без результата пропадёт из «Мои расчёты» (только у вас). Лимит расчётов в сутки он по-прежнему занимает.",
  hidden: (n: number) => (n === 1 ? "Расчёт убран из списка" : `Убрано расчётов: ${n}`),
  unhidden: (n: number) => (n === 1 ? "Расчёт снова в списке" : `Возвращено расчётов: ${n}`),
  hideFailed: "Не удалось убрать расчёт",
  unhideFailed: "Не удалось вернуть расчёт",
  restoreFailed: "Не удалось вернуть: прошло больше 30 дней или нет связи",
  estimate: "Оценка",
  estimateCountry: "Страна",
  estimateRegion: "Регион",
  estimateWholeCountry: "Вся страна",
  estimateChoose: "Выберите регион — или точку на карте.",
  estimateNoFigures: "Нет оценки: эта версия модели ещё не измерена.",
  estimateGpu: "AWS с GPU",
  estimateCpu: "AWS без GPU",
  estimateRunpod: "RunPod RTX A5000",
  estimateNote: "Оценка по времени расчёта на сервере демо (RTX 3090), без запуска на AWS и RunPod; цена — по требованию (on-demand). RunPod: 0,16 $/ч, 24 ГБ.",
  newRequest: "Новый запрос",
  status: {
    queued: "В очереди",
    locating: "Ищу ячейку и снимок",
    waiting_gpu: "Жду GPU",
    running: "Считаю поля",
    done: "Готово",
    failed: "Ошибка",
    no_scene: "Нет чистого снимка",
    cancelled: "Отменена",
  },
  jobStages: "Стадии расчёта",
  jobStage: {
    fetch: "Снимки",
    predict: "Модель",
    finish: "Поля",
    upload: "Сохранение",
  } as Record<string, string>,
  jobStageHint: {
    fetch: "Поиск снимков, выбор дат, загрузка, маска облаков",
    predict: "Сверхразрешение и модель (на GPU)",
    finish: "Слияние дат, отдельные поля, векторизация",
    upload: "Результат и файлы для скачивания уходят на сервер",
  } as Record<string, string>,
  cancel: "Отменить расчёт",
  cancelConfirm: "Остановить расчёт? Посчитанное к этому моменту не сохранится.",
  cancelYes: "Да, отменить",
  cancelNo: "Нет",
  cancelFailed: "Не удалось отменить расчёт",
  message: {
    "scene found": "Безоблачный снимок найден",
    "already computed": "Результат уже рассчитан",
    "no clear scene within ±30 days": "Нет безоблачного снимка в пределах ±30 дней",
    "cell located": "Ячейка найдена",
    "no clear images in the interval": "Нет безоблачных снимков в интервале",
    "imagery download failed": "Сбой загрузки снимков Sentinel-2. Попробуйте ещё раз.",
    "cancelled by the user": "Расчёт отменён",
  },
  cell: "Ячейка",
  scene: "снимок",
  method: "Способ расчёта",
  /** The simple form's one line about the model; the variant cards are behind «Подробнее». */
  model: "Модель",
  modelAbout: "О модели",
  /** The model line's name of a variant; a variant without one shows its catalog title. */
  modelName: { fieldsr: "глобальная (США, Бразилия, Россия)" } as Partial<Record<VariantId, string>>,
  methodAbout: "О способе расчёта",
  guestVariants: {
    "sen2sr-da": { name: "Точный", description: "Более детальные контуры по особенно чётким спутниковым снимкам." },
    fieldsr: { name: "Сезонный", description: "Контуры полей по нескольким снимкам за выбранный сезон." },
    "tci-da": { name: "Быстрый", description: "Быстрый просмотр границ по снимкам в естественных цветах." },
  } as Record<VariantId, { name: string; description: string }>,
  /** The folded expert part of the form: the variant cards, weeks per bin. */
  more: "Подробнее",
  variantDefault: "по умолчанию",
  unavailable: { "runner offline": "раннер офлайн", "not served by the runner": "раннер сейчас не считает этим способом" },
  gpuBusy: "GPU занята, расчёт начнётся позже",
  /** A variant whose version fieldsr has not measured yet. */
  figuresNone: "качество и время этой версии ещё не измерены",
  runnerOffline: "Раннер офлайн: задача подождёт в очереди и начнётся, когда он вернётся.",
  variantNotServed: "Раннер сейчас не считает этим способом: выберите другой",
  variantsFailed: "Не удалось загрузить способы расчёта: задача пойдёт способом по умолчанию.",
  version: "версия",
  fields: "полей",
  download: "Скачать",
  guestDownloads: "Скачать GeoJSON, GeoPackage, Parquet — после заявки",
  downloadName: { geojson: "GeoJSON", gpkg: "GeoPackage", parquet: "GeoParquet" },
  downloadHint: {
    geojson: "Контуры полей с площадью (area_ha) и стороной обрезки (edges)",
    gpkg: "Для QGIS и ArcGIS: слой fields со всеми атрибутами fieldsr",
    parquet: "Исходный файл fieldsr: GeoParquet (fiboa), все атрибуты",
  },
  hectare: "га",
  disconnected: "Нет связи с сервером, повторяю…",
  auth: "Нет доступа: откройте ссылку из приглашения ещё раз",
  expired: "Срок тестового доступа истёк",
  expiredHint: "Чтобы продолжить, попросите новую ссылку у владельца сервиса.",
  login: "Войти",
  guestAccount: "Гостевой просмотр",
  loginByKey: "Войти по ключу",
  guestBanner: "Демо-режим: смотрите готовые примеры. Свой регион посчитаем по заявке.",
  guestDemoShort: "Демо-режим",
  guestBannerCollapse: "Свернуть пояснение демо",
  leadCta: "Оставить заявку",
  leadTitle: "Оставить заявку",
  leadDescription: "Расскажите, какие поля и регион вам нужны. Мы ответим на указанную почту.",
  leadName: "Имя",
  leadEmail: "Email",
  leadEmailPlaceholder: "name@company.com",
  leadCompany: "Компания (необязательно)",
  leadPurpose: "Задача",
  leadPurposes: {
    monitoring: "Мониторинг полей",
    insurance: "Страхование / оценка рисков",
    cadastre: "Земельный кадастр",
    research: "Исследование",
    other: "Другое",
  },
  leadRegion: "Регион или точка",
  leadRegionPlaceholder: "Страна, регион или координаты",
  leadComment: "Комментарий (необязательно)",
  leadCommentPlaceholder: "Площадь, сроки или другие детали",
  leadSubmit: "Отправить заявку",
  leadSending: "Отправляем…",
  leadSent: "Заявка отправлена",
  leadSentHint: "Ответим на email в течение 1–2 рабочих дней: пришлём ссылку с тестовым доступом.",
  leadRateLimit: "Слишком много заявок с этого адреса, попробуйте завтра",
  leadConsent: "Согласен на обработку данных для ответа на заявку",
  leadConsentRequired: "Подтвердите согласие на обработку данных",
  leadNameRequired: "Укажите имя",
  leadEmailInvalid: "Укажите корректный email",
  leadCommentLimit: "Комментарий — не более 1000 символов",
  leadTextTooLong: "Текст слишком длинный",
  leadPurposeInvalid: "Выберите задачу",
  leadAuthHint: "Заявка доступна без входа. Проверьте данные и отправьте её ещё раз.",
  retry: "Повторить",
  satellite: "Спутник",
  satelliteSource: "Esri World Imagery",
  sentinel: "Sentinel-2",
  resolution: "10 м / пиксель",
  layers: "Слои карты",
  fieldLayer: "Контуры полей",
  cellLayer: "Рассчитанные ячейки",
  labels: "Подписи",
  selected: "Выбранная ячейка",
  zoomIn: "Приблизить",
  zoomOut: "Отдалить",
  locate: "К выбранной точке",
  collapse: "Свернуть панель",
  account: "Аккаунт",
  logout: "Выйти",
  appVersion: "Версия",
  expand: "Развернуть панель",
  zoom: "зум",
  copied: "Скопировано",
  copy: "Скопировать координаты",
  cursorHint: "Наведите курсор на карту",
  search: "Поиск по карте",
  searchPlaceholder: "Город, штат или регион, координаты, номер ячейки…",
  recent: "Недавние запросы",
  go: "Перейти к точке",
  noResults: "Ничего не найдено",
  searchRegions: "Штаты и регионы",
  searchPlaces: "Города и посёлки",
  searchingPlaces: "Ищу города…",
  placesFailed: "Поиск городов сейчас недоступен",
  placesCredit: "Города: Photon, © OpenStreetMap",
  shortcuts: "Быстрые действия",
  keyboard: "Клавиши",
  close: "Закрыть",
  helpNew: "Новый запрос",
  helpSearch: "Поиск точки или ячейки",
  helpClose: "Закрыть окно",
  webgl: "Карта не может отрисоваться: браузер не даёт WebGL",
  webglHelp:
    "Включите аппаратное ускорение и перезапустите браузер: Chrome / Brave / Edge — Настройки → Система → «Использовать графическое ускорение»; Firefox — Настройки → Основные → Производительность. Или откройте сайт в другом браузере.",
  loading: "Загрузка…",
  ready: "Готово к расчёту",
  progress: "Обычно несколько минут на ячейку. Можно не ждать: сообщу, когда будет готово",
  resultsReady: "Контуры полей готовы",
  totalArea: "Площадь",
  medianArea: "Медиана",
  cutFields: "На краю ячейки",
  cutFieldsHint: "Поля, обрезанные границей ячейки: продолжаются в соседней",
  cutFieldNote: "продолжается в соседней ячейке",
  sizeHistogram: "Размеры полей, га",
  copyVersion: "Скопировать версию",
  failedToast: "Не удалось рассчитать поля",
  role: { owner: "Владелец", member: "Участник", tester: "Тестовый доступ", guest: "Гостевой просмотр" },
  testerUntil: "Тестовый доступ до",
  jobsLeft: "осталось задач на сутки",
  overview: "Обзор",
  scale: "км",
  demo: "MOCK",
  date: "Дата снимка",
  calendar: "Открыть календарь",
  presetYear: "Год пресетов",
  season: "Сезон США (1 мар – 30 сен)",
  year: "Весь год",
  binWeeks: "Недель в бине",
  allDates: "все даты",
  binHint: "Из каждого бина берётся самый безоблачный снимок; 0 — все безоблачные даты. Бин крупнее — меньше снимков и быстрее расчёт.",
  binAuto: "Сейчас — по длине интервала.",
  design: "Оформление · Поля по клику",
  tokens: "Цвета",
  controls: "Элементы",
  tabs: "Вкладки панели",
  typography: "Типографика",
  badges: "Статусы",
  cards: "Результаты",
  notifications: "Уведомления",
  skeletons: "Загрузка",
  fieldsr: "fieldsr",
  sen2sr: "sen2sr-da",
  tci: "tci-da",
  networkError: "Не удалось загрузить данные",
  runLog: "Журнал запуска",
  compareWith: "Сравнить с другим результатом",
  compareNone: "Других результатов этой ячейки нет: посчитайте её другим способом расчёта или за другие даты.",
  compare: "Сравнение",
  compareStop: "Закончить сравнение",
  overlay: "Наложение",
  swipe: "Шторка",
  swipeHint: "Слева от шторки — этот результат, справа — сравниваемый.",
  shownResult: "Этот",
  comparedResult: "Другой",
  datesRow: "Даты",
  imagesRow: "Снимков",
  fieldsRow: "Полей",
  foundInOther: "Есть в другом",
  foundInOtherHint: "Доля полей, внутри которых лежит поле другого результата (по точке внутри поля)",
  comparedLayer: "Сравниваемый результат",
  runLogUnavailable: "Журнал недоступен: результат посчитан до журналов",
  candidates: "Найдено снимков",
  chosenDates: "Выбрано дат",
  bin: "Бин",
  totalTime: "Время расчёта",
  dateColumn: "Дата",
  cloudColumn: "Облака",
  validColumn: "Данные",
  instead: "вместо",
  failedReads: "Сбои чтения",
  replacedBy: "заменена на",
  binDropped: "бин пропущен",
  notConsidered: "дата не рассматривалась",
  dropped: "Отброшенные даты",
  stageTimes: "Время по стадиям",
  stages: {
    search: "поиск снимков",
    select: "выбор дат",
    download: "загрузка",
    cloud: "маска облаков",
    images: "композиты",
    enhance: "суперразрешение",
    encode: "кодирование",
    model: "модель",
    fuse: "слияние",
    instances: "отдельные поля",
    postprocess: "векторизация",
    write: "запись",
  } as Record<string, string>,
};
/** "15 июля 2021 г." (short: "15 июл. 2021 г."); anything that is not a date is shown as it is. */
export function formatDate(d: string, short = false) {
  const date = new Date(`${d}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return String(d ?? "");
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: short ? "short" : "long", year: "numeric", timeZone: "UTC" }).format(date);
}
export const formatRange = (s: string, e: string) =>
  s === e ? formatDate(s, true) : `${formatDate(s, true)} – ${formatDate(e, true)}`;
/** "30.06.25–30.07.25", "14.07.21": a result's dates where room is short (the comparison table). */
export function formatCompactDates(r: { scene_date: string | null; start_date: string | null; end_date: string | null }) {
  const f = (d: string) => new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  if (r.scene_date) return f(r.scene_date);
  if (!r.start_date || !r.end_date) return "—";
  return r.start_date === r.end_date ? f(r.start_date) : `${f(r.start_date)}–${f(r.end_date)}`;
}
const plural = new Intl.PluralRules("ru-RU");
/** "1 снимок", "3 снимка", "7 снимков". */
export const formatImages = (n: number) =>
  `${n} ${{ one: "снимок", few: "снимка" }[plural.select(n) as "one" | "few"] ?? "снимков"}`;
/** "1 ячейка", "3 ячейки", "12 ячеек". */
export const formatCells = (n: number) =>
  `${n.toLocaleString("ru-RU")} ${{ one: "ячейка", few: "ячейки" }[plural.select(n) as "one" | "few"] ?? "ячеек"}`;
/** A computed cell of the catalogue: «по 30 сент. 2025 г. · 3 результата». */
export function formatCatalogCell(c: { end_date: string | null; results: number }) {
  const n = c.results;
  const results = n > 1 ? `${n} ${{ one: "результат", few: "результата" }[plural.select(n) as "one" | "few"] ?? "результатов"}` : "";
  return [c.end_date ? `по ${formatDate(c.end_date, true)}` : "", results].filter(Boolean).join(" · ");
}
/** When a result's imagery is from: its one scene (v1), else its interval and how many images (pipeline). */
export function formatResultDates(r: { scene_date: string | null; start_date: string | null; end_date: string | null; n_images: number | null }, short = false) {
  if (r.scene_date) return short ? formatDate(r.scene_date, true) : `${ru.scene} ${formatDate(r.scene_date)}`;
  const range = r.start_date && r.end_date ? formatRange(r.start_date, r.end_date) : "";
  return r.n_images == null || short ? range : `${range} · ${formatImages(r.n_images)}`;
}
export const formatArea = (a: number) =>
  `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(a)}\u00a0${ru.hectare}`;
/** A job's dates; jobs from before the interval have only `date`. */
/** A queued job's place: «следующая» or «перед ней 3 задачи» (of everyone, queued or in progress). */
export const formatQueueAhead = (n: number) =>
  n === 0 ? "следующая в очереди" : `перед ней ${n} ${{ one: "задача", few: "задачи" }[plural.select(n) as "one" | "few"] ?? "задач"}`;

export const formatJobDates = (j: { date: string; start_date?: string; end_date?: string }) =>
  formatRange(j.start_date ?? j.date, j.end_date ?? j.date);
/** "Недель в бине: 2", "Недель в бине: 0 (все даты)". */
export const formatBinWeeks = (n: number) => `${ru.binWeeks}: ${n}${n === 0 ? ` (${ru.allDates})` : ""}`;
/** "1 нед.", "все даты", "10 дн." (a bin that is not whole weeks). */
export const formatBinDays = (days: number) => (days === 0 ? ru.allDates : days % 7 === 0 ? `${days / 7} нед.` : `${days} дн.`);
/** A fraction 0..1 as "4,2 %". */
export const formatPercent = (f: number) =>
  new Intl.NumberFormat("ru-RU", { style: "percent", maximumFractionDigits: 1 }).format(f);
/** "0,4 с", "42 с", "4 мин 12 с", "1 ч 5 мин". */
export function formatDuration(seconds: number) {
  if (seconds < 10) return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(seconds)} с`;
  const s = Math.round(seconds);
  if (s < 60) return `${s} с`;
  if (s < 3600) return `${Math.floor(s / 60)} мин${s % 60 ? ` ${s % 60} с` : ""}`;
  const m = Math.round(s / 60);
  return `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ""}`;
}
const usd = (x: number) =>
  new Intl.NumberFormat("ru-RU", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x);
/** A total: whole dollars from 10 $ («1 234 $»), cents below («4,20 $»). */
export const formatUsd = (x: number) =>
  x >= 10 ? new Intl.NumberFormat("ru-RU", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(x) : usd(x);
/** «≈ 1 520 ячеек за сезон». */
export const formatSeasonCells = (n: number) => `≈ ${formatCells(n)} за сезон`;
/** A price's hint: «spot ≈ 55 $ · g4dn.2xlarge · ≈ 217 ч работы · цены на 24 нояб. 2026 г.». */
export function formatPriceHint(p: Price) {
  const hours = p.hours === null ? null : `≈ ${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: p.hours < 10 ? 1 : 0 }).format(p.hours)} ч работы`;
  return [p.spotUsd === null ? null : `spot ≈ ${formatUsd(p.spotUsd)}`, p.instance, hours, `цены на ${formatDate(p.pricesDate, true)}`].filter(Boolean).join(" · ");
}
/** Under the submit button: «Ячейка за сезон ≈ 0,11 $ на AWS · 0,02 $ на RunPod» (either may be missing). */
export function formatCellPrice(aws: Price | null, runpod: Price | null) {
  const parts = [aws && `${usd(aws.onDemandUsd)} на AWS`, runpod && `${usd(runpod.onDemandUsd)} на RunPod`].filter(Boolean);
  return `Ячейка за сезон ≈ ${parts.join(" · ")}`;
}
const score = (x: number) => new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(x);
const minutes = (s: number) => Math.max(1, Math.round(s / 60));

/** A variant card's line of figures: «S 0,535 · ячейка за сезон 3–9 мин · AWS ≈ 0,11 $». */
export function formatFiguresShort(f: Figures) {
  const parts = [];
  if (f.quality) parts.push(`S ${score(f.quality.S)}`);
  if (f.time_x99) parts.push(`ячейка за сезон ${minutes(f.time_x99.warm_s)}–${minutes(f.time_x99.cold_s)} мин`);
  if (f.cost_aws) parts.push(`AWS ≈ ${usd(f.cost_aws.on_demand_usd)}`);
  return parts.join(" · ");
}

/** The chosen variant's figures in full: what was measured, where and when. */
export function formatFiguresLong(f: Figures) {
  const parts = [];
  if (f.quality) {
    const q = f.quality;
    parts.push(
      `Качество S ${score(q.S)} на ${q.cells} эталонных ячейках США (больше — лучше): ` +
        `разрезано или пропущено ${formatPercent(q.cut + q.missed)} полей.`,
    );
  }
  if (f.time_x99) {
    const t = f.time_x99;
    parts.push(
      `Ячейка ${t.cell} за ${formatRange(t.start, t.end)} на сервере демо: ${formatDuration(t.warm_s)}, если снимки ` +
        `уже скачаны, ${formatDuration(t.cold_s)} — если нет.`,
    );
  }
  if (f.cost_aws) {
    const c = f.cost_aws;
    parts.push(`На AWS (${c.instance}) такая ячейка стоила бы ≈ ${usd(c.on_demand_usd)}, spot ≈ ${usd(c.spot_usd)} — оценка по времени выше.`);
  }
  const date = f.quality?.date ?? f.time_x99?.date;
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) parts.push(`Измерено ${formatDate(date, true)}`); // «… 2026 г.»: the period is there
  return parts.join(" ");
}

/** fieldsr's decision on a candidate date (`RunLog.selection`) in Russian; one it does not know as it is. */
export function formatDecision(reason: string) {
  let m = /^cloud ([\d.]+) >= /.exec(reason);
  if (m) return `облачность ${formatPercent(Number(m[1]))}`;
  m = /^valid ([\d.]+) <= /.exec(reason);
  if (m) return `данные только на ${formatPercent(Number(m[1]))} ячейки`;
  m = /^bin \d+: clearer date (\d{4}-\d{2}-\d{2})/.exec(reason);
  if (m) return `в том же бине чище ${formatDate(m[1], true)}`;
  if (reason.startsWith("selected")) return "выбрана";
  if (reason.startsWith("SCL read failed")) return "не прочиталась маска облаков";
  return reason;
}
/** "задачи" after "не больше 1 / 21", else "задач". */
const jobsGenitive = (n: number) => (plural.select(n) === "one" ? "задачи" : "задач");

/** A server error for the person: the job limits in Russian, anything else as it is. */
export function errorText(message: string) {
  let m = /^at most (\d+) jobs in progress per user$/.exec(message);
  if (m) return `Не больше ${m[1]} ${jobsGenitive(Number(m[1]))} в работе одновременно: дождитесь окончания текущей`;
  m = /^at most (\d+) jobs per 24 hours per user$/.exec(message);
  if (m) return `Не больше ${m[1]} ${jobsGenitive(Number(m[1]))} за сутки: лимит исчерпан, попробуйте позже`;
  m = /^the queue is full: at most (\d+) jobs wait for the runner$/.exec(message);
  if (m) return `Очередь расчёта заполнена (не больше ${m[1]} ${jobsGenitive(Number(m[1]))} у всех): попробуйте позже`;
  return message;
}

/** The line under the email in the account menu: the role (a tester's: until when), and the jobs left today if limited. */
export function accountLine(me: { role: Role; expires_at: string | null; max_jobs_per_day: number | null; jobs_today: number }) {
  const until = me.expires_at && new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(new Date(me.expires_at));
  const role = me.role === "tester" && until ? `${ru.testerUntil} ${until}` : ru.role[me.role];
  if (me.max_jobs_per_day === null) return role;
  return `${role} · ${ru.jobsLeft}: ${Math.max(0, me.max_jobs_per_day - me.jobs_today)} из ${me.max_jobs_per_day}`;
}

/**
 * The version line of the account menu: the commit deployed (else Cloudflare's version id) and the day of the deploy;
 * null when nothing is known (dev mode, a deploy without `make deploy`).
 */
export function versionLine(v: { commit: string | null; worker_version: string | null; deployed_at: string | null }) {
  const id = v.commit ?? v.worker_version?.slice(0, 8);
  if (!id) return null;
  const day = v.deployed_at && new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(new Date(v.deployed_at));
  return `${ru.appVersion} ${id}${day ? ` · ${day}` : ""}`;
}

export function jobMessage(message: string | null) {
  if (!message) return "";
  let m = /^not started within (\d+) hours$/.exec(message);
  if (m) return `Раннер не взял задачу за ${m[1]} ч (сервер расчёта был недоступен): запустите её заново`;
  m = /^GPU busy: ([\d.]+) GiB free, ([\d.]+) GiB needed$/.exec(message);
  if (m) {
    const gib = (x: string) => new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(Number(x));
    return `GPU занята другой задачей: свободно ${gib(m[1])} из нужных ${gib(m[2])} ГиБ, жду`;
  }
  return (
    ru.message[message as keyof typeof ru.message] ??
    message.replace(/(\d+) fields/, `$1 ${ru.fields}`)
  );
}

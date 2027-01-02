// The site's own words in Modern Standard Arabic (ar, 2026-12-24): the menu, search, trips,
// Timetables and shared boxes (ui), the pier and route pages (places), Home (home) and the Home
// hero's copy (hero). English is the source (src/i18n/ui.ts, src/i18n/placesText.ts,
// src/home/homeText.ts, public/hero/Lacus Hero 3D B - Relief.html). Glossary: رحلة (trip), قارب
// (boat), مرسى / مراسٍ (pier), تغيير القارب (change), جدول المواعيد (timetable), الشركة المشغّلة
// (operator), رحلة خاصة (special cruise). Plain imperative (ابحث، اختر), Arabic punctuation (، ؛ ؟),
// Western digits, 24-hour times. The page is laid out right to left by the lead.
// Arabic counts: 1 and 2 have their own forms (singular, dual), 3 to 10 take the plural, 11 and up
// the singular (accusative). Drafts for the owner's review, like the other languages.
import type { UiStrings } from '../ui.ts';
import type { PlacesText } from '../placesText.ts';
import type { HomeText } from '../../home/homeText.ts';

/** A count with its noun: 1 and 2 as written whole, 3-10 with the plural, 0 and 11+ with the singular. */
const count = (n: number, one: string, two: string, few: string, many: string) => {
  if (n === 1) return one;
  if (n === 2) return two;
  const rest = n % 100;
  return rest >= 3 && rest <= 10 ? `${n} ${few}` : `${n} ${many}`;
};

/** "A وB وC". */
const list = (items: string[]) => new Intl.ListFormat('ar', { type: 'conjunction' }).format(items);

export const ui: UiStrings = {
  // Header and menu
  navHome: 'الرئيسية',
  mainNav: 'التنقل الرئيسي',
  navSearch: 'ابحث عن رحلات',
  navLakes: 'البحيرات',
  navTimetables: 'جداول المواعيد',
  navHelp: 'المساعدة',
  navAbout: 'حول Lacus',
  navLegal: 'الإشعار القانوني',
  navPrivacy: 'الخصوصية',
  back: 'رجوع',
  menu: 'القائمة',
  closeMenu: 'إغلاق القائمة',
  language: 'اللغة',
  appCardTitle: 'Lacus لأجهزة iPhone وAndroid',
  appCardText:
    'قريبًا، مجانًا ودون حساب: اختر مراسيك على خريطة ثلاثية الأبعاد للبحيرة، واطّلع على الرحلات الخاصة في كل بحيرة، واحصل على تذكير قبل أن يغادر قاربك.',
  download: 'تنزيل',
  comingSoon: 'قريبًا',
  appStore: 'Lacus على App Store',
  googlePlay: 'Lacus على Google Play',
  appForIphone: "Lacus لأجهزة iPhone",
  appForAndroid: "Lacus لأجهزة Android",
  appFreeNoAccount: "مجاني ودون حساب",
  appPitch: "اختر مراسيك على خريطة ثلاثية الأبعاد للبحيرة، واطّلع على الرحلات الخاصة في كل بحيرة، واحصل على تذكير قبل أن يغادر قاربك.",
  // The menu's search
  siteSearchPlaceholder: 'ابحث عن بحيرات ومراسٍ',
  siteSearchResults: 'نتائج البحث',
  lakeGuide: 'دليل البحيرة',
  tripsFromHere: (lake) => `رحلات من هنا · ${lake}`,
  noSiteMatch: 'لا توجد بحيرة أو مرسى بهذا الاسم.',
  // Search page
  searchPageTitle: (lake) => `ابحث عن رحلات في ${lake} — Lacus`,
  routeTitle: (from, to) => `من ${from} إلى ${to} — Lacus`,
  searchDescription: (lake) =>
    `جدول مواعيد القوارب في ${lake}: ابحث عن كل رحلة بين مراسيها، اليوم أو في أي يوم من هذا الأسبوع، مع مواعيد المغادرة والوصول وتغيير القارب والقارب نفسه.`,
  findYourTripHint: 'اعثر على رحلتك: اختر مرسى المغادرة ومرسى الوصول.',
  yourTripPierByPier: 'رحلتك، مرسى بعد مرسى.',
  lake: 'البحيرة',
  origin: 'من',
  destination: 'إلى',
  selectPier: 'اختر مرسى',
  noMatchingPier: 'لا يوجد مرسى مطابق.',
  noBoatsWeek: 'لا توجد قوارب في الأسبوع الذي يبدأ بهذا التاريخ. جرّب تاريخًا آخر.',
  swap: 'تبديل المغادرة والوجهة',
  noTripsOtherWay: 'لا توجد رحلات في الاتجاه المعاكس',
  dateAndTime: 'التاريخ والوقت',
  searching: 'جارٍ البحث…',
  errorGeneric: 'تعذّر تحميل جداول مواعيد القوارب. يُرجى المحاولة مرة أخرى.',
  errorTimeout: 'جدول المواعيد لا يستجيب. يُرجى المحاولة مرة أخرى بعد بضع دقائق.',
  noTripsTitle: 'لم يُعثر على رحلات',
  noTripsText: 'لا توجد رحلات بين هذين المرسيين في الوقت المحدد. جرّب موعد مغادرة أبكر.',
  resetSearch: 'إعادة تعيين البحث',
  noMoreBoatsToday: 'لا مزيد من القوارب اليوم.',
  noMoreBoatsOn: (day) => `لا مزيد من القوارب يوم ${day}.`,
  nextOneLeaves: (day, time) => `يغادر القارب التالي يوم ${day} الساعة ${time}.`,
  nextDeparture: 'المغادرة التالية',
  laterTrips: 'رحلات لاحقة',
  loading: 'جارٍ التحميل…',
  showMoreTrips: 'عرض مزيد من الرحلات',
  viewDetails: 'عرض التفاصيل',
  direct: 'مباشر',
  changes: (n) => count(n, 'تغيير واحد', 'تغييران', 'تغييرات', 'تغييرًا'),
  // Trip page
  tripPageTitle: 'رحلة — Lacus',
  tripNotFound: 'لم يُعثر على الرحلة',
  tripGone: 'لم تعد هذه الرحلة مدرجة. ابحث عن موعد مغادرة آخر.',
  backToSearch: 'العودة إلى البحث',
  // Right to left: the arrow pointing right is "back".
  backToDepartures: '→ العودة إلى المغادرات',
  changeAt: 'تغيير القارب في',
  wait: (duration) => `انتظار ${duration}`,
  onBoard: 'على متن القارب',
  leg: (n) => `المرحلة ${n}`,
  buyTicket: 'شراء تذكرة',
  legend: 'دليل الرموز',
  carFerry: 'عبّارة سيارات',
  paddleSteamer: 'باخرة بعجلات جانبية',
  motorVessel: 'سفينة بمحرك',
  amenities: {
    'steam-paddle': 'عجلات جانبية بخارية',
    'full-restaurant': 'مطعم',
    'cocktail-bar': 'بار كوكتيل',
    'bistro-snack': 'بيسترو للوجبات الخفيفة',
    'fondue-raclette': 'فوندو وراكليت',
    elevator: 'مصعد',
    wheelchair: 'مناسب للكراسي المتحركة',
    'high-speed': 'قارب سريع',
    'audio-guide': 'دليل صوتي',
    'usb-power': 'شحن USB',
    'open-deck': 'سطح مكشوف',
    'panorama-window': 'نوافذ بانورامية',
    footbath: 'حمّام للقدمين',
  },
  onTime: 'في الموعد',
  delayed: 'متأخر',
  cancelled: 'ملغى',
  pier: (code) => `المرسى ${code}`,
  pierOnMap: (code) => `المرسى ${code}: اعرضه على الخريطة`,
  pierMapHint: 'يغادر قاربك من المرسى المحدَّد.',
  close: 'إغلاق',
  osmCredit: ['© مساهمو ', ''],
  mapCredits: 'مصادر الخريطة',
  reliefCredit: ['الارتفاعات: Mapzen Terrain Tiles · البحيرات © مساهمو ', ''],
  // The lake's map beside the search
  mapTitle: (lake) => `${lake}: مراسيها ومسارات القوارب`,
  openLargerMap: (lake) => `افتح عرضًا أكبر لخريطة ${lake}`,
  mapDialog: (lake) => `خريطة ${lake}`,
  pickOnMap: 'اختر مراسيك على الخريطة',
  largerView: 'عرض أكبر',
  pickOnMapText: (lake) => `اضغط على مرسى مغادرة ومرسى وصول على خريطة ${lake}. في تطبيق Lacus لنظامي iOS وAndroid، قريبًا.`,
  pickOnMapInApp: 'اختر مراسيك على الخريطة في تطبيق Lacus',
  pickOnMapInAppText: 'اضغط على مرسى مغادرة ومرسى وصول، واطّلع على الرحلات بينهما. قريبًا لنظامي iOS وAndroid.',
  photo: 'صورة',
  colon: ':',
  // Cruises
  inTheApp: 'في التطبيق',
  soldOut: 'نفدت التذاكر',
  allCruisesInApp: (n, lake) => `جميع الرحلات الخاصة في ${lake}، وعددها ${n}، موجودة في تطبيق Lacus.`,
  openInApp: 'افتحها في تطبيق Lacus واحجز لدى الشركة المشغّلة.',
  showCruise: (title) => `عرض ${title}`,
  priceFrom: (currency, amount) => `ابتداءً من ${currency} ${amount}`,
  priceWithOperator: 'السعر لدى الشركة المشغّلة',
  // Notices
  hide: 'إخفاء',
  details: 'التفاصيل',
  checked: (date) => `تم التحقق في ${date}`,
  // Water taxis
  price: 'السعر',
  when: 'الأوقات',
  boat: 'القارب',
  upTo: (n) => `حتى ${count(n, 'شخص واحد', 'شخصين', 'أشخاص', 'شخصًا')}`,
  bookOnline: 'احجز عبر الإنترنت',
  operatorsPage: 'صفحة الشركة المشغّلة',
  taxiOnRequest: 'تاكسي مائي عند الطلب',
  taxiNoTimetable: 'بلا جدول مواعيد: اتصل بالشركة المشغّلة أو احجز لديها',
  taxisOn: (lake) => `التاكسي المائي في ${lake}`,
  taxisOnText: 'قوارب خاصة عند الطلب، حتى حين لا يعمل أي قارب منتظم. بلا جدول مواعيد: اتصل بالشركة المشغّلة أو احجز لديها.',
  // Timetables
  timetablesPageTitle: 'جداول مواعيد القوارب في كل البحيرات السويسرية — Lacus',
  timetablesDescription:
    'جداول مواعيد القوارب في البحيرات السويسرية الاثنتي عشرة: المغادرات التالية من المرسى الرئيسي لكل بحيرة، إلى كل وجهة، من جداول مواعيد الشركات المشغّلة نفسها.',
  timetablesHeading: 'جداول المواعيد',
  timetablesIntro: 'المغادرات القادمة في كل بحيرة.',
  timetablesNote: 'تعرض كل بحيرة المغادرة التالية إلى كل وجهة من مرساها الرئيسي.',
  departuresUnavailable: 'المغادرات غير متاحة حاليًا.',
  noDepartures: 'لا توجد مغادرات مجدولة.',
};

const piersCount = (n: number) => count(n, 'مرسى واحد', 'مرسيين', 'مراسٍ', 'مرسى');
const boatsCount = (n: number) => count(n, 'قارب واحد', 'قاربان', 'قوارب', 'قاربًا');
const tripsCount = (n: number) => count(n, 'رحلة واحدة', 'رحلتان', 'رحلات', 'رحلة');

export const places: PlacesText = {
  // Pier page
  pierPageTitle: (pier) => `القوارب من ${pier}: جدول المواعيد والوجهات — Lacus`,
  pierDescription: (pier, lakes) =>
    `القوارب من ${pier} في ${lakes}: كل مرسى تتجه إليه، ومدة كل رحلة، ومغادرات اليوم، من جدول المواعيد السويسري الرسمي.`,
  pierHeading: (pier) => `القوارب من ${pier}`,
  pierOnLake: (pier, lake) => `${pier} مرسى على ${lake}.`,
  pierOnLakes: (pier, lakes) => `تتوقف قوارب ${list(lakes)} في ${pier}.`,
  pierIntro: 'إلى أين تتجه القوارب من هنا، وكم تستغرق كل رحلة، وكل قوارب اليوم.',
  officialName: (name) => `الاسم الرسمي للمحطة: ${name}.`,
  severalPiers: 'تغادر القوارب هنا من عدة مراسٍ مرقّمة؛ ويعرض البحث مرسى كل قارب.',
  goesTo: (direct, all) =>
    `تتجه القوارب من هنا إلى ${piersCount(all)}، ${
      direct === all
        ? all === 1
          ? 'دون تغيير القارب'
          : 'جميعها دون تغيير القارب'
        : `منها ${direct === 1 ? 'مرسى واحد' : direct === 2 ? 'مرسيان' : `${direct}`} دون تغيير القارب`
    }.`,
  dayHeading: (day) => `القوارب يوم ${day}`,
  daySummary: (n, pier, first, last) =>
    n === 1
      ? `يغادر قارب واحد من ${pier} في ذلك اليوم، الساعة ${first}.`
      : `يغادر ${boatsCount(n)} من ${pier} في ذلك اليوم: الأول الساعة ${first}، والأخير الساعة ${last}.`,
  noBoatsToday: (pier) => `لا تغادر أي قوارب من ${pier} اليوم.`,
  nextBoatsOn: (day) => `تعمل القوارب التالية يوم ${day}.`,
  noBoatsInTimetable: (pier) => `لا تغادر أي قوارب من ${pier} في جدول المواعيد الحالي.`,
  departuresHeading: (day) => `كل المغادرات يوم ${day}`,
  departure: 'المغادرة',
  towards: 'الاتجاه',
  pierColumn: 'المرسى',
  whereHeading: 'إلى أين تتجه القوارب',
  whereText: (day) => `المراسي التي تصل إليها قوارب يوم ${day} دون تغيير القارب، مع أقصر رحلة.`,
  fastest: 'الأسرع',
  boats: 'القوارب',
  withChangeHeading: 'مع تغيير القارب',
  withChangeText: 'يمكن الوصول إلى هذه المراسي في ذلك اليوم بتغيير القارب مرة واحدة أو مرتين.',
  popularFrom: (pier) => `رحلات شائعة من ${pier}`,
  searchFrom: (pier) => `ابحث عن رحلات من ${pier}`,
  lakeGuides: 'أدلة البحيرات',
  timesNote:
    'المواعيد من جدول المواعيد السويسري الرسمي (opentransportdata.swiss). قد تتغير رحلات القوارب بشكل مفاجئ، بسبب انخفاض منسوب المياه أو سوء الأحوال الجوية مثلًا: راجع الإشعارات أعلاه وتحقّق لدى الشركة المشغّلة في يوم الرحلة.',
  // Route page
  routePageTitle: (from, to) => `من ${from} إلى ${to} بالقارب: جدول المواعيد ومدة الرحلة — Lacus`,
  routeDescription: (from, to, lake) =>
    `قارب من ${from} إلى ${to} في ${lake}: كم تستغرق الرحلة، وكم قاربًا يعمل، وأول قارب وآخر قارب، وكل رحلات اليوم.`,
  routeHeading: (from, to) => `من ${from} إلى ${to} بالقارب`,
  routeSummary: (n, first, last) =>
    n === 1
      ? `رحلة واحدة في ذلك اليوم، الساعة ${first}.`
      : `${tripsCount(n)} في ذلك اليوم: تغادر الأولى الساعة ${first}، والأخيرة الساعة ${last}.`,
  routeTakes: (usual, fastest) =>
    usual === fastest ? `تستغرق الرحلة ${usual}.` : `تستغرق الرحلة ${usual} على معظم القوارب، بينما تستغرق ${fastest} على أسرعها.`,
  routeSomeDirect: (direct) =>
    `${direct === 1 ? 'إحداها مباشرة' : direct === 2 ? 'اثنتان منها مباشرتان' : `${direct} منها مباشرة`}؛ أما البقية فتتطلب تغيير القارب في الطريق.`,
  routeNoDirect: 'لا يوجد قارب مباشر: كل رحلة تتطلب تغيير القارب في الطريق.',
  noTripsToday: 'لا توجد رحلات اليوم.',
  nextTripsOn: (day) => `الرحلات التالية يوم ${day}.`,
  noTripsInTimetable: 'لا توجد رحلات بين هذين المرسيين في جدول المواعيد الحالي.',
  tripsHeading: (day) => `الرحلات يوم ${day}`,
  arrival: 'الوصول',
  duration: 'المدة',
  changes: 'تغيير القارب',
  direct: 'مباشر',
  // The page joins the piers with ", "; Arabic joins them with و, which also keeps their order right to left.
  via: (piers) => `عبر ${list(piers.split(', '))}`,
  returnTrip: (from, to) => `رحلة العودة: من ${from} إلى ${to}`,
  boatsFrom: (pier) => `القوارب من ${pier}`,
  searchThisTrip: 'ابحث عن هذه الرحلة',
};

export const home: HomeText = {
  docTitle: 'Lacus — جداول مواعيد القوارب في كل البحيرات السويسرية',
  description:
    'جداول مواعيد القوارب والرحلات في البحيرات السويسرية الاثنتي عشرة: بحيرة لوسيرن وبحيرة جنيف وبحيرة زيورخ وتسع بحيرات أخرى. كل مرسى وكل قارب، بجداول مواعيد الشركات المشغّلة نفسها.',
  srH1: 'كل مرسى. كل قارب. جداول مواعيد القوارب في كل البحيرات السويسرية.',
  heroFrameTitle: 'بحيرة لوسيرن ومراسيها ومسارات قواربها',
  featuresEyebrow: 'ما يمكنك فعله',
  featuresTitle: 'ابحث. أشِر. احجز أمسيتك.',

  searchEyebrow: 'كيف يعمل البحث',
  searchTitle: 'مرسيان، رحلة واحدة.',
  searchText: 'اكتب أين تصعد وأين تنزل. تظهر الرحلات التالية مع مواعيد الوصول.',
  startSearch: 'ابدأ البحث',
  searchNote: 'البحيرات الـ12 كلها. لا حاجة إلى حساب.',
  stepTypeFrom: 'اكتب مرسى المغادرة',
  stepTypeTo: 'اكتب مرسى الوصول',
  stepSeeTrips: 'شاهد الرحلات التالية',
  tripsCount: (n) => tripsCount(n),
  fieldLake: 'البحيرة',
  fieldFrom: 'من',
  fieldTo: 'إلى',
  fieldDate: 'التاريخ',
  today: 'اليوم',
  pierPlaceholder: 'المرسى',
  arrives: (time) => `الوصول ${time}`,
  timesAreExamples: 'المواعيد أمثلة فقط.',

  mapEyebrow: 'الاختيار على الخريطة · في التطبيق',
  mapTitle: 'اضغط على مرسيين. هذا هو المسار.',
  mapText: 'المرسى الأول هو المغادرة، والثاني هو الوصول.',
  mapTextTry: 'المرسى الأول هو المغادرة، والثاني هو الوصول. في تطبيق Lacus لنظامي iOS وAndroid، قريبًا؛ اضغط على أي مرسى هنا لتجربته.',
  tapAPier: 'اضغط على مرسى',
  stepTapFrom: 'اضغط على مرسى المغادرة',
  stepTapTo: 'اضغط على مرسى الوصول',
  stepSeeBetween: 'شاهد الرحلات بينهما',
  about: (d) => `حوالي ${d}`,
  directAbout: (d) => `مباشر · حوالي ${d}`,
  routeSet: 'تم تحديد المسار',
  twoPiersNeeded: 'يلزم مرسيان',
  mapFrameTitle: 'خريطة بحيرة لوسيرن ومراسيها',
  zoomIn: 'تكبير',
  zoomOut: 'تصغير',
  hintTouch: 'حرّك الخريطة وكبّرها بإصبعين',
  hintMouse: 'اسحب للتحريك · Ctrl + التمرير للتكبير',
  mapAppTitle: 'اختر المراسي على الخريطة في التطبيق',
  mapAppText: 'على iOS وAndroid، في كل بحيرة.',
  mapAppTextLong: 'على iOS وAndroid، في كل بحيرة، مع الرحلات بين مرسييك.',

  cruisesEyebrow: 'رحلات خاصة · في التطبيق',
  cruisesTitle: 'أمسيات على الماء، بحيرة بعد بحيرة.',
  cruisesText:
    'رحلات ذات طابع خاص من كل شركة مشغّلة، مرتّبة حسب التاريخ. في تطبيق Lacus لنظامي iOS وAndroid، قريبًا: افتح رحلة واحجز لدى الشركة المشغّلة.',
  cruiseCount: (n) => count(n, 'رحلة خاصة واحدة', 'رحلتان خاصتان', 'رحلات خاصة', 'رحلة خاصة'),
  roundTripFrom: (pier) => `جولة دائرية من ${pier}`,
  fromEndsAt: (from, to) => `من ${from} · تنتهي في ${to}`,
  available: 'متاحة',
  cruisesAppTitle: 'استكشف الرحلات الخاصة في تطبيق Lacus',
  cruisesAppText: 'كل رحلة خاصة، حسب البحيرة والتاريخ.',
  cruisesAppTextLong: 'كل رحلة خاصة، حسب البحيرة والتاريخ. لنظامي iOS وAndroid.',

  dirEyebrow: 'أين تبحر القوارب',
  dirTitle: 'اثنتا عشرة بحيرة. بحث واحد.',
  dirLead: 'اختر بحيرة ليفتح البحث ومراسيها جاهزة.',
  dirLeadLong: 'كل مرسى وكل قارب، بحيرة بعد بحيرة. اختر واحدة ليفتح البحث ومراسيها جاهزة.',
  andMore: (piers) => `${piers} وغيرها`,
  specialCruises: 'رحلات خاصة',
  everyPierOn: (lake) => `كل مرسى وكل قارب في ${lake}.`,
  searchTrips: 'ابحث عن رحلات',

  guideEyebrow: 'القوارب في البحيرات السويسرية',
  guideTitle: 'كل قوارب البحيرات السويسرية، في جدول مواعيد واحد.',
  guideLead:
    'جداول مواعيد القوارب في اثنتي عشرة بحيرة سويسرية، في مكان واحد. اعثر على رحلة بين أي مرسيين، واعرف أي قارب يقوم بها، وخطّط ليوم على الماء قبل أن تصل إلى سويسرا.',
  points: [
    {
      title: 'خطّط قبل السفر',
      text: 'اختر بحيرة وتاريخًا، وشاهد كل قارب بين مرسيين، مع تغيير القارب حيث تحتاجه الرحلة. يصلح ذلك ليوم في يوليو كما يصلح ليوم أحد في الشتاء، حين تعمل قوارب أقل بكثير.',
    },
    {
      title: 'البحيرات الاثنتا عشرة كلها',
      text: 'من بحيرة لوسيرن وبحيرة جنيف إلى بحيرة لوغانو وبحيرة ماجوري: نحو 240 مرسى وقواربها المنتظمة، ومنها البواخر ذات العجلات الجانبية.',
    },
    {
      title: 'جداول المواعيد من الشركات المشغّلة',
      text: 'تأتي جداول المواعيد من بيانات جدول المواعيد السويسري الرسمي، وتُحدَّث ثلاث مرات يوميًا، فتظهر التغييرات الموسمية والمراسي الجديدة فور نشرها من الشركات المشغّلة.',
    },
    {
      title: 'رحلات خاصة',
      text: 'قوارب الفوندو والقمر المكتمل والألعاب النارية، بأسمائها وتواريخها وأسعارها كما تنشرها الشركات المشغّلة، في تطبيق Lacus (قريبًا).',
    },
  ],
  faqTitle: 'أسئلة يطرحها الركاب',
  questions: (lakes) => [
    { q: 'ما البحيرات السويسرية التي يغطيها Lacus؟', a: `اثنتا عشرة بحيرة: ${lakes}.` },
    {
      q: 'هل تعمل القوارب طوال العام؟',
      a: 'في كثير من البحيرات نعم، مع قوارب أقل بكثير في الشتاء؛ وفي بحيرات أخرى تتوقف القوارب المنتظمة بين أواخر الخريف والربيع، ولا تُخدَم بعض المراسي إلا في الصيف. لا تُعرض إلا القوارب التي تعمل في التاريخ الذي تختاره.',
    },
    {
      q: 'هل بطاقات السفر السويسرية صالحة على القوارب؟',
      a: 'على معظم قوارب البحيرات المنتظمة تكون بطاقة GA وSwiss Travel Pass صالحتين، وتمنح بطاقة نصف السعر (Halbtax) خصمًا بنسبة 50%. تُباع الرحلات الخاصة عادةً بشكل منفصل؛ وتجد التفاصيل في متجر كل شركة مشغّلة.',
    },
    {
      q: 'هل يمكنني شراء التذاكر في Lacus؟',
      a: 'لا. لا يُباع هنا أي شيء، ولا التذاكر. تشتري تذكرتك عبر الإنترنت من الشركة المشغّلة لقوارب تلك البحيرة؛ وكل رحلة مرتبطة بالمتجر الإلكتروني للشركة المشغّلة نفسها.',
    },
    {
      q: 'هل Lacus مجاني؟',
      a: 'نعم. هذا الموقع مجاني، وكذلك تطبيقا iPhone وAndroid اللذان سيصدران قريبًا. لا يوجد ما تشتريه ولا حاجة إلى حساب. وتتيح لك التطبيقات أيضًا اختيار مراسيك على خريطة ثلاثية الأبعاد للبحيرة، وتعرض الرحلات الخاصة في كل بحيرة.',
    },
  ],

  photoCredits: 'حقوق الصور',
  creditBy: 'تصوير',
  resized: 'تم تغيير الحجم والقص.',
  cruisesLabel: 'الرحلات الخاصة',
  tagline: 'Lacus · قوارب البحيرات السويسرية.',
  photosFrom: 'الصور: مساهمو Wikimedia Commons',
};

/** The Home hero's copy (public/hero/Lacus Hero 3D B - Relief.html, `HERO_TEXT`). */
export const hero: {
  eyebrow: string;
  h1: string;
  p: string;
  cta: string;
  bar: string;
  home: string;
  lake: string;
  credits: string;
  attr: [string, string];
} = {
  eyebrow: 'البحيرات السويسرية',
  h1: 'كل مرسى.<br>كل قارب.',
  p: 'البحيرات السويسرية الاثنتا عشرة كلها، في بحث واحد.',
  cta: 'استكشف Lacus',
  bar: 'كل مرسى، كل قارب. كل البحيرات السويسرية متاحة.',
  home: 'الصفحة الرئيسية لـ Lacus',
  lake: 'بحيرة لوسيرن',
  credits: 'مصادر الخريطة',
  attr: ['الارتفاعات: Mapzen Terrain Tiles · البحيرات © مساهمو ', ''],
};

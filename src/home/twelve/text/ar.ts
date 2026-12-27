// Home's words (design I, "Twelve lakes") in Modern Standard Arabic. English is the source (en.ts);
// the glossary is the site's (src/i18n/lang/ar.site.ts): رحلة (trip), قارب (boat), مرسى / مراسٍ (pier),
// جدول المواعيد (timetable), باخرة بعجلات جانبية (paddle steamer), عبّارة سيارات (car ferry). Western
// digits, 24-hour times. The labels under the counting numbers are plain plural captions, since the
// numbers count up from 0. A draft for the owner's review, like the other languages.
import { type TwelveText } from './en';

/** A count with its noun: 1 and 2 as written whole, 3-10 with the plural, 0 and 11+ with the singular. */
const count = (n: number, one: string, two: string, few: string, many: string) => {
  if (n === 1) return one;
  if (n === 2) return two;
  const rest = n % 100;
  return rest >= 3 && rest <= 10 ? `${n} ${few}` : `${n} ${many}`;
};

const boats = (n: number) => count(n, 'قارب واحد', 'قاربان', 'قوارب', 'قاربًا');
const trips = (n: number) => count(n, 'رحلة واحدة', 'رحلتان', 'رحلات', 'رحلة');
const steamers = (n: number) => count(n, 'باخرة واحدة', 'باخرتان', 'بواخر', 'باخرة');
const named = (n: number) => count(n, 'قارب مُسمّى واحد', 'قاربان مُسمّيان', 'قوارب مُسمّاة', 'قاربًا مُسمّى');

export const AR: TwelveText = {
  introEyebrow: 'كل قوارب النقل العام في اثنتي عشرة بحيرة سويسرية',
  introSr: 'اثنتا عشرة بحيرة، لكل منها طابعها الخاص.',
  introLine: 'اثنتا عشرة بحيرة.',
  lede: 'لكل بحيرة مكانها الخاص وقواربها الخاصة. وبحث واحد لها جميعًا.',
  searchOn: (lake) => `ابحث عن رحلات في ${lake}`,
  playNames: 'تشغيل أسماء البحيرات',
  pauseNames: 'إيقاف أسماء البحيرات مؤقتًا',

  barLabel: 'البحيرات الاثنتا عشرة',
  where: {
    'lake-lucerne': 'وسط سويسرا',
    'lake-geneva': 'سويسرا · فرنسا',
    'lake-zurich': 'منطقة زيورخ',
    'lake-zug': 'وسط سويسرا',
    'lake-thun': 'برنر أوبرلاند',
    'lake-brienz': 'برنر أوبرلاند',
    'lake-neuchatel': 'الجورا والبحيرات الثلاث',
    'lake-biel': 'الجورا والبحيرات الثلاث',
    'lake-murten': 'الجورا والبحيرات الثلاث',
    'lake-constance': 'سويسرا · ألمانيا · النمسا',
    'lake-lugano': 'سويسرا · إيطاليا',
    'lake-maggiore': 'سويسرا · إيطاليا',
  },
  mood: {
    'lake-lucerne': 'بواخر بعجلات جانبية، وضفاف شديدة الانحدار، وذراع جديدة للبحيرة خلف كل رأس.',
    'lake-geneva': 'مياه مفتوحة واسعة كالبحر، وفرنسا على الضفة المقابلة.',
    'lake-zurich': 'بحيرة مدينة تمتد وتمتد، من قرية إلى قرية.',
    'lake-zug': 'مياه هادئة ورحلات قصيرة عند سفح جبل ريغي.',
    'lake-thun': 'قلاع على الضفاف، وقمم مكسوّة بالثلج أمامك مباشرة.',
    'lake-brienz': 'فيروزية، عميقة، وساكنة تمامًا.',
    'lake-neuchatel': 'مياه طويلة هادئة عند سفوح جبال الجورا.',
    'lake-biel': 'كروم عنب تطل على الماء، ولغتان على ضفافها.',
    'lake-murten': 'بحيرة صغيرة وادعة بجوار بلدة مسوّرة.',
    'lake-constance': 'موانئ وجزر، وثلاث دول حول بحيرة واحدة.',
    'lake-lugano': 'بحيرة متعرّجة تتشبّث قراها بالمنحدرات، وإيطاليا خلف المنعطف.',
    'lake-maggiore': 'الجنوب الدافئ: نخيل وحدائق وجزر.',
  },
  piers: 'مراسٍ',
  piersWith: (lake) => `مراسٍ، منها مراسي ${lake}`,
  tripsToday: 'رحلات اليوم',
  tripsOn: (date) => `رحلات يوم ${date}`,
  onSummerWednesday: (date) => `يوم الأربعاء ${date}`,
  onSummerDay: 'في يوم صيفي',
  factLabel: 'معلومة',
  areaKm2: (km2) => `${km2} كم²`,
  deepest: (metres) => `أقصى عمق ${metres} م`,
  guideLink: (lake) => `دليل ${lake}`,

  shapeLabel: (lake, n) => `شكل ${lake} ومراسيها${n ? `، و${boats(n)} على الماء الآن` : ''}`,
  noBoatsToday: (lake) => `لا قوارب في ${lake} اليوم.`,
  boatsOut: (moving, docked, time) =>
    `الساعة ${time}: ${boats(moving)} على الماء${docked ? `، و${boats(docked)} عند المراسي` : ''}.`,
  noBoatOutNext: (time, pier, at) => `لا قوارب على الماء الساعة ${time}. يغادر القارب التالي من ${pier} الساعة ${at}.`,
  noBoatOutLast: (time) => `لا قوارب على الماء الساعة ${time}. غادر آخر قارب لهذا اليوم.`,

  dayEyebrow: 'جدول المواعيد الفعلي',
  dayLabel: (time, date, n) => `بحيرة لوسيرن الساعة ${time} يوم ${date}: ${boats(n)} على الخريطة`,
  dayLoading: 'بحيرة لوسيرن، جارٍ تحميل جدول المواعيد',
  summer: 'الصيف',
  winter: 'الشتاء',
  seasonTimetable: (summer, n) => `جدول مواعيد ${summer ? 'الصيف' : 'الشتاء'} · ${trips(n)}`,
  seasonGroup: 'موسم جدول المواعيد',
  noTripsThisDay: 'لا توجد رحلات في هذا اليوم.',
  noBoatYet: (first) => `لم يخرج أي قارب بعد. يغادر القارب الأول الساعة ${first}.`,
  noBoatThisMinute: 'لا قارب على الماء في هذه الدقيقة.',
  onTheWater: (moving, docked) => `${boats(moving)} على الماء${docked ? `، و${boats(docked)} عند المراسي` : ''}.`,
  timeOfDay: 'وقت اليوم',
  playDay: 'شغّل اليوم',
  playDayLabel: 'شغّل اليوم على الخريطة',
  pause: 'إيقاف مؤقت',
  pauseClock: 'إيقاف الساعة مؤقتًا',
  keyBoat: 'قارب',
  keySteamer: 'باخرة بعجلات جانبية',
  keyFerry: 'عبّارة سيارات',
  dayNote: 'تُرسم القوارب على خط مستقيم بين المراسي. المواعيد من جدول المواعيد المنشور.',

  numbersEyebrow: 'البحيرات الاثنتا عشرة بالأرقام',
  numbersTitle: ['البحيرات الاثنتا عشرة كلها، في', 'بحث واحد'],
  numLakes: 'بحيرات',
  numPiers: 'مراسٍ',
  numBoats: 'قوارب مُسمّاة',
  numSteamers: 'بواخر بينها',
  numbersNote: 'تُحدَّث جداول المواعيد الساعة 06:00 و12:00 و18:00 بتوقيت سويسرا. وتُراجَع رسائل الاضطرابات كل ساعة.',
  planLink: 'خطّط ليوم على الماء',

  fleetLabel: 'القوارب بأسمائها',
  fleetEyebrow: (n) => named(n),
  fleetKey: (n) => ['باللون الأزرق', `: ${steamers(n)} منها`],
  fleetNote: 'تظهر أسماء القوارب في الرحلة حيث تنشرها الشركة المشغّلة.',

  appsEyebrow: 'تطبيق Lacus',
  appsTitle: 'كل البحيرات في جيبك.',
  appsText:
    'اختر المراسي على الخريطة ثلاثية الأبعاد وتصفّح الرحلات الخاصة، في التطبيق المجاني لأجهزة iPhone وAndroid، قريبًا.',
};

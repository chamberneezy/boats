// Home's words (design I, "Twelve lakes") in Hindi (Devanagari). English is the source (en.ts); the
// glossary is the site's (src/i18n/lang/hi.site.ts): यात्रा (trip), नाव (boat), घाट (pier), समय-सारणी
// (timetable), पैडल स्टीमर, कार फ़ेरी, संचालक कंपनी, विशेष क्रूज़. आप form, Western digits, 24-hour
// times, । as full stop. A draft for the owner's review, like the other languages.
import { type TwelveText } from './en';

/** "1 नाव", "3 नावें". */
const boats = (n: number) => (n === 1 ? '1 नाव' : `${n} नावें`);
const trips = (n: number) => (n === 1 ? '1 यात्रा' : `${n} यात्राएँ`);

export const HI: TwelveText = {
  introEyebrow: 'बारह स्विस झीलों की हर सार्वजनिक नाव',
  introSr: 'बारह झीलें, हर एक का अपना मिज़ाज।',
  introLine: 'बारह झीलें।',
  lede: 'हर झील अपनी एक अलग जगह है, अपनी नावों के साथ। सबके लिए एक ही खोज।',
  searchOn: (lake) => `${lake} पर यात्राएँ खोजें`,
  playNames: 'झीलों के नाम चलाएँ',
  pauseNames: 'झीलों के नाम रोकें',

  barLabel: 'बारह झीलें',
  where: {
    'lake-lucerne': 'मध्य स्विट्ज़रलैंड',
    'lake-geneva': 'स्विट्ज़रलैंड · फ़्रांस',
    'lake-zurich': 'ज़्यूरिख़ क्षेत्र',
    'lake-zug': 'मध्य स्विट्ज़रलैंड',
    'lake-thun': 'बर्नीज़ ओबरलैंड',
    'lake-brienz': 'बर्नीज़ ओबरलैंड',
    'lake-neuchatel': 'जूरा और तीन झीलें',
    'lake-biel': 'जूरा और तीन झीलें',
    'lake-murten': 'जूरा और तीन झीलें',
    'lake-constance': 'स्विट्ज़रलैंड · जर्मनी · ऑस्ट्रिया',
    'lake-lugano': 'स्विट्ज़रलैंड · इटली',
    'lake-maggiore': 'स्विट्ज़रलैंड · इटली',
  },
  mood: {
    'lake-lucerne': 'पैडल स्टीमर, खड़ी ढलानों वाले किनारे, और हर अंतरीप के पार झील की एक नई शाखा।',
    'lake-geneva': 'समुद्र जैसा खुला, चौड़ा पानी, और उस पार फ़्रांस।',
    'lake-zurich': 'शहर की झील, जो गाँव-दर-गाँव दूर तक चलती जाती है।',
    'lake-zug': 'रिगी के नीचे शांत पानी और छोटी यात्राएँ।',
    'lake-thun': 'किनारे पर महल, और ठीक सामने बर्फ़ से ढकी चोटियाँ।',
    'lake-brienz': 'फ़िरोज़ी, गहरी और बेहद शांत।',
    'lake-neuchatel': 'जूरा की तलहटी में लंबा, शांत पानी।',
    'lake-biel': 'पानी के ऊपर अंगूर के बाग़, और किनारों पर दो भाषाएँ।',
    'lake-murten': 'परकोटे से घिरे एक शहर के पास एक छोटी, सौम्य झील।',
    'lake-constance': 'बंदरगाह और द्वीप, और एक झील के चारों ओर तीन देश।',
    'lake-lugano': 'खड़ी ढलानों पर बसे गाँवों वाली घुमावदार झील, और मोड़ के उस पार इटली।',
    'lake-maggiore': 'गर्म दक्षिण: ताड़ के पेड़, बाग़ और द्वीप।',
  },
  piers: 'घाट',
  piersWith: (lake) => `घाट, ${lake} के घाटों सहित`,
  tripsToday: 'आज की यात्राएँ',
  tripsOn: (date) => `${date} की यात्राएँ`,
  onSummerWednesday: (date) => `बुधवार, ${date} को`,
  onSummerDay: 'गर्मियों के किसी दिन',
  factLabel: 'तथ्य',
  areaKm2: (km2) => `${km2} km²`,
  deepest: (metres) => `अधिकतम गहराई ${metres} मीटर`,
  guideLink: (lake) => `${lake} गाइड`,

  shapeLabel: (lake, n) =>
    `${lake} का आकार, उसके घाटों${n ? ` और अभी पानी पर चल रही ${n} ${n === 1 ? 'नाव' : 'नावों'}` : ''} के साथ`,
  noBoatsToday: (lake) => `आज ${lake} पर कोई नाव नहीं चलती।`,
  boatsOut: (moving, docked, time) =>
    `${time} बजे पानी पर ${boats(moving)}${docked ? `, ${boats(docked)} घाट पर रुकी हुई` : ''}।`,
  noBoatOutNext: (time, pier, at) => `${time} बजे पानी पर कोई नाव नहीं है। अगली नाव ${at} बजे ${pier} से रवाना होगी।`,
  noBoatOutLast: (time) => `${time} बजे पानी पर कोई नाव नहीं है। आज की आख़िरी नाव जा चुकी है।`,

  dayEyebrow: 'असली समय-सारणी',
  dayLabel: (time, date, n) =>
    `${date} को ${time} बजे ल्यूसर्न झील: ${n === 1 ? '1 नाव दिखाई गई है' : `${n} नावें दिखाई गई हैं`}`,
  dayLoading: 'ल्यूसर्न झील, समय-सारणी लोड हो रही है',
  summer: 'गर्मियाँ',
  winter: 'सर्दियाँ',
  seasonTimetable: (summer, n) => `${summer ? 'गर्मियों' : 'सर्दियों'} की समय-सारणी · ${trips(n)}`,
  seasonGroup: 'समय-सारणी का मौसम',
  noTripsThisDay: 'इस दिन कोई यात्रा नहीं है।',
  noBoatYet: (first) => `अभी कोई नाव पानी पर नहीं है। पहली नाव ${first} बजे रवाना होगी।`,
  noBoatThisMinute: 'इस मिनट पानी पर कोई नाव नहीं है।',
  onTheWater: (moving, docked) => `पानी पर ${boats(moving)}${docked ? `, ${boats(docked)} घाट पर रुकी हुई` : ''}।`,
  timeOfDay: 'दिन का समय',
  playDay: 'दिन चलाएँ',
  playDayLabel: 'नक्शे पर दिन चलाएँ',
  pause: 'रोकें',
  pauseClock: 'घड़ी रोकें',
  keyBoat: 'नाव',
  keySteamer: 'पैडल स्टीमर',
  keyFerry: 'कार फ़ेरी',
  dayNote: 'नावें घाटों के बीच सीधी रेखा पर दिखाई गई हैं। समय प्रकाशित समय-सारणी से लिए गए हैं।',

  numbersEyebrow: 'आँकड़ों में बारह झीलें',
  numbersTitle: ['सभी बारह झीलें,', 'एक ही खोज में'],
  numLakes: 'झीलें',
  numPiers: 'घाट',
  numBoats: 'नाम वाली नावें',
  numSteamers: 'इनमें से स्टीमर',
  numbersNote:
    'समय-सारणियाँ स्विस समय के अनुसार 06:00, 12:00 और 18:00 बजे अपडेट होती हैं। सेवा-बाधा की सूचनाएँ हर घंटे जाँची जाती हैं।',
  planLink: 'पानी पर एक दिन की योजना बनाएँ',

  fleetLabel: 'नाम वाली नावें',
  fleetEyebrow: (n) => (n === 1 ? '1 नाम वाली नाव' : `${n} नाम वाली नावें`),
  fleetKey: (steamers) => ['नीले रंग में', `: इनमें से ${steamers} स्टीमर`],
  fleetNote: 'जहाँ संचालक कंपनी नावों के नाम प्रकाशित करती है, वहाँ यात्रा पर नाव का नाम दिखता है।',

  appsEyebrow: 'Lacus ऐप',
  appsTitle: 'हर झील, आपकी जेब में।',
  appsText: '3D नक्शे पर घाट चुनें और विशेष क्रूज़ देखें, iPhone और Android के लिए मुफ़्त ऐप में, जो जल्द आ रहा है।',
};

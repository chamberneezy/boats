// The site's own words in Hindi (hi, Devanagari; owner, 2026-12-24). Standard Hindi, आप form, the
// binding glossary of the four new languages: यात्रा (trip), नाव (boat), घाट (pier), नाव बदलना
// (change), समय-सारणी (timetable), संचालक कंपनी (operator). Western digits, 24-hour times, । as
// full stop. Pier, boat and operator names are never translated. Drafts for the owner's review.
import type { UiStrings } from '../ui.ts';
import type { PlacesText } from '../placesText.ts';
import type { HomeText } from '../../home/homeText.ts';

/** "A, B और C" in Hindi. */
const list = (items: string[]) => new Intl.ListFormat('hi-IN', { type: 'conjunction' }).format(items);

export const ui: UiStrings = {
  // Header and menu
  navHome: 'होम',
  mainNav: 'मुख्य नेविगेशन',
  navSearch: 'यात्राएँ खोजें',
  navLakes: 'झीलें',
  navTimetables: 'समय-सारणियाँ',
  navHelp: 'सहायता',
  navAbout: 'परिचय',
  navLegal: 'कानूनी सूचना',
  navPrivacy: 'गोपनीयता',
  back: 'वापस',
  menu: 'मेन्यू',
  closeMenu: 'मेन्यू बंद करें',
  language: 'भाषा',
  appCardTitle: 'iPhone और Android के लिए Lacus',
  appCardText:
    'जल्द आ रहा है, मुफ़्त और बिना खाते के: झील के 3D नक्शे पर अपने घाट चुनें, हर झील के विशेष क्रूज़ देखें और अपनी नाव रवाना होने से पहले रिमाइंडर पाएँ।',
  download: 'डाउनलोड',
  comingSoon: 'जल्द आ रहा है',
  appStore: 'App Store पर Lacus',
  googlePlay: 'Google Play पर Lacus',
  appForIphone: "iPhone के लिए Lacus",
  appForAndroid: "Android के लिए Lacus",
  appFreeNoAccount: "मुफ़्त, बिना खाते के",
  appPitch: "झील के 3D नक्शे पर अपने घाट चुनें, हर झील के विशेष क्रूज़ देखें और अपनी नाव रवाना होने से पहले रिमाइंडर पाएँ।",
  // The menu's search
  siteSearchPlaceholder: 'झीलें और घाट खोजें',
  siteSearchResults: 'खोज के नतीजे',
  lakeGuide: 'झील गाइड',
  tripsFromHere: (lake) => `यहाँ से यात्राएँ · ${lake}`,
  noSiteMatch: 'इस नाम की कोई झील या घाट नहीं मिला।',
  // Search page
  searchPageTitle: (lake) => `${lake} पर यात्राएँ खोजें — Lacus`,
  routeTitle: (from, to) => `${from} से ${to} तक — Lacus`,
  searchDescription: (lake) =>
    `${lake} की नावों की समय-सारणी: इसके घाटों के बीच हर यात्रा खोजें, आज या इस सप्ताह के किसी भी दिन, प्रस्थान और आगमन के समय, नाव कहाँ बदलनी है और कौन-सी नाव चलती है, इन सबके साथ।`,
  findYourTripHint: 'अपनी यात्रा खोजें: प्रस्थान का घाट और गंतव्य का घाट चुनें।',
  yourTripPierByPier: 'आपकी यात्रा, घाट-दर-घाट।',
  lake: 'झील',
  origin: 'से',
  destination: 'तक',
  selectPier: 'घाट चुनें',
  noMatchingPier: 'कोई मिलता-जुलता घाट नहीं।',
  noBoatsWeek: 'इस तारीख़ से शुरू होने वाले सप्ताह में कोई नाव नहीं चलती। कोई और तारीख़ आज़माएँ।',
  swap: 'प्रस्थान और गंतव्य आपस में बदलें',
  noTripsOtherWay: 'उल्टी दिशा में कोई यात्रा नहीं',
  dateAndTime: 'तारीख़ और समय',
  searching: 'खोज जारी है…',
  errorGeneric: 'नावों की समय-सारणी लोड नहीं हो सकी। कृपया फिर से कोशिश करें।',
  errorTimeout: 'समय-सारणी जवाब नहीं दे रही है। कृपया कुछ मिनट बाद फिर से कोशिश करें।',
  noTripsTitle: 'कोई यात्रा नहीं मिली',
  noTripsText: 'चुने गए समय पर इन घाटों के बीच कोई यात्रा नहीं है। पहले का प्रस्थान आज़माएँ।',
  resetSearch: 'खोज रीसेट करें',
  noMoreBoatsToday: 'आज और कोई नाव नहीं है।',
  noMoreBoatsOn: (day) => `${day} को और कोई नाव नहीं है।`,
  nextOneLeaves: (day, time) => `अगली नाव ${day} को ${time} बजे रवाना होगी।`,
  nextDeparture: 'अगला प्रस्थान',
  laterTrips: 'बाद की यात्राएँ',
  loading: 'लोड हो रहा है…',
  showMoreTrips: 'और यात्राएँ दिखाएँ',
  viewDetails: 'विवरण देखें',
  direct: 'सीधी',
  changes: (n) => `${n} बार नाव बदलना`,
  // Trip page
  tripPageTitle: 'यात्रा — Lacus',
  tripNotFound: 'यात्रा नहीं मिली',
  tripGone: 'यह यात्रा अब सूची में नहीं है। कोई और प्रस्थान खोजें।',
  backToSearch: 'खोज पर वापस',
  backToDepartures: '← प्रस्थान पर वापस',
  changeAt: 'नाव बदलें:',
  wait: (duration) => `${duration} इंतज़ार`,
  onBoard: 'नाव पर सुविधाएँ',
  leg: (n) => `चरण ${n}`,
  buyTicket: 'टिकट खरीदें',
  legend: 'संकेत',
  carFerry: 'कार फ़ेरी',
  paddleSteamer: 'पैडल स्टीमर',
  motorVessel: 'मोटर जहाज़',
  amenities: {
    'steam-paddle': 'भाप से चलने वाले पैडल व्हील',
    'full-restaurant': 'रेस्तराँ',
    'cocktail-bar': 'कॉकटेल बार',
    'bistro-snack': 'स्नैक बिस्त्रो',
    'fondue-raclette': 'फ़ोंड्यू और रैक्लेट',
    elevator: 'लिफ़्ट',
    wheelchair: 'व्हीलचेयर के लिए सुलभ',
    'high-speed': 'तेज़ रफ़्तार नाव',
    'audio-guide': 'ऑडियो गाइड',
    'usb-power': 'USB चार्जिंग',
    'open-deck': 'खुला डेक',
    'panorama-window': 'पैनोरमा खिड़कियाँ',
    footbath: 'फ़ुटबाथ',
  },
  onTime: 'समय पर',
  delayed: 'देरी से',
  cancelled: 'रद्द',
  pier: (code) => `घाट ${code}`,
  pierOnMap: (code) => `घाट ${code}: नक्शे पर दिखाएँ`,
  pierMapHint: 'आपकी नाव चिह्नित घाट से रवाना होती है।',
  close: 'बंद करें',
  osmCredit: ['© ', ' योगदानकर्ता'],
  mapCredits: 'नक्शे के स्रोत',
  reliefCredit: ['ऊँचाई: Mapzen Terrain Tiles · झीलें © ', ' योगदानकर्ता'],
  // The lake's map beside the search
  mapTitle: (lake) => `${lake}: इसके घाट और नाव मार्ग`,
  openLargerMap: (lake) => `${lake} का बड़ा नक्शा खोलें`,
  mapDialog: (lake) => `${lake} का नक्शा`,
  pickOnMap: 'नक्शे पर अपने घाट चुनें',
  largerView: 'बड़ा दृश्य',
  pickOnMapText: (lake) =>
    `${lake} के नक्शे पर प्रस्थान का एक घाट और आगमन का एक घाट टैप करें। iOS और Android के लिए Lacus ऐप में, जल्द आ रहा है।`,
  pickOnMapInApp: 'Lacus ऐप में, नक्शे पर अपने घाट चुनें',
  pickOnMapInAppText: 'प्रस्थान का एक घाट और आगमन का एक घाट टैप करें और उनके बीच की यात्राएँ देखें। iOS और Android के लिए जल्द आ रहा है।',
  photo: 'फ़ोटो',
  colon: ':',
  // Cruises
  inTheApp: 'ऐप में',
  soldOut: 'बिक चुका',
  allCruisesInApp: (n, lake) => `${lake} के सभी ${n} क्रूज़ Lacus ऐप में हैं।`,
  openInApp: 'उन्हें Lacus ऐप में खोलें और संचालक कंपनी से बुक करें।',
  showCruise: (title) => `${title} दिखाएँ`,
  priceFrom: (currency, amount) => `${currency} ${amount} से शुरू`,
  priceWithOperator: 'कीमत संचालक कंपनी से जानें',
  // Notices
  hide: 'छिपाएँ',
  details: 'विवरण',
  checked: (date) => `${date} को जाँचा गया`,
  // Water taxis
  price: 'कीमत',
  when: 'कब',
  boat: 'नाव',
  upTo: (n) => `अधिकतम ${n} लोग`,
  bookOnline: 'ऑनलाइन बुक करें',
  operatorsPage: 'संचालक कंपनी का पेज',
  taxiOnRequest: 'अनुरोध पर वॉटर टैक्सी',
  taxiNoTimetable: 'कोई समय-सारणी नहीं: संचालक कंपनी को फ़ोन करें या बुक करें',
  taxisOn: (lake) => `${lake} पर वॉटर टैक्सी`,
  taxisOnText: 'अनुरोध पर निजी नावें, तब भी जब कोई नाव नहीं चलती। कोई समय-सारणी नहीं: संचालक कंपनी को फ़ोन करें या बुक करें।',
  // Timetables
  timetablesPageTitle: 'हर स्विस झील की नावों की समय-सारणी — Lacus',
  timetablesDescription:
    'बारह स्विस झीलों की नावों की समय-सारणी: हर झील के मुख्य घाट से अगले प्रस्थान, हर गंतव्य के साथ, संचालक कंपनियों की अपनी समय-सारणियों से।',
  timetablesHeading: 'समय-सारणियाँ',
  timetablesIntro: 'हर झील पर आने वाले प्रस्थान।',
  timetablesNote: 'हर झील के लिए उसके मुख्य घाट से हर गंतव्य का अगला प्रस्थान दिखाया गया है।',
  departuresUnavailable: 'प्रस्थान अभी उपलब्ध नहीं हैं।',
  noDepartures: 'कोई प्रस्थान निर्धारित नहीं है।',
};

export const places: PlacesText = {
  // Pier page
  pierPageTitle: (pier) => `${pier} से नावें: समय-सारणी और गंतव्य — Lacus`,
  pierDescription: (pier, lakes) =>
    `${lakes} पर ${pier} से नावें: वे किन घाटों तक जाती हैं, हर यात्रा में कितना समय लगता है और दिन के सभी प्रस्थान, आधिकारिक स्विस समय-सारणी से।`,
  pierHeading: (pier) => `${pier} से नावें`,
  pierOnLake: (pier, lake) => `${pier} ${lake} का एक घाट है।`,
  pierOnLakes: (pier, lakes) => `${list(lakes)} की नावें ${pier} पर रुकती हैं।`,
  pierIntro: 'यहाँ से नावें कहाँ जाती हैं, हर यात्रा में कितना समय लगता है, और दिन की हर नाव।',
  officialName: (name) => `स्टॉप का आधिकारिक नाम: ${name}।`,
  severalPiers: 'यहाँ नावें कई क्रमांकित घाटों से रवाना होती हैं; खोज में हर नाव का घाट दिखाया जाता है।',
  goesTo: (direct, all) =>
    `यहाँ से नावें ${all} ${all === 1 ? 'घाट' : 'घाटों'} तक जाती हैं, ${
      direct === all ? (all === 1 ? 'बिना नाव बदले' : 'सभी तक बिना नाव बदले') : `उनमें से ${direct} तक बिना नाव बदले`
    }।`,
  dayHeading: (day) => `${day} को नावें`,
  daySummary: (n, pier, first, last) =>
    n === 1
      ? `उस दिन ${pier} से एक नाव रवाना होती है, ${first} बजे।`
      : `उस दिन ${pier} से ${n} नावें रवाना होती हैं: पहली ${first} बजे, आख़िरी ${last} बजे।`,
  noBoatsToday: (pier) => `आज ${pier} से कोई नाव रवाना नहीं होती।`,
  nextBoatsOn: (day) => `अगली नावें ${day} को चलेंगी।`,
  noBoatsInTimetable: (pier) => `मौजूदा समय-सारणी में ${pier} से कोई नाव रवाना नहीं होती।`,
  departuresHeading: (day) => `${day} के सभी प्रस्थान`,
  departure: 'प्रस्थान',
  towards: 'दिशा',
  pierColumn: 'घाट',
  whereHeading: 'नावें कहाँ जाती हैं',
  whereText: (day) => `वे घाट जहाँ ${day} की नावें बिना नाव बदले पहुँचती हैं, सबसे छोटी यात्रा के साथ।`,
  fastest: 'सबसे तेज़',
  boats: 'नावें',
  withChangeHeading: 'नाव बदलकर',
  withChangeText: 'उस दिन इन घाटों तक एक या दो बार नाव बदलकर पहुँचा जा सकता है।',
  popularFrom: (pier) => `${pier} से लोकप्रिय यात्राएँ`,
  searchFrom: (pier) => `${pier} से यात्राएँ खोजें`,
  lakeGuides: 'झील गाइड',
  timesNote:
    'समय आधिकारिक स्विस समय-सारणी (opentransportdata.swiss) से हैं। नावों में कम समय की सूचना पर बदलाव हो सकता है, जैसे पानी का स्तर कम होने या ख़राब मौसम में: ऊपर दी गई सूचनाएँ देखें और यात्रा के दिन संचालक कंपनी से पुष्टि करें।',
  // Route page
  routePageTitle: (from, to) => `${from} से ${to} तक नाव: समय-सारणी और यात्रा का समय — Lacus`,
  routeDescription: (from, to, lake) =>
    `${lake} पर ${from} से ${to} तक नाव: यात्रा में कितना समय लगता है, कितनी नावें चलती हैं, पहली और आख़िरी नाव, और दिन की हर यात्रा।`,
  routeHeading: (from, to) => `${from} से ${to} तक नाव से`,
  routeSummary: (n, first, last) =>
    n === 1 ? `उस दिन एक यात्रा है, ${first} बजे।` : `उस दिन ${n} यात्राएँ हैं: पहली ${first} बजे रवाना होती है, आख़िरी ${last} बजे।`,
  routeTakes: (usual, fastest) =>
    usual === fastest ? `यात्रा का समय: ${usual}।` : `ज़्यादातर नावों से यात्रा का समय ${usual} है, सबसे तेज़ नाव से ${fastest}।`,
  routeSomeDirect: (direct) => `${direct === 1 ? 'इनमें से एक सीधी है' : `इनमें से ${direct} सीधी हैं`}; बाक़ी में रास्ते में नाव बदलनी पड़ती है।`,
  routeNoDirect: 'कोई नाव सीधी नहीं जाती: हर यात्रा में रास्ते में नाव बदलनी पड़ती है।',
  noTripsToday: 'आज कोई यात्रा नहीं।',
  nextTripsOn: (day) => `अगली यात्राएँ ${day} को हैं।`,
  noTripsInTimetable: 'मौजूदा समय-सारणी में इन घाटों के बीच कोई यात्रा नहीं।',
  tripsHeading: (day) => `${day} की यात्राएँ`,
  arrival: 'आगमन',
  duration: 'अवधि',
  changes: 'नाव बदलना',
  direct: 'सीधी',
  via: (piers) => `${piers} होकर`,
  returnTrip: (from, to) => `वापसी यात्रा: ${from} से ${to} तक`,
  boatsFrom: (pier) => `${pier} से नावें`,
  searchThisTrip: 'यह यात्रा खोजें',
};

export const home: HomeText = {
  docTitle: 'Lacus — हर स्विस झील की नावों की समय-सारणी',
  description:
    'सभी बारह स्विस झीलों पर नावों की समय-सारणी और यात्राएँ: ल्यूसर्न झील, जिनेवा झील, ज़्यूरिख़ झील और नौ और झीलें। हर घाट, हर नाव, संचालक कंपनियों की अपनी समय-सारणियों के साथ।',
  srH1: 'हर घाट। हर नाव। हर स्विस झील की नावों की समय-सारणी।',
  heroFrameTitle: 'ल्यूसर्न झील, इसके घाट और नाव मार्ग',
  featuresEyebrow: 'आप क्या कर सकते हैं',
  featuresTitle: 'खोजें। टैप करें। शाम बुक करें।',

  searchEyebrow: 'खोज कैसे काम करती है',
  searchTitle: 'दो घाट, एक यात्रा।',
  searchText: 'लिखें कि आप कहाँ से सवार होंगे और कहाँ उतरेंगे। फिर अगली यात्राएँ आगमन के समय के साथ दिखती हैं।',
  startSearch: 'खोज शुरू करें',
  searchNote: 'सभी 12 झीलें। किसी खाते की ज़रूरत नहीं।',
  stepTypeFrom: 'प्रस्थान का घाट लिखें',
  stepTypeTo: 'आगमन का घाट लिखें',
  stepSeeTrips: 'अगली यात्राएँ देखें',
  tripsCount: (n) => (n === 1 ? '1 यात्रा' : `${n} यात्राएँ`),
  fieldLake: 'झील',
  fieldFrom: 'से',
  fieldTo: 'तक',
  fieldDate: 'तारीख़',
  today: 'आज',
  pierPlaceholder: 'घाट',
  arrives: (time) => `आगमन ${time}`,
  timesAreExamples: 'समय केवल उदाहरण हैं।',

  mapEyebrow: 'नक्शे पर चुनें · ऐप में',
  mapTitle: 'दो घाट टैप करें। यही आपका मार्ग है।',
  mapText: 'पहला घाट प्रस्थान है, दूसरा आगमन।',
  mapTextTry:
    'पहला घाट प्रस्थान है, दूसरा आगमन। iOS और Android के लिए Lacus ऐप में, जल्द आ रहा है; आज़माने के लिए यहाँ किसी भी घाट पर टैप करें।',
  tapAPier: 'कोई घाट टैप करें',
  stepTapFrom: 'प्रस्थान का घाट टैप करें',
  stepTapTo: 'आगमन का घाट टैप करें',
  stepSeeBetween: 'उनके बीच की यात्राएँ देखें',
  about: (d) => `लगभग ${d}`,
  directAbout: (d) => `सीधी · लगभग ${d}`,
  routeSet: 'मार्ग चुना गया',
  twoPiersNeeded: 'दो घाट चाहिए',
  mapFrameTitle: 'ल्यूसर्न झील और उसके घाटों का नक्शा',
  zoomIn: 'ज़ूम इन',
  zoomOut: 'ज़ूम आउट',
  hintTouch: 'दो उँगलियों से नक्शा खिसकाएँ और ज़ूम करें',
  hintMouse: 'खिसकाने के लिए खींचें · ज़ूम के लिए Ctrl + स्क्रॉल',
  mapAppTitle: 'ऐप में नक्शे पर घाट चुनें',
  mapAppText: 'iOS और Android पर, हर झील पर।',
  mapAppTextLong: 'iOS और Android पर, हर झील पर, आपके दो घाटों के बीच की यात्राओं के साथ।',

  cruisesEyebrow: 'विशेष क्रूज़ · ऐप में',
  cruisesTitle: 'पानी पर शामें, झील-दर-झील।',
  cruisesText:
    'हर संचालक कंपनी के थीम वाले क्रूज़, तारीख़ के क्रम में। iOS और Android के लिए Lacus ऐप में, जल्द आ रहा है: कोई क्रूज़ खोलें और संचालक कंपनी से बुक करें।',
  cruiseCount: (n) => `${n} क्रूज़`,
  roundTripFrom: (pier) => `${pier} से राउंड ट्रिप`,
  fromEndsAt: (from, to) => `${from} से · ${to} पर समाप्त`,
  available: 'उपलब्ध',
  cruisesAppTitle: 'Lacus ऐप में क्रूज़ देखें',
  cruisesAppText: 'हर विशेष क्रूज़, झील और तारीख़ के अनुसार।',
  cruisesAppTextLong: 'हर विशेष क्रूज़, झील और तारीख़ के अनुसार। iOS और Android के लिए।',

  dirEyebrow: 'नावें कहाँ चलती हैं',
  dirTitle: 'बारह झीलें। एक खोज।',
  dirLead: 'कोई झील चुनें, और खोज उसके घाटों के साथ खुलेगी।',
  dirLeadLong: 'हर घाट और हर नाव, झील-दर-झील। कोई झील चुनें, और खोज उसके घाटों के साथ खुलेगी।',
  andMore: (piers) => `${piers} और अन्य`,
  specialCruises: 'विशेष क्रूज़',
  everyPierOn: (lake) => `${lake} पर हर घाट, हर नाव।`,
  searchTrips: 'यात्राएँ खोजें',

  guideEyebrow: 'स्विस झीलों पर नावें',
  guideTitle: 'स्विस झीलों की हर नाव, एक समय-सारणी में।',
  guideLead:
    'बारह स्विस झीलों की नावों की समय-सारणियाँ, एक ही जगह। किन्हीं भी दो घाटों के बीच यात्रा खोजें, देखें कि उस पर कौन-सी नाव चलती है, और स्विट्ज़रलैंड पहुँचने से पहले ही पानी पर एक दिन की योजना बनाएँ।',
  points: [
    {
      title: 'यात्रा से पहले योजना बनाएँ',
      text: 'कोई झील और तारीख़ चुनें, और दो घाटों के बीच हर नाव देखें, जहाँ ज़रूरी हो वहाँ नाव बदलने के साथ। यह जुलाई के किसी दिन के लिए भी काम करता है और सर्दियों के किसी रविवार के लिए भी, जब बहुत कम नावें चलती हैं।',
    },
    {
      title: 'सभी बारह झीलें',
      text: 'ल्यूसर्न झील और जिनेवा झील से लेकर लुगानो झील और मैजोरे झील तक: लगभग 240 घाट और उनकी नियमित नावें, पैडल स्टीमर भी शामिल।',
    },
    {
      title: 'संचालक कंपनियों की समय-सारणियाँ',
      text: 'समय-सारणियाँ आधिकारिक स्विस समय-सारणी डेटा से आती हैं और दिन में तीन बार अपडेट होती हैं, इसलिए मौसमी बदलाव और नए घाट तभी दिख जाते हैं जब संचालक कंपनियाँ उन्हें प्रकाशित करती हैं।',
    },
    {
      title: 'विशेष क्रूज़',
      text: 'फ़ोंड्यू, पूर्णिमा और आतिशबाज़ी वाली नावें, संचालक कंपनियों के अपने नामों, तारीख़ों और कीमतों के साथ, Lacus ऐप में (जल्द आ रहा है)।',
    },
  ],
  faqTitle: 'यात्रियों के सवाल',
  questions: (lakes) => [
    { q: 'Lacus में कौन-सी स्विस झीलें शामिल हैं?', a: `बारह: ${lakes}।` },
    {
      q: 'क्या नावें पूरे साल चलती हैं?',
      a: 'कई झीलों पर हाँ, सर्दियों में बहुत कम नावों के साथ; दूसरी झीलों पर नियमित नावें देर शरद से वसंत तक बंद रहती हैं, और कुछ घाटों पर नावें केवल गर्मियों में रुकती हैं। सूची में केवल वही नावें हैं जो आपकी चुनी हुई तारीख़ को चलती हैं।',
    },
    {
      q: 'क्या स्विस ट्रैवल पास नावों पर मान्य हैं?',
      a: 'ज़्यादातर नियमित झील नावों पर GA ट्रैवलकार्ड और Swiss Travel Pass मान्य हैं, और हाफ़ फ़ेयर कार्ड से 50% छूट मिलती है। विशेष क्रूज़ आम तौर पर अलग से बिकते हैं; विवरण हर संचालक कंपनी की ऑनलाइन शॉप में है।',
    },
    {
      q: 'क्या Lacus में टिकट खरीदे जा सकते हैं?',
      a: 'नहीं। यहाँ कुछ नहीं बिकता, टिकट भी नहीं। आप अपना टिकट उस संचालक कंपनी से ऑनलाइन खरीदते हैं जो उस झील पर नावें चलाती है; हर यात्रा संचालक कंपनी की अपनी वेब शॉप से जुड़ी है।',
    },
    {
      q: 'क्या Lacus मुफ़्त है?',
      a: 'हाँ। यह वेबसाइट मुफ़्त है, और iPhone और Android के ऐप भी, जो जल्द आ रहे हैं। ख़रीदने को कुछ नहीं है और किसी खाते की ज़रूरत नहीं। ऐप में आप झील के 3D नक्शे पर अपने घाट भी चुन सकते हैं और हर झील के विशेष क्रूज़ देख सकते हैं।',
    },
  ],

  photoCredits: 'फ़ोटो श्रेय',
  creditBy: 'फ़ोटोग्राफ़र:',
  resized: 'आकार बदला और काटा गया।',
  cruisesLabel: 'क्रूज़',
  tagline: 'Lacus · झीलों पर नाव सेवा, स्विट्ज़रलैंड।',
  photosFrom: 'फ़ोटो: Wikimedia Commons के योगदानकर्ता',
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
  eyebrow: 'स्विस झीलें',
  h1: 'हर घाट।<br>हर नाव।',
  p: 'सभी बारह स्विस झीलें, एक ही खोज में।',
  cta: 'Lacus देखें',
  bar: 'हर घाट, हर नाव। सभी स्विस झीलें उपलब्ध।',
  home: 'Lacus होम',
  lake: 'ल्यूसर्न झील',
  credits: 'नक्शे के स्रोत',
  attr: ['ऊँचाई: Mapzen Terrain Tiles · झीलें © ', ' योगदानकर्ता'],
};

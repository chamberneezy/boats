// The website's own words in Japanese (owner, 2026-12-24): the site's shared words (ui.ts), the pier
// and route pages (placesText.ts), Home (home/homeText.ts) and the Home hero's copy. Polite です/ます
// in sentences, plain nouns and verbs on buttons and labels; Japanese punctuation, Western digits,
// times as 14:05. Glossary (BRIEF-langs): 便 (trip), 船 (boat), 船着き場 (pier), 2番乗り場 (Pier 2),
// 乗り換え (change), 直行 (direct), 時刻表, 出発便, 出発 / 到着, 乗船券を購入, 特別クルーズ, 満席,
// 水上タクシー, 運航会社. Pier, boat and operator names stay as they are. A draft for review.
import type { UiStrings } from '../ui.ts';
import type { PlacesText } from '../placesText.ts';
import type { HomeText } from '../../home/homeText.ts';

/** "A、B、C" in Japanese. */
const list = (items: string[]) => new Intl.ListFormat('ja-JP', { type: 'conjunction' }).format(items);

export const ui: UiStrings = {
  // Header and menu
  navHome: 'ホーム',
  mainNav: 'メインナビゲーション',
  navSearch: '便を検索',
  navLakes: '湖一覧',
  navTimetables: '時刻表',
  navHelp: 'ヘルプ',
  navAbout: 'Lacusについて',
  navLegal: '法的情報',
  navPrivacy: 'プライバシーポリシー',
  back: '戻る',
  menu: 'メニュー',
  closeMenu: 'メニューを閉じる',
  language: '言語',
  appCardTitle: 'iPhone・Android版Lacus',
  appCardText:
    '近日公開。無料で、アカウントは不要です。湖の3Dマップで船着き場を選び、各湖の特別クルーズを確認し、船の出発前にリマインダーを受け取れます。',
  download: 'ダウンロード',
  comingSoon: '近日公開',
  appStore: 'App StoreのLacus',
  googlePlay: 'Google PlayのLacus',
  appForIphone: "iPhone版Lacus",
  appForAndroid: "Android版Lacus",
  appFreeNoAccount: "無料・アカウント不要",
  appPitch: "湖の3Dマップで船着き場を選び、各湖の特別クルーズを確認し、船の出発前にリマインダーを受け取れます。",
  // The menu's search
  siteSearchPlaceholder: '湖や船着き場を検索',
  siteSearchResults: '検索結果',
  lakeGuide: '湖ガイド',
  tripsFromHere: (lake) => `ここからの便 · ${lake}`,
  noSiteMatch: 'その名前の湖や船着き場はありません。',
  // Search page
  searchPageTitle: (lake) => `${lake}の便を検索 — Lacus`,
  routeTitle: (from, to) => `${from}から${to}へ — Lacus`,
  searchDescription: (lake) =>
    `${lake}の船の時刻表：船着き場間のすべての便を、今日またはこの1週間の好きな日について検索できます。出発・到着時刻、船の乗り換え、運航する船もわかります。`,
  findYourTripHint: '便を探す：出発と到着の船着き場を選んでください。',
  yourTripPierByPier: 'あなたの移動を、船着き場ごとに。',
  lake: '湖',
  origin: '出発',
  destination: '到着',
  selectPier: '船着き場を選択',
  noMatchingPier: '該当する船着き場はありません。',
  noBoatsWeek: 'この日から1週間、船の運航はありません。別の日付をお試しください。',
  swap: '出発と到着を入れ替え',
  noTripsOtherWay: '逆方向の便はありません',
  dateAndTime: '日時',
  searching: '検索中…',
  errorGeneric: '船の時刻表を読み込めませんでした。もう一度お試しください。',
  errorTimeout: '時刻表が応答しません。数分後にもう一度お試しください。',
  noTripsTitle: '便が見つかりません',
  noTripsText: '選択した時刻には、これらの船着き場間の便はありません。より早い出発時刻をお試しください。',
  resetSearch: '検索をリセット',
  noMoreBoatsToday: '本日はこれ以降の船はありません。',
  noMoreBoatsOn: (day) => `${day}はこれ以降の船はありません。`,
  nextOneLeaves: (day, time) => `次の船は${day}の${time}に出発します。`,
  nextDeparture: '次の出発',
  laterTrips: '以降の便',
  loading: '読み込み中…',
  showMoreTrips: 'さらに便を表示',
  viewDetails: '詳細を見る',
  direct: '直行',
  changes: (n) => `乗り換え${n}回`,
  // Trip page
  tripPageTitle: '便の詳細 — Lacus',
  tripNotFound: '便が見つかりません',
  tripGone: 'この便は現在掲載されていません。別の出発便を検索してください。',
  backToSearch: '検索に戻る',
  backToDepartures: '← 出発便一覧に戻る',
  changeAt: '乗り換え：',
  wait: (duration) => `待ち時間 ${duration}`,
  onBoard: '船内設備',
  leg: (n) => `区間${n}`,
  buyTicket: '乗船券を購入',
  legend: '凡例',
  carFerry: 'カーフェリー',
  paddleSteamer: '外輪蒸気船',
  motorVessel: '機船',
  amenities: {
    'steam-paddle': '蒸気式外輪',
    'full-restaurant': 'レストラン',
    'cocktail-bar': 'カクテルバー',
    'bistro-snack': '軽食ビストロ',
    'fondue-raclette': 'フォンデュ・ラクレット',
    elevator: 'エレベーター',
    wheelchair: '車いす対応',
    'high-speed': '高速船',
    'audio-guide': '音声ガイド',
    'usb-power': 'USB充電',
    'open-deck': 'オープンデッキ',
    'panorama-window': 'パノラマウィンドウ',
    footbath: '足湯',
  },
  onTime: '定刻',
  delayed: '遅延',
  cancelled: '運休',
  pier: (code) => `${code}番乗り場`,
  pierOnMap: (code) => `${code}番乗り場：地図で表示`,
  pierMapHint: 'お乗りの船は印の付いた乗り場から出発します。',
  close: '閉じる',
  osmCredit: ['© ', ' 貢献者'],
  mapCredits: '地図のクレジット',
  reliefCredit: ['標高：Mapzen Terrain Tiles · 湖 © ', '貢献者'],
  // The lake's map beside the search
  mapTitle: (lake) => `${lake}の船着き場と航路`,
  openLargerMap: (lake) => `${lake}の地図を拡大表示`,
  mapDialog: (lake) => `${lake}の地図`,
  pickOnMap: '地図で船着き場を選ぶ',
  largerView: '拡大表示',
  pickOnMapText: (lake) =>
    `${lake}の地図で、出発と到着の船着き場をタップします。近日公開のiOS・Android版Lacusアプリの機能です。`,
  pickOnMapInApp: 'Lacusアプリで、地図から船着き場を選ぶ',
  pickOnMapInAppText: '出発と到着の船着き場をタップすると、その間の便が表示されます。iOS・Android版は近日公開です。',
  photo: '写真',
  colon: '：',
  // Cruises
  inTheApp: 'アプリで',
  soldOut: '満席',
  allCruisesInApp: (n, lake) => `${lake}の特別クルーズ${n}件は、すべてLacusアプリでご覧いただけます。`,
  openInApp: 'Lacusアプリで開き、運航会社で予約できます。',
  showCruise: (title) => `${title}を表示`,
  priceFrom: (currency, amount) => `${currency} ${amount}から`,
  priceWithOperator: '料金は運航会社にて',
  // Notices
  hide: '非表示',
  details: '詳細',
  checked: (date) => `確認日：${date}`,
  // Water taxis
  price: '料金',
  when: '運航時間',
  boat: '船',
  upTo: (n) => `最大${n}名`,
  bookOnline: 'オンライン予約',
  operatorsPage: '運航会社のページ',
  taxiOnRequest: '水上タクシー（要予約）',
  taxiNoTimetable: '時刻表なし：運航会社に電話または予約',
  taxisOn: (lake) => `${lake}の水上タクシー`,
  taxisOnText: '予約制の貸切船で、定期船が運航していないときにも利用できます。時刻表はありません。運航会社に電話するか、予約してください。',
  // Timetables
  timetablesPageTitle: 'スイスのすべての湖の船の時刻表 — Lacus',
  timetablesDescription:
    'スイスの12の湖の船の時刻表：各湖の主要な船着き場から、すべての行き先への次の出発便を、運航会社の時刻表に基づいて表示します。',
  timetablesHeading: '時刻表',
  timetablesIntro: '各湖の次の出発便。',
  timetablesNote: '各湖について、主要な船着き場から各行き先への次の出発便を表示しています。',
  departuresUnavailable: '現在、出発便を表示できません。',
  noDepartures: '予定されている出発便はありません。',
};

export const places: PlacesText = {
  // Pier page
  pierPageTitle: (pier) => `${pier}発の船：時刻表と行き先 — Lacus`,
  pierDescription: (pier, lakes) =>
    `${lakes}の${pier}発の船：行き先となるすべての船着き場、各便の所要時間、当日の出発便を、スイスの公式時刻表に基づいて掲載しています。`,
  pierHeading: (pier) => `${pier}発の船`,
  pierOnLake: (pier, lake) => `${pier}は${lake}の船着き場です。`,
  pierOnLakes: (pier, lakes) => `${pier}には${list(lakes)}の船が寄港します。`,
  pierIntro: 'ここから船が向かう先、各便の所要時間、当日のすべての船を掲載しています。',
  officialName: (name) => `正式な停留所名：${name}。`,
  severalPiers: 'ここでは、番号の付いた複数の乗り場から船が出発します。検索結果に各船の乗り場が表示されます。',
  goesTo: (direct, all) =>
    `ここから船で${all}か所の船着き場へ行けます。${direct === all ? 'いずれも' : `そのうち${direct}か所は`}乗り換えなしで行けます。`,
  dayHeading: (day) => `${day}の船`,
  daySummary: (n, pier, first, last) =>
    n === 1
      ? `この日、${pier}を出発する船は${first}の1便です。`
      : `この日、${pier}を出発する船は${n}便です。始発は${first}、最終は${last}です。`,
  noBoatsToday: (pier) => `本日、${pier}を出発する船はありません。`,
  nextBoatsOn: (day) => `次の船は${day}に運航します。`,
  noBoatsInTimetable: (pier) => `現在の時刻表では、${pier}を出発する船はありません。`,
  departuresHeading: (day) => `${day}のすべての出発便`,
  departure: '出発',
  towards: '行き先',
  pierColumn: '乗り場',
  whereHeading: '船の行き先',
  whereText: (day) => `${day}の船で乗り換えなしで行ける船着き場と、その最短の所要時間です。`,
  fastest: '最短',
  boats: '便数',
  withChangeHeading: '乗り換えあり',
  withChangeText: 'これらの船着き場へは、この日、1回または2回の船の乗り換えで行けます。',
  popularFrom: (pier) => `${pier}発の人気ルート`,
  searchFrom: (pier) => `${pier}発の便を検索`,
  lakeGuides: '湖ガイド',
  timesNote:
    '時刻はスイスの公式時刻表（opentransportdata.swiss）によります。渇水や悪天候などにより、運航は急に変更されることがあります。上記のお知らせを確認し、当日は運航会社にもご確認ください。',
  // Route page
  routePageTitle: (from, to) => `${from}から${to}への船：時刻表と所要時間 — Lacus`,
  routeDescription: (from, to, lake) =>
    `${lake}の${from}から${to}への船：所要時間、運航便数、始発と最終の船、当日のすべての便を掲載しています。`,
  routeHeading: (from, to) => `${from}から${to}への船`,
  routeSummary: (n, first, last) =>
    n === 1 ? `この日は${first}発の1便です。` : `この日は${n}便あります。始発は${first}、最終は${last}に出発します。`,
  routeTakes: (usual, fastest) =>
    usual === fastest ? `所要時間は${usual}です。` : `所要時間はほとんどの便で${usual}、最も速い便で${fastest}です。`,
  routeSomeDirect: (direct) => `そのうち${direct}便は直行で、ほかの便は途中で船を乗り換えます。`,
  routeNoDirect: '直行する船はありません。どの便も途中で船を乗り換えます。',
  noTripsToday: '本日の便はありません。',
  nextTripsOn: (day) => `次の便は${day}に運航します。`,
  noTripsInTimetable: '現在の時刻表には、これらの船着き場間の便はありません。',
  tripsHeading: (day) => `${day}の便`,
  arrival: '到着',
  duration: '所要時間',
  changes: '乗り換え',
  direct: '直行',
  via: (piers) => `${piers}経由`,
  returnTrip: (from, to) => `復路：${from}から${to}へ`,
  boatsFrom: (pier) => `${pier}発の船`,
  searchThisTrip: 'この区間の便を検索',
};

export const home: HomeText = {
  docTitle: 'Lacus — スイスのすべての湖の船の時刻表',
  description:
    'スイスの12の湖すべての船の時刻表と便：ルツェルン湖、レマン湖、チューリッヒ湖ほか9つの湖。すべての船着き場、すべての船を、運航会社の時刻表に基づいて掲載しています。',
  srH1: 'すべての船着き場。すべての船。スイスのすべての湖の船の時刻表。',
  heroFrameTitle: 'ルツェルン湖の船着き場と航路',
  featuresEyebrow: 'できること',
  featuresTitle: '検索する。地図で選ぶ。夜のクルーズを予約する。',

  searchEyebrow: '検索のしくみ',
  searchTitle: '船着き場を2つ選ぶだけ。',
  searchText: '乗船する船着き場と下船する船着き場を入力します。次の便が到着時刻とともに表示されます。',
  startSearch: '検索を始める',
  searchNote: '全12湖。アカウント不要。',
  stepTypeFrom: '出発の船着き場を入力',
  stepTypeTo: '到着の船着き場を入力',
  stepSeeTrips: '次の便を見る',
  tripsCount: (n) => `${n}便`,
  fieldLake: '湖',
  fieldFrom: '出発',
  fieldTo: '到着',
  fieldDate: '日付',
  today: '今日',
  pierPlaceholder: '船着き場',
  arrives: (time) => `${time}着`,
  timesAreExamples: '時刻は例です。',

  mapEyebrow: '地図で選ぶ · アプリで',
  mapTitle: '船着き場を2つタップ。それがルートです。',
  mapText: '最初の船着き場が出発、2つ目が到着です。',
  mapTextTry:
    '最初の船着き場が出発、2つ目が到着です。近日公開のiOS・Android版Lacusアプリの機能です。ここで船着き場をタップして試せます。',
  tapAPier: '船着き場をタップ',
  stepTapFrom: '出発の船着き場をタップ',
  stepTapTo: '到着の船着き場をタップ',
  stepSeeBetween: 'その間の便を見る',
  about: (d) => `約${d}`,
  directAbout: (d) => `直行 · 約${d}`,
  routeSet: 'ルート設定済み',
  twoPiersNeeded: '船着き場が2つ必要',
  mapFrameTitle: 'ルツェルン湖と船着き場の地図',
  zoomIn: '拡大',
  zoomOut: '縮小',
  hintTouch: '2本の指で地図を移動・拡大縮小',
  hintMouse: 'ドラッグで移動 · Ctrl + スクロールで拡大縮小',
  mapAppTitle: 'アプリで、地図から船着き場を選ぶ',
  mapAppText: 'iOS・Androidで、すべての湖に対応。',
  mapAppTextLong: 'iOS・Androidで、すべての湖に対応。選んだ2つの船着き場の間の便も表示します。',

  cruisesEyebrow: '特別クルーズ · アプリで',
  cruisesTitle: '湖ごとに、水上の夕べを。',
  cruisesText:
    '各運航会社のテーマ別クルーズを日付順に掲載。近日公開のiOS・Android版Lacusアプリで、クルーズを開いて運航会社で予約できます。',
  cruiseCount: (n) => `クルーズ${n}件`,
  roundTripFrom: (pier) => `${pier}発着の周遊`,
  fromEndsAt: (from, to) => `${from}発 · ${to}着`,
  available: '空席あり',
  cruisesAppTitle: 'Lacusアプリでクルーズを探す',
  cruisesAppText: 'すべての特別クルーズを、湖と日付ごとに。',
  cruisesAppTextLong: 'すべての特別クルーズを、湖と日付ごとに。iOS・Android対応。',

  dirEyebrow: '船が運航する湖',
  dirTitle: '12の湖を、ひとつの検索で。',
  dirLead: '湖を選ぶと、その湖の船着き場がそろった検索が開きます。',
  dirLeadLong: 'すべての船着き場とすべての船を、湖ごとに。湖を選ぶと、その湖の船着き場がそろった検索が開きます。',
  andMore: (piers) => `${piers}など`,
  specialCruises: '特別クルーズ',
  everyPierOn: (lake) => `${lake}のすべての船着き場、すべての船。`,
  searchTrips: '便を検索',

  guideEyebrow: 'スイスの湖の船',
  guideTitle: 'スイスの湖の船を、ひとつの時刻表で。',
  guideLead:
    'スイスの12の湖の船の時刻表が、ここにまとまっています。好きな2つの船着き場の間の便を探し、どの船が運航するかを確認して、スイスに着く前から湖での1日を計画できます。',
  points: [
    {
      title: '旅行の前に計画',
      text: '湖と日付を選ぶと、2つの船着き場の間のすべての船が、必要な場合は乗り換えも含めて表示されます。7月の1日にも、運航する船がずっと少ない冬の日曜日にも使えます。',
    },
    {
      title: '12の湖すべて',
      text: 'ルツェルン湖やレマン湖から、ルガーノ湖、マッジョーレ湖まで。約240の船着き場と、外輪蒸気船を含むそれぞれの定期船を網羅しています。',
    },
    {
      title: '運航会社の時刻表',
      text: '時刻表はスイスの公式時刻表データに基づき、1日3回更新されます。季節ごとの変更や新しい船着き場も、運航会社が公開するとすぐに反映されます。',
    },
    {
      title: '特別クルーズ',
      text: 'フォンデュ、満月、花火のクルーズを、運航会社による名称・日付・料金とともに、Lacusアプリ（近日公開）で紹介します。',
    },
  ],
  faqTitle: 'よくある質問',
  questions: (lakes) => [
    { q: 'Lacusはスイスのどの湖に対応していますか？', a: `${lakes}の12の湖です。` },
    {
      q: '船は一年中運航していますか？',
      a: '多くの湖では一年中運航していますが、冬は便数が大幅に減ります。ほかの湖では晩秋から春まで定期船が運休し、夏だけ船が寄港する船着き場もあります。表示されるのは、選んだ日付に運航する船だけです。',
    },
    {
      q: 'スイスの交通パスは船で使えますか？',
      a: 'ほとんどの湖の定期船では、GAトラベルカードとSwiss Travel Passが有効で、半額カードでは50%割引になります。特別クルーズは通常、別売りです。詳細は各運航会社のショップでご確認ください。',
    },
    {
      q: 'Lacusで乗船券を購入できますか？',
      a: 'いいえ。乗船券をはじめ、ここで販売しているものはありません。乗船券は、その湖で船を運航する運航会社からオンラインで購入します。各便には運航会社のウェブショップへのリンクがあります。',
    },
    {
      q: 'Lacusは無料ですか？',
      a: 'はい。このウェブサイトも、近日公開のiPhone・Android版アプリも無料です。購入するものはなく、アカウントも不要です。アプリでは、湖の3Dマップで船着き場を選んだり、各湖の特別クルーズを見たりすることもできます。',
    },
  ],

  photoCredits: '写真クレジット',
  creditBy: '撮影：',
  resized: 'サイズ変更・トリミング済み。',
  cruisesLabel: 'クルーズ',
  tagline: 'Lacus · スイスの湖上交通。',
  photosFrom: '写真：Wikimedia Commonsの投稿者',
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
  eyebrow: 'スイスの湖',
  h1: 'すべての船着き場。<br>すべての船。',
  p: 'スイスの12の湖すべてを、ひとつの検索で。',
  cta: 'Lacusを見る',
  bar: 'すべての船着き場、すべての船。スイスの湖をすべて網羅。',
  home: 'Lacusホーム',
  lake: 'ルツェルン湖',
  credits: '地図のクレジット',
  attr: ['標高：Mapzen Terrain Tiles · 湖 © ', '貢献者'],
};

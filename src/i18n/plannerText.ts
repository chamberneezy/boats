// The words of the planner page (src/pages/PlannerPage.tsx), in every language the site's own words
// are in, with the glossary of ui.ts and placesText.ts: German Fahrt, Schiff, Sie, ss; French trajet,
// bateau, vous, a no-break space before : ; ? !; Italian corsa, battello, tu. Durations follow
// minutesIn (i18n.ts). Dates come in already written out in the language (`note`).
import type { UiLang } from './i18n.ts';

const NB = '\u00a0';

export interface PlannerText {
  navPlanner: string;
  title: string;
  description: string;
  heading: string;
  intro: string;
  when: string;
  summer: string;
  winter: string;
  length: string;
  any: string;
  short: string;
  medium: string;
  long: string;
  count: (trips: number, lakes: number) => string;
  noMatch: string;
  trip: string;
  fastest: string;
  boatsPerDay: string;
  sundays: (n: number) => string;
  searchLake: string;
  note: (summerDay: string, winterDay: string) => string;
}

const EN: PlannerText = {
  navPlanner: 'Plan a boat trip',
  title: 'Boat trips in Switzerland: plan your day on the lakes — Lacus',
  description:
    'Plan a boat trip in Switzerland: popular trips on twelve lakes side by side, by season and time on the water, with trip times and boats per day.',
  heading: 'Boat trips in Switzerland',
  intro:
    'Popular boat trips on twelve Swiss lakes, side by side. Choose when you travel and how long you want to be on the water, then open a trip for the day’s boats.',
  when: 'When',
  summer: 'Summer',
  winter: 'Winter',
  length: 'Time on the water',
  any: 'Any length',
  short: 'Up to 30 min',
  medium: '30 min to 1 h',
  long: 'Over 1 h',
  count: (trips, lakes) => `${trips} ${trips === 1 ? 'trip' : 'trips'} on ${lakes} ${lakes === 1 ? 'lake' : 'lakes'}`,
  noMatch: 'No popular trip matches. Try another length.',
  trip: 'Trip',
  fastest: 'Fastest boat',
  boatsPerDay: 'Boats per day',
  sundays: (n) => `${n}, Sundays`,
  searchLake: 'Search this lake',
  note: (summerDay, winterDay) =>
    `From the lake guides: the fastest direct boat, and boats per day in one direction on an ordinary weekday, ${summerDay} for summer and ${winterDay} for winter. Timetables change, so check the day you travel in the search.`,
};

const DE: PlannerText = {
  navPlanner: 'Schifffahrt planen',
  title: 'Schifffahrten in der Schweiz: Ihren Tag auf den Seen planen — Lacus',
  description:
    'Planen Sie eine Schifffahrt in der Schweiz: beliebte Fahrten auf zwölf Seen im Vergleich, nach Saison und Zeit auf dem Wasser, mit Fahrzeiten und Schiffen pro Tag.',
  heading: 'Schifffahrten in der Schweiz',
  intro:
    'Beliebte Schifffahrten auf zwölf Schweizer Seen im Vergleich. Wählen Sie, wann Sie reisen und wie lange Sie auf dem Wasser sein möchten, und öffnen Sie dann eine Fahrt, um die Schiffe des Tages zu sehen.',
  when: 'Wann',
  summer: 'Sommer',
  winter: 'Winter',
  length: 'Zeit auf dem Wasser',
  any: 'Jede Dauer',
  short: 'Bis 30 min',
  medium: '30 min bis 1 h',
  long: 'Über 1 h',
  count: (trips, lakes) => `${trips} ${trips === 1 ? 'Fahrt' : 'Fahrten'} auf ${lakes} ${lakes === 1 ? 'See' : 'Seen'}`,
  noMatch: 'Keine beliebte Fahrt passt. Versuchen Sie eine andere Dauer.',
  trip: 'Fahrt',
  fastest: 'Schnellstes Schiff',
  boatsPerDay: 'Schiffe pro Tag',
  sundays: (n) => `${n}, sonntags`,
  searchLake: 'Auf diesem See suchen',
  note: (summerDay, winterDay) =>
    `Aus den Reiseführern: das schnellste direkte Schiff und die Schiffe pro Tag in einer Richtung an einem gewöhnlichen Wochentag, am ${summerDay} für den Sommer und am ${winterDay} für den Winter. Fahrpläne ändern sich: Prüfen Sie Ihren Reisetag in der Suche.`,
};

const FR: PlannerText = {
  navPlanner: 'Planifier une sortie en bateau',
  title: `Excursions en bateau en Suisse${NB}: planifiez votre journée sur les lacs — Lacus`,
  description: `Planifiez une excursion en bateau en Suisse${NB}: les trajets populaires de douze lacs côte à côte, par saison et temps sur l’eau, avec durées de trajet et bateaux par jour.`,
  heading: 'Excursions en bateau en Suisse',
  intro:
    'Les trajets en bateau populaires de douze lacs suisses, côte à côte. Choisissez quand vous voyagez et combien de temps vous voulez passer sur l’eau, puis ouvrez un trajet pour voir les bateaux du jour.',
  when: 'Quand',
  summer: 'Été',
  winter: 'Hiver',
  length: 'Temps sur l’eau',
  any: 'Toutes durées',
  short: 'Jusqu’à 30 min',
  medium: '30 min à 1 h',
  long: 'Plus de 1 h',
  count: (trips, lakes) => `${trips} ${trips === 1 ? 'trajet' : 'trajets'} sur ${lakes} ${lakes === 1 ? 'lac' : 'lacs'}`,
  noMatch: 'Aucun trajet populaire ne correspond. Essayez une autre durée.',
  trip: 'Trajet',
  fastest: 'Bateau le plus rapide',
  boatsPerDay: 'Bateaux par jour',
  sundays: (n) => `${n}, le dimanche`,
  searchLake: 'Rechercher sur ce lac',
  note: (summerDay, winterDay) =>
    `D’après les guides des lacs${NB}: le bateau direct le plus rapide et le nombre de bateaux par jour dans un sens, un jour de semaine ordinaire, le ${summerDay} pour l’été et le ${winterDay} pour l’hiver. Les horaires changent${NB}: vérifiez le jour de votre voyage dans la recherche.`,
};

const IT: PlannerText = {
  navPlanner: 'Pianifica una gita in battello',
  title: 'Gite in battello in Svizzera: pianifica la tua giornata sui laghi — Lacus',
  description:
    'Pianifica una gita in battello in Svizzera: le corse più popolari di dodici laghi a confronto, per stagione e tempo sull’acqua, con durate e battelli al giorno.',
  heading: 'Gite in battello in Svizzera',
  intro:
    'Le corse in battello più popolari di dodici laghi svizzeri a confronto. Scegli quando viaggi e quanto tempo vuoi passare sull’acqua, poi apri una corsa per vedere i battelli del giorno.',
  when: 'Quando',
  summer: 'Estate',
  winter: 'Inverno',
  length: 'Tempo sull’acqua',
  any: 'Qualsiasi durata',
  short: 'Fino a 30 min',
  medium: 'Da 30 min a 1 h',
  long: 'Oltre 1 h',
  count: (trips, lakes) => `${trips} ${trips === 1 ? 'corsa' : 'corse'} su ${lakes} ${lakes === 1 ? 'lago' : 'laghi'}`,
  noMatch: 'Nessuna corsa popolare corrisponde. Prova un’altra durata.',
  trip: 'Corsa',
  fastest: 'Battello più veloce',
  boatsPerDay: 'Battelli al giorno',
  sundays: (n) => `${n}, la domenica`,
  searchLake: 'Cerca su questo lago',
  note: (summerDay, winterDay) =>
    `Dalle guide dei laghi: il battello diretto più veloce e i battelli al giorno in una direzione in un normale giorno feriale, il ${summerDay} per l’estate e il ${winterDay} per l’inverno. Gli orari cambiano: controlla il giorno del viaggio nella ricerca.`,
};

const AR: PlannerText = {
  navPlanner: 'خطّط لرحلة بالقارب',
  title: 'رحلات القوارب في سويسرا: خطّط ليومك على البحيرات — Lacus',
  description:
    'خطّط لرحلة بالقارب في سويسرا: الرحلات الشائعة في اثنتي عشرة بحيرة جنبًا إلى جنب، حسب الموسم والوقت على الماء، مع مدة الرحلة وعدد القوارب في اليوم.',
  heading: 'رحلات القوارب في سويسرا',
  intro:
    'الرحلات الشائعة بالقارب في اثنتي عشرة بحيرة سويسرية جنبًا إلى جنب. اختر موعد سفرك والمدة التي تريد قضاءها على الماء، ثم افتح رحلة لترى قوارب اليوم.',
  when: 'متى',
  summer: 'الصيف',
  winter: 'الشتاء',
  length: 'الوقت على الماء',
  any: 'أي مدة',
  short: 'حتى 30 د',
  medium: 'من 30 د إلى 1 س',
  long: 'أكثر من 1 س',
  count: (trips, lakes) => `الرحلات: ${trips}، البحيرات: ${lakes}`,
  noMatch: 'لا توجد رحلة شائعة مطابقة. جرّب مدة أخرى.',
  trip: 'الرحلة',
  fastest: 'أسرع قارب',
  boatsPerDay: 'القوارب يوميًا',
  sundays: (n) => `${n}، أيام الأحد`,
  searchLake: 'ابحث في هذه البحيرة',
  note: (summerDay, winterDay) =>
    `من أدلة البحيرات: أسرع قارب مباشر وعدد القوارب في اليوم في اتجاه واحد في يوم عمل عادي: يوم ${summerDay} للصيف ويوم ${winterDay} للشتاء. تتغير جداول المواعيد، فتحقق من يوم سفرك في البحث.`,
};

const JA: PlannerText = {
  navPlanner: '船旅を計画する',
  title: 'スイスの船旅：湖で過ごす一日を計画 — Lacus',
  description: 'スイスの船旅を計画：12の湖の人気の区間を、季節と乗船時間で比較。所要時間と1日の便数つき。',
  heading: 'スイスの船旅',
  intro: 'スイスの12の湖の人気の船旅を並べて比較できます。旅行の時期と水上で過ごしたい時間を選び、区間を開くとその日の船が表示されます。',
  when: '時期',
  summer: '夏',
  winter: '冬',
  length: '乗船時間',
  any: 'すべて',
  short: '30分まで',
  medium: '30分〜1時間',
  long: '1時間超',
  count: (trips, lakes) => `${lakes}の湖で${trips}区間`,
  noMatch: '条件に合う人気の区間はありません。別の乗船時間をお試しください。',
  trip: '区間',
  fastest: '最速の船',
  boatsPerDay: '1日の便数',
  sundays: (n) => `${n}（日曜のみ）`,
  searchLake: 'この湖で検索',
  note: (summerDay, winterDay) =>
    `湖ガイドより：最速の直行便と、通常の平日における片道の1日あたりの便数（夏は${summerDay}、冬は${winterDay}）。時刻表は変わるため、旅行日の便は検索でご確認ください。`,
};

const ZH: PlannerText = {
  navPlanner: '规划乘船游',
  title: '瑞士乘船游：规划您在湖上的一天 — Lacus',
  description: '规划瑞士乘船游：并排比较12个湖泊的热门航线，可按季节和水上时间筛选，附航行时间和每日班次数。',
  heading: '瑞士乘船游',
  intro: '并排比较瑞士12个湖泊的热门乘船航线。选择出行时间和想在水上待多久，然后打开航线查看当天的船班。',
  when: '时间',
  summer: '夏季',
  winter: '冬季',
  length: '水上时间',
  any: '不限',
  short: '30分钟以内',
  medium: '30分钟至1小时',
  long: '1小时以上',
  count: (trips, lakes) => `${lakes}个湖泊，${trips}条航线`,
  noMatch: '没有符合条件的热门航线。请尝试其他时长。',
  trip: '航线',
  fastest: '最快船班',
  boatsPerDay: '每日班次',
  sundays: (n) => `${n}（仅周日）`,
  searchLake: '搜索此湖',
  note: (summerDay, winterDay) =>
    `来自湖泊指南：最快的直达船班，以及普通工作日单程的每日班次数（夏季为${summerDay}，冬季为${winterDay}）。时刻表会变化，请在搜索中查看出行当天的船班。`,
};

const HI: PlannerText = {
  navPlanner: 'नाव यात्रा की योजना बनाएँ',
  title: 'स्विट्ज़रलैंड में नाव यात्राएँ: झीलों पर अपने दिन की योजना बनाएँ — Lacus',
  description:
    'स्विट्ज़रलैंड में नाव यात्रा की योजना बनाएँ: बारह झीलों की लोकप्रिय यात्राएँ साथ-साथ, मौसम और पानी पर समय के अनुसार, यात्रा समय और प्रतिदिन नावों की संख्या के साथ।',
  heading: 'स्विट्ज़रलैंड में नाव यात्राएँ',
  intro:
    'बारह स्विस झीलों की लोकप्रिय नाव यात्राएँ साथ-साथ। चुनें कि आप कब यात्रा कर रहे हैं और पानी पर कितना समय बिताना चाहते हैं, फिर दिन की नावें देखने के लिए कोई यात्रा खोलें।',
  when: 'कब',
  summer: 'गर्मी',
  winter: 'सर्दी',
  length: 'पानी पर समय',
  any: 'कोई भी अवधि',
  short: '30 मिनट तक',
  medium: '30 मिनट से 1 घंटा',
  long: '1 घंटे से अधिक',
  count: (trips, lakes) => `${lakes} ${lakes === 1 ? 'झील' : 'झीलों'} पर ${trips} ${trips === 1 ? 'यात्रा' : 'यात्राएँ'}`,
  noMatch: 'कोई लोकप्रिय यात्रा मेल नहीं खाती। कोई दूसरी अवधि आज़माएँ।',
  trip: 'यात्रा',
  fastest: 'सबसे तेज़ नाव',
  boatsPerDay: 'प्रतिदिन नावें',
  sundays: (n) => `${n}, केवल रविवार`,
  searchLake: 'इस झील पर खोजें',
  note: (summerDay, winterDay) =>
    `झील गाइडों से: सबसे तेज़ सीधी नाव, और एक सामान्य कार्यदिवस पर एक दिशा में प्रतिदिन नावों की संख्या (गर्मी: ${summerDay}, सर्दी: ${winterDay})। समय-सारणी बदलती है, इसलिए अपनी यात्रा के दिन की जाँच खोज में करें।`,
};

export const PLANNER_TEXT: Record<UiLang, PlannerText> = { en: EN, de: DE, fr: FR, it: IT, ar: AR, ja: JA, zh: ZH, hi: HI };

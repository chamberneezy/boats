// Home's own words in English, German, French, Italian and Swiss German (owner, 2026-12-24: Home in
// the site's other four languages). Home is at / in English and at /de, /fr, /it and /gsw; the words
// the whole site shares (menu, store buttons, map credits, sold out, prices) stay in src/i18n/ui.ts,
// and the hero's copy is in its own page (public/hero/Lacus Hero 3D B - Relief.html, `HERO_TEXT`).
// Wording follows the apps' glossary (design/translations/GLOSSARY.md in each app): Swiss Standard
// German with ss and Sie, Swiss French with vous and a no-break space before : ; ? !, Swiss Italian
// with tu, Swiss German in Lucerne dialect with du, as the Lucerne guide (lake-lucerne.gsw.md).
// Translations are drafts for the owner's review, like the guides.
import { useLocation } from 'react-router';
import { lakeInSentence, LOCALES, uiLangOf, type Lang, type UiLang } from '../i18n/i18n';
import { UI, type UiStrings } from '../i18n/ui';
import { pageLang } from '../siteHome';
// Arabic, Japanese, Chinese and Hindi (2026-12-24): in each language's site file.
import * as AR from '../i18n/lang/ar.site.ts';
import * as HI from '../i18n/lang/hi.site.ts';
import * as JA from '../i18n/lang/ja.site.ts';
import * as ZH from '../i18n/lang/zh.site.ts';

const NB = '\u00a0';

export interface HomeText {
  docTitle: string;
  description: string;
  srH1: string;
  heroFrameTitle: string;
  featuresEyebrow: string;
  featuresTitle: string;
  // How search works
  searchEyebrow: string;
  searchTitle: string;
  searchText: string;
  startSearch: string;
  searchNote: string;
  stepTypeFrom: string;
  stepTypeTo: string;
  stepSeeTrips: string;
  tripsCount: (n: number) => string;
  fieldLake: string;
  fieldFrom: string;
  fieldTo: string;
  fieldDate: string;
  today: string;
  pierPlaceholder: string;
  arrives: (time: string) => string;
  timesAreExamples: string;
  // Select on map
  mapEyebrow: string;
  mapTitle: string;
  mapText: string;
  mapTextTry: string;
  tapAPier: string;
  stepTapFrom: string;
  stepTapTo: string;
  stepSeeBetween: string;
  about: (duration: string) => string;
  directAbout: (duration: string) => string;
  routeSet: string;
  twoPiersNeeded: string;
  mapFrameTitle: string;
  zoomIn: string;
  zoomOut: string;
  hintTouch: string;
  hintMouse: string;
  mapAppTitle: string;
  mapAppText: string;
  mapAppTextLong: string;
  // Special cruises
  cruisesEyebrow: string;
  cruisesTitle: string;
  cruisesText: string;
  cruiseCount: (n: number) => string;
  roundTripFrom: (pier: string) => string;
  fromEndsAt: (from: string, to: string) => string;
  available: string;
  cruisesAppTitle: string;
  cruisesAppText: string;
  cruisesAppTextLong: string;
  // Where Lacus runs
  dirEyebrow: string;
  dirTitle: string;
  dirLead: string;
  dirLeadLong: string;
  andMore: (piers: string) => string;
  specialCruises: string;
  everyPierOn: (lake: string) => string;
  searchTrips: string;
  // Boats on Swiss lakes
  guideEyebrow: string;
  guideTitle: string;
  guideLead: string;
  points: { title: string; text: string }[];
  faqTitle: string;
  questions: (lakeList: string) => { q: string; a: string }[];
  // Credits and footer
  photoCredits: string;
  creditBy: string;
  resized: string;
  cruisesLabel: string;
  tagline: string;
  photosFrom: string;
}

const EN: HomeText = {
  docTitle: 'Lacus — Boat timetables for every Swiss lake',
  description:
    "Boat timetables and trips on all twelve Swiss lakes: Lake Lucerne, Lake Geneva, Lake Zurich and nine more. Every pier, every boat, with the operators' own schedules.",
  srH1: 'Every pier. Every boat. Boat timetables for every Swiss lake.',
  heroFrameTitle: 'Lake Lucerne, its piers and boat routes',
  featuresEyebrow: 'What you can do',
  featuresTitle: 'Search it. Point at it. Book the evening.',

  searchEyebrow: 'How search works',
  searchTitle: 'Two piers to a trip.',
  searchText: 'Type where you board and where you get off. The next trips follow, with arrival times.',
  startSearch: 'Start your search',
  searchNote: 'All 12 lakes. No account needed.',
  stepTypeFrom: 'Type a departure pier',
  stepTypeTo: 'Type an arrival pier',
  stepSeeTrips: 'See the next trips',
  tripsCount: (n) => (n === 1 ? '1 trip' : `${n} trips`),
  fieldLake: 'Lake',
  fieldFrom: 'From',
  fieldTo: 'To',
  fieldDate: 'Date',
  today: 'Today',
  pierPlaceholder: 'Pier',
  arrives: (time) => `Arrives ${time}`,
  timesAreExamples: 'Times are examples.',

  mapEyebrow: 'Select on map · in the app',
  mapTitle: 'Tap two piers. That is the route.',
  mapText: 'The first pier is the departure, the second the arrival.',
  mapTextTry: 'The first pier is the departure, the second the arrival. In the Lacus app for iOS and Android, coming soon; tap any pier here to try it.',
  tapAPier: 'Tap a pier',
  stepTapFrom: 'Tap a departure pier',
  stepTapTo: 'Tap an arrival pier',
  stepSeeBetween: 'See the trips between them',
  about: (d) => `about ${d}`,
  directAbout: (d) => `Direct · about ${d}`,
  routeSet: 'Route set',
  twoPiersNeeded: 'Two piers needed',
  mapFrameTitle: 'Map of Lake Lucerne and its piers',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  hintTouch: 'Two fingers move and zoom the map',
  hintMouse: 'Drag to move · Ctrl + scroll to zoom',
  mapAppTitle: 'Pick piers on the map in the app',
  mapAppText: 'On iOS and Android, on every lake.',
  mapAppTextLong: 'On iOS and Android, on every lake, with the trips between your two piers.',

  cruisesEyebrow: 'Special cruises · in the app',
  cruisesTitle: 'Evenings on the water, lake by lake.',
  cruisesText: 'Themed cruises from each operator, listed by date. In the Lacus app for iOS and Android, coming soon: open a cruise and book with the operator.',
  cruiseCount: (n) => (n === 1 ? '1 cruise' : `${n} cruises`),
  roundTripFrom: (pier) => `Round trip from ${pier}`,
  fromEndsAt: (from, to) => `From ${from} · ends at ${to}`,
  available: 'Available',
  cruisesAppTitle: 'Explore cruises in the Lacus app',
  cruisesAppText: 'Every special cruise, by lake and date.',
  cruisesAppTextLong: 'Every special cruise, by lake and date. For iOS and Android.',

  dirEyebrow: 'Where the boats run',
  dirTitle: 'Twelve lakes. One search.',
  dirLead: 'Select a lake to open the search with its piers ready.',
  dirLeadLong: 'Every pier and every boat, lake by lake. Select one to open the search with its piers ready.',
  andMore: (piers) => `${piers} and more`,
  specialCruises: 'Special cruises',
  everyPierOn: (lake) => `Every pier, every boat on ${lake}.`,
  searchTrips: 'Search trips',

  guideEyebrow: 'Boats on Swiss lakes',
  guideTitle: 'Every Swiss lake boat, in one timetable.',
  guideLead:
    'The boat timetables of twelve Swiss lakes, in one place. Find a trip between any two piers, see which boat runs it, and plan a day on the water before you even arrive in Switzerland.',
  points: [
    {
      title: 'Plan before you travel',
      text: 'Pick a lake and a date, and see every boat between two piers, with changes where a trip needs them. It works for a day in July as well as for a winter Sunday, when far fewer boats run.',
    },
    {
      title: 'All twelve lakes',
      text: 'From Lake Lucerne and Lake Geneva to Lake Lugano and Lake Maggiore: about 240 piers and their regular boats, the paddle steamers included.',
    },
    {
      title: 'Timetables from the operators',
      text: 'The timetables come from the official Swiss timetable data, updated three times a day, so seasonal changes and new piers appear as soon as the operators publish them.',
    },
    {
      title: 'Special cruises',
      text: 'Fondue, full moon and fireworks boats, with the operators’ own names, dates and prices, in the Lacus app (coming soon).',
    },
  ],
  faqTitle: 'Questions riders ask',
  questions: (lakes) => [
    { q: 'Which Swiss lakes does Lacus cover?', a: `Twelve: ${lakes}.` },
    {
      q: 'Do the boats run all year?',
      a: 'On many lakes they do, with far fewer boats in winter; on others the regular boats stop between late autumn and spring, and some piers are served in summer only. Only the boats that run on the date you choose are listed.',
    },
    {
      q: 'Are Swiss travel passes valid on the boats?',
      a: 'On most regular lake boats the GA travelcard and the Swiss Travel Pass are valid, and the Half Fare travelcard gives 50% off. Special cruises are usually sold separately; each operator’s shop has the details.',
    },
    {
      q: 'Can I buy tickets in Lacus?',
      a: 'No. Nothing is sold here, tickets included. You buy your ticket online from the operator that runs the boats on that lake; each trip links to the operator’s own web shop.',
    },
    {
      q: 'Is Lacus free?',
      a: 'Yes. This website and the apps for iPhone and Android, which are coming soon, are free. There is nothing to buy and no account is needed. The apps also let you pick your piers on a 3D map of the lake and show the special cruises of every lake.',
    },
  ],

  photoCredits: 'Photo credits',
  creditBy: 'by',
  resized: 'Resized and cropped.',
  cruisesLabel: 'Cruises',
  tagline: 'Lacus · lake transit, Switzerland.',
  photosFrom: 'Photos: Wikimedia Commons contributors',
};

const DE: HomeText = {
  docTitle: 'Lacus — Schiffsfahrpläne für alle Schweizer Seen',
  description:
    'Schiffsfahrpläne und Fahrten auf allen zwölf Schweizer Seen: Vierwaldstättersee, Genfersee, Zürichsee und neun weitere. Jeder Steg, jedes Schiff, mit den Fahrplänen der Schifffahrtsgesellschaften.',
  srH1: 'Jeder Steg. Jedes Schiff. Schiffsfahrpläne für alle Schweizer Seen.',
  heroFrameTitle: 'Der Vierwaldstättersee mit seinen Stegen und Schiffsrouten',
  featuresEyebrow: 'Was Sie tun können',
  featuresTitle: 'Suchen. Antippen. Den Abend buchen.',

  searchEyebrow: 'So funktioniert die Suche',
  searchTitle: 'Zwei Stege, eine Fahrt.',
  searchText: 'Geben Sie ein, wo Sie einsteigen und wo Sie aussteigen. Danach sehen Sie die nächsten Fahrten mit ihren Ankunftszeiten.',
  startSearch: 'Suche starten',
  searchNote: 'Alle 12 Seen. Kein Konto nötig.',
  stepTypeFrom: 'Abfahrtssteg eingeben',
  stepTypeTo: 'Zielsteg eingeben',
  stepSeeTrips: 'Die nächsten Fahrten sehen',
  tripsCount: (n) => (n === 1 ? '1 Fahrt' : `${n} Fahrten`),
  fieldLake: 'See',
  fieldFrom: 'Von',
  fieldTo: 'Nach',
  fieldDate: 'Datum',
  today: 'Heute',
  pierPlaceholder: 'Steg',
  arrives: (time) => `Ankunft ${time}`,
  timesAreExamples: 'Die Zeiten sind Beispiele.',

  mapEyebrow: 'Auf der Karte wählen · in der App',
  mapTitle: 'Zwei Stege antippen. Das ist die Route.',
  mapText: 'Der erste Steg ist die Abfahrt, der zweite die Ankunft.',
  mapTextTry:
    'Der erste Steg ist die Abfahrt, der zweite die Ankunft. In der Lacus-App für iOS und Android, bald verfügbar. Probieren Sie es hier aus: Tippen Sie auf einen Steg.',
  tapAPier: 'Steg antippen',
  stepTapFrom: 'Abfahrtssteg antippen',
  stepTapTo: 'Zielsteg antippen',
  stepSeeBetween: 'Die Fahrten dazwischen sehen',
  about: (d) => `etwa ${d}`,
  directAbout: (d) => `Direkt · etwa ${d}`,
  routeSet: 'Route gewählt',
  twoPiersNeeded: 'Zwei Stege nötig',
  mapFrameTitle: 'Karte des Vierwaldstättersees und seiner Stege',
  zoomIn: 'Vergrössern',
  zoomOut: 'Verkleinern',
  hintTouch: 'Mit zwei Fingern verschieben und zoomen',
  hintMouse: 'Ziehen zum Verschieben · Ctrl + Scrollen zum Zoomen',
  mapAppTitle: 'Stege auf der Karte wählen, in der App',
  mapAppText: 'Für iOS und Android, auf jedem See.',
  mapAppTextLong: 'Für iOS und Android, auf jedem See, mit den Fahrten zwischen Ihren zwei Stegen.',

  cruisesEyebrow: 'Sonderfahrten · in der App',
  cruisesTitle: 'Abende auf dem Wasser, See für See.',
  cruisesText:
    'Themenfahrten aller Schifffahrtsgesellschaften, nach Datum geordnet. In der Lacus-App für iOS und Android, bald verfügbar: Sonderfahrt öffnen und beim Anbieter buchen.',
  cruiseCount: (n) => (n === 1 ? '1 Sonderfahrt' : `${n} Sonderfahrten`),
  roundTripFrom: (pier) => `Rundfahrt ab ${pier}`,
  fromEndsAt: (from, to) => `Ab ${from} · bis ${to}`,
  available: 'Verfügbar',
  cruisesAppTitle: 'Sonderfahrten in der Lacus-App entdecken',
  cruisesAppText: 'Jede Sonderfahrt, nach See und Datum.',
  cruisesAppTextLong: 'Jede Sonderfahrt, nach See und Datum. Für iOS und Android.',

  dirEyebrow: 'Wo die Schiffe fahren',
  dirTitle: 'Zwölf Seen. Eine Suche.',
  dirLead: 'Wählen Sie einen See, und die Suche öffnet sich mit seinen Stegen.',
  dirLeadLong: 'Jeder Steg und jedes Schiff, See für See. Wählen Sie einen, und die Suche öffnet sich mit seinen Stegen.',
  andMore: (piers) => `${piers} und weitere`,
  specialCruises: 'Sonderfahrten',
  everyPierOn: (lake) => `Jeder Steg, jedes Schiff auf dem ${lake}.`,
  searchTrips: 'Fahrten suchen',

  guideEyebrow: 'Schiffe auf Schweizer Seen',
  guideTitle: 'Jedes Schiff auf Schweizer Seen, in einem Fahrplan.',
  guideLead:
    'Die Schiffsfahrpläne von zwölf Schweizer Seen an einem Ort. Finden Sie eine Fahrt zwischen zwei beliebigen Stegen, sehen Sie, welches Schiff sie fährt, und planen Sie einen Tag auf dem Wasser, noch bevor Sie in der Schweiz ankommen.',
  points: [
    {
      title: 'Vor der Reise planen',
      text: 'Wählen Sie einen See und ein Datum und sehen Sie jedes Schiff zwischen zwei Stegen, wo nötig mit Umsteigen. Das funktioniert für einen Tag im Juli ebenso wie für einen Sonntag im Winter, wenn viel weniger Schiffe fahren.',
    },
    {
      title: 'Alle zwölf Seen',
      text: 'Vom Vierwaldstättersee und Genfersee bis zum Luganersee und Lago Maggiore: rund 240 Stege und ihre Kursschiffe, die Raddampfer eingeschlossen.',
    },
    {
      title: 'Fahrpläne der Schifffahrtsgesellschaften',
      text: 'Die Fahrpläne stammen aus den offiziellen Fahrplandaten der Schweiz und werden dreimal täglich aktualisiert. So erscheinen saisonale Änderungen und neue Stege, sobald die Schifffahrtsgesellschaften sie veröffentlichen.',
    },
    {
      title: 'Sonderfahrten',
      text: 'Fondue-, Vollmond- und Feuerwerksschiffe, mit den Namen, Daten und Preisen der Schifffahrtsgesellschaften, in der Lacus-App (bald verfügbar).',
    },
  ],
  faqTitle: 'Häufige Fragen',
  questions: (lakes) => [
    { q: 'Welche Schweizer Seen deckt Lacus ab?', a: `Zwölf: ${lakes}.` },
    {
      q: 'Fahren die Schiffe das ganze Jahr?',
      a: 'Auf vielen Seen ja, im Winter mit viel weniger Schiffen. Auf anderen pausieren die Kursschiffe zwischen Spätherbst und Frühling, und manche Stege werden nur im Sommer bedient. Aufgeführt sind nur die Schiffe, die am gewählten Datum fahren.',
    },
    {
      q: 'Gelten GA und Swiss Travel Pass auf den Schiffen?',
      a: 'Auf den meisten Kursschiffen gelten das GA und der Swiss Travel Pass, und mit dem Halbtax fahren Sie zum halben Preis. Sonderfahrten werden meist separat verkauft; die Details stehen im Shop der jeweiligen Schifffahrtsgesellschaft.',
    },
    {
      q: 'Kann ich in Lacus Billette kaufen?',
      a: 'Nein. Hier wird nichts verkauft, auch keine Billette. Ihr Billett kaufen Sie online bei der Schifffahrtsgesellschaft, die auf diesem See fährt; jede Fahrt ist mit deren eigenem Webshop verlinkt.',
    },
    {
      q: 'Ist Lacus kostenlos?',
      a: 'Ja. Diese Website und die Apps für iPhone und Android, die bald verfügbar sind, sind kostenlos. Es gibt nichts zu kaufen, und es braucht kein Konto. In den Apps wählen Sie Ihre Stege zudem auf einer 3D-Karte des Sees und sehen die Sonderfahrten jedes Sees.',
    },
  ],

  photoCredits: 'Bildnachweis',
  creditBy: 'von',
  resized: 'Verkleinert und zugeschnitten.',
  cruisesLabel: 'Sonderfahrten',
  tagline: 'Lacus · Schiffe auf Schweizer Seen.',
  photosFrom: 'Fotos: Mitwirkende von Wikimedia Commons',
};

const FR: HomeText = {
  docTitle: 'Lacus — Horaires des bateaux sur tous les lacs suisses',
  description: `Horaires et trajets en bateau sur les douze lacs suisses${NB}: lac des Quatre-Cantons, Léman, lac de Zurich et neuf autres. Chaque débarcadère, chaque bateau, avec les horaires des compagnies.`,
  srH1: 'Chaque débarcadère. Chaque bateau. Les horaires des bateaux sur tous les lacs suisses.',
  heroFrameTitle: 'Le lac des Quatre-Cantons, ses débarcadères et ses lignes de bateau',
  featuresEyebrow: 'Ce que vous pouvez faire',
  featuresTitle: 'Cherchez. Touchez. Réservez la soirée.',

  searchEyebrow: 'Comment fonctionne la recherche',
  searchTitle: 'Deux débarcadères, un trajet.',
  searchText: 'Indiquez où vous montez et où vous descendez. Les prochains trajets s’affichent, avec leurs heures d’arrivée.',
  startSearch: 'Lancer la recherche',
  searchNote: 'Les 12 lacs. Sans compte.',
  stepTypeFrom: 'Saisissez un débarcadère de départ',
  stepTypeTo: 'Saisissez un débarcadère d’arrivée',
  stepSeeTrips: 'Voyez les prochains trajets',
  tripsCount: (n) => (n === 1 ? '1 trajet' : `${n} trajets`),
  fieldLake: 'Lac',
  fieldFrom: 'De',
  fieldTo: 'À',
  fieldDate: 'Date',
  today: 'Aujourd’hui',
  pierPlaceholder: 'Débarcadère',
  arrives: (time) => `Arrivée ${time}`,
  timesAreExamples: 'Les heures sont des exemples.',

  mapEyebrow: 'Choisir sur la carte · dans l’app',
  mapTitle: 'Touchez deux débarcadères. Voilà l’itinéraire.',
  mapText: 'Le premier débarcadère est le départ, le second l’arrivée.',
  mapTextTry: `Le premier débarcadère est le départ, le second l’arrivée. Dans l’app Lacus pour iOS et Android, bientôt disponible${NB}; touchez ici un débarcadère pour essayer.`,
  tapAPier: 'Touchez un débarcadère',
  stepTapFrom: 'Touchez un débarcadère de départ',
  stepTapTo: 'Touchez un débarcadère d’arrivée',
  stepSeeBetween: 'Voyez les trajets entre les deux',
  about: (d) => `environ ${d}`,
  directAbout: (d) => `Direct · environ ${d}`,
  routeSet: 'Itinéraire choisi',
  twoPiersNeeded: 'Deux débarcadères nécessaires',
  mapFrameTitle: 'Carte du lac des Quatre-Cantons et de ses débarcadères',
  zoomIn: 'Zoom avant',
  zoomOut: 'Zoom arrière',
  hintTouch: 'Deux doigts pour déplacer la carte et zoomer',
  hintMouse: 'Glisser pour déplacer · Ctrl + molette pour zoomer',
  mapAppTitle: 'Choisir les débarcadères sur la carte, dans l’app',
  mapAppText: 'Sur iOS et Android, sur chaque lac.',
  mapAppTextLong: 'Sur iOS et Android, sur chaque lac, avec les trajets entre vos deux débarcadères.',

  cruisesEyebrow: 'Croisières spéciales · dans l’app',
  cruisesTitle: 'Des soirées sur l’eau, lac par lac.',
  cruisesText: `Les croisières à thème de chaque compagnie, par date. Dans l’app Lacus pour iOS et Android, bientôt disponible${NB}: ouvrez une croisière et réservez auprès de la compagnie.`,
  cruiseCount: (n) => (n === 1 ? '1 croisière' : `${n} croisières`),
  roundTripFrom: (pier) => `Circuit au départ de ${pier}`,
  fromEndsAt: (from, to) => `Au départ de ${from} · arrivée à ${to}`,
  available: 'Disponible',
  cruisesAppTitle: 'Découvrez les croisières dans l’app Lacus',
  cruisesAppText: 'Chaque croisière spéciale, par lac et par date.',
  cruisesAppTextLong: 'Chaque croisière spéciale, par lac et par date. Pour iOS et Android.',

  dirEyebrow: 'Où naviguent les bateaux',
  dirTitle: 'Douze lacs. Une recherche.',
  dirLead: 'Choisissez un lac pour ouvrir la recherche avec ses débarcadères.',
  dirLeadLong: 'Chaque débarcadère et chaque bateau, lac par lac. Choisissez-en un pour ouvrir la recherche avec ses débarcadères.',
  andMore: (piers) => `${piers} et d’autres`,
  specialCruises: 'Croisières spéciales',
  everyPierOn: (lake) => `Chaque débarcadère, chaque bateau sur le ${lakeInSentence(lake, 'fr')}.`,
  searchTrips: 'Rechercher des trajets',

  guideEyebrow: 'Bateaux sur les lacs suisses',
  guideTitle: 'Tous les bateaux des lacs suisses, dans un seul horaire.',
  guideLead:
    'Les horaires des bateaux de douze lacs suisses, réunis en un seul endroit. Trouvez un trajet entre deux débarcadères de votre choix, voyez quel bateau l’assure et préparez une journée sur l’eau avant même d’arriver en Suisse.',
  points: [
    {
      title: 'Planifier avant de partir',
      text: 'Choisissez un lac et une date, et voyez chaque bateau entre deux débarcadères, avec les changements quand un trajet en demande. Cela fonctionne pour une journée de juillet comme pour un dimanche d’hiver, quand bien moins de bateaux circulent.',
    },
    {
      title: 'Les douze lacs',
      text: `Du lac des Quatre-Cantons et du Léman au lac de Lugano et au lac Majeur${NB}: environ 240 débarcadères et leurs bateaux réguliers, bateaux à vapeur à roues compris.`,
    },
    {
      title: 'Les horaires des compagnies',
      text: `Les horaires viennent des données officielles de l’horaire suisse, mises à jour trois fois par jour${NB}: les changements de saison et les nouveaux débarcadères apparaissent dès que les compagnies les publient.`,
    },
    {
      title: 'Croisières spéciales',
      text: 'Bateaux fondue, pleine lune et feux d’artifice, avec les noms, les dates et les prix des compagnies, dans l’app Lacus (bientôt disponible).',
    },
  ],
  faqTitle: 'Questions fréquentes',
  questions: (lakes) => [
    { q: `Quels lacs suisses Lacus couvre-t-il${NB}?`, a: `Douze${NB}: ${lakes}.` },
    {
      q: `Les bateaux circulent-ils toute l’année${NB}?`,
      a: `Sur beaucoup de lacs, oui, avec bien moins de bateaux en hiver${NB}; sur d’autres, les bateaux réguliers s’arrêtent entre la fin de l’automne et le printemps, et certains débarcadères ne sont desservis qu’en été. Seuls les bateaux qui circulent à la date choisie sont affichés.`,
    },
    {
      q: `L’AG et le Swiss Travel Pass sont-ils valables sur les bateaux${NB}?`,
      a: `Sur la plupart des bateaux réguliers, l’AG et le Swiss Travel Pass sont valables, et le demi-tarif donne 50${NB}% de réduction. Les croisières spéciales sont en général vendues à part${NB}; la boutique en ligne de chaque compagnie donne les détails.`,
    },
    {
      q: `Puis-je acheter des billets dans Lacus${NB}?`,
      a: `Non. Rien n’est vendu ici, billets compris. Vous achetez votre billet en ligne auprès de la compagnie qui exploite les bateaux de ce lac${NB}; chaque trajet renvoie à la boutique en ligne de la compagnie.`,
    },
    {
      q: `Lacus est-il gratuit${NB}?`,
      a: 'Oui. Ce site et les apps pour iPhone et Android, bientôt disponibles, sont gratuits. Il n’y a rien à acheter et aucun compte n’est nécessaire. Les apps permettent aussi de choisir vos débarcadères sur une carte 3D du lac et montrent les croisières spéciales de chaque lac.',
    },
  ],

  photoCredits: 'Crédits photo',
  creditBy: 'par',
  resized: 'Redimensionnée et recadrée.',
  cruisesLabel: 'Croisières',
  tagline: 'Lacus · les bateaux des lacs suisses.',
  photosFrom: `Photos${NB}: contributeurs de Wikimedia Commons`,
};

const IT: HomeText = {
  docTitle: 'Lacus — Orari dei battelli su tutti i laghi svizzeri',
  description:
    'Orari e corse in battello su tutti i dodici laghi svizzeri: lago dei Quattro Cantoni, lago Lemano, lago di Zurigo e altri nove. Ogni approdo, ogni battello, con gli orari delle compagnie.',
  srH1: 'Ogni approdo. Ogni battello. Gli orari dei battelli su tutti i laghi svizzeri.',
  heroFrameTitle: 'Il lago dei Quattro Cantoni, i suoi approdi e le linee dei battelli',
  featuresEyebrow: 'Cosa puoi fare',
  featuresTitle: 'Cerca. Tocca. Prenota la serata.',

  searchEyebrow: 'Come funziona la ricerca',
  searchTitle: 'Due approdi, una corsa.',
  searchText: 'Scrivi dove sali e dove scendi. Seguono le prossime corse, con gli orari di arrivo.',
  startSearch: 'Inizia la ricerca',
  searchNote: 'Tutti i 12 laghi. Senza account.',
  stepTypeFrom: 'Scrivi un approdo di partenza',
  stepTypeTo: 'Scrivi un approdo di arrivo',
  stepSeeTrips: 'Guarda le prossime corse',
  tripsCount: (n) => (n === 1 ? '1 corsa' : `${n} corse`),
  fieldLake: 'Lago',
  fieldFrom: 'Da',
  fieldTo: 'A',
  fieldDate: 'Data',
  today: 'Oggi',
  pierPlaceholder: 'Approdo',
  arrives: (time) => `Arrivo ${time}`,
  timesAreExamples: 'Gli orari sono esempi.',

  mapEyebrow: 'Scegli sulla mappa · nell’app',
  mapTitle: 'Tocca due approdi. Ecco il percorso.',
  mapText: 'Il primo approdo è la partenza, il secondo l’arrivo.',
  mapTextTry: 'Il primo approdo è la partenza, il secondo l’arrivo. Nell’app Lacus per iOS e Android, presto disponibile; tocca qui un approdo per provare.',
  tapAPier: 'Tocca un approdo',
  stepTapFrom: 'Tocca un approdo di partenza',
  stepTapTo: 'Tocca un approdo di arrivo',
  stepSeeBetween: 'Guarda le corse tra i due',
  about: (d) => `circa ${d}`,
  directAbout: (d) => `Diretto · circa ${d}`,
  routeSet: 'Percorso scelto',
  twoPiersNeeded: 'Servono due approdi',
  mapFrameTitle: 'Mappa del lago dei Quattro Cantoni e dei suoi approdi',
  zoomIn: 'Ingrandisci',
  zoomOut: 'Riduci',
  hintTouch: 'Con due dita sposti la mappa e cambi lo zoom',
  hintMouse: 'Trascina per spostare · Ctrl + rotellina per lo zoom',
  mapAppTitle: 'Scegli gli approdi sulla mappa nell’app',
  mapAppText: 'Su iOS e Android, su ogni lago.',
  mapAppTextLong: 'Su iOS e Android, su ogni lago, con le corse tra i tuoi due approdi.',

  cruisesEyebrow: 'Crociere speciali · nell’app',
  cruisesTitle: 'Serate sull’acqua, lago per lago.',
  cruisesText:
    'Le crociere a tema di ogni compagnia, per data. Nell’app Lacus per iOS e Android, presto disponibile: apri una crociera e prenota presso la compagnia.',
  cruiseCount: (n) => (n === 1 ? '1 crociera' : `${n} crociere`),
  roundTripFrom: (pier) => `Giro circolare da ${pier}`,
  fromEndsAt: (from, to) => `Da ${from} · arrivo a ${to}`,
  available: 'Disponibile',
  cruisesAppTitle: 'Scopri le crociere nell’app Lacus',
  cruisesAppText: 'Ogni crociera speciale, per lago e per data.',
  cruisesAppTextLong: 'Ogni crociera speciale, per lago e per data. Per iOS e Android.',

  dirEyebrow: 'Dove navigano i battelli',
  dirTitle: 'Dodici laghi. Una ricerca.',
  dirLead: 'Scegli un lago per aprire la ricerca con i suoi approdi.',
  dirLeadLong: 'Ogni approdo e ogni battello, lago per lago. Scegline uno per aprire la ricerca con i suoi approdi.',
  andMore: (piers) => `${piers} e altri`,
  specialCruises: 'Crociere speciali',
  everyPierOn: (lake) => `Ogni approdo, ogni battello sul ${lakeInSentence(lake, 'it')}.`,
  searchTrips: 'Cerca corse',

  guideEyebrow: 'Battelli sui laghi svizzeri',
  guideTitle: 'Tutti i battelli dei laghi svizzeri, in un solo orario.',
  guideLead:
    'Gli orari dei battelli di dodici laghi svizzeri, riuniti in un unico posto. Trova una corsa tra due approdi qualsiasi, guarda quale battello la effettua e pianifica una giornata sull’acqua prima ancora di arrivare in Svizzera.',
  points: [
    {
      title: 'Pianifica prima di partire',
      text: 'Scegli un lago e una data e vedi ogni battello tra due approdi, con i cambi dove una corsa li richiede. Funziona per una giornata di luglio come per una domenica d’inverno, quando i battelli sono molti di meno.',
    },
    {
      title: 'Tutti i dodici laghi',
      text: 'Dal lago dei Quattro Cantoni e dal lago Lemano al lago di Lugano e al lago Maggiore: circa 240 approdi e i loro battelli di linea, piroscafi a ruote compresi.',
    },
    {
      title: 'Gli orari delle compagnie',
      text: 'Gli orari vengono dai dati ufficiali dell’orario svizzero, aggiornati tre volte al giorno, così le modifiche stagionali e i nuovi approdi compaiono appena le compagnie li pubblicano.',
    },
    {
      title: 'Crociere speciali',
      text: 'Battelli con fondue, al chiaro di luna e con i fuochi d’artificio, con i nomi, le date e i prezzi delle compagnie, nell’app Lacus (presto disponibile).',
    },
  ],
  faqTitle: 'Domande frequenti',
  questions: (lakes) => [
    { q: 'Quali laghi svizzeri copre Lacus?', a: `Dodici: ${lakes}.` },
    {
      q: 'I battelli navigano tutto l’anno?',
      a: 'Su molti laghi sì, con molti meno battelli in inverno; su altri i battelli di linea si fermano tra il tardo autunno e la primavera, e alcuni approdi sono serviti solo d’estate. Sono elencati solo i battelli che navigano nella data che scegli.',
    },
    {
      q: 'L’AG e lo Swiss Travel Pass valgono sui battelli?',
      a: 'Sulla maggior parte dei battelli di linea valgono l’AG e lo Swiss Travel Pass, e con il metà-prezzo hai il 50% di sconto. Le crociere speciali di solito si vendono a parte; i dettagli sono nel negozio online di ogni compagnia.',
    },
    {
      q: 'Posso comprare i biglietti in Lacus?',
      a: 'No. Qui non si vende niente, nemmeno i biglietti. Compri il biglietto online dalla compagnia che gestisce i battelli di quel lago; ogni corsa rimanda al negozio online della compagnia.',
    },
    {
      q: 'Lacus è gratuito?',
      a: 'Sì. Questo sito e le app per iPhone e Android, presto disponibili, sono gratuiti. Non c’è niente da comprare e non serve un account. Con le app puoi anche scegliere gli approdi su una mappa 3D del lago e vedere le crociere speciali di ogni lago.',
    },
  ],

  photoCredits: 'Crediti fotografici',
  creditBy: 'di',
  resized: 'Ridimensionata e ritagliata.',
  cruisesLabel: 'Crociere',
  tagline: 'Lacus · i battelli dei laghi svizzeri.',
  photosFrom: 'Foto: contributori di Wikimedia Commons',
};

// Swiss German (Luzerndeutsch): the forms of the Lucerne guide and of the apps' reviewed gsw texts
// (hend, fahred, goht, ufem, z before a place, am before a clock time, Seeä, öppe, ned, Obig).
const GSW: HomeText = {
  docTitle: 'Lacus — Schiffsfahrplän för alli Schwiizer Seeä',
  description:
    'Schiffsfahrplän und Fahrte uf allne zwölf Schwiizer Seeä: Vierwaldstättersee, Genfersee, Zürisee und nüün wiiteri. Jede Steg, jedes Schiff, us de Fahrplän vo de Schifffahrtsgsellschafte.',
  srH1: 'Jede Steg. Jedes Schiff. Schiffsfahrplän för alli Schwiizer Seeä.',
  heroFrameTitle: 'De Vierwaldstättersee mit siine Stege und Schiffsroute',
  featuresEyebrow: 'Was du chasch mache',
  featuresTitle: 'Sueche. Aatippe. De Obig bueche.',

  searchEyebrow: 'So goht d Suechi',
  searchTitle: 'Zwee Stege, ei Fahrt.',
  searchText: 'Tipp ii, wo du iistiigsch und wo du usstiigsch. Denn chömed di nächschte Fahrte, mit de Aakunftsziite.',
  startSearch: 'Suechi starte',
  searchNote: 'Alli 12 Seeä. Kei Konto nötig.',
  stepTypeFrom: 'Abfahrtssteg iitippe',
  stepTypeTo: 'Aakunftssteg iitippe',
  stepSeeTrips: 'Di nächschte Fahrte gseh',
  tripsCount: (n) => (n === 1 ? '1 Fahrt' : `${n} Fahrte`),
  fieldLake: 'See',
  fieldFrom: 'Vo',
  fieldTo: 'Bis',
  fieldDate: 'Datum',
  today: 'Hüt',
  pierPlaceholder: 'Steg',
  arrives: (time) => `Aakunft am ${time}`,
  timesAreExamples: 'D Ziite sind Biispiel.',

  mapEyebrow: 'Uf de Charte wähle · i de App',
  mapTitle: 'Zwee Stege aatippe. Das isch d Strecki.',
  mapText: 'De erscht Steg isch d Abfahrt, de zwöit d Aakunft.',
  mapTextTry:
    'De erscht Steg isch d Abfahrt, de zwöit d Aakunft. I de Lacus-App för iOS und Android, bald verfüegbar; tipp do uf en Steg, zum s uszprobiere.',
  tapAPier: 'Steg aatippe',
  stepTapFrom: 'Abfahrtssteg aatippe',
  stepTapTo: 'Aakunftssteg aatippe',
  stepSeeBetween: 'D Fahrte dezwüsche gseh',
  about: (d) => `öppe ${d}`,
  directAbout: (d) => `Diräkt · öppe ${d}`,
  routeSet: 'Strecki gwählt',
  twoPiersNeeded: 'Zwee Stege nötig',
  mapFrameTitle: 'Charte vom Vierwaldstättersee und siine Stege',
  zoomIn: 'Vergrössere',
  zoomOut: 'Verchliinere',
  hintTouch: 'Mit zwee Finger verschiebe und zoome',
  hintMouse: 'Zieh, zum d Charte z verschiebe · Ctrl + scrolle, zum z zoome',
  mapAppTitle: 'Stege uf de Charte wähle, i de App',
  mapAppText: 'Uf iOS und Android, uf jedem See.',
  mapAppTextLong: 'Uf iOS und Android, uf jedem See, mit de Fahrte zwüsche dine zwee Stege.',

  cruisesEyebrow: 'Sonderfahrte · i de App',
  cruisesTitle: 'Am Obig ufem Wasser, See för See.',
  cruisesText:
    'Themefahrte vo jedere Schifffahrtsgsellschaft, nach Datum. I de Lacus-App för iOS und Android, bald verfüegbar: Sonderfahrt ufmache und bim Abieter bueche.',
  cruiseCount: (n) => (n === 1 ? '1 Sonderfahrt' : `${n} Sonderfahrte`),
  roundTripFrom: (pier) => `Rundfahrt ab ${pier}`,
  fromEndsAt: (from, to) => `Ab ${from} · bis ${to}`,
  available: 'Verfüegbar',
  cruisesAppTitle: 'Sonderfahrte i de Lacus-App entdecke',
  cruisesAppText: 'Jedi Sonderfahrt, nach See und Datum.',
  cruisesAppTextLong: 'Jedi Sonderfahrt, nach See und Datum. För iOS und Android.',

  dirEyebrow: 'Wo d Schiff fahred',
  dirTitle: 'Zwölf Seeä. Ei Suechi.',
  dirLead: 'Wähl en See, denn goht d Suechi mit siine Stege uf.',
  dirLeadLong: 'Jede Steg und jedes Schiff, See för See. Wähl eine, denn goht d Suechi mit siine Stege uf.',
  andMore: (piers) => `${piers} und meh`,
  specialCruises: 'Sonderfahrte',
  everyPierOn: (lake) => `Jede Steg, jedes Schiff ufem ${lake}.`,
  searchTrips: 'Fahrte sueche',

  guideEyebrow: 'Schiff uf de Schwiizer Seeä',
  guideTitle: 'Jedes Schiff uf de Schwiizer Seeä, i eim Fahrplan.',
  guideLead:
    'D Schiffsfahrplän vo zwölf Schwiizer Seeä, alli amne Ort. Find e Fahrt zwüsche zwee Stege, wo du wotsch, lueg, weles Schiff si fahrt, und plan en Tag ufem Wasser, no bevor du losgohsch.',
  points: [
    {
      title: 'Vor de Reis plane',
      text: 'Wähl en See und es Datum, und lueg jedes Schiff zwüsche zwee Stege aa, mit Umstiige, wo e Fahrt das bruucht. Das goht för en Tag im Juli gliich guet wie för en Sonntig im Winter, wo vill weniger Schiff fahred.',
    },
    {
      title: 'Alli zwölf Seeä',
      text: 'Vom Vierwaldstättersee und Genfersee bis zum Luganersee und Lago Maggiore: öppe 240 Stege und ihri Kursschiff, d Raddampfer au.',
    },
    {
      title: 'Fahrplän vo de Schifffahrtsgsellschafte',
      text: 'D Fahrplän chömed us de offizielle Fahrplandate vo de Schwiiz und wärded drümol am Tag aktualisiert. So erschiined saisonali Änderige und neui Stege, sobald d Schifffahrtsgsellschafte si veröffentliched.',
    },
    {
      title: 'Sonderfahrte',
      text: 'Fondue am Obig, Vollmond und Füürwerch ufem Schiff, mit de Näme, Date und Priise vo de Schifffahrtsgsellschafte, i de Lacus-App (bald verfüegbar).',
    },
  ],
  faqTitle: 'Hüüfigi Froge',
  questions: (lakes) => [
    { q: 'Weli Schwiizer Seeä hed Lacus?', a: `Zwölf: ${lakes}.` },
    {
      q: 'Fahred d Schiff s ganz Johr?',
      a: 'Uf vill Seeä scho, im Winter aber mit vill weniger Schiff. Uf andere mached d Kursschiff zwüsche Spötherbscht und Früelig Pause, und es paar Stege wärded nur im Summer aagfahre. Ufgfüehrt sind nur d Schiff, wo a dim Datum fahred.',
    },
    {
      q: 'Gälted GA und Swiss Travel Pass uf de Schiff?',
      a: 'Uf de meischte Kursschiff gälted s GA und de Swiss Travel Pass, und mit em Halbtax fahrsch zum halbe Priis. Sonderfahrte wärded meischtens separat verchauft; d Details stönd im Shop vo de jewiilige Schifffahrtsgsellschaft.',
    },
    {
      q: 'Chan i bi Lacus es Billett chaufe?',
      a: 'Nei. Do wird nüüt verchauft, au kei Billett. Dis Billett chaufsch online bi de Schifffahrtsgsellschaft, wo uf dem See fahrt; jedi Fahrt isch mit ihrem eigete Webshop verlinkt.',
    },
    {
      q: 'Isch Lacus gratis?',
      a: 'Jo. Die Websiite und d Apps för iPhone und Android, wo bald chömed, sind gratis. Es git nüüt z chaufe, und es bruucht kei Konto. I de Apps chasch dini Stege au uf ere 3D-Charte vom See wähle und gsehsch d Sonderfahrte vo jedem See.',
    },
  ],

  photoCredits: 'Bildnachwiis',
  creditBy: 'vo',
  resized: 'Verchliineret und zuegschnitte.',
  cruisesLabel: 'Sonderfahrte',
  tagline: 'Lacus · Schiff uf de Schwiizer Seeä.',
  photosFrom: 'Fotos: Mitwirkendi vo Wikimedia Commons',
};

export const HOME_TEXT: Record<Lang, HomeText> = { en: EN, de: DE, fr: FR, it: IT, gsw: GSW, ar: AR.home, ja: JA.home, zh: ZH.home, hi: HI.home };

/** Home's words in the page's language, with the site's shared words (Swiss German: Standard German). */
export function useHomeText(): { lang: Lang; ui: UiLang; h: HomeText; t: UiStrings; locale: string } {
  const lang = pageLang(useLocation().pathname);
  const ui = uiLangOf(lang);
  return { lang, ui, h: HOME_TEXT[lang], t: UI[ui], locale: LOCALES[ui] };
}

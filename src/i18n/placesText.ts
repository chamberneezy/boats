// The words of the pier and route pages (src/pages/PierPage.tsx, RoutePage.tsx), in English, German,
// French and Italian, with the glossary of ui.ts: German Steg, Fahrt, Sie; French débarcadère,
// trajet, vous, a no-break space before : ; ? !; Italian approdo, corsa, battello, tu.
import { lakeInSentence, LOCALES, type UiLang } from './i18n.ts';
import * as AR from './lang/ar.site.ts';
import * as HI from './lang/hi.site.ts';
import * as JA from './lang/ja.site.ts';
import * as ZH from './lang/zh.site.ts';

const NB = '\u00a0';

/** "A, B and C" in the language. */
const list = (items: string[], lang: UiLang) => new Intl.ListFormat(LOCALES[lang], { type: 'conjunction' }).format(items);

const EN = {
  // Pier page
  pierPageTitle: (pier: string) => `Boats from ${pier}: timetable and destinations — Lacus`,
  pierDescription: (pier: string, lakes: string) =>
    `Boats from ${pier} on ${lakes}: every pier they go to, how long each trip takes, and the day's departures, from the official Swiss timetable.`,
  pierHeading: (pier: string) => `Boats from ${pier}`,
  pierOnLake: (pier: string, lake: string) => `${pier} is a pier on ${lake}.`,
  pierOnLakes: (pier: string, lakes: string[]) => `Boats on ${list(lakes, 'en')} call at ${pier}.`,
  pierIntro: 'Where the boats go from here, how long each trip takes, and every boat of the day.',
  officialName: (name: string) => `Official stop name: ${name}.`,
  severalPiers: 'Boats leave from several numbered piers here; the search shows the pier of each boat.',
  goesTo: (direct: number, all: number) =>
    `Boats go from here to ${all} ${all === 1 ? 'pier' : 'piers'}, ${direct === all ? 'all of them' : `${direct} of them`} without a change.`,
  dayHeading: (day: string) => `Boats on ${day}`,
  daySummary: (n: number, pier: string, first: string, last: string) =>
    n === 1 ? `One boat leaves ${pier} that day, at ${first}.` : `${n} boats leave ${pier} that day: the first at ${first}, the last at ${last}.`,
  noBoatsToday: (pier: string) => `No boats leave ${pier} today.`,
  nextBoatsOn: (day: string) => `The next boats run on ${day}.`,
  noBoatsInTimetable: (pier: string) => `No boats leave ${pier} in the current timetable.`,
  departuresHeading: (day: string) => `Every departure on ${day}`,
  departure: 'Departure',
  towards: 'Towards',
  pierColumn: 'Pier',
  whereHeading: 'Where the boats go',
  whereText: (day: string) => `Piers the boats of ${day} reach without a change, with the shortest trip.`,
  fastest: 'Fastest',
  boats: 'Boats',
  withChangeHeading: 'With a change',
  withChangeText: 'These piers are reached that day with one or two changes between boats.',
  popularFrom: (pier: string) => `Popular trips from ${pier}`,
  searchFrom: (pier: string) => `Search trips from ${pier}`,
  lakeGuides: 'Lake guides',
  timesNote:
    'Times from the official Swiss timetable (opentransportdata.swiss). Boats can change at short notice, for low water or bad weather for example: check the notices above and the operator on the day.',
  // Route page
  routePageTitle: (from: string, to: string) => `${from} to ${to} by boat: timetable and trip time — Lacus`,
  routeDescription: (from: string, to: string, lake: string) =>
    `Boat from ${from} to ${to} on ${lake}: how long the trip takes, how many boats run, the first and last boat and every trip of the day.`,
  routeHeading: (from: string, to: string) => `${from} to ${to} by boat`,
  routeSummary: (n: number, first: string, last: string) =>
    n === 1 ? `One trip that day, at ${first}.` : `${n} trips that day: the first leaves at ${first}, the last at ${last}.`,
  routeTakes: (usual: string, fastest: string) => (usual === fastest ? `The trip takes ${usual}.` : `The trip takes ${usual} on most boats, ${fastest} on the fastest.`),
  routeSomeDirect: (direct: number) => `${direct === 1 ? 'One of them is' : `${direct} of them are`} direct; the others change boats on the way.`,
  routeNoDirect: 'No boat goes directly: every trip changes boats on the way.',
  noTripsToday: 'No trips today.',
  nextTripsOn: (day: string) => `The next trips run on ${day}.`,
  noTripsInTimetable: 'No trips between these piers in the current timetable.',
  tripsHeading: (day: string) => `Trips on ${day}`,
  arrival: 'Arrival',
  duration: 'Duration',
  changes: 'Changes',
  direct: 'Direct',
  via: (piers: string) => `via ${piers}`,
  returnTrip: (from: string, to: string) => `Return trip: ${from} to ${to}`,
  boatsFrom: (pier: string) => `Boats from ${pier}`,
  searchThisTrip: 'Search this trip',
};

export type PlacesText = typeof EN;

const DE: PlacesText = {
  pierPageTitle: (pier) => `Schiffe ab ${pier}: Fahrplan und Ziele — Lacus`,
  pierDescription: (pier, lakes) =>
    `Schiffe ab ${pier} (${lakes}): jeder Steg, den sie anfahren, die Fahrzeit und alle Abfahrten des Tages, nach dem offiziellen Schweizer Fahrplan.`,
  pierHeading: (pier) => `Schiffe ab ${pier}`,
  pierOnLake: (pier, lake) => `${pier} liegt am ${lake}.`,
  pierOnLakes: (pier, lakes) => `In ${pier} legen Schiffe ${list(lakes.map((lake) => `vom ${lake}`), 'de')} an.`,
  pierIntro: 'Wohin die Schiffe von hier fahren, wie lange die Fahrt dauert und jedes Schiff des Tages.',
  officialName: (name) => `Offizieller Haltestellenname: ${name}.`,
  severalPiers: 'Die Schiffe fahren hier von mehreren nummerierten Stegen ab; die Suche zeigt den Steg jedes Schiffs.',
  goesTo: (direct, all) =>
    `Von hier fahren Schiffe zu ${all} ${all === 1 ? 'Steg' : 'Stegen'}, ${direct === all ? (all === 1 ? 'ohne Umsteigen' : 'zu allen ohne Umsteigen') : `zu ${direct} davon ohne Umsteigen`}.`,
  dayHeading: (day) => `Schiffe am ${day}`,
  daySummary: (n, pier, first, last) =>
    n === 1 ? `An diesem Tag fährt ein Schiff ab ${pier}, um ${first}.` : `An diesem Tag fahren ${n} Schiffe ab ${pier}: das erste um ${first}, das letzte um ${last}.`,
  noBoatsToday: (pier) => `Heute fahren keine Schiffe ab ${pier}.`,
  nextBoatsOn: (day) => `Die nächsten Schiffe fahren am ${day}.`,
  noBoatsInTimetable: (pier) => `Im aktuellen Fahrplan fahren keine Schiffe ab ${pier}.`,
  departuresHeading: (day) => `Alle Abfahrten am ${day}`,
  departure: 'Abfahrt',
  towards: 'Richtung',
  pierColumn: 'Steg',
  whereHeading: 'Wohin die Schiffe fahren',
  whereText: (day) => `Stege, die am ${day} ohne Umsteigen erreichbar sind, mit der kürzesten Fahrzeit.`,
  fastest: 'Kürzeste Fahrzeit',
  boats: 'Schiffe',
  withChangeHeading: 'Mit Umsteigen',
  withChangeText: 'Diese Stege erreichen Sie an diesem Tag mit einmal oder zweimal Umsteigen.',
  popularFrom: (pier) => `Beliebte Fahrten ab ${pier}`,
  searchFrom: (pier) => `Fahrten ab ${pier} suchen`,
  lakeGuides: 'Reiseführer',
  timesNote:
    'Zeiten aus dem offiziellen Schweizer Fahrplan (opentransportdata.swiss). Fahrten können kurzfristig ändern, etwa bei Niedrigwasser oder schlechtem Wetter: Beachten Sie die Hinweise oben und fragen Sie am Reisetag beim Anbieter nach.',
  routePageTitle: (from, to) => `Mit dem Schiff von ${from} nach ${to}: Fahrplan und Fahrzeit — Lacus`,
  routeDescription: (from, to, lake) =>
    `Schiff von ${from} nach ${to} (${lake}): wie lange die Fahrt dauert, wie viele Schiffe fahren, das erste und das letzte Schiff und jede Fahrt des Tages.`,
  routeHeading: (from, to) => `Mit dem Schiff von ${from} nach ${to}`,
  routeSummary: (n, first, last) =>
    n === 1 ? `An diesem Tag gibt es eine Fahrt, um ${first}.` : `An diesem Tag gibt es ${n} Fahrten: die erste fährt um ${first}, die letzte um ${last}.`,
  routeTakes: (usual, fastest) => (usual === fastest ? `Die Fahrt dauert ${usual}.` : `Die Fahrt dauert mit den meisten Schiffen ${usual}, mit dem schnellsten ${fastest}.`),
  routeSomeDirect: (direct) => `${direct === 1 ? 'Eine davon ist' : `${direct} davon sind`} direkt; bei den anderen steigen Sie unterwegs um.`,
  routeNoDirect: 'Kein Schiff fährt direkt: Bei jeder Fahrt steigen Sie unterwegs um.',
  noTripsToday: 'Heute gibt es keine Fahrten.',
  nextTripsOn: (day) => `Die nächsten Fahrten gibt es am ${day}.`,
  noTripsInTimetable: 'Im aktuellen Fahrplan gibt es keine Fahrten zwischen diesen Stegen.',
  tripsHeading: (day) => `Fahrten am ${day}`,
  arrival: 'Ankunft',
  duration: 'Fahrzeit',
  changes: 'Umsteigen',
  direct: 'Direkt',
  via: (piers) => `über ${piers}`,
  returnTrip: (from, to) => `Rückfahrt: von ${from} nach ${to}`,
  boatsFrom: (pier) => `Schiffe ab ${pier}`,
  searchThisTrip: 'Diese Fahrt suchen',
};

const lacDu = (lake: string) => `du ${lakeInSentence(lake, 'fr')}`;
const lagoDel = (lake: string) => `del ${lakeInSentence(lake, 'it')}`;

const FR: PlacesText = {
  pierPageTitle: (pier) => `Bateaux au départ de ${pier}${NB}: horaire et destinations — Lacus`,
  pierDescription: (pier, lakes) =>
    `Bateaux au départ de ${pier} (${lakes})${NB}: chaque débarcadère desservi, la durée de chaque trajet et les départs du jour, selon l’horaire officiel suisse.`,
  pierHeading: (pier) => `Bateaux au départ de ${pier}`,
  pierOnLake: (pier, lake) => `${pier} est un débarcadère ${lacDu(lake)}.`,
  pierOnLakes: (pier, lakes) => `Les bateaux ${list(lakes.map(lacDu), 'fr')} desservent ${pier}.`,
  pierIntro: 'Où vont les bateaux d’ici, combien de temps dure chaque trajet, et chaque bateau du jour.',
  officialName: (name) => `Nom officiel de l’arrêt${NB}: ${name}.`,
  severalPiers: `Ici, les bateaux partent de plusieurs débarcadères numérotés${NB}; la recherche indique celui de chaque bateau.`,
  goesTo: (direct, all) =>
    `D’ici, les bateaux desservent ${all} débarcadère${all === 1 ? '' : 's'}, ${direct === all ? (all === 1 ? 'sans changement' : 'tous sans changement') : `dont ${direct} sans changement`}.`,
  dayHeading: (day) => `Bateaux du ${day}`,
  daySummary: (n, pier, first, last) =>
    n === 1 ? `Ce jour-là, un bateau part de ${pier}, à ${first}.` : `Ce jour-là, ${n} bateaux partent de ${pier}${NB}: le premier à ${first}, le dernier à ${last}.`,
  noBoatsToday: (pier) => `Aucun bateau ne part de ${pier} aujourd’hui.`,
  nextBoatsOn: (day) => `Les prochains bateaux circulent le ${day}.`,
  noBoatsInTimetable: (pier) => `Aucun bateau ne part de ${pier} dans l’horaire actuel.`,
  departuresHeading: (day) => `Tous les départs du ${day}`,
  departure: 'Départ',
  towards: 'Direction',
  pierColumn: 'Débarcadère',
  whereHeading: 'Où vont les bateaux',
  whereText: (day) => `Les débarcadères que les bateaux du ${day} atteignent sans changement, avec le trajet le plus court.`,
  fastest: 'Le plus rapide',
  boats: 'Bateaux',
  withChangeHeading: 'Avec changement',
  withChangeText: 'Ces débarcadères sont atteints ce jour-là avec un ou deux changements de bateau.',
  popularFrom: (pier) => `Trajets populaires au départ de ${pier}`,
  searchFrom: (pier) => `Rechercher des trajets au départ de ${pier}`,
  lakeGuides: 'Guides des lacs',
  timesNote: `Horaires tirés de l’horaire officiel suisse (opentransportdata.swiss). Les horaires peuvent changer à bref délai, par exemple en cas de basses eaux ou de mauvais temps${NB}: consultez les avis ci-dessus et l’opérateur le jour même.`,
  routePageTitle: (from, to) => `En bateau de ${from} à ${to}${NB}: horaire et durée du trajet — Lacus`,
  routeDescription: (from, to, lake) =>
    `Bateau de ${from} à ${to} (${lake})${NB}: durée du trajet, nombre de bateaux, premier et dernier bateau et chaque trajet du jour.`,
  routeHeading: (from, to) => `En bateau de ${from} à ${to}`,
  routeSummary: (n, first, last) =>
    n === 1 ? `Un trajet ce jour-là, à ${first}.` : `${n} trajets ce jour-là${NB}: le premier part à ${first}, le dernier à ${last}.`,
  routeTakes: (usual, fastest) =>
    usual === fastest ? `Le trajet dure ${usual}.` : `Le trajet dure ${usual} avec la plupart des bateaux, ${fastest} avec le plus rapide.`,
  routeSomeDirect: (direct) => `${direct === 1 ? 'L’un d’eux est direct' : `${direct} d’entre eux sont directs`}${NB}; les autres impliquent un changement de bateau.`,
  routeNoDirect: `Aucun bateau ne fait le trajet direct${NB}: chaque trajet implique un changement de bateau.`,
  noTripsToday: 'Aucun trajet aujourd’hui.',
  nextTripsOn: (day) => `Les prochains trajets ont lieu le ${day}.`,
  noTripsInTimetable: 'Aucun trajet entre ces débarcadères dans l’horaire actuel.',
  tripsHeading: (day) => `Trajets du ${day}`,
  arrival: 'Arrivée',
  duration: 'Durée',
  changes: 'Changements',
  direct: 'Direct',
  via: (piers) => `via ${piers}`,
  returnTrip: (from, to) => `Retour${NB}: de ${from} à ${to}`,
  boatsFrom: (pier) => `Bateaux au départ de ${pier}`,
  searchThisTrip: 'Rechercher ce trajet',
};

const IT: PlacesText = {
  pierPageTitle: (pier) => `Battelli da ${pier}: orario e destinazioni — Lacus`,
  pierDescription: (pier, lakes) =>
    `Battelli da ${pier} (${lakes}): ogni approdo servito, la durata di ogni corsa e le partenze del giorno, secondo l’orario ufficiale svizzero.`,
  pierHeading: (pier) => `Battelli da ${pier}`,
  pierOnLake: (pier, lake) => `${pier} è un approdo ${lagoDel(lake)}.`,
  pierOnLakes: (pier, lakes) => `I battelli ${list(lakes.map(lagoDel), 'it')} fanno scalo a ${pier}.`,
  pierIntro: 'Dove vanno i battelli da qui, quanto dura ogni corsa e ogni battello del giorno.',
  officialName: (name) => `Nome ufficiale della fermata: ${name}.`,
  severalPiers: 'Qui i battelli partono da più approdi numerati; la ricerca indica quello di ogni battello.',
  goesTo: (direct, all) =>
    `Da qui i battelli raggiungono ${all} ${all === 1 ? 'approdo' : 'approdi'}, ${direct === all ? (all === 1 ? 'senza cambi' : 'tutti senza cambi') : `${direct} dei quali senza cambi`}.`,
  dayHeading: (day) => `Battelli di ${day}`,
  daySummary: (n, pier, first, last) =>
    n === 1 ? `Quel giorno parte un battello da ${pier}, alle ${first}.` : `Quel giorno partono ${n} battelli da ${pier}: il primo alle ${first}, l’ultimo alle ${last}.`,
  noBoatsToday: (pier) => `Oggi non parte nessun battello da ${pier}.`,
  nextBoatsOn: (day) => `I prossimi battelli navigano ${day}.`,
  noBoatsInTimetable: (pier) => `Nell’orario attuale non parte nessun battello da ${pier}.`,
  departuresHeading: (day) => `Tutte le partenze di ${day}`,
  departure: 'Partenza',
  towards: 'Direzione',
  pierColumn: 'Approdo',
  whereHeading: 'Dove vanno i battelli',
  whereText: (day) => `Gli approdi che i battelli di ${day} raggiungono senza cambi, con la corsa più breve.`,
  fastest: 'La più veloce',
  boats: 'Battelli',
  withChangeHeading: 'Con cambio',
  withChangeText: 'Questi approdi si raggiungono quel giorno con uno o due cambi di battello.',
  popularFrom: (pier) => `Corse popolari da ${pier}`,
  searchFrom: (pier) => `Cerca corse da ${pier}`,
  lakeGuides: 'Guide dei laghi',
  timesNote:
    'Orari dall’orario ufficiale svizzero (opentransportdata.swiss). Le corse possono cambiare con poco preavviso, per esempio in caso di acque basse o maltempo: controlla gli avvisi qui sopra e chiedi all’operatore il giorno stesso.',
  routePageTitle: (from, to) => `In battello da ${from} a ${to}: orario e durata — Lacus`,
  routeDescription: (from, to, lake) =>
    `Battello da ${from} a ${to} (${lake}): quanto dura la corsa, quanti battelli navigano, il primo e l’ultimo battello e ogni corsa del giorno.`,
  routeHeading: (from, to) => `In battello da ${from} a ${to}`,
  routeSummary: (n, first, last) =>
    n === 1 ? `Quel giorno c’è una corsa, alle ${first}.` : `Quel giorno ci sono ${n} corse: la prima parte alle ${first}, l’ultima alle ${last}.`,
  routeTakes: (usual, fastest) =>
    usual === fastest ? `La corsa dura ${usual}.` : `La corsa dura ${usual} con la maggior parte dei battelli, ${fastest} con il più veloce.`,
  routeSomeDirect: (direct) => `${direct === 1 ? 'Una è diretta' : `${direct} sono dirette`}; con le altre si cambia battello durante il tragitto.`,
  routeNoDirect: 'Nessun battello fa la corsa diretta: con ogni corsa si cambia battello durante il tragitto.',
  noTripsToday: 'Oggi non ci sono corse.',
  nextTripsOn: (day) => `Le prossime corse sono previste ${day}.`,
  noTripsInTimetable: 'Nell’orario attuale non ci sono corse tra questi approdi.',
  tripsHeading: (day) => `Corse di ${day}`,
  arrival: 'Arrivo',
  duration: 'Durata',
  changes: 'Cambi',
  direct: 'Diretta',
  via: (piers) => `via ${piers}`,
  returnTrip: (from, to) => `Ritorno: da ${from} a ${to}`,
  boatsFrom: (pier) => `Battelli da ${pier}`,
  searchThisTrip: 'Cerca questa corsa',
};

export const PLACES_TEXT: Record<UiLang, PlacesText> = { en: EN, de: DE, fr: FR, it: IT, ar: AR.places, ja: JA.places, zh: ZH.places, hi: HI.places };

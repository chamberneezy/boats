// Home's words (design I, "Twelve lakes"), Italian (informal tu, as the site uses).
// Draft for the owner's review. The shape and the comments are in en.ts.
import { type TwelveText } from './en';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** "Lago Maggiore" in a sentence: "sul lago Maggiore" (as lakeInSentence in src/i18n/i18n.ts). */
const lc = (lake: string) => lake.replace(/^(Lac|Lago)\b/, (word) => word.toLowerCase());

export const IT: TwelveText = {
  introEyebrow: 'Tutti i battelli di linea di dodici laghi svizzeri',
  introSr: 'Dodici laghi, ognuno con il suo carattere.',
  introLine: 'Dodici laghi.',
  lede: 'Ognuno un luogo a sé, con i suoi battelli. Una sola ricerca per tutti.',
  searchOn: (lake) => `Cerca corse sul ${lc(lake)}`,
  playNames: 'Fai scorrere i nomi dei laghi',
  pauseNames: 'Ferma i nomi dei laghi',

  barLabel: 'I dodici laghi',
  where: {
    'lake-lucerne': 'Svizzera centrale',
    'lake-geneva': 'Svizzera · Francia',
    'lake-zurich': 'Regione di Zurigo',
    'lake-zug': 'Svizzera centrale',
    'lake-thun': 'Oberland bernese',
    'lake-brienz': 'Oberland bernese',
    'lake-neuchatel': 'Giura & Tre Laghi',
    'lake-biel': 'Giura & Tre Laghi',
    'lake-murten': 'Giura & Tre Laghi',
    'lake-constance': 'Svizzera · Germania · Austria',
    'lake-lugano': 'Svizzera · Italia',
    'lake-maggiore': 'Svizzera · Italia',
  },
  mood: {
    'lake-lucerne': 'Piroscafi a ruote, rive ripide e, dietro ogni punta, un nuovo braccio del lago.',
    'lake-geneva': 'Acque aperte, vaste come un mare, e sull’altra sponda la Francia.',
    'lake-zurich': 'Un lago di città che si allunga a perdita d’occhio, di paese in paese.',
    'lake-zug': 'Acque tranquille e corse brevi ai piedi del Rigi.',
    'lake-thun': 'Castelli sulla riva e cime innevate proprio davanti.',
    'lake-brienz': 'Turchese, profondo e immobile.',
    'lake-neuchatel': 'Acque lunghe e calme ai piedi del Giura.',
    'lake-biel': 'Vigneti sopra l’acqua e due lingue sulle sue rive.',
    'lake-murten': 'Un lago piccolo e dolce accanto a una cittadina cinta di mura.',
    'lake-constance': 'Porti e isole, e tre paesi intorno a un solo lago.',
    'lake-lugano': 'Un lago sinuoso di paesi arroccati, con l’Italia dietro la curva.',
    'lake-maggiore': 'Il sud mite: palme, giardini e isole.',
  },
  piers: 'approdi',
  piersWith: (lake) => `approdi, con il ${lc(lake)}`,
  tripsToday: 'corse oggi',
  factLabel: 'Curiosità',
  areaKm2: (km2) => `${km2} km²`,
  deepest: (metres) => `${metres} m nel punto più profondo`,
  guideLink: (lake) => `La guida del ${lc(lake)}`,

  shapeLabel: (lake, boats) =>
    `La forma del ${lc(lake)}, con i suoi approdi${boats ? (boats === 1 ? ' e il battello in navigazione ora' : ` e i ${boats} battelli in navigazione ora`) : ''}`,
  noBoatsToday: (lake) => `Oggi nessun battello sul ${lc(lake)}.`,
  boatsOut: (moving, docked, time) => `${plural(moving, 'battello', 'battelli')} in navigazione alle ${time}${docked ? `, ${docked} all’approdo` : ''}.`,
  noBoatOutNext: (time, pier, at) => `Nessun battello in navigazione alle ${time}. Il prossimo parte da ${pier} alle ${at}.`,
  noBoatOutLast: (time) => `Nessun battello in navigazione alle ${time}. L’ultimo battello della giornata è già partito.`,

  dayEyebrow: 'L’orario vero',
  dayLabel: (time, date, boats) => `Il lago dei Quattro Cantoni, ${date}, alle ${time}: ${plural(boats, 'battello visibile', 'battelli visibili')}`,
  dayLoading: 'Lago dei Quattro Cantoni, caricamento dell’orario',
  summer: 'Estate',
  winter: 'Inverno',
  seasonGroup: 'Stagione dell’orario',
  noTripsThisDay: 'Nessuna corsa in questo giorno.',
  noBoatYet: (first) => `Ancora nessun battello in navigazione. Il primo parte alle ${first}.`,
  noBoatThisMinute: 'Nessun battello in navigazione in questo minuto.',
  onTheWater: (moving, docked) => `${plural(moving, 'battello', 'battelli')} in navigazione${docked ? `, ${docked} all’approdo` : ''}.`,
  timeOfDay: 'Ora del giorno',
  playDay: 'Fai scorrere la giornata',
  playDayLabel: 'Fai scorrere la giornata sulla mappa',
  pause: 'Pausa',
  pauseClock: 'Ferma l’orologio',
  keyBoat: 'battello',
  keySteamer: 'piroscafo a ruote',
  keyFerry: 'traghetto per auto',
  dayNote: 'I battelli sono disegnati in linea retta tra gli approdi. Gli orari vengono dall’orario pubblicato.',

  numbersEyebrow: 'I dodici laghi in cifre',
  numbersTitle: ['Tutti e dodici, in', 'una sola ricerca'],
  numLakes: 'laghi',
  numPiers: 'approdi',
  numBoats: 'battelli con un nome',
  numSteamers: 'di cui piroscafi',
  numbersNote: 'Orari aggiornati alle 06:00, 12:00 e 18:00, ora svizzera. Avvisi di perturbazione controllati ogni ora.',
  planLink: 'Pianifica una giornata sull’acqua',

  fleetLabel: 'I battelli con un nome',
  fleetEyebrow: (n) => plural(n, 'battello con un nome', 'battelli con un nome'),
  fleetKey: (steamers) => ['In blu', steamers === 1 ? ': il piroscafo tra questi' : `: i ${steamers} piroscafi tra questi`],
  fleetNote: 'Il nome del battello compare su una corsa quando la compagnia lo pubblica.',

  appsEyebrow: 'L’app Lacus',
  appsTitle: 'Ogni lago in tasca.',
  appsText: 'Scegli gli approdi sulla mappa 3D e scopri le crociere speciali, nell’app gratuita per iPhone e Android, presto disponibile.',
};

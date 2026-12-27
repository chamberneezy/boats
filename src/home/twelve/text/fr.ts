// Home's words (design I, "Twelve lakes"), French (no-break space before : ; ? !).
// Draft for the owner's review. The shape and the comments are in en.ts.
import { type TwelveText } from './en';

const NB = '\u00a0';
/** French counts 0 and 1 in the singular. */
const plural = (n: number, one: string, many: string) => `${n} ${n < 2 ? one : many}`;
/** "Lac Léman" in a sentence: "sur le lac Léman" (as lakeInSentence in src/i18n/i18n.ts). */
const lc = (lake: string) => lake.replace(/^(Lac|Lago)\b/, (word) => word.toLowerCase());

export const FR: TwelveText = {
  introEyebrow: 'Tous les bateaux de ligne de douze lacs suisses',
  introSr: 'Douze lacs, chacun avec son caractère.',
  introLine: 'Douze lacs.',
  lede: 'Chacun un monde à part, avec ses propres bateaux. Une seule recherche pour tous.',
  searchOn: (lake) => `Rechercher des trajets sur le ${lc(lake)}`,
  playNames: 'Faire défiler les noms des lacs',
  pauseNames: 'Arrêter le défilement des noms des lacs',

  barLabel: 'Les douze lacs',
  where: {
    'lake-lucerne': 'Suisse centrale',
    'lake-geneva': 'Suisse · France',
    'lake-zurich': 'Région de Zurich',
    'lake-zug': 'Suisse centrale',
    'lake-thun': 'Oberland bernois',
    'lake-brienz': 'Oberland bernois',
    'lake-neuchatel': 'Jura & Trois-Lacs',
    'lake-biel': 'Jura & Trois-Lacs',
    'lake-murten': 'Jura & Trois-Lacs',
    'lake-constance': 'Suisse · Allemagne · Autriche',
    'lake-lugano': 'Suisse · Italie',
    'lake-maggiore': 'Suisse · Italie',
  },
  mood: {
    'lake-lucerne': 'Bateaux à vapeur, rives escarpées et, derrière chaque pointe, un nouveau bras du lac.',
    'lake-geneva': 'Une eau ouverte, vaste comme une mer, et la France sur l’autre rive.',
    'lake-zurich': 'Un lac de ville qui s’étire au loin, de village en village.',
    'lake-zug': 'Des eaux calmes et de courts trajets au pied du Rigi.',
    'lake-thun': 'Des châteaux sur la rive et des sommets enneigés droit devant.',
    'lake-brienz': 'Turquoise, profond et très calme.',
    'lake-neuchatel': 'Une longue étendue d’eau paisible au pied du Jura.',
    'lake-biel': 'Des vignes au-dessus de l’eau, et deux langues sur ses rives.',
    'lake-murten': 'Un petit lac paisible au bord d’une cité ceinte de remparts.',
    'lake-constance': 'Des ports et des îles, et trois pays autour d’un même lac.',
    'lake-lugano': 'Un lac sinueux aux villages accrochés à la pente, et l’Italie au prochain détour.',
    'lake-maggiore': `La douceur du Sud${NB}: palmiers, jardins et îles.`,
  },
  piers: 'débarcadères',
  piersWith: (lake) => `débarcadères, avec le ${lc(lake)}`,
  tripsToday: 'trajets aujourd’hui',
  tripsOn: (date) => `trajets le ${date}`,
  onSummerWednesday: (date) => `le mer. ${date}`,
  onSummerDay: 'un jour d’été',
  factLabel: 'À savoir',
  areaKm2: (km2) => `${km2}${NB}km²`,
  deepest: (metres) => `${metres}${NB}m au plus profond`,
  guideLink: (lake) => `Le guide du ${lc(lake)}`,

  shapeLabel: (lake, boats) =>
    `Le contour du ${lc(lake)}, avec ses débarcadères${boats ? (boats === 1 ? ' et le bateau en route maintenant' : ` et les ${boats} bateaux en route maintenant`) : ''}`,
  noBoatsToday: (lake) => `Aucun bateau sur le ${lc(lake)} aujourd’hui.`,
  boatsOut: (moving, docked, time) => `${plural(moving, 'bateau', 'bateaux')} sur l’eau à ${time}${docked ? `, ${docked} à quai` : ''}.`,
  noBoatOutNext: (time, pier, at) => `Aucun bateau en route à ${time}. Le prochain part de ${pier} à ${at}.`,
  noBoatOutLast: (time) => `Aucun bateau en route à ${time}. Le dernier bateau du jour est parti.`,

  dayEyebrow: 'L’horaire réel',
  dayLabel: (time, date, boats) => `Le lac des Quatre-Cantons le ${date} à ${time}${NB}: ${plural(boats, 'bateau visible', 'bateaux visibles')}`,
  dayLoading: 'Lac des Quatre-Cantons, chargement de l’horaire',
  summer: 'Été',
  winter: 'Hiver',
  seasonTimetable: (summer, trips) => `${summer ? 'Horaire d’été' : 'Horaire d’hiver'} · ${plural(trips, 'trajet', 'trajets')}`,
  seasonGroup: 'Saison de l’horaire',
  noTripsThisDay: 'Aucun trajet ce jour-là.',
  noBoatYet: (first) => `Aucun bateau en route pour l’instant. Le premier part à ${first}.`,
  noBoatThisMinute: 'Aucun bateau sur l’eau à cette minute.',
  onTheWater: (moving, docked) => `${plural(moving, 'bateau', 'bateaux')} sur l’eau${docked ? `, ${docked} à quai` : ''}.`,
  timeOfDay: 'Heure de la journée',
  playDay: 'Faire défiler la journée',
  playDayLabel: 'Faire défiler la journée sur la carte',
  pause: 'Pause',
  pauseClock: 'Arrêter l’horloge',
  keyBoat: 'bateau',
  keySteamer: 'bateau à vapeur à roues',
  keyFerry: 'bac pour voitures',
  dayNote: 'Les bateaux sont tracés en ligne droite entre les débarcadères. Les heures viennent de l’horaire publié.',

  numbersEyebrow: 'Les douze lacs en chiffres',
  numbersTitle: ['Les douze, en', 'une seule recherche'],
  numLakes: 'lacs',
  numPiers: 'débarcadères',
  numBoats: 'bateaux baptisés',
  numSteamers: 'à vapeur parmi eux',
  numbersNote: 'Horaires mis à jour à 06:00, 12:00 et 18:00, heure suisse. Messages de perturbation vérifiés toutes les heures.',
  planLink: 'Planifier une journée sur l’eau',

  fleetLabel: 'Les bateaux baptisés',
  fleetEyebrow: (n) => plural(n, 'bateau baptisé', 'bateaux baptisés'),
  fleetKey: (steamers) => ['En bleu', steamers === 1 ? `${NB}: le bateau à vapeur parmi eux` : `${NB}: les ${steamers} bateaux à vapeur parmi eux`],
  fleetNote: 'Le nom du bateau figure sur un trajet quand la compagnie le publie.',

  appsEyebrow: 'L’app Lacus',
  appsTitle: 'Chaque lac dans votre poche.',
  appsText: 'Choisissez les débarcadères sur la carte 3D et parcourez les croisières spéciales, dans l’app gratuite pour iPhone et Android, bientôt disponible.',
};

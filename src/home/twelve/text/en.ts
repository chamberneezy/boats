// Home's words (design I, "Twelve lakes"), English: the source. Every other language has its own
// file next to this one with the same shape; a changed English text needs all eight changed too.
// Rule (owner, 2026-12-26): the text speaks about the lakes, the boats and the trip, never about
// what Lacus does. Lake names come from LAKE_NAMES (src/i18n/i18n.ts), never from here.

export type LakeId =
  | 'lake-lucerne'
  | 'lake-geneva'
  | 'lake-zurich'
  | 'lake-zug'
  | 'lake-thun'
  | 'lake-brienz'
  | 'lake-neuchatel'
  | 'lake-biel'
  | 'lake-murten'
  | 'lake-constance'
  | 'lake-lugano'
  | 'lake-maggiore';

export interface TwelveText {
  // 1. The opening: "Twelve lakes." with each lake's name rolling under it.
  introEyebrow: string;
  /** For screen readers, in place of the rolling headline. */
  introSr: string;
  introLine: string;
  lede: string;
  searchOn: (lake: string) => string;
  playNames: string;
  pauseNames: string;

  // 2. The chapter bar and one chapter per lake.
  barLabel: string;
  /** Where the lake is ("Central Switzerland", "Switzerland · France"). */
  where: Record<LakeId, string>;
  /** One line on the lake's character (owner's review pending). */
  mood: Record<LakeId, string>;
  piers: string;
  /** Neuchâtel and Murten share one network: "piers, with Lake Murten". */
  piersWith: (lake: string) => string;
  tripsToday: string;
  /** When today has no timetable yet: "trips on 14 July". */
  tripsOn: (date: string) => string;
  /** The count for a Wednesday in summer: "on Wed 14 July". */
  onSummerWednesday: (date: string) => string;
  /** Placeholder while loading. */
  onSummerDay: string;
  factLabel: string;
  areaKm2: (km2: string) => string;
  deepest: (metres: string) => string;
  guideLink: (lake: string) => string;

  // The lake's shape with the boats out now.
  shapeLabel: (lake: string, boats: number) => string;
  noBoatsToday: (lake: string) => string;
  boatsOut: (moving: number, docked: number, time: string) => string;
  noBoatOutNext: (time: string, pier: string, at: string) => string;
  noBoatOutLast: (time: string) => string;

  // Lake Lucerne's day on the map.
  dayEyebrow: string;
  dayLabel: (time: string, date: string, boats: number) => string;
  dayLoading: string;
  summer: string;
  winter: string;
  seasonTimetable: (summer: boolean, trips: number) => string;
  seasonGroup: string;
  noTripsThisDay: string;
  noBoatYet: (first: string) => string;
  noBoatThisMinute: string;
  onTheWater: (moving: number, docked: number) => string;
  timeOfDay: string;
  playDay: string;
  playDayLabel: string;
  pause: string;
  pauseClock: string;
  keyBoat: string;
  keySteamer: string;
  keyFerry: string;
  dayNote: string;

  // 3. In numbers.
  numbersEyebrow: string;
  /** "All twelve, in" + the pill "one search". */
  numbersTitle: [string, string];
  numLakes: string;
  numPiers: string;
  numBoats: string;
  numSteamers: string;
  numbersNote: string;
  planLink: string;

  // 4. The named boats.
  fleetLabel: string;
  fleetEyebrow: (n: number) => string;
  /** The colour key, the first part in the steamers' colour: "In blue" + ": the 6 steamers among them". */
  fleetKey: (steamers: number) => [string, string];
  fleetNote: string;

  // 5. The apps.
  appsEyebrow: string;
  appsTitle: string;
  appsText: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const EN: TwelveText = {
  introEyebrow: 'Every public boat on twelve Swiss lakes',
  introSr: 'Twelve lakes, each with its own character.',
  introLine: 'Twelve lakes.',
  lede: 'Each one its own place, with its own boats. One search for all of them.',
  searchOn: (lake) => `Search trips on ${lake}`,
  playNames: 'Play the lake names',
  pauseNames: 'Pause the lake names',

  barLabel: 'The twelve lakes',
  where: {
    'lake-lucerne': 'Central Switzerland',
    'lake-geneva': 'Switzerland · France',
    'lake-zurich': 'Zurich region',
    'lake-zug': 'Central Switzerland',
    'lake-thun': 'Bernese Oberland',
    'lake-brienz': 'Bernese Oberland',
    'lake-neuchatel': 'Jura & Three-Lakes',
    'lake-biel': 'Jura & Three-Lakes',
    'lake-murten': 'Jura & Three-Lakes',
    'lake-constance': 'Switzerland · Germany · Austria',
    'lake-lugano': 'Switzerland · Italy',
    'lake-maggiore': 'Switzerland · Italy',
  },
  mood: {
    'lake-lucerne': 'Paddle steamers, steep shores and a new arm of the lake behind every point.',
    'lake-geneva': 'Open water as wide as a sea, with France on the far shore.',
    'lake-zurich': 'A city lake that runs on and on, from village to village.',
    'lake-zug': 'Quiet water and short trips below the Rigi.',
    'lake-thun': 'Castles on the shore and snow peaks straight ahead.',
    'lake-brienz': 'Turquoise, deep and very still.',
    'lake-neuchatel': 'Long, calm water at the foot of the Jura.',
    'lake-biel': 'Vineyards above the water, and two languages on its shores.',
    'lake-murten': 'A small, gentle lake beside a walled town.',
    'lake-constance': 'Harbours and islands, and three countries around one lake.',
    'lake-lugano': 'A winding lake of steep villages, with Italy round the bend.',
    'lake-maggiore': 'The warm south: palms, gardens and islands.',
  },
  piers: 'piers',
  piersWith: (lake) => `piers, with ${lake}`,
  tripsToday: 'trips today',
  tripsOn: (date) => `trips on ${date}`,
  onSummerWednesday: (date) => `on Wed ${date}`,
  onSummerDay: 'on a summer day',
  factLabel: 'Fact',
  areaKm2: (km2) => `${km2} km²`,
  deepest: (metres) => `${metres} m at its deepest`,
  guideLink: (lake) => `The ${lake} guide`,

  shapeLabel: (lake, boats) => `The shape of ${lake}, with its piers${boats ? ` and the ${boats} boats out now` : ''}`,
  noBoatsToday: (lake) => `No boats on ${lake} today.`,
  boatsOut: (moving, docked, time) => `${plural(moving, 'boat', 'boats')} on the water at ${time}${docked ? `, ${docked} at a pier` : ''}.`,
  noBoatOutNext: (time, pier, at) => `No boat out at ${time}. The next leaves ${pier} at ${at}.`,
  noBoatOutLast: (time) => `No boat out at ${time}. The day’s last boat has gone.`,

  dayEyebrow: 'The real timetable',
  dayLabel: (time, date, boats) => `Lake Lucerne at ${time} on ${date}: ${boats} boats shown`,
  dayLoading: 'Lake Lucerne, loading the timetable',
  summer: 'Summer',
  winter: 'Winter',
  seasonTimetable: (summer, trips) => `${summer ? 'Summer' : 'Winter'} timetable · ${trips} trips`,
  seasonGroup: 'Timetable season',
  noTripsThisDay: 'No trips on this day.',
  noBoatYet: (first) => `No boat out yet. The first leaves at ${first}.`,
  noBoatThisMinute: 'No boat on the water at this minute.',
  onTheWater: (moving, docked) => `${plural(moving, 'boat', 'boats')} on the water${docked ? `, ${docked} at a pier` : ''}.`,
  timeOfDay: 'Time of day',
  playDay: 'Play the day',
  playDayLabel: 'Play the day on the map',
  pause: 'Pause',
  pauseClock: 'Pause the clock',
  keyBoat: 'boat',
  keySteamer: 'paddle steamer',
  keyFerry: 'car ferry',
  dayNote: 'Boats are drawn on a straight line between piers. Times come from the published timetable.',

  numbersEyebrow: 'The twelve lakes in numbers',
  numbersTitle: ['All twelve, in', 'one search'],
  numLakes: 'lakes',
  numPiers: 'piers',
  numBoats: 'named boats',
  numSteamers: 'steamers among them',
  numbersNote: 'Timetables refreshed at 06:00, 12:00 and 18:00 Swiss time. Disruption messages checked every hour.',
  planLink: 'Plan a day on the water',

  fleetLabel: 'The named boats',
  fleetEyebrow: (n) => `${n} named boats`,
  fleetKey: (steamers) => ['In blue', `: the ${steamers} steamers among them`],
  fleetNote: 'Boat names appear on a trip where the operator publishes them.',

  appsEyebrow: 'The Lacus app',
  appsTitle: 'Every lake in your pocket.',
  appsText: 'Pick piers on the 3D map and browse the special cruises, in the free app for iPhone and Android, coming soon.',
};

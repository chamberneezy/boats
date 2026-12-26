// The Home design proposals (owner, 2026-12-26: "build all these home landing pages so I can look at
// them on mobile and web"), built from round 2 of the design canvas "Lacus Home directions"
// (claude.ai/artifact/Lja3y9s8PBaNcVnTFSm4RV). Each one replaces everything between the hero and
// the footer. They live at /preview/home/<id>, never indexed or linked from the site.
import type { ComponentType } from 'react';

export interface Proposal {
  id: string;
  letter: string;
  title: string;
  summary: string;
  load: () => Promise<{ default: ComponentType }>;
}

export const PROPOSALS: Proposal[] = [
  { id: 'on-the-water', letter: 'A', title: 'On the water now', summary: 'Every boat of the day moves on the real lake. Drag the clock, change the speed, switch summer and winter.', load: () => import('./on-the-water') },
  { id: 'split-flap', letter: 'B', title: 'Split-flap board', summary: 'A station board that flips through a pier’s next real departures. Tap a pier to change it.', load: () => import('./split-flap') },
  { id: 'steamers', letter: 'C', title: 'The steamers', summary: 'A paddle wheel you drive with an engine dial, then race a real steamer trip. The steamers by year.', load: () => import('./steamers') },
  { id: 'how-far', letter: 'D', title: 'How far by boat', summary: 'Pick a pier and slide the minutes: lines spread over the water to every pier one boat reaches.', load: () => import('./how-far') },
  { id: 'whole-lake', letter: 'E', title: 'The whole lake', summary: 'Scroll and a real Luzern → Flüelen trip draws itself pier by pier, with a card for each stop.', load: () => import('./whole-lake') },
  { id: 'seasons', letter: 'F', title: 'Summer and winter', summary: 'A big switch fades the photo and recounts the real numbers: trips, piers, last boat.', load: () => import('./seasons') },
  { id: 'only-by-boat', letter: 'G', title: 'Only by boat', summary: 'Full-screen cards for places a boat reaches best, stacking as you scroll, each with its next real boat.', load: () => import('./only-by-boat') },
  { id: 'trip-phases', letter: 'H', title: 'Your trip, phase by phase', summary: 'A phone that steps through before you go, at the pier, on board and after the last boat.', load: () => import('./trip-phases') },
  { id: 'twelve-lakes', letter: 'I', title: 'Twelve characters', summary: '“Twelve lakes. Like Lake Thun.” rolls through all twelve, then a chapter per lake.', load: () => import('./twelve-lakes') },
  { id: 'scroll-journey', letter: 'J', title: 'A scroll journey', summary: 'A drawn lake scene: your scrolling moves the boat from Brunnen to Flüelen as the sky turns to evening.', load: () => import('./scroll-journey') },
];

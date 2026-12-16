// /help (2026-12-16): how Lacus works, as the questions riders ask, with the answers in full on the
// page (not folded away) and marked up as a FAQ for search engines and AI answers. Plain facts that
// the site and apps really do (see CLAUDE.md); keep it in step when a rule changes. English only.
import { Link } from 'react-router';
import { lakesPathIn } from '../i18n/i18n';
import { HOME_LAKES } from '../home/data';
import { searchPath } from '../routes';
import { DEFAULT_LAKE_ID } from '../lakes';
import { INFO_BODY, INFO_H2, INFO_H3, INFO_LINK, InfoPage } from './InfoPage';


const lakeList = HOME_LAKES.map((lake) => lake.name);
const LAKE_NAMES = `${lakeList.slice(0, -1).join(', ')} and ${lakeList[lakeList.length - 1]}`;

const SECTIONS: { title: string; questions: { q: string; a: string }[] }[] = [
  {
    title: 'Finding a trip',
    questions: [
      {
        q: 'How do I find a boat trip?',
        a: 'Open Search trips and choose the lake, then the pier you leave from and the pier you want to reach. Lacus shows the next trips from the date and time you set, with their departure and arrival times. Open a trip to see it in full.',
      },
      {
        q: 'Which lakes does Lacus cover?',
        a: `Twelve: ${LAKE_NAMES}. That is about 240 piers and every public boat on them, the paddle steamers included.`,
      },
      {
        q: 'Why are some piers missing from the list?',
        a: 'Lacus only offers the piers a boat goes to from your starting pier, on the date and at the time you chose. If a pier is missing, no boat goes there from your pier then: try another day or time. Many piers are only served in summer.',
      },
      {
        q: 'Can a trip include a change of boat?',
        a: 'Yes. When no boat goes straight there, Lacus finds trips with up to two changes, with a wait of up to two hours between boats, up to seven days ahead. Lacus plans boat trips only: trains, buses and mountain railways are not part of a trip.',
      },
      {
        q: 'I am at a pier and don’t know where the boats go. What do I do?',
        a: 'Open the menu and type the pier’s name in its search. It opens the lake’s search with your pier as the start, and lists every pier the boats go to from there.',
      },
      {
        q: 'What time zone are the times in?',
        a: 'Swiss time, always, whatever the time zone of your phone or computer.',
      },
      {
        q: 'What does “Pier 2” mean?',
        a: 'A few large stops have several piers: Luzern, Weggis, Zürich Bürkliplatz and Wädenswil. The number tells you which one your boat leaves from. Where the piers’ positions are known, tap the number to see them on a small map.',
      },
    ],
  },
  {
    title: 'Timetables',
    questions: [
      {
        q: 'Where do the timetables come from?',
        a: 'From the official timetable of Swiss public transport, published by the Open Data Platform Mobility Switzerland (opentransportdata.swiss). Lacus checks it every day, so a new season or a new pier appears once the operator has published it.',
      },
      {
        q: 'Do the boats run all year?',
        a: 'On many lakes they do, with far fewer boats in winter; on others the regular boats stop between late autumn and spring, and some piers are served in summer only. Lacus shows the boats that run on the date you choose, and each lake’s guide describes its seasons.',
      },
      {
        q: 'Why is a trip from the printed timetable not shown?',
        a: 'When an operator withdraws trips, for example because the lake’s water is too low, Lacus leaves them out on the days they do not run. A notice on the lake’s search and guide says what has changed, with a link to the operator’s announcement.',
      },
      {
        q: 'What does the coloured dot next to a trip mean?',
        a: 'Green is on time, orange delayed, red cancelled. Most boat companies publish no live delays, so a trip shows as on time unless a delay or cancellation has been reported. In a storm or at high water, check the operator’s own page.',
      },
      {
        q: 'Which boat runs my trip?',
        a: 'On Lake Lucerne, Lake Zurich and Lake Geneva, where the operators publish which boat runs each trip on each day, Lacus shows the boat’s name, whether it is a motor vessel or a paddle steamer, and what is on board. Where that is not published, Lacus shows no boat rather than guess one.',
      },
    ],
  },
  {
    title: 'Tickets',
    questions: [
      {
        q: 'Can I buy tickets in Lacus?',
        a: 'No. Lacus doesn’t sell tickets or anything else. Each trip has a Buy ticket button that opens the operator’s own shop: on some lakes straight at that trip, on others at the operator’s ticket page.',
      },
      {
        q: 'Are Swiss travel passes valid on the boats?',
        a: 'On most regular lake boats the GA travelcard and the Swiss Travel Pass are valid, and the Half Fare travelcard gives 50% off. Special cruises are usually sold separately; each operator’s shop has the details, and each lake’s guide lists its passes.',
      },
    ],
  },
  {
    title: 'Cruises, water taxis and the app',
    questions: [
      {
        q: 'Where are the special cruises?',
        a: 'Fondue, brunch, full-moon and fireworks cruises, with the operators’ own names, dates and prices, are in the Lacus app for iPhone and Android. The website shows the next few on the lake’s search and guide, where the lake has any.',
      },
      {
        q: 'Can I get a boat when no regular boat runs?',
        a: 'On some lakes you can book a water taxi, also late in the evening or out of season. Lacus lists them on the lake’s guide and in the search, with the area they serve and, where the operator publishes them, their hours, prices and phone number. A water taxi has no timetable: call or book the operator.',
      },
      {
        q: 'Is Lacus free? Do I need an account?',
        a: 'Lacus is free, on this website and in the apps for iPhone and Android, which are coming soon. There is nothing to buy and no account is needed. The apps also let you pick your piers on a 3D map of the lake.',
      },
    ],
  },
];

const FAQ_JSON = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: SECTIONS.flatMap((section) => section.questions).map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
});

export function HelpPage() {
  return (
    <InfoPage
      eyebrow="Help"
      title="How Lacus works"
      intro="Finding a boat trip on a Swiss lake, what the times and signs mean, and where tickets come from."
      pageTitle="Help: how Lacus works — Lacus"
      description="How to find a boat trip on a Swiss lake with Lacus: changes between boats, Swiss time, pier numbers, timetables, tickets and passes, notices, water taxis and special cruises."
    >
      {SECTIONS.map((section) => (
        <section key={section.title}>
          <h2 className={INFO_H2}>{section.title}</h2>
          {section.questions.map(({ q, a }) => (
            <div key={q}>
              <h3 className={INFO_H3}>{q}</h3>
              <p className={`${INFO_BODY} mt-2`}>{a}</p>
            </div>
          ))}
        </section>
      ))}
      <p className={`${INFO_BODY} mt-12`}>
        Ready to go?{' '}
        <Link to={searchPath(DEFAULT_LAKE_ID)} className={INFO_LINK}>
          Search trips
        </Link>{' '}
        or read the{' '}
        <Link to={lakesPathIn('en')} className={INFO_LINK}>
          lake guides
        </Link>
        .
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: FAQ_JSON }} />
    </InfoPage>
  );
}

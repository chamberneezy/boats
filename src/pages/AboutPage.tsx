// /about (2026-12-16): what Lacus is, where each kind of its data comes from, what it is not, and
// the photo credits. For readers who want to know whom they are trusting, and for search engines and
// AI answers, which weigh who stands behind a site. Plain facts only (see CLAUDE.md); keep the
// sources in step when one is added. English only.
import { Link } from 'react-router';
import { PHOTO_CREDITS } from '../data/photoCredits';
import { lakesPathIn } from '../i18n/i18n';
import { HELP_PATH } from '../routes';
import { INFO_BODY, INFO_H2, INFO_LINK, InfoPage } from './InfoPage';


const LIST = `${INFO_BODY} mt-4 flex list-disc flex-col gap-2 pl-5 marker:text-alpine-sky`;

const ext = (href: string, text: string) => (
  <a href={href} target="_blank" rel="noreferrer" className={INFO_LINK}>
    {text}
  </a>
);

export function AboutPage() {
  return (
    <InfoPage
      eyebrow="About"
      title="About Lacus"
      intro="One timetable for the boats of the twelve big Swiss lakes: every public boat and every pier, in one search."
      pageTitle="About Lacus: boat timetables for twelve Swiss lakes — Lacus"
      description="What Lacus is, where its boat timetables, boat names, cruises and notices come from, and what it is not: no boat company and no ticket shop."
    >
      <h2 className={INFO_H2}>What Lacus is</h2>
      <p className={`${INFO_BODY} mt-4`}>
        Lacus brings together the boat timetables of twelve Swiss lakes: Lake Lucerne, Lake Geneva, Lake Zurich, Lake Zug, Lake Thun, Lake Brienz,
        Lake Neuchâtel, Lake Biel, Lake Murten, Lake Constance, Lake Lugano and Lake Maggiore. That is about 240 piers and every public boat on them,
        from the paddle steamers to the harbour shuttles and car ferries. Pick two piers and a date, and Lacus finds the trips between them, direct or
        with changes between boats.
      </p>
      <p className={`${INFO_BODY} mt-4`}>
        This website has the trip search, the departures from each lake’s main pier and a{' '}
        <Link to={lakesPathIn('en')} className={INFO_LINK}>
          guide to each lake
        </Link>{' '}
        in English, German, French and Italian. The Lacus apps for iPhone and Android, coming soon, are free and need no account; they add a 3D map of
        each lake to pick piers on and the special cruises of every lake.
      </p>

      <h2 className={INFO_H2}>Where the data comes from</h2>
      <ul className={LIST}>
        <li>
          <strong className="font-medium">Timetables:</strong> the official timetable of Swiss public transport, published by the Open Data Platform
          Mobility Switzerland ({ext('https://opentransportdata.swiss', 'opentransportdata.swiss')}). Lacus checks it every day, so a new season or a new
          pier appears once the operator has published it. All times are Swiss time.
        </li>
        <li>
          <strong className="font-medium">Boat names:</strong> on Lake Lucerne, Lake Zurich and Lake Geneva, the operators publish which boat runs each
          trip on each day (SGV, ZSG and CGN). Elsewhere Lacus names no boat rather than guess one.
        </li>
        <li>
          <strong className="font-medium">Special cruises:</strong> the operators’ own cruise and event pages (SGV, ZSG, BSG, LNM, SGZ and Vorarlberg
          Lines), with their own titles, dates and prices.
        </li>
        <li>
          <strong className="font-medium">Notices and water taxis:</strong> only what the operators announce or publish themselves, with a link to their
          page and the date it was last checked.
        </li>
        <li>
          <strong className="font-medium">Lake guides:</strong> written from the operators’ official pages and the timetable; the trips and the number of
          boats a day in each guide are counted from the timetable itself.
        </li>
        <li>
          <strong className="font-medium">Maps:</strong> lakes and shores © {ext('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')};
          elevation from Mapzen Terrain Tiles.
        </li>
      </ul>

      <h2 className={INFO_H2}>What Lacus is not</h2>
      <p className={`${INFO_BODY} mt-4`}>
        Lacus is not a boat company and sells nothing. Tickets are bought from the operator that runs the boats on each lake; every trip links to the
        operator’s own shop. When the weather or the water level changes the timetable at short notice, the operator’s own page is the one to trust.
        More in{' '}
        <Link to={HELP_PATH} className={INFO_LINK}>
          Help
        </Link>
        .
      </p>

      <h2 className={INFO_H2}>Photo credits</h2>
      <p className={`${INFO_BODY} mt-4`}>The photos are from Wikimedia Commons contributors, under the licences named; resized and cropped.</p>
      <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0 font-body text-[14px] leading-[21px] text-stone-grey">
        {PHOTO_CREDITS.map(({ label, photo }) => (
          <li key={photo.sourceUrl}>
            {label}:{' '}
            <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="text-alpine-sky">
              {photo.title}
            </a>{' '}
            by {photo.author},{' '}
            <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="text-alpine-sky">
              {photo.license}
            </a>
          </li>
        ))}
      </ul>
    </InfoPage>
  );
}

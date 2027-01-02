// /about (2026-12-16): what Lacus is, where each kind of its data comes from, what it is not, and
// the photo credits. For readers who want to know whom they are trusting, and for search engines and
// AI answers, which weigh who stands behind a site. Plain facts only (see CLAUDE.md); keep the
// sources in step when one is added. In English, German, French and Italian (/de/ueber-lacus,
// /fr/a-propos, /it/chi-siamo); the words are in ./infoContent.ts.
import { PHOTO_CREDITS } from '../data/photoCredits';
import { usePageView } from '../analytics/usePageView';
import { lakeNameIn, lakesPathIn, pagePathIn } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { ABOUT } from './infoContent';
import { INFO_BODY, INFO_H2, InfoPage, richText } from './InfoPage';

const LIST = `${INFO_BODY} mt-4 flex list-disc flex-col gap-2 ps-5 marker:text-alpine-sky`;

export function AboutPage() {
  const { lang, t } = useUi();
  usePageView('about');
  const about = ABOUT[lang];
  const links = {
    guides: lakesPathIn(lang),
    help: pagePathIn('help', lang),
    otd: 'https://opentransportdata.swiss',
    osm: 'https://www.openstreetmap.org/copyright',
  };
  return (
    <InfoPage eyebrow={about.eyebrow} title={about.title} intro={about.intro} pageTitle={about.pageTitle} description={about.description}>
      <h2 className={INFO_H2}>{about.whatTitle}</h2>
      {about.what.map((text) => (
        <p key={text.slice(0, 24)} className={`${INFO_BODY} mt-4`}>
          {richText(text, links)}
        </p>
      ))}

      <h2 className={INFO_H2}>{about.dataTitle}</h2>
      <ul className={LIST}>
        {about.data.map(({ label, text }) => (
          <li key={label}>
            <strong className="font-medium">
              {label}
              {t.colon}
            </strong>{' '}
            {richText(text, links)}
          </li>
        ))}
      </ul>

      <h2 className={INFO_H2}>{about.notTitle}</h2>
      <p className={`${INFO_BODY} mt-4`}>{richText(about.not, links)}</p>

      <h2 className={INFO_H2}>{about.creditsTitle}</h2>
      <p className={`${INFO_BODY} mt-4`}>{about.creditsIntro}</p>
      <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0 font-body text-[14px] leading-[21px] text-stone-grey">
        {PHOTO_CREDITS.map(({ lakeId, photo }) => (
          <li key={photo.sourceUrl}>
            {lakeId ? lakeNameIn(lakeId, lang) : about.cruisesLabel}
            {t.colon}{' '}
            <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="text-alpine-sky">
              {photo.title}
            </a>{' '}
            {about.by} {photo.author},{' '}
            <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="text-alpine-sky">
              {photo.license}
            </a>
          </li>
        ))}
      </ul>
    </InfoPage>
  );
}

// A lake guide, /lakes/<slug> (owner, 2026-10-19): the lake's photo with the title, one gold
// "Search trips" into that lake's search, then the guide's text in the site's type, each popular
// trip a link into its search, and a search card at the end. On desktop the lake's 3D relief and
// its cruise showcase (the search page's own pieces) stay beside the text; phones get the text alone.
// Web only. In every language it has (src/i18n/i18n.ts): the route gives the language, the page's
// words and the lake's name follow it, and the guide links to its other versions.
import { useEffect, useMemo } from 'react';
import { track } from '../analytics/track';
import { usePageView } from '../analytics/usePageView';
import { Link, Navigate, useParams } from 'react-router';
import { CruiseTeaser } from '../components/CruiseTeaser';
import { LakeMapPanel } from '../components/LakeMapPanel';
import { LakeNotices } from '../components/LakeNotices';
import { LakeWaterTaxis } from '../components/WaterTaxis';
import { LangFlag } from '../components/LangFlag';
import { LAKE_PHOTOS } from '../data/lakePhotos';
import { guideBySlug, guideVersions } from '../guides/guides';
import { LANG_NAMES, LOCALES, lakeNameIn, lakesPathIn, stringsFor, uiLangOf, type Lang } from '../i18n/i18n';
import { pierPagePath } from '../places';
import { getPiers } from '../piers';
import { GuideBody, GuideSearchCard } from '../guides/GuideBody';
import { guideFaq, parseGuide } from '../guides/markdown';
import { lakePhotoLarge } from '../home/data';
import { searchPath } from '../routes';
import { useDocumentTitle } from '../useDocumentTitle';
import { useMetaDescription } from '../useMetaDescription';
import { Photo } from '../components/Photo';

export function LakeGuidePage({ lang = 'en' }: { lang?: Lang }) {
  const { slug } = useParams();
  const guide = guideBySlug(slug, lang);
  const t = stringsFor(lang);
  const blocks = useMemo(() => (guide ? parseGuide(guide.markdown) : []), [guide]);
  useDocumentTitle(guide?.title ?? 'Lakes — Lacus');
  useMetaDescription(guide?.description ?? null);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);
  usePageView(guide ? 'lake' : null, { lake_id: guide?.lakeId });
  if (!guide) {
    // A link copied out of a sentence often keeps its full stop ("…/vierwaldstaettersee."): open
    // that guide at its real address rather than the overview.
    const trimmed = guideBySlug(slug?.replace(/[.,;:!?)\]'"»]+$/, ''), lang);
    return <Navigate to={trimmed?.path ?? lakesPathIn(lang)} replace />;
  }

  const [title, ...rest] = blocks;
  const lakeName = lakeNameIn(guide.lakeId, lang);
  const otherVersions = guideVersions(guide.lakeId).filter((version) => version.lang !== lang);
  const photo = LAKE_PHOTOS[guide.lakeId];
  const faq = guideFaq(blocks);
  const faqJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  });

  return (
    <main className="pb-16">
      <div className="relative h-[300px] overflow-hidden bg-deep-lake md:h-[420px]">
        <Photo src={lakePhotoLarge(guide.lakeId)} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-deep-lake/90 via-deep-lake/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-5 pb-6 md:px-16 md:pb-10">
          <Link to={lakesPathIn(lang)} className="font-body text-[13px] uppercase tracking-[0.08em] text-chalk/80 no-underline">
            {t.allLakes}
          </Link>
          <h1 className="m-0 mt-2 max-w-[860px] font-display text-[30px] font-semibold leading-[36px] text-chalk md:text-[52px] md:leading-[60px]">
            {title?.lines[0]}
          </h1>
        </div>
        {photo && (
          <a
            href={photo.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="absolute end-3 top-3 font-body text-[11px] text-chalk/80 no-underline [text-shadow:0_1px_3px_rgba(0,0,0,0.7)]"
          >
            {t.photo}{t.colon} {photo.author}, {photo.license}
          </a>
        )}
      </div>

      <div className="mx-auto flex max-w-[1440px] gap-12 px-5 md:px-16">
        <div className="min-w-0 max-w-[760px] flex-1">
          <div className="mt-6 flex flex-col gap-3 rounded-[16px] bg-surface-card p-5 shadow-card md:mt-10 md:flex-row md:items-center md:justify-between md:p-6">
            <div>
              <div className="font-display text-lg font-medium text-deep-lake">{t.planYourTrip}</div>
              <div className="font-body text-sm text-stone-grey">{t.planYourTripText}</div>
            </div>
            <Link
              to={searchPath(guide.lakeId, undefined, uiLangOf(lang))}
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-[10px] bg-sunline-gold px-6 font-display text-[15px] font-medium text-white no-underline"
            >
              {t.searchTrips}
            </Link>
          </div>

          {/* The same guide in other languages: for readers, and for search engines to find them. */}
          {otherVersions.length > 0 && (
            <p className="m-0 mt-4 font-body text-sm text-stone-grey">
              {t.alsoIn}{t.colon}{' '}
              {otherVersions.map((version, i) => (
                <span key={version.lang}>
                  {i > 0 && ' · '}
                  <Link
                    to={version.path}
                    hrefLang={version.lang}
                    lang={version.lang}
                    className="text-alpine-sky"
                    onClick={() => track('change_language', { from_language: lang, to_language: version.lang, ui_location: 'lake' })}
                  >
                    <LangFlag lang={version.lang} />
                    {LANG_NAMES[version.lang]}
                  </Link>
                </span>
              ))}
            </p>
          )}

          {/* Today's notices on this lake: the guide describes the normal timetable. */}
          <LakeNotices lakeId={guide.lakeId} className="mt-4" uiLocation="lake" />

          {/* On-call water taxis on this lake today (src/data/waterTaxis.json); nothing on a lake without. */}
          <LakeWaterTaxis lakeId={guide.lakeId} lakeName={lakeName} className="mt-4" />

          <GuideBody blocks={rest} lakeId={guide.lakeId} lakeName={lakeName} lang={lang} />

          {/* Every pier of the lake, each a link to its own page (src/places.ts). */}
          <h2 className="m-0 mt-12 font-display text-[24px] font-semibold leading-[30px] text-deep-lake md:text-[30px] md:leading-[36px]">{t.piersOn(lakeName)}</h2>
          <p className="m-0 mt-3 font-body text-[16px] leading-[26px] text-deep-lake md:text-[17px] md:leading-[27px]">{t.piersOnText}</p>
          <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-x-6 gap-y-2 p-0 font-body text-[15px] md:grid-cols-3">
            {[...getPiers(guide.lakeId)]
              .sort((a, b) => a.name.localeCompare(b.name, LOCALES[uiLangOf(lang)]))
              .map((pier) => (
                <li key={pier.id}>
                  <Link to={pierPagePath(pier.id, uiLangOf(lang))} className="text-alpine-sky no-underline hover:underline">
                    {pier.name}
                  </Link>
                </li>
              ))}
          </ul>

          <div className="mt-12">
            <GuideSearchCard lakeId={guide.lakeId} lakeName={lakeName} lang={lang} />
          </div>
        </div>

        {/* Desktop: what Lacus shows of this lake, beside the text while it is read. */}
        <aside className="hidden w-[420px] shrink-0 self-stretch pt-10 lg:block">
          <LakeMapPanel lakeId={guide.lakeId} lakeName={lakeName} className="flex" />
          {/* The cruises stay in view down the rest of the guide (the map alone is about a screen tall). */}
          <div className="sticky top-6">
            <CruiseTeaser lakeId={guide.lakeId} lakeName={lakeName} compact />
          </div>
        </aside>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJson }} />
    </main>
  );
}

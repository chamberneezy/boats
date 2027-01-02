// /lakes (owner, 2026-10-19, option A of three mockups): a Deep Lake header, then the lakes as photo
// cards in the order riders use them, not the directory's: the three most used large, then
// Constance, Maggiore and Lugano leading the other nine. A card is the lake's English name and its
// guide (no local name or region; the name follows the page's language, src/i18n/i18n.ts). A
// card opens the guide, never the search: the guide has the ways into the search.
import { Link } from 'react-router';
import { usePageView } from '../analytics/usePageView';
import { guideForLake } from '../guides/guides';
import { FALLBACK_LANG, lakeNameIn, pagePathIn, stringsFor, toArrow, uiLangOf, type Lang } from '../i18n/i18n';
import { PLANNER_TEXT } from '../i18n/plannerText';
import { lakePhoto, lakePhotoLarge } from '../home/data';
import { LAKES } from '../lakes';
import { useDocumentTitle } from '../useDocumentTitle';
import { useMetaDescription } from '../useMetaDescription';
import { Photo } from '../components/Photo';

const MOST_USED = ['lake-lucerne', 'lake-geneva', 'lake-zurich'];
const THEN = ['lake-constance', 'lake-maggiore', 'lake-lugano', 'lake-zug', 'lake-thun', 'lake-brienz', 'lake-neuchatel', 'lake-biel', 'lake-murten'];

function LakeCard({ lakeId, large, lang }: { lakeId: string; large: boolean; lang: Lang }) {
  const lake = LAKES.find((item) => item.id === lakeId);
  if (!lake) return null;
  const t = stringsFor(lang);
  const name = lakeNameIn(lakeId, lang);
  // A lake not yet written in this language links to its guide in the fallback language (Swiss
  // German readers: Standard German; the others: English), and says so.
  const guide = guideForLake(lakeId, lang) ?? guideForLake(lakeId, FALLBACK_LANG[lang]) ?? guideForLake(lakeId, 'en');
  const fallback = guide && guide.lang !== lang;
  const body = (
    <>
      <Photo
        src={large ? lakePhotoLarge(lakeId) : lakePhoto(lakeId)}
        sizes={large ? '(min-width: 768px) 50vw, 100vw' : '(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw'}
        alt=""
        loading={large ? 'eager' : 'lazy'}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-deep-lake/90 via-deep-lake/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5 md:p-6">
        <h2 className={`m-0 font-display font-semibold leading-tight text-chalk ${large ? 'text-[28px] md:text-[34px]' : 'text-[22px] md:text-[24px]'}`}>
          {name}
        </h2>
        {guide ? (
          <span className="font-display text-[15px] font-medium text-chalk">{fallback ? t.guideInFallback : t.readGuide}</span>
        ) : (
          <span className="font-display text-[14px] font-medium text-chalk/70">{t.guideSoon}</span>
        )}
      </div>
    </>
  );
  const box = `group relative block overflow-hidden rounded-[16px] bg-deep-lake shadow-card ${large ? 'h-[300px] md:h-[440px]' : 'h-[190px] md:h-[240px]'}`;
  return guide ? (
    <Link to={guide.path} className={`${box} no-underline`} aria-label={t.readGuideIn(name)} hrefLang={fallback ? guide.lang : undefined}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export function LakesPage({ lang = 'en' }: { lang?: Lang }) {
  const t = stringsFor(lang);
  useDocumentTitle(t.lakesTitle);
  usePageView('lakes');
  useMetaDescription(t.lakesDescription);

  return (
    <main className="pb-16">
      <div className="bg-deep-lake text-chalk">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-10 md:px-16 md:pb-14 md:pt-[72px]">
          <span className="font-body text-[12px] uppercase tracking-[0.08em] text-alpine-sky md:text-[13px]">{t.allLakes}</span>
          <h1 className="m-0 mt-3 font-display text-[34px] font-semibold leading-[40px] md:text-[56px] md:leading-[62px]">{t.lakesHeading}</h1>
          <p className="m-0 mt-4 max-w-[640px] font-body text-[15px] leading-[22px] text-chalk/80 md:text-[18px] md:leading-[28px]">
            {t.lakesIntro}
          </p>
          {/* Every lake's popular trips side by side (the planner page). */}
          <Link to={pagePathIn('planner', uiLangOf(lang))} className="mt-4 inline-block font-display text-[15px] font-medium text-chalk underline underline-offset-4 md:text-[17px]">
            {PLANNER_TEXT[uiLangOf(lang)].heading} {toArrow(lang)}
          </Link>
          <dl className="m-0 mt-8 flex gap-8 md:gap-10">
            {[
              ['12', t.statLakes],
              ['~240', t.statPiers],
              ['1', t.statSearch],
            ].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="font-body text-[12px] uppercase tracking-[0.04em] text-chalk/70 md:text-[13px]">{label}</dt>
                <dd className="m-0 font-display text-[24px] font-semibold md:text-[32px]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] px-5 md:px-16">
        <div className="mt-8 grid grid-cols-1 gap-4 md:mt-14 md:grid-cols-3 md:gap-6">
          {MOST_USED.map((id) => (
            <LakeCard key={id} lakeId={id} large lang={lang} />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:mt-6 md:grid-cols-3 md:gap-6">
          {THEN.map((id) => (
            <LakeCard key={id} lakeId={id} large={false} lang={lang} />
          ))}
        </div>
      </div>
    </main>
  );
}

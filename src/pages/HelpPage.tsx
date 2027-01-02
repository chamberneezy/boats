// /help (2026-12-16): how Lacus works, as the questions riders ask, with the answers in full on the
// page (not folded away) and marked up as a FAQ for search engines and AI answers. In English,
// German, French and Italian (/de/hilfe, /fr/aide, /it/aiuto); the words are in ./infoContent.ts.
import { lakesPathIn } from '../i18n/i18n';
import { usePageView } from '../analytics/usePageView';
import { useUi } from '../i18n/useUi';
import { DEFAULT_LAKE_ID } from '../lakes';
import { searchPath } from '../routes';
import { HELP } from './infoContent';
import { INFO_BODY, INFO_H2, INFO_H3, InfoPage, richText } from './InfoPage';

export function HelpPage() {
  const { lang } = useUi();
  usePageView('help');
  const help = HELP[lang];
  const faq = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: lang,
    mainEntity: help.sections.flatMap((section) => section.questions).map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  });
  return (
    <InfoPage eyebrow={help.eyebrow} title={help.title} intro={help.intro} pageTitle={help.pageTitle} description={help.description}>
      {help.sections.map((section) => (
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
        {richText(help.outro, { search: searchPath(DEFAULT_LAKE_ID, undefined, lang), guides: lakesPathIn(lang) })}
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faq.replace(/</g, '\\u003c') }} />
    </InfoPage>
  );
}

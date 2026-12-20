// The legal notice (/legal, /de/impressum, /fr/mentions-legales, /it/note-legali) and the privacy
// notice (/privacy, /de/datenschutz, /fr/protection-donnees, /it/protezione-dati), 2026-12-18, in the
// frame of Help and About. The words are in ./legalContent.ts.
import { pagePathIn } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { CONTACT_EMAIL, FDPIC_URL, LEGAL, PRIVACY } from './legalContent';
import { INFO_BODY, INFO_H2, InfoPage, richText } from './InfoPage';

export function LegalPage({ page }: { page: 'legal' | 'privacy' }) {
  const { lang } = useUi();
  const content = (page === 'legal' ? LEGAL : PRIVACY)[lang];
  const links = {
    about: pagePathIn('about', lang),
    help: pagePathIn('help', lang),
    legal: pagePathIn('legal', lang),
    privacy: pagePathIn('privacy', lang),
    mail: `mailto:${CONTACT_EMAIL}`,
    fdpic: FDPIC_URL,
  };
  return (
    <InfoPage eyebrow={content.eyebrow} title={content.title} intro={content.intro} pageTitle={content.pageTitle} description={content.description}>
      {content.sections.map((section) => (
        <section key={section.title}>
          <h2 className={INFO_H2}>{section.title}</h2>
          {section.paragraphs.map((text) => (
            <p key={text.slice(0, 32)} className={`${INFO_BODY} mt-4`}>
              {richText(text, links)}
            </p>
          ))}
        </section>
      ))}
      {content.updated && <p className={`${INFO_BODY} mt-10 text-stone-grey`}>{content.updated}</p>}
    </InfoPage>
  );
}

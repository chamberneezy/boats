// "Boats on Swiss lakes" (owner, 2026-10-19): what Lacus is, in words, for riders planning ahead,
// tourists before they travel, and for search engines and AI answers. It sits below the features
// and the lakes, out of the way of the page's main work, and uses the lakes list's type and rules.
// Plain facts only; the questions are marked up as a FAQ for search engines. Words in homeText.ts.
import { HOME_LAKES } from './data';
import { useHomeText } from './homeText';
import { lakeInSentence, lakeNameIn } from '../i18n/i18n';
import { track } from '../analytics/track';

// `faq_id` per question, by its place in the list (the same five questions, in the same order, in every
// language; named after the English one), so a question counts as one whatever the page's language.
const FAQ_IDS = ['home_lakes_covered', 'home_year_round', 'home_travel_passes', 'home_buy_tickets', 'home_is_free'];
const faqId = (index: number) => FAQ_IDS[index] ?? `home_q${index + 1}`;

export function HomeGuide() {
  const { lang, h, locale } = useHomeText();
  // The twelve lakes, in the page's language and its way of joining a list ("A, B and C"); French
  // and Italian write "lac"/"lago" in lower case inside the sentence.
  const lakes = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(HOME_LAKES.map((lake) => lakeInSentence(lakeNameIn(lake.id, lang), lang)));
  const questions = h.questions(lakes);
  const faqJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: lang,
    mainEntity: questions.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }).replace(/<\//g, '<\\/');

  return (
    <section className="hm-guide" aria-labelledby="hm-guide-title">
      <div className="hm-guide-head">
        <span className="hm-eyebrow">{h.guideEyebrow}</span>
        <h2 id="hm-guide-title" className="hm-guide-title">
          {h.guideTitle}
        </h2>
        <p className="hm-guide-lead">{h.guideLead}</p>
      </div>

      <div className="hm-guide-points">
        {h.points.map(({ title, text }) => (
          <div key={title} className="hm-guide-point">
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>

      <div className="hm-guide-faq">
        <h3 className="hm-guide-faq-title">{h.faqTitle}</h3>
        {questions.map(({ q, a }, index) => (
          <details
            key={q}
            className="hm-guide-q"
            onToggle={(event) => {
              if (event.currentTarget.open) {
                track('select_content', { content_type: 'faq', content_id: faqId(index), faq_id: faqId(index), result_position: index + 1, ui_location: 'home' });
              }
            }}
          >
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJson }} />
    </section>
  );
}

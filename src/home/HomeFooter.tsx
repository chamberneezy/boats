// The end of Home (and of every Home design proposal): photo credits and the footer.
import { Link } from 'react-router';
import { PrivacySettingsLink } from '../analytics/ConsentBanner';
import { ANALYTICS_ON, track } from '../analytics/track';
import { PHOTO_CREDITS } from '../data/photoCredits';
import { lakeNameIn, pagePathIn } from '../i18n/i18n';
import { LOGO_SRC } from './data';
import { useHomeText } from './homeText';

export function HomeFooter() {
  const { lang, ui, h, t } = useHomeText();
  return (
    <>
      <details className="hm-credits">
        <summary>{h.photoCredits}</summary>
        <ul>
          {PHOTO_CREDITS.map(({ lakeId, photo }) => (
            <li key={photo.sourceUrl}>
              {lakeId ? lakeNameIn(lakeId, lang) : h.cruisesLabel}
              {lang === 'fr' ? '\u00a0:' : ':'}{' '}
              <a href={photo.sourceUrl} target="_blank" rel="noreferrer">
                {photo.title}
              </a>{' '}
              {h.creditBy} {photo.author},{' '}
              <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
                {photo.license}
              </a>
              . {h.resized}
            </li>
          ))}
        </ul>
      </details>

      <footer className="hm-foot">
        <div>
          <img src={LOGO_SRC} alt="" />
          <span>{h.tagline}</span>
        </div>
        <span>
          <Link to={pagePathIn('legal', ui)} onClick={() => track('select_link', { cta_id: 'nav_legal', ui_location: 'footer' })}>
            {t.navLegal}
          </Link>{' '}
          ·{' '}
          <Link to={pagePathIn('privacy', ui)} onClick={() => track('select_link', { cta_id: 'nav_privacy', ui_location: 'footer' })}>
            {t.navPrivacy}
          </Link>
          {ANALYTICS_ON && (
            <>
              {' · '}
              <PrivacySettingsLink />
            </>
          )}{' '}
          · {h.photosFrom}
        </span>
      </footer>
    </>
  );
}

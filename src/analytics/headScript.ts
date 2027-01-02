// The consent script that goes into <head> of every page lacusapp.ch serves (vite.config.ts injects
// it, only when VITE_GTM_ID is set and only into the lacusapp.ch build; the GitHub Pages copy never
// gets it). It decides the visitor's consent state before anything else runs and loads Google Tag
// Manager only when analytics is granted:
// - a stored Accept, or a device set to Swiss time with no stored choice (`web_opt_out`: measured by
//   default, the banner offers Decline): GTM loads at once;
// - any other time zone with no stored choice (`web_opt_in`), or a stored Decline: no GTM, nothing
//   reaches a Google host; the banner's Accept calls `window.__lacusStartAnalytics()`.
// The pre-render (scripts/prerender.mjs) sets `window.__LACUS_PRERENDER__`, so saved pages carry the
// script but never ran it. Plain ES5 on purpose: it runs before the app and on every browser.

export const CONSENT_STORAGE_KEY = 'lacus.analytics';

export interface GtmEnvironment {
  /** `gtm_auth` and `gtm_preview` of a GTM environment (Development), for `npm run dev` only. */
  auth?: string;
  preview?: string;
}

export function consentHeadScript(gtmId: string, environment: GtmEnvironment = {}): string {
  if (!/^GTM-[A-Z0-9]{4,12}$/.test(gtmId)) throw new Error(`VITE_GTM_ID is not a GTM container id: ${gtmId}`);
  const query =
    environment.auth && environment.preview
      ? `&gtm_auth=${encodeURIComponent(environment.auth)}&gtm_preview=${encodeURIComponent(environment.preview)}&gtm_cookies_win=x`
      : '';
  const src = `https://www.googletagmanager.com/gtm.js?id=${gtmId}${query}`;
  return `<script>
(function () {
  if (window.__LACUS_PRERENDER__) return;
  var dataLayer = (window.dataLayer = window.dataLayer || []);
  function gtag() { dataLayer.push(arguments); }
  window.gtag = gtag;
  dataLayer.push({ 'gtm.blocklist': ['customScripts', 'nonGoogleScripts', 'nonGoogleIframes', 'nonGooglePixels'] });
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
  var choice = null, tz = '';
  try { choice = localStorage.getItem(${JSON.stringify(CONSENT_STORAGE_KEY)}); } catch (e) {}
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
  window.__lacusLanding = { location: location.href, referrer: document.referrer };
  window.__lacusRegime = tz === 'Europe/Zurich' ? 'web_opt_out' : 'web_opt_in';
  window.__lacusStarted = false;
  function start() {
    if (window.__lacusStarted) return;
    window.__lacusStarted = true;
    gtag('consent', 'update', { analytics_storage: 'granted' });
    dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var first = document.getElementsByTagName('script')[0], tag = document.createElement('script');
    tag.async = true;
    tag.src = ${JSON.stringify(src)};
    first.parentNode.insertBefore(tag, first);
  }
  window.__lacusStartAnalytics = start;
  if (choice === 'granted' || (choice === null && window.__lacusRegime === 'web_opt_out')) start();
})();
</script>`;
}

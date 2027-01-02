// `web_vital_measured` (GA4 measurement plan, QA): LCP, INP and CLS from Google's `web-vitals`
// package, one event per metric as the package reports it (normally once per page load; INP and CLS
// when the page is hidden). The package is fetched only on a build with analytics on, in a visitor's
// browser (ANALYTICS_ON); everyone else never downloads it.
import type { MetricType } from 'web-vitals';
import type { EventMap } from './events';
import { ANALYTICS_ON, track } from './track';

type Params = EventMap['web_vital_measured'];

const NAMES: Partial<Record<MetricType['name'], Params['vital_name']>> = { LCP: 'lcp', INP: 'inp', CLS: 'cls' };
const RATINGS: Record<MetricType['rating'], Params['vital_rating']> = {
  good: 'good',
  'needs-improvement': 'needs_improvement',
  poor: 'poor',
};

function send(metric: MetricType) {
  const name = NAMES[metric.name];
  if (!name) return;
  // In the metric's own unit: milliseconds for LCP and INP (whole), CLS unitless (three decimals).
  const score = name === 'cls' ? Math.round(metric.value * 1000) / 1000 : Math.round(metric.value);
  track('web_vital_measured', { vital_name: name, vital_rating: RATINGS[metric.rating], vital_score: score });
}

let started = false;
export function startWebVitals() {
  if (!ANALYTICS_ON || started) return;
  started = true;
  void import('web-vitals')
    .then(({ onLCP, onINP, onCLS }) => {
      onLCP(send);
      onINP(send);
      onCLS(send);
    })
    .catch(() => {
      // The chunk could not be loaded: no vitals for this visit.
    });
}

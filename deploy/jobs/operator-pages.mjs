// Operators' own disruption pages (owner, 2026-12-21), run by deploy/jobs/disruptions.sh every hour
// after the official feed check. Most operators post disruptions only on their own site, not in the
// official feed. For each source below, the notice text is cut out of the page (rules found and
// checked 2026-12-21: stable between fetches, no tokens or timestamps in the cut region) and
// compared with the last run (ops/operator-pages-state.json). A change is logged as a WARNING with
// `lacusAlert: "operator-page"` and the added/removed lines, which the Cloud Monitoring alert
// "Lacus: something to review" emails. Nothing reaches riders by itself.
//
// A source that fails (HTTP error, its markers gone because the site was rebuilt) is retried at
// the next run; after FAILS_BEFORE_ALERT failures in a row it is logged as an ERROR (emailed by
// "Lacus: scheduled job failed or data stale"), once, then quiet until it works again.
//
// node deploy/jobs/operator-pages.mjs [--dry-run] [source-id]
import { DRY, USER_AGENT, flushLogs, hoursSince, log, readObject, writeObject } from './lib.mjs';

// LACUS_SOURCES=blocked (GitHub, .github/workflows/watch-operator-pages.yml) reads only the pages
// that refuse Google Cloud, with a state file of its own; Cloud Run reads the rest and warns when
// GitHub's readings go stale (its schedule can run late or skip).
const BLOCKED_ONLY = process.env.LACUS_SOURCES === 'blocked';
const STATE = BLOCKED_ONLY ? 'ops/operator-pages-blocked-state.json' : 'ops/operator-pages-state.json';
const BLOCKED_STATE = 'ops/operator-pages-blocked-state.json';
const BLOCKED_STALE_HOURS = 12;
const FAILS_BEFORE_ALERT = 3;

// ---- Text helpers ------------------------------------------------------------------------------

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '', szlig: 'ß', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
  bdquo: '„', sbquo: '‚', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…', euro: '€', bull: '•', middot: '·', deg: '°',
};
// Accented letters (&eacute; &Auml; &ccedil; ...): the letter plus its combining mark.
const MARKS = { grave: '\u0300', acute: '\u0301', circ: '\u0302', tilde: '\u0303', uml: '\u0308', ring: '\u030A', cedil: '\u0327' };
const decode = (text) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([A-Za-z])(grave|acute|circ|tilde|uml|ring|cedil);/g, (_, letter, mark) => (letter + MARKS[mark]).normalize('NFC'))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? match);
// HTML to the visible text, one line per block, empty lines dropped.
export const textify = (html) =>
  decode(
    html
      .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, '')
      // Buttons ("Kombiticket ...", "Mehr erfahren") are not news (owner, 2026-12-22: SGV adding a ticket button emailed).
      .replace(/<a\b[^>]*class="[^"]*\bbtn\b[^"]*"[^>]*>[\s\S]*?<\/a>/gi, '')
      .replace(/<button\b[^>]*>[\s\S]*?<\/button>/gi, '')
      .replace(/<br\s*\/?>|<\/(p|h\d|li|tr|div|blockquote|section|article)>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
const after = (html, marker, { skipTag = false } = {}) => {
  const at = html.indexOf(marker);
  if (at === -1) throw new Error(`marker not found: ${marker}`);
  const from = at + marker.length;
  return skipTag ? html.slice(html.indexOf('>', from) + 1) : html.slice(from);
};
const before = (html, marker, { required = true } = {}) => {
  const at = html.indexOf(marker);
  if (at === -1 && required) throw new Error(`end marker not found: ${marker}`);
  return at === -1 ? html : html.slice(0, at);
};
const nonEmpty = (text, what) => {
  if (!text.trim()) throw new Error(`nothing found: ${what}`);
  return text;
};

// ---- Sources -----------------------------------------------------------------------------------

const HTML = { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' };
const SOURCES = [
  {
    id: 'sgv',
    operator: 'SGV',
    lakes: ['Lake Lucerne'],
    url: 'https://www.lakelucerne.ch/de/informationen/betriebsinformation/',
    extract: (html) => {
      const block = after(html, '<!--TYPO3SEARCH_begin-->');
      const end = block.indexOf('class="newsletterElement"');
      return textify(end === -1 ? before(block, '<!--TYPO3SEARCH_end-->') : block.slice(0, end));
    },
  },
  {
    id: 'zsg',
    // Refuses Google Cloud's servers (checked from Cloud Run 2026-12-21: ZSG a bot check, BSB HTTP 406,
    // the others no connection); not worked around. Read only where it isn't (a run on this machine).
    blocksCloud: true,
    operator: 'ZSG',
    lakes: ['Lake Zurich'],
    url: 'https://www.zsg.ch/en/traffic-conditions/',
    // From the page's own intro sentence to the next "Traffic Conditions" line (as the retired GitHub check, scripts/check-zsg-traffic.mjs, did until 2026-12-21).
    extract: (html) => {
      const lines = textify(html).split('\n');
      const start = lines.findIndex((line) => line.startsWith('Here you will find all the information'));
      if (start === -1) throw new Error('marker not found: Here you will find all the information');
      const end = lines.findIndex((line, i) => i > start && line === 'Traffic Conditions');
      return lines.slice(start, end === -1 ? undefined : end).join('\n');
    },
  },
  {
    id: 'bls',
    operator: 'BLS',
    lakes: ['Lake Thun', 'Lake Brienz'],
    url: 'https://www.bls-schiff.ch/de/schifffahrt/fahrplan/aktuelle-betriebslage',
    extract: (html) => textify(before(after(html, 'id="block-tailwinded-content"', { skipTag: true }), '</main>')),
  },
  {
    id: 'bsg',
    operator: 'BSG',
    lakes: ['Lake Biel'],
    url: 'https://www.bielersee.ch/aktuell',
    // Only the "Kursbetrieb" cards; the others are offers and events.
    extract: (html) => {
      const section = before(after(html, '<section id="news-aktuell-alle"'), '</section>');
      const cards = section.split('data-variant="default"').slice(1);
      const notices = cards
        .filter((card) => card.match(/<span[^>]*>([^<]+)<\/span>/)?.[1].trim() === 'Kursbetrieb')
        .map((card) =>
          [card.match(/\d\d\.\d\d\.\d{4}/)?.[0], card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1], card.match(/<p class="mb-0[^>]*>([\s\S]*?)<\/p>/)?.[1]]
            .filter(Boolean)
            .map(textify)
            .join(' '),
        );
      if (!cards.length) throw new Error('no news cards found');
      return notices.join('\n') || '(no Kursbetrieb notice)';
    },
  },
  {
    id: 'lnm',
    operator: 'LNM',
    lakes: ['Lake Neuchâtel', 'Lake Murten'],
    url: 'https://www.lnm.ch/',
    extract: (html) => nonEmpty(textify(before(after(html, "<div class='page-content page-content-htmltext'>"), '<div class="rightContent')), 'LNM banner'),
  },
  {
    id: 'sgz',
    operator: 'SGZ',
    lakes: ['Lake Zug'],
    // SGZ has no disruption page; its timetable page catches season and timetable changes.
    url: 'https://www.zugersee-schifffahrt.ch/kursfahrten-reiseinfos/fahrplan/',
    extract: (html) => textify(before(after(html, '<!--TYPO3SEARCH_begin-->'), '</main>')),
  },
  {
    id: 'cgn',
    operator: 'CGN',
    lakes: ['Lake Geneva'],
    // The JSON behind cgn.ch's site-wide traffic banner (its own script sends this header).
    url: 'https://www.cgn.ch/fr/movi/block/infoTraffic/',
    headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/javascript, */*; q=0.01' },
    json: true,
    extract: (data) => {
      if (typeof data === 'string') return textify(data);
      const messages = (data.messages ?? []).map((message) => `${textify(message.title ?? '')}: ${textify(message.content ?? '')}`);
      return [...messages, data.permanent_message ? textify(data.permanent_message) : ''].filter(Boolean).join('\n') || '(no message)';
    },
  },
  {
    id: 'mouettes',
    operator: 'Mouettes genevoises',
    lakes: ['Lake Geneva'],
    url: 'https://www.mouettesgenevoises.ch/',
    extract: (html) =>
      [...html.matchAll(/<div id="pum_popup_title_\d+" class="pum-title[^"]*">([\s\S]*?)<button type="button" class="pum-close/g)]
        .map((match) => textify(match[1]))
        .join('\n---\n') || '(no popup)',
  },
  {
    id: 'snl-lugano',
    operator: 'SNL (Lake Lugano)',
    lakes: ['Lake Lugano'],
    // In maintenance on 2026-12-21: the whole page is watched, so a change says the site is back.
    url: 'https://www.lakelugano.ch/',
    extract: (html) => textify(after(html, '<body', { skipTag: true })).slice(0, 3000),
  },
  {
    id: 'snl-maggiore',
    // Refuses Google Cloud's servers (checked from Cloud Run 2026-12-21: ZSG a bot check, BSB HTTP 406,
    // the others no connection); not worked around. Read only where it isn't (a run on this machine).
    blocksCloud: true,
    operator: 'SNL (Lake Maggiore)',
    lakes: ['Lake Maggiore'],
    url: 'https://www.lakelocarno.com/',
    extract: (html) => textify(before(after(html, '<div class="orari"', { skipTag: true }), '</section>')),
  },
  {
    id: 'urh',
    operator: 'URh',
    lakes: ['Lake Constance'],
    url: 'https://www.urh.ch/',
    extract: (html) => textify(before(after(html, 'content-sec-main"', { skipTag: true }), '</span></div>')),
  },
  {
    id: 'sbs',
    operator: 'SBS',
    lakes: ['Lake Constance'],
    url: 'https://www.bodensee-schiffe.ch/unternehmen/aktuell/',
    // The "Schiffsausfall" box: its heading (today "Kein Schiffsausfall") to "Fahrpläne anschauen".
    extract: (html) => {
      const at = html.indexOf('Hier informieren wir Sie über Schiffsausf');
      if (at === -1) throw new Error('marker not found: Hier informieren wir Sie über Schiffsausf');
      const start = html.lastIndexOf('<h4', at);
      const end = html.indexOf('Fahrpläne anschauen', at);
      return textify(html.slice(start === -1 ? at : start, end === -1 ? undefined : end));
    },
  },
  {
    id: 'bsb',
    // Refuses Google Cloud's servers (checked from Cloud Run 2026-12-21: ZSG a bot check, BSB HTTP 406,
    // the others no connection); not worked around. Read only where it isn't (a run on this machine).
    blocksCloud: true,
    operator: 'BSB',
    lakes: ['Lake Constance'],
    url: 'https://www.bsb.de/de/fahrplan',
    extract: (html) => textify(before(after(html, '<article>'), '<div id="block-fahrplan">')),
  },
  {
    id: 'vorarlberg-lines',
    operator: 'Vorarlberg Lines',
    lakes: ['Lake Constance'],
    url: 'https://www.vorarlberg-lines.at/de',
    extract: (html) => textify(before(after(html, '<div class="marquee-text', { skipTag: true }), '</div>')),
  },
  {
    id: 'faehre-horgen-meilen',
    operator: 'Zürichsee-Fähre Horgen-Meilen',
    lakes: ['Lake Zurich'],
    // The notification its own site loads (a single-page app).
    url: 'https://www.faehre.ch/cms/globals/notification?site=german',
    headers: { Accept: 'application/json' },
    json: true,
    extract: (data) => {
      const message = data?.data?.message;
      return message ? `${data.data.notification_level?.key ?? 'info'}: ${textify(message)}` : '(no notification)';
    },
  },
  {
    id: 'faehre-beckenried-gersau',
    operator: 'Fähre Beckenried-Gersau',
    lakes: ['Lake Lucerne'],
    url: 'https://www.autofaehre.ch/',
    extract: (html) => [...html.matchAll(/<div\s+class="alertContent">([\s\S]*?)<\/div>/g)].map((match) => textify(match[1])).join('\n') || '(no alert)',
  },
  {
    id: 'solarfaehre-reichenau',
    operator: 'Solarfähre Reichenau',
    lakes: ['Lake Constance'],
    url: 'https://am4962.wixsite.com/solarfaehre-rau',
    extract: (html) => {
      const lines = textify(html).split('\n');
      const start = lines.lastIndexOf('Abfahrtszeiten');
      if (start === -1) throw new Error('marker not found: Abfahrtszeiten');
      const end = lines.findIndex((line, i) => i > start && line.startsWith('Reichenau ab'));
      return lines.slice(start + 1, end === -1 ? undefined : end).join('\n');
    },
  },
  {
    id: 'faehre-konstanz-meersburg',
    // Refuses Google Cloud's servers (checked from Cloud Run 2026-12-21: ZSG a bot check, BSB HTTP 406,
    // the others no connection); not worked around. Read only where it isn't (a run on this machine).
    blocksCloud: true,
    operator: 'Fähre Konstanz-Meersburg',
    lakes: ['Lake Constance'],
    url: 'https://www.stadtwerke-konstanz.de/faehre/aktuelles/',
    extract: (html) =>
      nonEmpty(
        [...html.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p class='excerpt'>([\s\S]*?)<\/p>/g)].map((match) => `${textify(match[1])}: ${textify(match[2])}`).join('\n'),
        'Konstanz news cards',
      ),
  },
];

// ---- Run ---------------------------------------------------------------------------------------

async function read(source) {
  const response = await fetch(source.url, {
    headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'de-CH,de;q=0.9,en;q=0.8', ...HTML, ...source.headers },
    redirect: 'follow',
    signal: AbortSignal.timeout(30_000),
  });
  const raw = await response.text();
  // What came back instead, for the log: the page's title or first words.
  const gist = () => (raw.match(/<title[^>]*>([^<]*)/i)?.[1] ?? raw.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!response.ok) throw new Error(`HTTP ${response.status} (${gist()})`);
  try {
    return source.extract(source.json ? JSON.parse(raw) : raw).trim();
  } catch (error) {
    throw new Error(`${error.message} (page: ${gist()}, ${raw.length} bytes)`);
  }
}

function diff(previous, current) {
  const was = new Set(previous.split('\n'));
  const now = new Set(current.split('\n'));
  return { added: [...now].filter((line) => !was.has(line)), removed: [...was].filter((line) => !now.has(line)) };
}

async function main() {
  const only = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
  const state = (await readObject(STATE)) ?? {};
  const now = new Date().toISOString();
  let changes = 0;
  const onCloud = Boolean(process.env.CLOUD_RUN_JOB);
  const skipped = SOURCES.filter((source) => (BLOCKED_ONLY ? !source.blocksCloud : onCloud && source.blocksCloud)).map((source) => source.id);
  for (const source of SOURCES.filter((source) => (!only || source.id === only) && !skipped.includes(source.id))) {
    const known = state[source.id];
    let text;
    try {
      text = await read(source);
    } catch (error) {
      // fetch() hides the network reason (DNS, TLS, reset) in error.cause.
      if (error.cause) error.message += ` (${error.cause.code ?? error.cause.message ?? error.cause})`;
      const fails = (known?.fails ?? 0) + 1;
      state[source.id] = { ...known, fails, lastError: `${error.message} (${now})` };
      if (fails === FAILS_BEFORE_ALERT) {
        log('ERROR', `Lacus: can't read ${source.operator}'s disruption page (${source.url}) for ${fails} runs in a row: ${error.message}. Its layout may have changed (deploy/jobs/operator-pages.mjs).`, { lacusAlert: 'operator-page-broken', source: source.id });
      } else {
        log('INFO', `Operator page ${source.id}: read failed (${fails} in a row): ${error.message}`);
      }
      continue;
    }
    if (DRY) console.log(`--- ${source.id} (${source.url})\n${text}\n`);
    if (!known?.text) {
      log('INFO', `Operator page ${source.id}: first reading recorded, no alert`);
    } else if (known.text !== text) {
      changes++;
      const { added, removed } = diff(known.text, text);
      const cap = (lines) => lines.join(' / ').slice(0, 1200);
      log('WARNING', `Lacus: ${source.operator} changed its disruption page (${source.lakes.join(', ')}). NEW: ${cap(added) || '-'} || GONE: ${cap(removed) || '-'} || ${source.url}`, {
        lacusAlert: 'operator-page',
        source: source.id,
        added,
        removed,
      });
    }
    state[source.id] = { text, changedAt: known?.text === text ? known.changedAt : now, checkedAt: now, fails: 0, url: source.url };
  }
  if (onCloud) await checkBlockedReadings(state);
  await writeObject(STATE, state);
  const where = BLOCKED_ONLY ? ' (on GitHub: the pages that refuse Google Cloud)' : skipped.length ? `; read on GitHub instead (they refuse Google Cloud): ${skipped.join(', ')}` : '';
  log('INFO', `Operator pages: ${SOURCES.length - skipped.length} sources read, ${changes} changed${where}`);
}

// Once when GitHub's readings of the pages Google Cloud can't read are over BLOCKED_STALE_HOURS old,
// and again only after they were fresh in between.
async function checkBlockedReadings(state) {
  const blocked = (await readObject(BLOCKED_STATE)) ?? {};
  const times = SOURCES.filter((source) => source.blocksCloud).map((source) => blocked[source.id]?.checkedAt).filter(Boolean);
  const newest = times.sort().at(-1);
  const stale = !newest || hoursSince(newest) > BLOCKED_STALE_HOURS;
  if (stale && !state._blockedStale) {
    log('ERROR', `Lacus: GitHub hasn't read the operator pages Google Cloud can't read (ZSG, BSB, SNL Maggiore, Konstanz ferry) for over ${BLOCKED_STALE_HOURS} hours (last: ${newest ?? 'never'}). See .github/workflows/watch-operator-pages.yml.`, { lacusAlert: 'stale-source', source: 'github-operator-pages' });
  }
  state._blockedStale = stale;
}

main()
  .catch((error) => {
    log('ERROR', `Lacus operator page check failed: ${error.message}`, { lacusAlert: 'job-failed' });
    process.exitCode = 1;
  })
  .then(flushLogs);

// Automatic timetable changes and notices from official disruption messages (owner, 2026-12-22:
// closures and missing trips must reach riders without anyone editing a file, and without an app
// release). Pure: disruptions.mjs feeds it the current messages; the result is written to
// gs://lacus-data/ops/auto-changes.json, which deploy/publish.sh merges with the hand-made
// src/data/serviceChanges.json and src/data/notices.json (pipeline/autoChanges.ts).
//
// The feed's structured "condition" is "unknown" in every message (checked 2026-12-22), so the kind
// of message is read from the central editing system's fixed summary templates. Only two kinds are
// acted on, and only when every piece is data, not prose:
//   - "Haltestelle <pier> nicht bedient" / "<pier> stop is closed", with its lines and one of our
//     piers: the line's boats skip that pier for the message's days;
//   - "Unterbruch zwischen ..." / "Interrupted service between ..." naming its trips (origin pier,
//     date, departure): those trips are withdrawn on those days.
// Everything else (extra boats, a stop moved without saying where, hints, meals) stays an email.
// src/data/autoChanges.json can switch it all off or ignore single messages.

const CLOSED = { de: /^Haltestelle .+ nicht bedient$/, en: /^.+ stop is closed$/ };
const INTERRUPTED = { de: /^Unterbruch zwischen /, en: /^Interrupted service between /i };
// Ends this far ahead are the editing system's "until further notice" (URh: 2030-12-31).
const OPEN_ENDED_YEARS = 2;

// The page riders are sent to for the operator's own word, per feed agency.
export const AGENCY_SOURCES = {
  182: { name: 'BSG', url: 'https://www.bielersee.ch/aktuell' },
  183: { name: 'BLS', url: 'https://www.bls-schiff.ch/de/schifffahrt/fahrplan/aktuelle-betriebslage' },
  184: { name: 'CGN', url: 'https://www.cgn.ch/fr/movi/block/infoTraffic/' },
  185: { name: 'SGV', url: 'https://www.lakelucerne.ch/de/informationen/betriebsinformation/' },
  186: { name: 'SGZ', url: 'https://www.zugersee-schifffahrt.ch/kursfahrten-reiseinfos/fahrplan/' },
  188: { name: 'SNL', url: 'https://www.lakelugano.ch/' },
  189: { name: 'LNM', url: 'https://www.lnm.ch/' },
  190: { name: 'SNL', url: 'https://www.lakelocarno.com/' },
  192: { name: 'BLS', url: 'https://www.bls-schiff.ch/de/schifffahrt/fahrplan/aktuelle-betriebslage' },
  193: { name: 'URh', url: 'https://www.urh.ch/' },
  194: { name: 'ZSG', url: 'https://www.zsg.ch/en/traffic-conditions/' },
  195: { name: 'SBS', url: 'https://www.bodensee-schiffe.ch/unternehmen/aktuell/' },
  196: { name: 'Zürichsee-Fähre Horgen-Meilen', url: 'https://www.faehre.ch/' },
  199: { name: 'Mouettes genevoises', url: 'https://www.mouettesgenevoises.ch/' },
  360: { name: 'BSB', url: 'https://www.bsb.de/de/fahrplan' },
  3182: { name: 'Solarfähre Reichenau', url: 'https://am4962.wixsite.com/solarfaehre-rau' },
  3190: { name: 'Fähre Beckenried-Gersau', url: 'https://www.autofaehre.ch/' },
};

// Arabic, Japanese, Chinese and Hindi since 2026-12-24 (the apps and the site show them). The feed gives
// the operator's official sentences in de/fr/it/en only: for the other four they come from the reviewed
// src/data/officialTexts.json (officialIn); one missing there is quoted in English and reported in the
// alert email (`untranslated`) so it can be added.
const LANGS = ['de', 'fr', 'it', 'ar', 'ja', 'zh', 'hi'];
const FEED_LANGS = ['en', 'de', 'fr', 'it'];
// How a list of pier names is joined in each language's own punctuation.
const LIST_SEP = { ar: '، ', ja: '、', zh: '、' };
const joinNames = (names, lang) => names.join(LIST_SEP[lang] ?? ', ');
const MAX_TITLE = 40;
const WORDS = {
  closedTitle: {
    en: (names) => `Not served: ${names}`,
    de: (names) => `Nicht bedient: ${names}`,
    fr: (names) => `Non desservi : ${names}`,
    it: (names) => `Non servito: ${names}`,
    ar: (names) => `لا تتوقف القوارب في: ${names}`,
    ja: (names) => `寄港なし：${names}`,
    zh: (names) => `暂停停靠：${names}`,
    hi: (names) => `सेवा बंद: ${names}`,
  },
  closedTitleShort: { en: 'Some piers not served', de: 'Einzelne Stege nicht bedient', fr: 'Débarcadères non desservis', it: 'Alcuni approdi non serviti', ar: 'بعض المراسي دون توقف', ja: '一部の船着き場に寄港しません', zh: '部分码头暂停停靠', hi: 'कुछ घाटों पर सेवा बंद' },
  closedList: {
    en: (names, many) => (many ? `These piers are not served: ${names}.` : `${names} is not served.`),
    de: (names, many) => (many ? `Diese Stege werden nicht bedient: ${names}.` : `${names} wird nicht bedient.`),
    fr: (names, many) => (many ? `Ces débarcadères ne sont pas desservis : ${names}.` : `${names} n’est pas desservi.`),
    it: (names, many) => (many ? `Questi approdi non sono serviti: ${names}.` : `${names} non è servito.`),
    ar: (names, many) => (many ? `لا تتوقف القوارب في هذه المراسي: ${names}.` : `لا تتوقف القوارب في المرسى ${names}.`),
    ja: (names, many) => (many ? `次の船着き場には寄港しません：${names}。` : `${names}には寄港しません。`),
    zh: (names, many) => (many ? `以下码头暂停停靠：${names}。` : `${names} 暂停停靠。`),
    hi: (names, many) => (many ? `इन घाटों पर नावें नहीं रुकतीं: ${names}।` : `${names} पर नावें नहीं रुकतीं।`),
  },
  closedLine: {
    en: (many) => `Lacus shows the boats without ${many ? 'these stops' : 'this stop'}.`,
    de: (many) => `Lacus zeigt die Schiffe ohne ${many ? 'diese Halte' : 'diesen Halt'}.`,
    fr: (many) => `Lacus affiche les bateaux sans ${many ? 'ces arrêts' : 'cet arrêt'}.`,
    it: (many) => `Lacus mostra i battelli senza ${many ? 'queste fermate' : 'questa fermata'}.`,
    ar: (many) => `يعرض Lacus القوارب دون ${many ? 'هذه المراسي' : 'هذا المرسى'}.`,
    ja: (many) => `Lacusは${many ? 'これらの船着き場' : 'この船着き場'}に寄港しない船を表示しています。`,
    zh: (many) => `Lacus 显示的船班不停靠${many ? '这些码头' : '该码头'}。`,
    hi: (many) => `Lacus ${many ? 'इन ठहरावों' : 'इस ठहराव'} के बिना नावें दिखाता है।`,
  },
  // Our own words for the feed's "Interrupted service between A and B" summary.
  interrupted: {
    ar: (a, b) => `توقفت الخدمة بين ${a} و${b}`,
    ja: (a, b) => `${a}と${b}の間で運航を中止しています`,
    zh: (a, b) => `${a}与${b}之间停航`,
    hi: (a, b) => `${a} और ${b} के बीच सेवा बंद है`,
  },
  tripsTitle: { en: 'Some trips do not run', de: 'Einzelne Fahrten fallen aus', fr: 'Certains trajets supprimés', it: 'Alcune corse soppresse', ar: 'بعض الرحلات لا تعمل', ja: '一部の便は運休します', zh: '部分班次停航', hi: 'कुछ यात्राएँ नहीं चलेंगी' },
  tripsLine: {
    en: 'Lacus no longer shows these trips.',
    de: 'Lacus zeigt diese Fahrten nicht mehr an.',
    fr: 'Lacus n’affiche plus ces trajets.',
    it: 'Lacus non mostra più queste corse.',
    ar: 'لم يعد Lacus يعرض هذه الرحلات.',
    ja: 'Lacusではこれらの便を表示していません。',
    zh: 'Lacus 不再显示这些班次。',
    hi: 'Lacus अब ये यात्राएँ नहीं दिखाता।',
  },
};

const zurichDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date(iso));
const zurichTime = (iso) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const lineId = (ref) => ref.split(':').at(-1);
const agencyOf = (ref) => ref.split(':')[1];
const textIn = (texts, lang) => texts?.[lang] ?? texts?.en ?? texts?.de ?? Object.values(texts ?? {})[0] ?? null;
// A short, stable id from the message id: notice ids are lower-case letters, digits and dashes.
const shortId = (text) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h.toString(36);
};
const officialKey = (text) => text.trim().replace(/[.。]$/, '');

/** An official sentence in `lang`: the feed's own, else the reviewed table, else the English (noted). */
function officialIn(texts, lang, table, untranslated) {
  if (texts?.[lang] || FEED_LANGS.includes(lang)) return textIn(texts, lang);
  const en = texts?.en;
  if (!en) return textIn(texts, lang);
  const interrupted = /^Interrupted service between (.+?) and (.+?)(?:\s*\[[^\]]*\])?\.?$/i.exec(en.trim());
  if (interrupted && WORDS.interrupted[lang]) return WORDS.interrupted[lang](interrupted[1], interrupted[2]);
  const known = table[officialKey(en)]?.[lang];
  if (known) return known;
  untranslated.add(officialKey(en));
  return en;
}

const matches = (templates, summary) => Object.entries(templates).some(([lang, re]) => summary?.[lang] && re.test(summary[lang]));

/**
 * @param messages  current messages as disruptions.mjs describes them, plus `journeys`
 * @param piers     Map pier id -> { name, lakes }
 * @param agencyLakes  agency id -> lake ids
 * @param settings  src/data/autoChanges.json ({ enabled, ignore })
 * @param now       Date
 * @param officialTexts  src/data/officialTexts.json (the operators' sentences in ar/ja/zh/hi)
 */
export function autoChanges(messages, { piers, agencyLakes, settings, now, officialTexts }) {
  const out = { changes: [], notices: [], applied: [], untranslated: [] };
  const table = officialTexts?.texts ?? {};
  const untranslated = new Set();
  const closures = []; // grouped into one notice per lake, operator and reason after the loop
  if (!settings?.enabled) return out;
  const today = zurichDate(now.toISOString());
  const openEnded = new Date(now);
  openEnded.setUTCFullYear(openEnded.getUTCFullYear() + OPEN_ENDED_YEARS);

  for (const message of messages) {
    if ((settings.ignore ?? []).includes(message.id)) continue;
    const ourLines = message.lines.filter((ref) => agencyOf(ref) in agencyLakes);
    const source = AGENCY_SOURCES[agencyOf(ourLines[0] ?? '')];
    if (!source) continue;
    const from = message.from ? zurichDate(message.from) : today;
    const until = !message.until || Date.parse(message.until) > openEnded.getTime() ? null : zurichDate(message.until);
    if (until !== null && until < today) continue;
    const official = (lang) =>
      [officialIn(message.summary, lang, table, untranslated), officialIn(message.consequence, lang, table, untranslated)].filter(Boolean).map(sentence);

    if (matches(CLOSED, message.summary)) {
      const closed = message.piers.filter((pier) => piers.has(pier.id));
      if (!closed.length || !ourLines.length) continue;
      const lakesOf = (ref) => agencyLakes[agencyOf(ref)].filter((lake) => closed.some((pier) => piers.get(pier.id).lakes.includes(lake)));
      const lakes = new Set();
      for (const ref of ourLines) {
        for (const lake of lakesOf(ref)) {
          lakes.add(lake);
          out.changes.push({
            lake,
            line: lineId(ref),
            from,
            until,
            skipStops: closed.filter((pier) => piers.get(pier.id).lakes.includes(lake)).map((pier) => pier.id),
            note: `Automatic, from the official message ${message.id}: ${message.summary.en ?? message.summary.de}`,
            auto: message.id,
          });
        }
      }
      const names = closed.map((pier) => piers.get(pier.id).name).join(', ');
      for (const lake of lakes) {
        closures.push({ message, lake, agency: agencyOf(ourLines[0]), source, from, until, names: closed.filter((pier) => piers.get(pier.id).lakes.includes(lake)).map((pier) => piers.get(pier.id).name) });
      }
      out.applied.push(`${[...lakes].join(', ')}: ${names} not served (${from} to ${until ?? 'further notice'}) [${message.id}]`);
      continue;
    }

    if (matches(INTERRUPTED, message.summary) && message.journeys?.length) {
      // One change per lake, line and day, naming its trips by first pier and departure.
      const groups = new Map();
      for (const journey of message.journeys) {
        const ref = journey.line ?? (ourLines.length === 1 ? ourLines[0] : null);
        if (!ref || !(agencyOf(ref) in agencyLakes) || !journey.departure || !piers.has(journey.origin)) continue;
        const date = zurichDate(journey.departure);
        for (const lake of agencyLakes[agencyOf(ref)].filter((lake) => piers.get(journey.origin).lakes.includes(lake))) {
          const key = `${lake}|${lineId(ref)}|${date}`;
          const group = groups.get(key) ?? { lake, line: lineId(ref), date, departures: [] };
          group.departures.push({ pier: journey.origin, time: zurichTime(journey.departure) });
          groups.set(key, group);
        }
      }
      if (!groups.size) continue;
      const days = [...groups.values()].map((group) => group.date).sort();
      if (days.at(-1) < today) continue;
      for (const group of groups.values()) {
        out.changes.push({
          lake: group.lake,
          line: group.line,
          from: group.date,
          until: group.date,
          departures: group.departures,
          note: `Automatic, from the official message ${message.id}: ${message.summary.en ?? message.summary.de}`,
          auto: message.id,
        });
      }
      for (const lake of new Set([...groups.values()].map((group) => group.lake))) {
        out.notices.push(notice(message.id, lake, days[0], days.at(-1), today, source, (lang) => ({
          title: WORDS.tripsTitle[lang],
          details: [...official(lang), WORDS.tripsLine[lang]],
        })));
      }
      out.applied.push(
        `${[...new Set([...groups.values()].map((g) => g.lake))].join(', ')}: ${[...groups.values()].flatMap((g) => g.departures.map((d) => `${g.date} ${d.time} from ${piers.get(d.pier).name}`)).join(', ')} withdrawn [${message.id}]`,
      );
    }
  }
  // One notice per lake, operator and reason: several closed piers read as one situation.
  const groups = new Map();
  for (const closure of closures) {
    const key = `${closure.lake}|${closure.agency}|${textIn(closure.message.consequence, 'en') ?? ''}`;
    groups.set(key, [...(groups.get(key) ?? []), closure]);
  }
  for (const group of groups.values()) {
    const names = [...new Set(group.flatMap((closure) => closure.names))];
    const from = group.map((closure) => closure.from).sort()[0];
    const until = group.some((closure) => closure.until === null) ? null : group.map((closure) => closure.until).sort().at(-1);
    const ids = group.map((closure) => closure.message.id).sort();
    const words = (lang) => {
      const long = WORDS.closedTitle[lang](joinNames(names, lang));
      const consequence = officialIn(group[0].message.consequence, lang, table, untranslated);
      return {
        title: long.length <= MAX_TITLE ? long : WORDS.closedTitleShort[lang],
        details: [
          WORDS.closedList[lang](joinNames(names, lang), names.length > 1),
          ...(consequence ? [sentence(consequence)] : []),
          WORDS.closedLine[lang](names.length > 1),
        ],
      };
    };
    out.notices.push(notice(ids.join('+'), group[0].lake, from, until, today, group[0].source, words));
  }
  out.untranslated = [...untranslated].sort();
  return out;
}

// The official texts often end without a full stop.
// Each script's own full stop, by the sentence's script (an English fallback keeps its ".").
const STOP = [
  [/[\u3040-\u30ff\u4e00-\u9fff]/, '。'],
  [/[\u0900-\u097f]/, '।'],
];
const sentence = (text) => {
  const t = text.trim();
  if (/[.!?…。！？।]$/.test(t)) return t;
  return t + (STOP.find(([script]) => script.test(t))?.[1] ?? '.');
};

function notice(messageIds, lake, from, until, today, source, words) {
  const en = words('en');
  return {
    id: `auto-${shortId(messageIds)}-${lake}`,
    lakeId: lake,
    from,
    until,
    title: en.title,
    details: en.details,
    source: { name: source.name, url: source.url },
    updated: today,
    i18n: Object.fromEntries(LANGS.map((lang) => [lang, words(lang)])),
  };
}

import { minutesIn, type UiLang } from '../i18n/i18n.ts';
import { zurichNow, zurichParts } from '../timetable/zurich.ts';

export function formatTime(timestamp: number | null): string {
  if (timestamp === null) return '--:--';
  return new Date(timestamp * 1000).toLocaleTimeString('de-CH', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Zurich',
  });
}

export function formatDuration(duration: string, lang: UiLang = 'en'): string {
  const match = duration.match(/(?:(\d+)d)?(\d{2}):(\d{2}):(\d{2})/);
  if (!match) return duration;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2]) + days * 24;
  const minutes = Number(match[3]);

  return minutesIn(hours * 60 + minutes, lang);
}

// FAE = car ferry (Zurich's Horgen-Meilen, Lucerne's Beckenried-Gersau, Constance's
// Friedrichshafen-Romanshorn) - foot passengers ride these too, not just vehicles.
export const BOAT_CATEGORIES = new Set(['BAT', 'BAV', 'FAE']);

// Today, now, and the parts of a timestamp are all in Swiss time (see timetable/zurich.ts).
export const todayDateString = (): string => zurichNow().date;

export const nowTimeString = (): string => zurichNow().time;

export function timestampToDateTimeParts(timestampSeconds: number): { date: string; time: string } {
  const { date, time } = zurichParts(timestampSeconds);
  return { date, time };
}

export function isSameDay(timestampA: number, timestampB: number): boolean {
  return zurichParts(timestampA).date === zurichParts(timestampB).date;
}

// Dates are written the page's language's way: `locale` is LOCALES[lang] (i18n/i18n.ts).
export function formatDayLabel(timestampSeconds: number, locale = 'en-GB'): string {
  return new Date(timestampSeconds * 1000).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Zurich',
  });
}

// A day heading for departures: "Today", "Tomorrow" (in the page's language, from the browser's own
// words), else "Wednesday 30 December". `date` and `today` are `YYYY-MM-DD` in Swiss time.
export function relativeDayLabel(date: string, today: string, locale = 'en-GB'): string {
  const days = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
  if (days === 0 || days === 1) {
    const word = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day');
    return word.charAt(0).toLocaleUpperCase(locale) + word.slice(1);
  }
  return formatDayLabel(Date.parse(`${date}T12:00:00Z`) / 1000, locale);
}

// "Tue 15 Sept" (de "Di. 15. Sept.") for a `YYYY-MM-DD` date string.
export function formatShortDate(date: string, locale = 'en-GB'): string {
  return new Date(`${date}T00:00:00`)
    .toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })
    .replace(',', '');
}

// "Tue 15 Sept, 09:00" for a `YYYY-MM-DD` date and `HH:MM` time.
export function formatDateTimeLabel(date: string, time: string, locale = 'en-GB'): string {
  return `${formatShortDate(date, locale)}, ${time}`;
}

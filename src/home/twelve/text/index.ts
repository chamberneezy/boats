import type { Lang } from '../../../i18n/i18n';
import { AR } from './ar';
import { DE } from './de';
import { EN, type TwelveText } from './en';
import { FR } from './fr';
import { GSW } from './gsw';
import { HI } from './hi';
import { IT } from './it';
import { JA } from './ja';
import { ZH } from './zh';

export type { LakeId, TwelveText } from './en';

export const TWELVE_TEXT: Record<Lang, TwelveText> = { en: EN, de: DE, fr: FR, it: IT, gsw: GSW, ar: AR, ja: JA, zh: ZH, hi: HI };

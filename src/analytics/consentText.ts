// The words of the analytics banner and its "Privacy settings" link, in the site's eight languages
// (Swiss German pages use German, like the rest of the site's own words). Kept beside the analytics
// code, like the planner's and the place pages' words, because it only shows once analytics is
// switched on (VITE_GTM_ID). Drafts for the owner's review. Wording as the site's glossary: German
// Sie and ss, French vous with a no-break space before ? : ; !, Italian tu; trip, pier.
import type { UiLang } from '../i18n/i18n';

const NB = '\u00a0';

export interface ConsentText {
  title: string;
  /** Swiss time zone: measured by default, Decline offered (opt-out). */
  optOut: string;
  /** Everyone else: nothing is sent before Accept (opt-in). */
  optIn: string;
  accept: string;
  decline: string;
  notice: string;
  settings: string;
}

export const CONSENT_TEXT: Record<UiLang, ConsentText> = {
  en: {
    title: 'Visitor statistics',
    optOut:
      'Visits to this site are counted with Google Analytics to improve it: pages opened and trips searched, by pier, without a name, an account or an exact location. You can decline at any time.',
    optIn:
      'May your visit be counted with Google Analytics? Pages opened and trips searched, by pier, without a name, an account or an exact location, to improve this site. Nothing is sent unless you accept.',
    accept: 'Accept',
    decline: 'Decline',
    notice: 'Privacy notice',
    settings: 'Privacy settings',
  },
  de: {
    title: 'Besucherstatistik',
    optOut:
      'Besuche dieser Website werden mit Google Analytics gezählt, um sie zu verbessern: geöffnete Seiten und gesuchte Fahrten, nach Steg, ohne Namen, Konto oder genauen Standort. Sie können jederzeit ablehnen.',
    optIn:
      'Darf Ihr Besuch mit Google Analytics gezählt werden? Geöffnete Seiten und gesuchte Fahrten, nach Steg, ohne Namen, Konto oder genauen Standort, um diese Website zu verbessern. Ohne Ihre Zustimmung wird nichts gesendet.',
    accept: 'Akzeptieren',
    decline: 'Ablehnen',
    notice: 'Datenschutzerklärung',
    settings: 'Datenschutz-Einstellungen',
  },
  fr: {
    title: 'Statistiques de visite',
    optOut: `Les visites de ce site sont comptées avec Google Analytics pour l’améliorer${NB}: pages ouvertes et trajets recherchés, par débarcadère, sans nom, compte ni position précise. Vous pouvez refuser à tout moment.`,
    optIn: `Votre visite peut-elle être comptée avec Google Analytics${NB}? Pages ouvertes et trajets recherchés, par débarcadère, sans nom, compte ni position précise, pour améliorer ce site. Rien n’est envoyé sans votre accord.`,
    accept: 'Accepter',
    decline: 'Refuser',
    notice: 'Protection des données',
    settings: 'Paramètres de confidentialité',
  },
  it: {
    title: 'Statistiche delle visite',
    optOut:
      'Le visite a questo sito sono contate con Google Analytics per migliorarlo: pagine aperte e corse cercate, per approdo, senza nome, account o posizione precisa. Puoi rifiutare in qualsiasi momento.',
    optIn:
      'La tua visita può essere contata con Google Analytics? Pagine aperte e corse cercate, per approdo, senza nome, account o posizione precisa, per migliorare questo sito. Senza il tuo consenso non viene inviato nulla.',
    accept: 'Accetta',
    decline: 'Rifiuta',
    notice: 'Protezione dei dati',
    settings: 'Impostazioni privacy',
  },
  ar: {
    title: 'إحصاءات الزيارات',
    optOut:
      'تُحتسب زيارات هذا الموقع باستخدام Google Analytics لتحسينه: الصفحات المفتوحة والرحلات التي يُبحث عنها، حسب المرسى، دون اسم أو حساب أو موقع دقيق. يمكنك الرفض في أي وقت.',
    optIn:
      'هل تسمح باحتساب زيارتك باستخدام Google Analytics؟ الصفحات المفتوحة والرحلات التي يُبحث عنها، حسب المرسى، دون اسم أو حساب أو موقع دقيق، لتحسين هذا الموقع. لا يُرسَل أي شيء ما لم توافق.',
    accept: 'موافقة',
    decline: 'رفض',
    notice: 'الخصوصية',
    settings: 'إعدادات الخصوصية',
  },
  ja: {
    title: 'アクセス統計',
    optOut:
      'このサイトの改善のため、訪問は Google Analytics で集計されます。対象は開いたページと検索した便（船着き場単位）で、名前、アカウント、正確な位置情報は含みません。いつでも拒否できます。',
    optIn:
      'あなたの訪問を Google Analytics で集計してもよろしいですか？ 対象は開いたページと検索した便（船着き場単位）で、名前、アカウント、正確な位置情報は含まず、このサイトの改善に使われます。同意しない限り何も送信されません。',
    accept: '同意する',
    decline: '拒否する',
    notice: 'プライバシーポリシー',
    settings: 'プライバシー設定',
  },
  zh: {
    title: '访问统计',
    optOut: '为改进本网站，访问会通过 Google Analytics 统计：打开的页面和搜索的班次（按码头），不含姓名、账户或精确位置。您可以随时拒绝。',
    optIn: '是否允许通过 Google Analytics 统计您的访问？统计打开的页面和搜索的班次（按码头），不含姓名、账户或精确位置，用于改进本网站。未经您同意，不会发送任何数据。',
    accept: '接受',
    decline: '拒绝',
    notice: '隐私声明',
    settings: '隐私设置',
  },
  hi: {
    title: 'विज़िट आँकड़े',
    optOut:
      'इस साइट को बेहतर बनाने के लिए विज़िट Google Analytics से गिनी जाती हैं: खोले गए पेज और खोजी गई यात्राएँ, घाट के अनुसार, बिना नाम, खाते या सटीक स्थान के। आप कभी भी मना कर सकते हैं।',
    optIn:
      'क्या आपकी विज़िट Google Analytics से गिनी जा सकती है? खोले गए पेज और खोजी गई यात्राएँ, घाट के अनुसार, बिना नाम, खाते या सटीक स्थान के, इस साइट को बेहतर बनाने के लिए। आपकी सहमति के बिना कुछ भी नहीं भेजा जाता।',
    accept: 'स्वीकार करें',
    decline: 'मना करें',
    notice: 'गोपनीयता',
    settings: 'गोपनीयता सेटिंग्स',
  },
};

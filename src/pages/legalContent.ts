// The words of the legal notice and the privacy notice (2026-12-18), in English, German, French and
// Italian. The owner's choice: no personal name or address, only the contact address below. Plain
// facts about what the site does: keep them in step with the site. Every outside service the
// browser contacts is named in the privacy notice (fonts, the 3D maps' library, the pier maps'
// tiles, the timetable fallback); a new one needs its paragraph here in every language, and a new
// date in `updated`. In a text, {key|words} is a link the page fills in (about, help, legal,
// privacy, mail, fdpic).
import type { UiLang } from '../i18n/i18n';
// Arabic, Japanese, Chinese and Hindi (2026-12-24): in their own files.
import * as AR from '../i18n/lang/ar.pages.ts';
import * as HI from '../i18n/lang/hi.pages.ts';
import * as JA from '../i18n/lang/ja.pages.ts';
import * as ZH from '../i18n/lang/zh.pages.ts';

export const CONTACT_EMAIL = 'info@lacusapp.ch';

export interface LegalSection {
  title: string;
  paragraphs: string[];
}

export interface LegalContent {
  eyebrow: string;
  title: string;
  intro: string;
  pageTitle: string;
  description: string;
  sections: LegalSection[];
  /** "Last updated: 18 December 2026", for the privacy notice. */
  updated?: string;
}

/**
 * The privacy notice's words once visitor statistics are switched on (2026-12-30, GA4 through Google
 * Tag Manager; `VITE_GTM_ID`, see src/analytics/). The notice shows them exactly when the build sends
 * statistics (`ANALYTICS_BUILD` in src/analytics/track.ts), so it never says "no analytics" while a
 * tag runs, nor describes one that is not there. Facts as configured: GA4 property "Lacus", web
 * stream G-5R0HC1C6VL, Google signals and ad personalisation off, data sharing only "Technical
 * support", event data kept 14 months, cookies at most 13 months. Change them here, in every
 * language, when a setting changes.
 */
export interface PrivacyAnalytics {
  intro: string;
  description: string;
  /** Replaces the paragraphs of "What we do not do" (sections[1]). */
  notDo: string[];
  /** Inserted after "Other services the site loads" (sections[3]). */
  section: LegalSection;
  /** Replaces the paragraphs of "Your rights" (sections[7]). */
  rights: string[];
  updated: string;
}

/** The privacy notice with the visitor statistics overlay applied. */
export function withAnalytics(content: LegalContent, overlay: PrivacyAnalytics): LegalContent {
  const sections = content.sections.map((section, index) =>
    index === 1 ? { ...section, paragraphs: overlay.notDo } : index === 7 ? { ...section, paragraphs: overlay.rights } : section,
  );
  sections.splice(4, 0, overlay.section);
  return { ...content, intro: overlay.intro, description: overlay.description, sections, updated: overlay.updated };
}

// ---- Legal notice ------------------------------------------------------------------------------

const LEGAL_EN: LegalContent = {
  eyebrow: 'Legal',
  title: 'Legal notice',
  intro: 'Who runs lacusapp.ch, how to reach us, and what the timetables on it can and cannot promise.',
  pageTitle: 'Legal notice — Lacus',
  description: 'Who runs lacusapp.ch and how to reach Lacus, disclaimer for the boat timetables, links and copyright.',
  sections: [
    {
      title: 'Who runs this site',
      paragraphs: ['lacusapp.ch is run by Lacus, an independent project that makes boat timetables for the Swiss lakes.', 'Email: {mail|info@lacusapp.ch}'],
    },
    {
      title: 'Not a boat company',
      paragraphs: [
        'This site is not a boat operator and is not run by or affiliated with any operator, SBB or the Swiss public transport industry. Nothing is sold here: a “Buy ticket” link opens the operator’s own shop.',
      ],
    },
    {
      title: 'Timetables without guarantee',
      paragraphs: [
        'The timetables come from the official Swiss timetable data and the operators’ own pages ({about|where the data comes from}). We take care that they are shown correctly, but boats can change at short notice, for low water, bad weather or events, and the operator’s own page is the one to trust. We give no guarantee that times, trips, prices or other information are correct, complete or up to date, and, as far as the law allows, accept no liability for loss or damage from using this site.',
      ],
    },
    {
      title: 'Links to other sites',
      paragraphs: ['Links to operators and other sites are there to help you. Their content is the responsibility of whoever runs them; we have no influence on it.'],
    },
    {
      title: 'Copyright',
      paragraphs: [
        'The texts, design and software of this site belong to Lacus. Timetable data: opentransportdata.swiss, under its terms of use. Maps: © OpenStreetMap contributors and Mapzen Terrain Tiles. Photos: their authors, under the licences listed on {about|About Lacus}.',
      ],
    },
  ],
};

const LEGAL_DE: LegalContent = {
  eyebrow: 'Rechtliches',
  title: 'Impressum',
  intro: 'Wer lacusapp.ch betreibt, wie Sie uns erreichen und was die Fahrpläne darauf versprechen können und was nicht.',
  pageTitle: 'Impressum — Lacus',
  description: 'Wer lacusapp.ch betreibt und wie Sie Lacus erreichen, Haftungsausschluss für die Schiffsfahrpläne, Links und Urheberrecht.',
  sections: [
    {
      title: 'Wer diese Website betreibt',
      paragraphs: ['lacusapp.ch wird von Lacus betrieben, einem unabhängigen Projekt, das Schiffsfahrpläne für die Schweizer Seen erstellt.', 'E-Mail: {mail|info@lacusapp.ch}'],
    },
    {
      title: 'Keine Schifffahrtsgesellschaft',
      paragraphs: [
        'Diese Website betreibt keine Schiffe und wird weder von einer Schifffahrtsgesellschaft, der SBB noch der Schweizer ÖV-Branche betrieben, noch ist sie mit ihnen verbunden. Hier wird nichts verkauft: Ein Link «Billett kaufen» öffnet den Shop der Schifffahrtsgesellschaft.',
      ],
    },
    {
      title: 'Fahrpläne ohne Gewähr',
      paragraphs: [
        'Die Fahrpläne stammen aus den offiziellen Schweizer Fahrplandaten und von den Seiten der Schifffahrtsgesellschaften ({about|woher die Daten stammen}). Wir achten darauf, dass sie richtig angezeigt werden, doch Fahrten können kurzfristig ändern, etwa bei Niedrigwasser, schlechtem Wetter oder Veranstaltungen; massgebend ist die Seite der Schifffahrtsgesellschaft. Wir übernehmen keine Gewähr dafür, dass Zeiten, Fahrten, Preise oder andere Angaben richtig, vollständig oder aktuell sind, und haften, soweit gesetzlich zulässig, nicht für Schäden aus der Nutzung dieser Website.',
      ],
    },
    {
      title: 'Links auf andere Websites',
      paragraphs: ['Links auf Schifffahrtsgesellschaften und andere Websites sollen Ihnen helfen. Für deren Inhalt sind ihre Betreiber verantwortlich; wir haben darauf keinen Einfluss.'],
    },
    {
      title: 'Urheberrecht',
      paragraphs: [
        'Texte, Gestaltung und Software dieser Website gehören Lacus. Fahrplandaten: opentransportdata.swiss, gemäss deren Nutzungsbedingungen. Karten: © OpenStreetMap-Mitwirkende und Mapzen Terrain Tiles. Fotos: ihre Urheberinnen und Urheber, gemäss den unter {about|Über Lacus} genannten Lizenzen.',
      ],
    },
  ],
};

const LEGAL_FR: LegalContent = {
  eyebrow: 'Informations légales',
  title: 'Mentions légales',
  intro: 'Qui exploite lacusapp.ch, comment nous joindre, et ce que les horaires du site peuvent promettre ou non.',
  pageTitle: 'Mentions légales — Lacus',
  description: 'Qui exploite lacusapp.ch et comment joindre Lacus, exclusion de responsabilité pour les horaires des bateaux, liens et droits d’auteur.',
  sections: [
    {
      title: 'Qui exploite ce site',
      paragraphs: ['lacusapp.ch est exploité par Lacus, un projet indépendant qui publie les horaires des bateaux des lacs suisses.', 'E-mail\u00a0: {mail|info@lacusapp.ch}'],
    },
    {
      title: 'Pas une compagnie de navigation',
      paragraphs: [
        'Ce site n’exploite aucun bateau et n’est ni géré par une compagnie de navigation, les CFF ou la branche suisse des transports publics, ni lié à eux. Rien n’y est vendu\u00a0: un lien «\u00a0Acheter un billet\u00a0» ouvre la boutique de la compagnie.',
      ],
    },
    {
      title: 'Horaires sans garantie',
      paragraphs: [
        'Les horaires proviennent des données horaires officielles suisses et des pages des compagnies ({about|d’où viennent les données}). Nous veillons à les afficher correctement, mais les horaires peuvent changer à bref délai, en cas de basses eaux, de mauvais temps ou d’événements, et la page de la compagnie fait foi. Nous ne garantissons pas que les horaires, trajets, prix ou autres informations soient exacts, complets ou à jour et, dans la mesure permise par la loi, déclinons toute responsabilité pour les dommages résultant de l’utilisation de ce site.',
      ],
    },
    {
      title: 'Liens vers d’autres sites',
      paragraphs: ['Les liens vers les compagnies et d’autres sites sont là pour vous aider. Leur contenu relève de la responsabilité de leurs exploitants\u00a0; nous n’avons aucune influence sur celui-ci.'],
    },
    {
      title: 'Droits d’auteur',
      paragraphs: [
        'Les textes, le design et le logiciel de ce site appartiennent à Lacus. Données horaires\u00a0: opentransportdata.swiss, selon ses conditions d’utilisation. Cartes\u00a0: © les contributeurs d’OpenStreetMap et Mapzen Terrain Tiles. Photos\u00a0: leurs auteurs, sous les licences indiquées sur {about|À propos de Lacus}.',
      ],
    },
  ],
};

const LEGAL_IT: LegalContent = {
  eyebrow: 'Informazioni legali',
  title: 'Note legali',
  intro: 'Chi gestisce lacusapp.ch, come contattarci e che cosa gli orari del sito possono promettere e che cosa no.',
  pageTitle: 'Note legali — Lacus',
  description: 'Chi gestisce lacusapp.ch e come contattare Lacus, esclusione di responsabilità per gli orari dei battelli, link e diritti d’autore.',
  sections: [
    {
      title: 'Chi gestisce questo sito',
      paragraphs: ['lacusapp.ch è gestito da Lacus, un progetto indipendente che realizza orari dei battelli per i laghi svizzeri.', 'E-mail: {mail|info@lacusapp.ch}'],
    },
    {
      title: 'Non una compagnia di navigazione',
      paragraphs: [
        'Questo sito non gestisce battelli e non è gestito da una compagnia di navigazione, dalle FFS o dal settore svizzero dei trasporti pubblici, né è legato a loro. Qui non si vende nulla: un link «Acquista il biglietto» apre il negozio della compagnia.',
      ],
    },
    {
      title: 'Orari senza garanzia',
      paragraphs: [
        'Gli orari provengono dai dati orari ufficiali svizzeri e dalle pagine delle compagnie ({about|da dove vengono i dati}). Facciamo attenzione a mostrarli correttamente, ma le corse possono cambiare con poco preavviso, in caso di acque basse, maltempo o eventi, e fa fede la pagina della compagnia. Non garantiamo che orari, corse, prezzi o altre informazioni siano corretti, completi o aggiornati e, nei limiti consentiti dalla legge, non rispondiamo di danni derivanti dall’uso di questo sito.',
      ],
    },
    {
      title: 'Link ad altri siti',
      paragraphs: ['I link alle compagnie e ad altri siti sono lì per aiutarti. Del loro contenuto rispondono i loro gestori; noi non abbiamo alcuna influenza su di esso.'],
    },
    {
      title: 'Diritti d’autore',
      paragraphs: [
        'I testi, il design e il software di questo sito appartengono a Lacus. Dati orari: opentransportdata.swiss, secondo le sue condizioni d’uso. Carte: © contributori di OpenStreetMap e Mapzen Terrain Tiles. Foto: i loro autori, con le licenze indicate in {about|Chi siamo}.',
      ],
    },
  ],
};

// ---- Privacy -----------------------------------------------------------------------------------

const PRIVACY_EN: LegalContent = {
  eyebrow: 'Privacy',
  title: 'Privacy',
  intro: 'What happens to your data when you use lacusapp.ch. In short: no account, no cookies, no analytics, no advertising.',
  pageTitle: 'Privacy — Lacus',
  description: 'How lacusapp.ch handles your data: no account, no cookies, no analytics or advertising; which services your browser contacts and what stays on your device.',
  updated: 'Last updated: 24 December 2026',
  sections: [
    {
      title: 'Who is responsible',
      paragraphs: ['Lacus, which runs lacusapp.ch ({legal|legal notice}). For any question about your data: {mail|info@lacusapp.ch}.'],
    },
    {
      title: 'What we do not do',
      paragraphs: [
        'lacusapp.ch has no accounts, sets no cookies, uses no analytics or tracking tools and shows no advertising. We do not ask for your name, email address or location, and we build no profiles.',
      ],
    },
    {
      title: 'Hosting',
      paragraphs: [
        'The site is hosted on Firebase Hosting, a service of Google (Google Ireland Limited and Google LLC, USA). To deliver a page, Google’s servers have to process your IP address, the address of the page, the time and your browser’s details, and keep them in server logs for a limited time, for operation and security. The timetables the site reads come from Google Cloud Storage, which processes the same details.',
      ],
    },
    {
      title: 'Other services the site loads',
      paragraphs: [
        'Fonts: the site’s typefaces are loaded from Google Fonts (on Arabic, Japanese, Chinese and Hindi pages also a Noto Sans typeface for that script); your browser sends Google your IP address.',
        '3D lake maps: the maps load the program library three.js from unpkg.com, a public service for program code, which receives your IP address.',
        'Pier maps: on a trip with numbered piers, the pier map loads map tiles from the servers of the OpenStreetMap Foundation (tile.openstreetmap.org), which receive your IP address.',
        'Timetable fallback: when the site’s own timetable cannot answer, which is rare, your browser asks transport.opendata.ch, the public Swiss timetable service of Opendata.ch, sending the piers, date and time of your search and your IP address.',
      ],
    },
    {
      title: 'What stays on your device',
      paragraphs: [
        'To be fast and to work on a weak connection, the site keeps the timetables, the list of lakes and piers, the notices, the water taxis and recent search answers in your browser’s storage. They stay on your device and are never sent to us. You can delete them at any time by clearing this site’s data in your browser.',
      ],
    },
    {
      title: 'Links to operators',
      paragraphs: ['When you follow a “Buy ticket” link or another link to an operator, the trip you chose is part of the link, and the operator’s own privacy policy applies.'],
    },
    {
      title: 'Data abroad',
      paragraphs: [
        'Google may process data in the USA. Google LLC is certified under the Swiss-US Data Privacy Framework, which the Federal Council recognises as giving adequate protection. The other services named above may also process data outside Switzerland; their own privacy policies apply.',
      ],
    },
    {
      title: 'Your rights',
      paragraphs: [
        'You can ask us at any time which data about you we process, and ask for it to be corrected or deleted: {mail|info@lacusapp.ch}. As we keep no personal data ourselves, such a request mostly concerns the services named above, and we will help you with it. You can also turn to the Federal Data Protection and Information Commissioner ({fdpic|FDPIC}).',
      ],
    },
    {
      title: 'The apps',
      paragraphs: ['The Lacus apps for iPhone and Android are coming soon; they will have their own privacy notice.'],
    },
  ],
};

const PRIVACY_DE: LegalContent = {
  eyebrow: 'Datenschutz',
  title: 'Datenschutzerklärung',
  intro: 'Was mit Ihren Daten geschieht, wenn Sie lacusapp.ch nutzen. Kurz: kein Konto, keine Cookies, keine Analyse, keine Werbung.',
  pageTitle: 'Datenschutz — Lacus',
  description: 'Wie lacusapp.ch mit Ihren Daten umgeht: kein Konto, keine Cookies, keine Analyse oder Werbung; welche Dienste Ihr Browser kontaktiert und was auf Ihrem Gerät bleibt.',
  updated: 'Stand: 24. Dezember 2026',
  sections: [
    {
      title: 'Verantwortlich',
      paragraphs: ['Lacus, Betreiber von lacusapp.ch ({legal|Impressum}). Für Fragen zu Ihren Daten: {mail|info@lacusapp.ch}.'],
    },
    {
      title: 'Was wir nicht tun',
      paragraphs: [
        'lacusapp.ch hat keine Konten, setzt keine Cookies, verwendet keine Analyse- oder Tracking-Werkzeuge und zeigt keine Werbung. Wir fragen nicht nach Ihrem Namen, Ihrer E-Mail-Adresse oder Ihrem Standort und erstellen keine Profile.',
      ],
    },
    {
      title: 'Hosting',
      paragraphs: [
        'Die Website liegt bei Firebase Hosting, einem Dienst von Google (Google Ireland Limited und Google LLC, USA). Um eine Seite auszuliefern, müssen die Server von Google Ihre IP-Adresse, die Adresse der Seite, den Zeitpunkt und die Angaben Ihres Browsers bearbeiten; sie werden für Betrieb und Sicherheit eine begrenzte Zeit in Server-Protokollen gespeichert. Die Fahrpläne, die die Website liest, kommen aus Google Cloud Storage, das dieselben Angaben bearbeitet.',
      ],
    },
    {
      title: 'Weitere Dienste, die die Website lädt',
      paragraphs: [
        'Schriften: Die Schriften der Website werden von Google Fonts geladen (auf den arabischen, japanischen, chinesischen und Hindi-Seiten zusätzlich eine Noto-Sans-Schrift für diese Schrift); Ihr Browser übermittelt Google dabei Ihre IP-Adresse.',
        '3D-Seekarten: Die Karten laden die Programmbibliothek three.js von unpkg.com, einem öffentlichen Dienst für Programmcode, der Ihre IP-Adresse erhält.',
        'Stegkarten: Bei einer Fahrt mit nummerierten Stegen lädt die Stegkarte Kartenkacheln von den Servern der OpenStreetMap Foundation (tile.openstreetmap.org), die Ihre IP-Adresse erhalten.',
        'Ersatz-Fahrplan: Kann der eigene Fahrplan der Website nicht antworten, was selten ist, fragt Ihr Browser transport.opendata.ch, den öffentlichen Schweizer Fahrplandienst von Opendata.ch, und übermittelt dabei die Stege, das Datum und die Zeit Ihrer Suche sowie Ihre IP-Adresse.',
      ],
    },
    {
      title: 'Was auf Ihrem Gerät bleibt',
      paragraphs: [
        'Damit sie schnell ist und auch bei schwacher Verbindung funktioniert, speichert die Website die Fahrpläne, die Liste der Seen und Stege, die Hinweise, die Wassertaxis und die Ergebnisse Ihrer letzten Suchen im Speicher Ihres Browsers. Sie bleiben auf Ihrem Gerät und werden nie an uns gesendet. Sie können sie jederzeit löschen, indem Sie die Daten dieser Website in Ihrem Browser löschen.',
      ],
    },
    {
      title: 'Links zu Schifffahrtsgesellschaften',
      paragraphs: ['Folgen Sie einem Link «Billett kaufen» oder einem anderen Link zu einer Schifffahrtsgesellschaft, ist die gewählte Fahrt Teil des Links, und es gilt die Datenschutzerklärung der Schifffahrtsgesellschaft.'],
    },
    {
      title: 'Daten im Ausland',
      paragraphs: [
        'Google kann Daten in den USA bearbeiten. Google LLC ist unter dem Swiss-US Data Privacy Framework zertifiziert, für das der Bundesrat einen angemessenen Schutz anerkennt. Auch die übrigen oben genannten Dienste können Daten ausserhalb der Schweiz bearbeiten; es gelten ihre eigenen Datenschutzerklärungen.',
      ],
    },
    {
      title: 'Ihre Rechte',
      paragraphs: [
        'Sie können uns jederzeit fragen, welche Daten wir über Sie bearbeiten, und deren Berichtigung oder Löschung verlangen: {mail|info@lacusapp.ch}. Da wir selbst keine Personendaten speichern, betrifft eine solche Anfrage meist die oben genannten Dienste; wir helfen Ihnen dabei. Sie können sich auch an den Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten ({fdpic|EDÖB}) wenden.',
      ],
    },
    {
      title: 'Die Apps',
      paragraphs: ['Die Lacus-Apps für iPhone und Android sind bald verfügbar; sie erhalten eine eigene Datenschutzerklärung.'],
    },
  ],
};

const PRIVACY_FR: LegalContent = {
  eyebrow: 'Protection des données',
  title: 'Protection des données',
  intro: 'Ce qu’il advient de vos données lorsque vous utilisez lacusapp.ch. En bref\u00a0: pas de compte, pas de cookies, pas de mesure d’audience, pas de publicité.',
  pageTitle: 'Protection des données — Lacus',
  description:
    'Comment lacusapp.ch traite vos données\u00a0: pas de compte, pas de cookies, ni mesure d’audience ni publicité\u00a0; les services que votre navigateur contacte et ce qui reste sur votre appareil.',
  updated: 'Dernière mise à jour\u00a0: 24 décembre 2026',
  sections: [
    {
      title: 'Responsable',
      paragraphs: ['Lacus, qui exploite lacusapp.ch ({legal|mentions légales}). Pour toute question sur vos données\u00a0: {mail|info@lacusapp.ch}.'],
    },
    {
      title: 'Ce que nous ne faisons pas',
      paragraphs: [
        'lacusapp.ch n’a pas de comptes, ne dépose aucun cookie, n’utilise aucun outil de mesure d’audience ou de suivi et n’affiche aucune publicité. Nous ne demandons ni votre nom, ni votre adresse e-mail, ni votre position, et ne créons aucun profil.',
      ],
    },
    {
      title: 'Hébergement',
      paragraphs: [
        'Le site est hébergé sur Firebase Hosting, un service de Google (Google Ireland Limited et Google LLC, États-Unis). Pour livrer une page, les serveurs de Google doivent traiter votre adresse IP, l’adresse de la page, l’heure et les informations de votre navigateur, et les conservent un temps limité dans des journaux de serveur, pour l’exploitation et la sécurité. Les horaires que lit le site proviennent de Google Cloud Storage, qui traite les mêmes informations.',
      ],
    },
    {
      title: 'Autres services chargés par le site',
      paragraphs: [
        'Polices\u00a0: les polices du site sont chargées depuis Google Fonts (sur les pages en arabe, japonais, chinois et hindi, également une police Noto Sans pour cette écriture)\u00a0; votre navigateur transmet alors votre adresse IP à Google.',
        'Cartes 3D des lacs\u00a0: les cartes chargent la bibliothèque logicielle three.js depuis unpkg.com, un service public de code informatique, qui reçoit votre adresse IP.',
        'Cartes des débarcadères\u00a0: lors d’un trajet avec des débarcadères numérotés, la carte charge des tuiles depuis les serveurs de l’OpenStreetMap Foundation (tile.openstreetmap.org), qui reçoivent votre adresse IP.',
        'Horaire de secours\u00a0: lorsque l’horaire propre au site ne peut pas répondre, ce qui est rare, votre navigateur interroge transport.opendata.ch, le service public d’horaires suisses d’Opendata.ch, en transmettant les débarcadères, la date et l’heure de votre recherche ainsi que votre adresse IP.',
      ],
    },
    {
      title: 'Ce qui reste sur votre appareil',
      paragraphs: [
        'Pour être rapide et fonctionner avec une connexion faible, le site garde les horaires, la liste des lacs et des débarcadères, les avis, les taxis-bateaux et les réponses à vos dernières recherches dans la mémoire de votre navigateur. Ils restent sur votre appareil et ne nous sont jamais envoyés. Vous pouvez les supprimer à tout moment en effaçant les données de ce site dans votre navigateur.',
      ],
    },
    {
      title: 'Liens vers les compagnies',
      paragraphs: [
        'Lorsque vous suivez un lien «\u00a0Acheter un billet\u00a0» ou un autre lien vers une compagnie, le trajet choisi fait partie du lien, et la politique de confidentialité de la compagnie s’applique.',
      ],
    },
    {
      title: 'Données à l’étranger',
      paragraphs: [
        'Google peut traiter des données aux États-Unis. Google LLC est certifiée selon le Swiss-US Data Privacy Framework, que le Conseil fédéral reconnaît comme offrant une protection adéquate. Les autres services cités ci-dessus peuvent aussi traiter des données hors de Suisse\u00a0; leurs propres politiques de confidentialité s’appliquent.',
      ],
    },
    {
      title: 'Vos droits',
      paragraphs: [
        'Vous pouvez nous demander à tout moment quelles données vous concernant nous traitons, et en demander la rectification ou l’effacement\u00a0: {mail|info@lacusapp.ch}. Comme nous ne conservons nous-mêmes aucune donnée personnelle, une telle demande concerne surtout les services cités ci-dessus\u00a0; nous vous aiderons. Vous pouvez aussi vous adresser au Préposé fédéral à la protection des données et à la transparence ({fdpic|PFPDT}).',
      ],
    },
    {
      title: 'Les applications',
      paragraphs: ['Les applications Lacus pour iPhone et Android arrivent bientôt\u00a0; elles auront leur propre déclaration de protection des données.'],
    },
  ],
};

const PRIVACY_IT: LegalContent = {
  eyebrow: 'Protezione dei dati',
  title: 'Protezione dei dati',
  intro: 'Che cosa succede ai tuoi dati quando usi lacusapp.ch. In breve: nessun account, nessun cookie, nessuna analisi, nessuna pubblicità.',
  pageTitle: 'Protezione dei dati — Lacus',
  description:
    'Come lacusapp.ch tratta i tuoi dati: nessun account, nessun cookie, nessuna analisi né pubblicità; quali servizi contatta il tuo browser e che cosa resta sul tuo dispositivo.',
  updated: 'Ultimo aggiornamento: 24 dicembre 2026',
  sections: [
    {
      title: 'Responsabile',
      paragraphs: ['Lacus, che gestisce lacusapp.ch ({legal|note legali}). Per qualsiasi domanda sui tuoi dati: {mail|info@lacusapp.ch}.'],
    },
    {
      title: 'Che cosa non facciamo',
      paragraphs: [
        'lacusapp.ch non ha account, non installa cookie, non usa strumenti di analisi o di tracciamento e non mostra pubblicità. Non chiediamo il tuo nome, il tuo indirizzo e-mail o la tua posizione e non creiamo profili.',
      ],
    },
    {
      title: 'Hosting',
      paragraphs: [
        'Il sito è ospitato su Firebase Hosting, un servizio di Google (Google Ireland Limited e Google LLC, USA). Per consegnare una pagina, i server di Google devono trattare il tuo indirizzo IP, l’indirizzo della pagina, l’ora e i dati del tuo browser, e li conservano per un tempo limitato nei log del server, per il funzionamento e la sicurezza. Gli orari che il sito legge provengono da Google Cloud Storage, che tratta gli stessi dati.',
      ],
    },
    {
      title: 'Altri servizi caricati dal sito',
      paragraphs: [
        'Caratteri: i caratteri del sito sono caricati da Google Fonts (nelle pagine in arabo, giapponese, cinese e hindi anche un carattere Noto Sans per quella scrittura); il tuo browser trasmette così a Google il tuo indirizzo IP.',
        'Carte 3D dei laghi: le carte caricano la libreria di programmi three.js da unpkg.com, un servizio pubblico per codice informatico, che riceve il tuo indirizzo IP.',
        'Carte degli approdi: in una corsa con approdi numerati, la carta carica i riquadri della mappa (tile) dai server della OpenStreetMap Foundation (tile.openstreetmap.org), che ricevono il tuo indirizzo IP.',
        'Orario di riserva: quando l’orario del sito non può rispondere, cosa rara, il tuo browser interroga transport.opendata.ch, il servizio pubblico di orari svizzeri di Opendata.ch, trasmettendo gli approdi, la data e l’ora della tua ricerca e il tuo indirizzo IP.',
      ],
    },
    {
      title: 'Che cosa resta sul tuo dispositivo',
      paragraphs: [
        'Per essere veloce e funzionare anche con una connessione debole, il sito conserva gli orari, l’elenco dei laghi e degli approdi, gli avvisi, i taxi d’acqua e le risposte alle ultime ricerche nella memoria del tuo browser. Restano sul tuo dispositivo e non ci vengono mai inviati. Puoi cancellarli in qualsiasi momento eliminando i dati di questo sito nel tuo browser.',
      ],
    },
    {
      title: 'Link alle compagnie',
      paragraphs: [
        'Quando segui un link «Acquista il biglietto» o un altro link a una compagnia, la corsa scelta fa parte del link, e vale l’informativa sulla privacy della compagnia.',
      ],
    },
    {
      title: 'Dati all’estero',
      paragraphs: [
        'Google può trattare dati negli USA. Google LLC è certificata secondo lo Swiss-US Data Privacy Framework, che il Consiglio federale riconosce come idoneo a garantire una protezione adeguata. Anche gli altri servizi citati sopra possono trattare dati fuori dalla Svizzera; valgono le loro informative sulla privacy.',
      ],
    },
    {
      title: 'I tuoi diritti',
      paragraphs: [
        'Puoi chiederci in qualsiasi momento quali dati che ti riguardano trattiamo, e chiederne la rettifica o la cancellazione: {mail|info@lacusapp.ch}. Poiché non conserviamo dati personali, una tale richiesta riguarda soprattutto i servizi citati sopra; ti aiuteremo. Puoi anche rivolgerti all’Incaricato federale della protezione dei dati e della trasparenza ({fdpic|IFPDT}).',
      ],
    },
    {
      title: 'Le app',
      paragraphs: ['Le app Lacus per iPhone e Android arriveranno presto; avranno una propria informativa sulla protezione dei dati.'],
    },
  ],
};

export const LEGAL: Record<UiLang, LegalContent> = { en: LEGAL_EN, de: LEGAL_DE, fr: LEGAL_FR, it: LEGAL_IT, ar: AR.legal, ja: JA.legal, zh: ZH.legal, hi: HI.legal };
export const PRIVACY: Record<UiLang, LegalContent> = {
  en: PRIVACY_EN,
  de: PRIVACY_DE,
  fr: PRIVACY_FR,
  it: PRIVACY_IT,
  ar: AR.privacy,
  ja: JA.privacy,
  zh: ZH.privacy,
  hi: HI.privacy,
};

// ---- Privacy notice with visitor statistics (drafts for the owner's review, 2026-12-30) ----------

const PRIVACY_ANALYTICS_EN: PrivacyAnalytics = {
  intro: 'What happens to your data when you use lacusapp.ch. In short: no account and no advertising; visits are counted with Google Analytics, which you can decline.',
  description: 'How lacusapp.ch handles your data: no account or advertising; visitor statistics with Google Analytics, which services your browser contacts and what stays on your device.',
  notDo: [
    'lacusapp.ch has no accounts, shows no advertising and does not follow you across other sites or apps. We do not ask for your name, email address or location, and nothing is sold or passed on for advertising.',
  ],
  section: {
    title: 'Visitor statistics (Google Analytics)',
    paragraphs: [
      'Visits are counted with Google Analytics 4, a service of Google (Google Ireland Limited and Google LLC, USA), loaded through Google Tag Manager (www.googletagmanager.com); the counts go to Google’s servers (google-analytics.com). The purpose is to learn which pages and features are used, so that the site and the apps can be improved.',
      'What is counted: the pages you open (their address without the date and time of a trip), the language, and actions such as a search, a trip opened, a ticket link or a water taxi contact followed, recorded with the ids of the lake and the piers. When you open a trip or follow its ticket link, also which boat it is: its date, its departure time and its course number in the timetable. Also the type of device and browser, and the country and region, which Google derives from your IP address without storing it. Not collected: your name, email address, city or precise location, anything you type or advertising IDs.',
      'A random ID is kept in two cookies, _ga and _ga_5R0HC1C6VL, for at most 13 months, so that visits from the same browser count together; one entry in your browser’s storage keeps your choice. No user ID is set, and Google signals and ad personalisation are off. Of Google’s data-sharing settings only “Technical support” is on, which lets Google’s support staff see the statistics when we ask them for help. Google processes the data on our behalf and does not use it for advertising. The detailed data is deleted after 14 months.',
      'If your device is set to Swiss time, visits are counted unless you decline (our interest in improving the site; you can object at any time). Elsewhere nothing is counted until you accept. You can change your choice at any time under “Privacy settings” in the menu and at the foot of the home page, or block cookies in your browser.',
      'The site is not aimed at children, and no age or interest profiles are made.',
    ],
  },
  rights: [
    'You can ask us at any time which data about you we process, and ask for it to be corrected or deleted, the visitor statistics included: {mail|info@lacusapp.ch}. For the other services named above we will help you with such a request. You can also turn to the Federal Data Protection and Information Commissioner ({fdpic|FDPIC}).',
  ],
  updated: 'Last updated: 31 December 2026',
};

const PRIVACY_ANALYTICS_DE: PrivacyAnalytics = {
  intro: 'Was mit Ihren Daten geschieht, wenn Sie lacusapp.ch nutzen. Kurz: kein Konto und keine Werbung; Besuche werden mit Google Analytics gezählt, was Sie ablehnen können.',
  description: 'Wie lacusapp.ch mit Ihren Daten umgeht: kein Konto und keine Werbung; Besucherstatistik mit Google Analytics, welche Dienste Ihr Browser kontaktiert und was auf Ihrem Gerät bleibt.',
  notDo: [
    'lacusapp.ch hat keine Konten, zeigt keine Werbung und verfolgt Sie nicht über andere Websites oder Apps hinweg. Wir fragen nicht nach Ihrem Namen, Ihrer E-Mail-Adresse oder Ihrem Standort, und nichts wird verkauft oder für Werbung weitergegeben.',
  ],
  section: {
    title: 'Besucherstatistik (Google Analytics)',
    paragraphs: [
      'Besuche werden mit Google Analytics 4 gezählt, einem Dienst von Google (Google Ireland Limited und Google LLC, USA), geladen über den Google Tag Manager (www.googletagmanager.com); die Zählungen gehen an die Server von Google (google-analytics.com). Zweck ist zu erfahren, welche Seiten und Funktionen genutzt werden, damit die Website und die Apps verbessert werden können.',
      'Was gezählt wird: die Seiten, die Sie öffnen (ihre Adresse ohne Datum und Uhrzeit einer Fahrt), die Sprache und Aktionen wie eine Suche, eine geöffnete Fahrt, ein angeklickter Ticket-Link oder Wassertaxi-Kontakt, erfasst mit den Kennungen des Sees und der Schiffstationen. Wenn Sie eine Fahrt öffnen oder ihrem Ticket-Link folgen, auch um welches Schiff es sich handelt: Datum, Abfahrtszeit und Kursnummer im Fahrplan. Ausserdem Geräte- und Browsertyp sowie Land und Region, die Google aus Ihrer IP-Adresse ableitet, ohne diese zu speichern. Nicht erfasst werden: Ihr Name, Ihre E-Mail-Adresse, Ort oder genauer Standort, alles, was Sie eintippen, und Werbe-IDs.',
      'Eine zufällige Kennung wird in zwei Cookies, _ga und _ga_5R0HC1C6VL, höchstens 13 Monate lang gespeichert, damit Besuche aus demselben Browser zusammen gezählt werden; ein Eintrag im Speicher Ihres Browsers hält Ihre Wahl fest. Es wird keine Benutzerkennung gesetzt, Google Signals und personalisierte Werbung sind ausgeschaltet. Von den Datenfreigabe-Einstellungen von Google ist nur «Technischer Support» eingeschaltet: So kann der Support von Google die Statistik einsehen, wenn wir ihn um Hilfe bitten. Google bearbeitet die Daten in unserem Auftrag und nutzt sie nicht für Werbung. Die Einzeldaten werden nach 14 Monaten gelöscht.',
      'Ist Ihr Gerät auf Schweizer Zeit eingestellt, werden Besuche gezählt, sofern Sie nicht ablehnen (unser Interesse, die Website zu verbessern; Sie können jederzeit widersprechen). Andernorts wird nichts gezählt, bevor Sie zustimmen. Ihre Wahl können Sie jederzeit unter «Datenschutz-Einstellungen» im Menü und am Fuss der Startseite ändern oder Cookies in Ihrem Browser sperren.',
      'Die Website richtet sich nicht an Kinder, und es werden keine Alters- oder Interessenprofile erstellt.',
    ],
  },
  rights: [
    'Sie können jederzeit Auskunft darüber verlangen, welche Daten wir über Sie bearbeiten, und deren Berichtigung oder Löschung verlangen, die Besucherstatistik eingeschlossen: {mail|info@lacusapp.ch}. Bei den übrigen oben genannten Diensten helfen wir Ihnen mit einem solchen Gesuch. Sie können sich auch an den Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten ({fdpic|EDÖB}) wenden.',
  ],
  updated: 'Stand: 31. Dezember 2026',
};

const PRIVACY_ANALYTICS_FR: PrivacyAnalytics = {
  intro: 'Ce qu’il advient de vos données lorsque vous utilisez lacusapp.ch. En bref\u00a0: pas de compte ni de publicité\u00a0; les visites sont mesurées avec Google Analytics, ce que vous pouvez refuser.',
  description: 'Comment lacusapp.ch traite vos données\u00a0: ni compte ni publicité\u00a0; mesure d’audience avec Google Analytics, les services que votre navigateur contacte et ce qui reste sur votre appareil.',
  notDo: [
    'lacusapp.ch n’a pas de comptes, n’affiche aucune publicité et ne vous suit pas sur d’autres sites ou applications. Nous ne demandons ni votre nom, ni votre adresse e-mail, ni votre position, et rien n’est vendu ni transmis à des fins publicitaires.',
  ],
  section: {
    title: 'Mesure d’audience (Google Analytics)',
    paragraphs: [
      'Les visites sont mesurées avec Google Analytics 4, un service de Google (Google Ireland Limited et Google LLC, États-Unis), chargé par Google Tag Manager (www.googletagmanager.com)\u00a0; les mesures sont envoyées aux serveurs de Google (google-analytics.com). Le but est de savoir quelles pages et fonctions sont utilisées, afin d’améliorer le site et les applications.',
      'Ce qui est mesuré\u00a0: les pages que vous ouvrez (leur adresse sans la date ni l’heure d’un trajet), la langue et des actions comme une recherche, un trajet ouvert, un lien vers un billet ou un contact de bateau-taxi suivi, enregistrées avec les identifiants du lac et des débarcadères. Lorsque vous ouvrez un trajet ou suivez son lien vers un billet, aussi de quel bateau il s’agit\u00a0: sa date, son heure de départ et son numéro de course dans l’horaire. Également le type d’appareil et de navigateur, ainsi que le pays et la région, que Google déduit de votre adresse IP sans la conserver. Ne sont pas collectés\u00a0: votre nom, votre adresse e-mail, votre ville ou position précise, ce que vous tapez ni les identifiants publicitaires.',
      'Un identifiant aléatoire est conservé dans deux cookies, _ga et _ga_5R0HC1C6VL, pendant 13 mois au plus, afin que les visites d’un même navigateur soient comptées ensemble\u00a0; une entrée dans le stockage de votre navigateur garde votre choix. Aucun identifiant d’utilisateur n’est défini, et Google Signals ainsi que la personnalisation des annonces sont désactivés. Parmi les paramètres de partage de données de Google, seul «\u00a0Assistance technique\u00a0» est activé\u00a0: il permet au support de Google de consulter les statistiques lorsque nous lui demandons de l’aide. Google traite les données pour notre compte et ne les utilise pas pour la publicité. Les données détaillées sont effacées après 14 mois.',
      'Si votre appareil est réglé sur l’heure suisse, les visites sont mesurées sauf si vous refusez (notre intérêt à améliorer le site\u00a0; vous pouvez vous y opposer à tout moment). Ailleurs, rien n’est mesuré avant que vous acceptiez. Vous pouvez modifier votre choix à tout moment sous «\u00a0Paramètres de confidentialité\u00a0» dans le menu et au bas de la page d’accueil, ou bloquer les cookies dans votre navigateur.',
      'Le site ne s’adresse pas aux enfants, et aucun profil d’âge ou d’intérêts n’est établi.',
    ],
  },
  rights: [
    'Vous pouvez à tout moment nous demander quelles données vous concernant nous traitons, et en demander la rectification ou l’effacement, statistiques de visite comprises\u00a0: {mail|info@lacusapp.ch}. Pour les autres services nommés ci-dessus, nous vous aiderons dans une telle demande. Vous pouvez aussi vous adresser au Préposé fédéral à la protection des données et à la transparence ({fdpic|PFPDT}).',
  ],
  updated: 'Dernière mise à jour\u00a0: 31 décembre 2026',
};

const PRIVACY_ANALYTICS_IT: PrivacyAnalytics = {
  intro: 'Che cosa succede ai tuoi dati quando usi lacusapp.ch. In breve: nessun account e nessuna pubblicità; le visite sono contate con Google Analytics, e puoi rifiutarlo.',
  description: 'Come lacusapp.ch tratta i tuoi dati: nessun account né pubblicità; statistiche delle visite con Google Analytics, quali servizi contatta il tuo browser e che cosa resta sul tuo dispositivo.',
  notDo: [
    'lacusapp.ch non ha account, non mostra pubblicità e non ti segue su altri siti o app. Non chiediamo il tuo nome, il tuo indirizzo e-mail o la tua posizione, e niente viene venduto o ceduto a scopi pubblicitari.',
  ],
  section: {
    title: 'Statistiche delle visite (Google Analytics)',
    paragraphs: [
      'Le visite sono contate con Google Analytics 4, un servizio di Google (Google Ireland Limited e Google LLC, USA), caricato tramite Google Tag Manager (www.googletagmanager.com); i conteggi vanno ai server di Google (google-analytics.com). Lo scopo è sapere quali pagine e funzioni vengono usate, per migliorare il sito e le app.',
      'Che cosa viene contato: le pagine che apri (il loro indirizzo senza la data e l’ora di una corsa), la lingua e azioni come una ricerca, una corsa aperta, un link al biglietto o un contatto di un taxi lacustre seguito, registrate con gli identificativi del lago e degli approdi. Quando apri una corsa o segui il suo link al biglietto, anche di quale battello si tratta: la data, l’ora di partenza e il numero di corsa nell’orario. Inoltre il tipo di dispositivo e di browser, e il paese e la regione, che Google ricava dal tuo indirizzo IP senza conservarlo. Non vengono raccolti: il tuo nome, il tuo indirizzo e-mail, la città o la posizione precisa, ciò che digiti né gli identificativi pubblicitari.',
      'Un identificativo casuale è conservato in due cookie, _ga e _ga_5R0HC1C6VL, per al massimo 13 mesi, così che le visite dallo stesso browser siano contate insieme; una voce nella memoria del tuo browser conserva la tua scelta. Nessun identificativo utente viene impostato, e Google Signals e la personalizzazione degli annunci sono disattivati. Tra le impostazioni di condivisione dei dati di Google è attiva solo «Assistenza tecnica», che permette al supporto di Google di vedere le statistiche quando gli chiediamo aiuto. Google tratta i dati per nostro conto e non li usa per la pubblicità. I dati dettagliati vengono cancellati dopo 14 mesi.',
      'Se il tuo dispositivo è impostato sull’ora svizzera, le visite sono contate a meno che tu non rifiuti (il nostro interesse a migliorare il sito; puoi opporti in qualsiasi momento). Altrove non viene contato nulla prima che tu accetti. Puoi cambiare la tua scelta in qualsiasi momento in «Impostazioni privacy» nel menu e in fondo alla pagina iniziale, oppure bloccare i cookie nel tuo browser.',
      'Il sito non è rivolto ai bambini e non vengono creati profili di età o di interessi.',
    ],
  },
  rights: [
    'Puoi chiederci in qualsiasi momento quali dati che ti riguardano trattiamo, e chiederne la rettifica o la cancellazione, statistiche delle visite comprese: {mail|info@lacusapp.ch}. Per gli altri servizi indicati sopra ti aiuteremo con una tale richiesta. Puoi anche rivolgerti all’Incaricato federale della protezione dei dati e della trasparenza ({fdpic|IFPDT}).',
  ],
  updated: 'Ultimo aggiornamento: 31 dicembre 2026',
};

/** The visitor statistics overlay per language (Swiss German pages show the German one). */
export const PRIVACY_ANALYTICS: Record<UiLang, PrivacyAnalytics> = {
  en: PRIVACY_ANALYTICS_EN,
  de: PRIVACY_ANALYTICS_DE,
  fr: PRIVACY_ANALYTICS_FR,
  it: PRIVACY_ANALYTICS_IT,
  ar: AR.privacyAnalytics,
  ja: JA.privacyAnalytics,
  zh: ZH.privacyAnalytics,
  hi: HI.privacyAnalytics,
};

/** The FDPIC's own site (it opens in the visitor's language). */
export const FDPIC_URL = 'https://www.edoeb.admin.ch/';

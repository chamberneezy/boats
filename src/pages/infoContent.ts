// The words of Help and About in English, German, French and Italian (2026-12-16). Plain facts the
// site and the apps really do (see CLAUDE.md): keep every language in step when a rule changes.
// Wording as the apps' (design/translations/GLOSSARY.md in each app): German Swiss Standard German,
// ss, Sie; French vous; Italian tu. In a text, {key|words} is a link the page fills in.
import { lakeInSentence, lakeNameIn, LOCALES, type UiLang } from '../i18n/i18n';
import { HOME_LAKES } from '../home/data';
// Arabic, Japanese, Chinese and Hindi (2026-12-24): in their own files.
import * as AR from '../i18n/lang/ar.pages.ts';
import * as HI from '../i18n/lang/hi.pages.ts';
import * as JA from '../i18n/lang/ja.pages.ts';
import * as ZH from '../i18n/lang/zh.pages.ts';

export interface HelpContent {
  eyebrow: string;
  title: string;
  intro: string;
  pageTitle: string;
  description: string;
  sections: { title: string; questions: { q: string; a: string }[] }[];
  /** With {search|...} and {guides|...}. */
  outro: string;
}

export interface AboutContent {
  eyebrow: string;
  title: string;
  intro: string;
  pageTitle: string;
  description: string;
  whatTitle: string;
  /** The second with {guides|...}. */
  what: [string, string];
  dataTitle: string;
  /** Texts with {otd|...} (opentransportdata.swiss) and {osm|...} (OpenStreetMap's copyright page). */
  data: { label: string; text: string }[];
  notTitle: string;
  /** With {help|...}. */
  not: string;
  creditsTitle: string;
  creditsIntro: string;
  cruisesLabel: string;
  by: string;
}

const AND: Partial<Record<UiLang, string>> = { en: 'and', de: 'und', fr: 'et', it: 'e' };

/** "Lake Lucerne, Lake Geneva ... and Lake Maggiore", in a language, as written inside a sentence
 *  (the newer languages join it their own way, with Intl.ListFormat). */
function lakeList(lang: UiLang): string {
  const names = HOME_LAKES.map((lake) => lakeInSentence(lakeNameIn(lake.id, lang), lang));
  const and = AND[lang];
  if (!and) return new Intl.ListFormat(LOCALES[lang], { type: 'conjunction' }).format(names);
  return `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`;
}

// French puts a no-break space before : ; ? ! % and inside « »; written here with plain spaces.
type Texts = string | Texts[] | { [key: string]: Texts };
function frenchSpaces<T extends Texts>(value: T): T {
  if (typeof value === 'string') {
    return value
      .replace(/ ([:;?!%])/g, ' $1')
      .replace(/« /g, '« ')
      .replace(/ »/g, ' »') as T;
  }
  if (Array.isArray(value)) return value.map(frenchSpaces) as T;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, frenchSpaces(item)])) as T;
}

// ---- Help -------------------------------------------------------------------------------------

const HELP_EN: HelpContent = {
  eyebrow: 'Help',
  title: 'How Lacus works',
  intro: 'Finding a boat trip on a Swiss lake, what the times and signs mean, and where tickets come from.',
  pageTitle: 'Help: how Lacus works — Lacus',
  description:
    'How to find a boat trip on a Swiss lake with Lacus: changes between boats, Swiss time, pier numbers, timetables, tickets and passes, notices, water taxis and special cruises.',
  sections: [
    {
      title: 'Finding a trip',
      questions: [
        {
          q: 'How do I find a boat trip?',
          a: 'Open Search trips and choose the lake, then the pier you leave from and the pier you want to reach. The next trips from the date and time you set are listed, with their departure and arrival times. Open a trip to see it in full.',
        },
        {
          q: 'Which lakes does Lacus cover?',
          a: `Twelve: ${lakeList('en')}. That is about 240 piers and every public boat on them, the paddle steamers included.`,
        },
        {
          q: 'Why are some piers missing from the list?',
          a: 'The list only has the piers a boat goes to from your starting pier, on the date and at the time you chose. If a pier is missing, no boat goes there from your pier then: try another day or time. Many piers are only served in summer.',
        },
        {
          q: 'Can a trip include a change of boat?',
          a: 'Yes. When no boat goes straight there, the results include trips with up to two changes, with a wait of up to two hours between boats, up to seven days ahead. Trips are by boat only: trains, buses and mountain railways are not part of a trip.',
        },
        {
          q: 'I am at a pier and don’t know where the boats go. What do I do?',
          a: 'Open the menu and type the pier’s name in its search. It opens the lake’s search with your pier as the start, and lists every pier the boats go to from there.',
        },
        {
          q: 'What time zone are the times in?',
          a: 'Swiss time, always, whatever the time zone of your phone or computer.',
        },
        {
          q: 'What does “Pier 2” mean?',
          a: 'A few large stops have several piers: Luzern, Weggis, Zürich Bürkliplatz and Wädenswil. The number tells you which one your boat leaves from. Where the piers’ positions are known, tap the number to see them on a small map.',
        },
      ],
    },
    {
      title: 'Timetables',
      questions: [
        {
          q: 'Where do the timetables come from?',
          a: 'From the official timetable of Swiss public transport, published by the Open Data Platform Mobility Switzerland (opentransportdata.swiss). It is checked every day, so a new season or a new pier appears once the operator has published it.',
        },
        {
          q: 'Do the boats run all year?',
          a: 'On many lakes they do, with far fewer boats in winter; on others the regular boats stop between late autumn and spring, and some piers are served in summer only. Only the boats that run on the date you choose are listed, and each lake’s guide describes its seasons.',
        },
        {
          q: 'Why is a trip from the printed timetable not shown?',
          a: 'When an operator withdraws trips, for example because the lake’s water is too low, they are left out on the days they do not run. A notice on the lake’s search and guide says what has changed, with a link to the operator’s announcement.',
        },
        {
          q: 'What does the coloured dot next to a trip mean?',
          a: 'Green is on time, orange delayed, red cancelled. Most boat companies publish no live delays, so a trip shows as on time unless a delay or cancellation has been reported. In a storm or at high water, check the operator’s own page.',
        },
        {
          q: 'Which boat runs my trip?',
          a: 'On Lake Lucerne, Lake Zurich and Lake Geneva, where the operators publish which boat runs each trip on each day, each trip shows the boat’s name, whether it is a motor vessel or a paddle steamer, and what is on board. Where that is not published, no boat is named: none is ever guessed.',
        },
      ],
    },
    {
      title: 'Tickets',
      questions: [
        {
          q: 'Can I buy tickets in Lacus?',
          a: 'No. Tickets are not sold here, and nothing else is either. Each trip has a Buy ticket button that opens the operator’s own shop: on some lakes straight at that trip, on others at the operator’s ticket page.',
        },
        {
          q: 'Are Swiss travel passes valid on the boats?',
          a: 'On most regular lake boats the GA travelcard and the Swiss Travel Pass are valid, and the Half Fare travelcard gives 50% off. Special cruises are usually sold separately; each operator’s shop has the details, and each lake’s guide lists its passes.',
        },
      ],
    },
    {
      title: 'Cruises, water taxis and the app',
      questions: [
        {
          q: 'Where are the special cruises?',
          a: 'Fondue, brunch, full-moon and fireworks cruises, with the operators’ own names, dates and prices, are in the Lacus app for iPhone and Android. On this website, the next few are on the lake’s search and guide, where the lake has any.',
        },
        {
          q: 'Can I get a boat when no regular boat runs?',
          a: 'On some lakes you can book a water taxi, also late in the evening or out of season. They are listed on the lake’s guide and in the search, with the area they serve and, where the operator publishes them, their hours, prices and phone number. A water taxi has no timetable: call or book the operator.',
        },
        {
          q: 'Is Lacus free? Do I need an account?',
          a: 'This website and the apps for iPhone and Android, which are coming soon, are free. There is nothing to buy and no account is needed. The apps also let you pick your piers on a 3D map of the lake.',
        },
      ],
    },
  ],
  outro: 'Ready to go? {search|Search trips} or read the {guides|lake guides}.',
};

const HELP_DE: HelpContent = {
  eyebrow: 'Hilfe',
  title: 'So funktioniert Lacus',
  intro: 'Eine Schifffahrt auf einem Schweizer See finden, was die Zeiten und Zeichen bedeuten und wo es die Billette gibt.',
  pageTitle: 'Hilfe: So funktioniert Lacus — Lacus',
  description:
    'So finden Sie mit Lacus eine Schifffahrt auf einem Schweizer See: Umsteigen zwischen Schiffen, Schweizer Zeit, Stegnummern, Fahrpläne, Billette und Pässe, Hinweise, Wassertaxis und Sonderfahrten.',
  sections: [
    {
      title: 'Eine Fahrt finden',
      questions: [
        {
          q: 'Wie finde ich eine Schifffahrt?',
          a: 'Öffnen Sie «Fahrten suchen» und wählen Sie den See, dann den Steg, an dem Sie abfahren, und den Steg, den Sie erreichen möchten. Sie sehen die nächsten Fahrten ab dem gewählten Datum und der gewählten Zeit, mit Abfahrts- und Ankunftszeiten. Öffnen Sie eine Fahrt, um sie vollständig zu sehen.',
        },
        {
          q: 'Welche Seen deckt Lacus ab?',
          a: `Zwölf: ${lakeList('de')}. Das sind rund 240 Anlegestellen und alle öffentlichen Schiffe, die dort verkehren, die Raddampfer eingeschlossen.`,
        },
        {
          q: 'Warum fehlen in der Liste einige Stege?',
          a: 'Die Liste enthält nur die Stege, die ein Schiff von Ihrem Abfahrtssteg aus anfährt, am gewählten Datum und zur gewählten Zeit. Fehlt ein Steg, fährt zu dieser Zeit kein Schiff von Ihrem Steg dorthin: Versuchen Sie einen anderen Tag oder eine andere Zeit. Viele Stege werden nur im Sommer bedient.',
        },
        {
          q: 'Gibt es auch Fahrten mit Umsteigen?',
          a: 'Ja. Wenn kein Schiff direkt dorthin fährt, enthalten die Ergebnisse Fahrten mit bis zu zwei Umstiegen und höchstens zwei Stunden Wartezeit zwischen den Schiffen, bis zu sieben Tage im Voraus. Die Fahrten sind reine Schifffahrten: Züge, Busse und Bergbahnen gehören nicht zu einer Fahrt.',
        },
        {
          q: 'Ich stehe an einem Steg und weiss nicht, wohin die Schiffe fahren. Was tun?',
          a: 'Öffnen Sie das Menü und geben Sie den Namen des Stegs in die Suche ein. Sie öffnet die Suche des Sees mit Ihrem Steg als Abfahrtsort und zeigt jeden Steg, den die Schiffe von dort anfahren.',
        },
        {
          q: 'In welcher Zeitzone sind die Zeiten angegeben?',
          a: 'Immer in Schweizer Zeit, unabhängig von der Zeitzone Ihres Telefons oder Computers.',
        },
        {
          q: 'Was bedeutet «Steg 2»?',
          a: 'Einige grosse Haltestellen haben mehrere Stege: Luzern, Weggis, Zürich Bürkliplatz und Wädenswil. Die Nummer sagt Ihnen, an welchem Ihr Schiff abfährt. Wo die Lage der Stege bekannt ist, tippen Sie auf die Nummer, um sie auf einer kleinen Karte zu sehen.',
        },
      ],
    },
    {
      title: 'Fahrpläne',
      questions: [
        {
          q: 'Woher stammen die Fahrpläne?',
          a: 'Aus dem offiziellen Fahrplan des öffentlichen Verkehrs der Schweiz, veröffentlicht von der Open-Data-Plattform Mobilität Schweiz (opentransportdata.swiss). Er wird jeden Tag geprüft; eine neue Saison oder ein neuer Steg erscheint also, sobald der Anbieter sie veröffentlicht hat.',
        },
        {
          q: 'Fahren die Schiffe das ganze Jahr?',
          a: 'Auf vielen Seen ja, im Winter aber mit deutlich weniger Fahrten; auf anderen ruhen die Kursschiffe zwischen Spätherbst und Frühling, und manche Stege werden nur im Sommer bedient. Aufgeführt sind nur die Schiffe, die am gewählten Datum fahren, und der Reiseführer jedes Sees beschreibt seine Saisons.',
        },
        {
          q: 'Warum fehlt eine Fahrt aus dem gedruckten Fahrplan?',
          a: 'Wenn ein Anbieter Fahrten streicht, zum Beispiel weil der Wasserstand des Sees zu tief ist, fehlen sie an den Tagen, an denen sie nicht fahren. Ein Hinweis in der Suche und im Reiseführer des Sees sagt, was sich geändert hat, mit einem Link zur Mitteilung des Anbieters.',
        },
        {
          q: 'Was bedeutet der farbige Punkt neben einer Fahrt?',
          a: 'Grün heisst pünktlich, Orange verspätet, Rot ausgefallen. Die meisten Schifffahrtsgesellschaften veröffentlichen keine Verspätungen in Echtzeit; eine Fahrt erscheint deshalb als pünktlich, solange keine Verspätung und kein Ausfall gemeldet ist. Bei Sturm oder Hochwasser prüfen Sie die Seite des Anbieters.',
        },
        {
          q: 'Mit welchem Schiff fahre ich?',
          a: 'Auf dem Vierwaldstättersee, dem Zürichsee und dem Genfersee veröffentlichen die Anbieter, welches Schiff an welchem Tag welche Fahrt übernimmt. Dort nennt jede Fahrt den Namen des Schiffs, ob es ein Motorschiff oder ein Raddampfer ist und was es an Bord bietet. Wo das nicht veröffentlicht wird, ist kein Schiff genannt: Es wird nie eines geraten.',
        },
      ],
    },
    {
      title: 'Billette',
      questions: [
        {
          q: 'Kann ich in Lacus Billette kaufen?',
          a: 'Nein. Hier werden weder Billette noch sonst etwas verkauft. Jede Fahrt hat die Schaltfläche «Billett kaufen», die den Shop des Anbieters öffnet: auf manchen Seen direkt bei dieser Fahrt, auf anderen auf der Billettseite des Anbieters.',
        },
        {
          q: 'Gelten GA, Halbtax und Swiss Travel Pass auf den Schiffen?',
          a: 'Auf den meisten Kursschiffen der Seen gelten das GA und der Swiss Travel Pass, und mit dem Halbtax fahren Sie zum halben Preis. Sonderfahrten werden meist separat verkauft; die Einzelheiten stehen im Shop des jeweiligen Anbieters, und der Reiseführer jedes Sees nennt die gültigen Pässe.',
        },
      ],
    },
    {
      title: 'Sonderfahrten, Wassertaxis und die App',
      questions: [
        {
          q: 'Wo finde ich die Sonderfahrten?',
          a: 'Fondue-, Brunch-, Vollmond- und Feuerwerksfahrten mit den Namen, Daten und Preisen der Anbieter finden Sie in der Lacus-App für iPhone und Android. Auf dieser Website stehen die nächsten davon in der Suche und im Reiseführer des Sees, sofern der See welche hat.',
        },
        {
          q: 'Komme ich aufs Wasser, wenn kein Kursschiff fährt?',
          a: 'Auf einigen Seen können Sie ein Wassertaxi buchen, auch spätabends oder ausserhalb der Saison. Sie stehen im Reiseführer des Sees und in der Suche, mit dem Gebiet, das sie bedienen, und, sofern der Anbieter sie veröffentlicht, mit Zeiten, Preisen und Telefonnummer. Ein Wassertaxi hat keinen Fahrplan: Rufen Sie den Anbieter an oder buchen Sie bei ihm.',
        },
        {
          q: 'Ist Lacus kostenlos? Brauche ich ein Konto?',
          a: 'Diese Website und die Apps für iPhone und Android, die bald erscheinen, sind kostenlos. Es gibt nichts zu kaufen, und ein Konto ist nicht nötig. In den Apps wählen Sie Ihre Stege zudem auf einer 3D-Karte des Sees.',
        },
      ],
    },
  ],
  outro: 'Bereit für die Fahrt? {search|Fahrten suchen} oder die {guides|Reiseführer der Seen} lesen.',
};

const HELP_FR: HelpContent = frenchSpaces({
  eyebrow: 'Aide',
  title: 'Comment fonctionne Lacus',
  intro: 'Trouver un trajet en bateau sur un lac suisse, ce que signifient les heures et les signes, et où acheter les billets.',
  pageTitle: 'Aide : comment fonctionne Lacus — Lacus',
  description:
    'Comment trouver un trajet en bateau sur un lac suisse avec Lacus : changements de bateau, heure suisse, numéros de débarcadère, horaires, billets et abonnements, avis, taxis-bateaux et croisières spéciales.',
  sections: [
    {
      title: 'Trouver un trajet',
      questions: [
        {
          q: 'Comment trouver un trajet en bateau ?',
          a: 'Ouvrez « Rechercher des trajets » et choisissez le lac, puis le débarcadère de départ et celui que vous voulez rejoindre. Vous voyez les prochains trajets à partir de la date et de l’heure choisies, avec les heures de départ et d’arrivée. Ouvrez un trajet pour le voir en entier.',
        },
        {
          q: 'Quels lacs Lacus couvre-t-il ?',
          a: `Douze : ${lakeList('fr')}. Cela représente environ 240 débarcadères et tous les bateaux publics qui les desservent, bateaux à vapeur à roues compris.`,
        },
        {
          q: 'Pourquoi certains débarcadères ne figurent-ils pas dans la liste ?',
          a: 'La liste ne contient que les débarcadères qu’un bateau dessert depuis votre débarcadère de départ, à la date et à l’heure choisies. Si un débarcadère manque, aucun bateau n’y va depuis le vôtre à ce moment-là : essayez un autre jour ou une autre heure. Beaucoup de débarcadères ne sont desservis qu’en été.',
        },
        {
          q: 'Un trajet peut-il comporter un changement de bateau ?',
          a: 'Oui. Quand aucun bateau n’y va directement, les résultats comprennent des trajets avec jusqu’à deux changements et une attente de deux heures au plus entre deux bateaux, jusqu’à sept jours à l’avance. Les trajets se font uniquement en bateau : les trains, les bus et les remontées mécaniques n’en font pas partie.',
        },
        {
          q: 'Je suis à un débarcadère et je ne sais pas où vont les bateaux. Que faire ?',
          a: 'Ouvrez le menu et tapez le nom du débarcadère dans son champ de recherche. La recherche du lac s’ouvre avec votre débarcadère comme départ et affiche tous les débarcadères que les bateaux desservent à partir de là.',
        },
        {
          q: 'Dans quel fuseau horaire sont les heures ?',
          a: 'Toujours à l’heure suisse, quel que soit le fuseau horaire de votre téléphone ou de votre ordinateur.',
        },
        {
          q: 'Que signifie « Débarcadère 2 » ?',
          a: 'Quelques grands arrêts ont plusieurs débarcadères : Luzern, Weggis, Zürich Bürkliplatz et Wädenswil. Le numéro indique celui d’où part votre bateau. Là où la position des débarcadères est connue, touchez le numéro pour les voir sur une petite carte.',
        },
      ],
    },
    {
      title: 'Horaires',
      questions: [
        {
          q: 'D’où viennent les horaires ?',
          a: 'De l’horaire officiel des transports publics suisses, publié par la Plateforme open data Mobilité Suisse (opentransportdata.swiss). Il est vérifié chaque jour : une nouvelle saison ou un nouveau débarcadère apparaît dès que l’opérateur l’a publié.',
        },
        {
          q: 'Les bateaux circulent-ils toute l’année ?',
          a: 'Sur beaucoup de lacs, oui, avec bien moins de bateaux en hiver ; sur d’autres, les bateaux réguliers s’arrêtent de la fin de l’automne au printemps, et certains débarcadères ne sont desservis qu’en été. Seuls les bateaux qui circulent à la date choisie figurent dans la liste, et le guide de chaque lac décrit ses saisons.',
        },
        {
          q: 'Pourquoi un trajet de l’horaire imprimé n’apparaît-il pas ?',
          a: 'Quand un opérateur supprime des trajets, par exemple parce que le niveau du lac est trop bas, ils n’apparaissent pas les jours où ils ne circulent pas. Un avis, dans la recherche et dans le guide du lac, indique ce qui a changé, avec un lien vers l’annonce de l’opérateur.',
        },
        {
          q: 'Que signifie le point de couleur à côté d’un trajet ?',
          a: 'Vert : à l’heure ; orange : en retard ; rouge : supprimé. La plupart des compagnies de navigation ne publient pas leurs retards en temps réel : un trajet est donc affiché à l’heure tant qu’aucun retard ni aucune suppression n’a été signalé. Par tempête ou hautes eaux, consultez la page de l’opérateur.',
        },
        {
          q: 'Quel bateau assure mon trajet ?',
          a: 'Sur le lac des Quatre-Cantons, le lac de Zurich et le lac Léman, où les opérateurs publient quel bateau assure chaque trajet chaque jour, chaque trajet indique le nom du bateau, s’il s’agit d’un bateau à moteur ou d’un bateau à vapeur à roues, et ce qu’il offre à bord. Là où ce n’est pas publié, aucun bateau n’est indiqué : aucun n’est jamais deviné.',
        },
      ],
    },
    {
      title: 'Billets',
      questions: [
        {
          q: 'Puis-je acheter des billets dans Lacus ?',
          a: 'Non. Rien n’est vendu ici, ni billets ni quoi que ce soit d’autre. Chaque trajet a un bouton « Acheter un billet » qui ouvre la boutique de l’opérateur : sur certains lacs directement sur ce trajet, sur d’autres sur sa page de billets.',
        },
        {
          q: 'L’AG, le demi-tarif et le Swiss Travel Pass sont-ils valables sur les bateaux ?',
          a: 'Sur la plupart des bateaux réguliers des lacs, l’AG et le Swiss Travel Pass sont valables, et l’abonnement demi-tarif donne 50 % de réduction. Les croisières spéciales sont généralement vendues à part ; la boutique de chaque opérateur donne les détails, et le guide de chaque lac énumère ses abonnements.',
        },
      ],
    },
    {
      title: 'Croisières, taxis-bateaux et l’app',
      questions: [
        {
          q: 'Où sont les croisières spéciales ?',
          a: 'Les croisières fondue, brunch, pleine lune et feux d’artifice, avec les noms, dates et prix des opérateurs, sont dans l’app Lacus pour iPhone et Android. Sur ce site, les prochaines figurent dans la recherche et dans le guide du lac, lorsque le lac en propose.',
        },
        {
          q: 'Puis-je prendre un bateau quand aucun bateau régulier ne circule ?',
          a: 'Sur certains lacs, vous pouvez réserver un taxi-bateau, même tard le soir ou hors saison. Ils figurent dans le guide du lac et dans la recherche, avec la zone desservie et, lorsque l’opérateur les publie, leurs horaires, leurs prix et leur numéro de téléphone. Un taxi-bateau n’a pas d’horaire : appelez ou réservez auprès de l’opérateur.',
        },
        {
          q: 'Lacus est-il gratuit ? Faut-il un compte ?',
          a: 'Ce site et les apps pour iPhone et Android, bientôt disponibles, sont gratuits. Il n’y a rien à acheter et aucun compte n’est nécessaire. Les apps permettent aussi de choisir vos débarcadères sur une carte 3D du lac.',
        },
      ],
    },
  ],
  outro: 'Envie de partir ? {search|Rechercher des trajets} ou lire les {guides|guides des lacs}.',
} as HelpContent & Texts);

const HELP_IT: HelpContent = {
  eyebrow: 'Aiuto',
  title: 'Come funziona Lacus',
  intro: 'Trovare una corsa in battello su un lago svizzero, cosa significano orari e simboli e dove si comprano i biglietti.',
  pageTitle: 'Aiuto: come funziona Lacus — Lacus',
  description:
    'Come trovare una corsa in battello su un lago svizzero con Lacus: cambi tra battelli, ora svizzera, numeri degli approdi, orari, biglietti e abbonamenti, avvisi, taxi d’acqua e crociere speciali.',
  sections: [
    {
      title: 'Trovare una corsa',
      questions: [
        {
          q: 'Come trovo una corsa in battello?',
          a: 'Apri «Cerca corse» e scegli il lago, poi l’approdo da cui parti e quello che vuoi raggiungere. Vedi le prossime corse a partire dalla data e dall’ora che hai scelto, con gli orari di partenza e di arrivo. Apri una corsa per vederla per intero.',
        },
        {
          q: 'Quali laghi copre Lacus?',
          a: `Dodici: ${lakeList('it')}. Sono circa 240 approdi e tutti i battelli pubblici che li servono, piroscafi a ruote compresi.`,
        },
        {
          q: 'Perché alcuni approdi non compaiono nell’elenco?',
          a: 'L’elenco contiene solo gli approdi che un battello raggiunge dal tuo approdo di partenza, nella data e all’ora che hai scelto. Se un approdo manca, a quell’ora nessun battello ci va dal tuo: prova un altro giorno o un’altra ora. Molti approdi sono serviti solo d’estate.',
        },
        {
          q: 'Una corsa può includere un cambio di battello?',
          a: 'Sì. Quando nessun battello ci va direttamente, i risultati comprendono corse con al massimo due cambi e un’attesa di al massimo due ore tra un battello e l’altro, fino a sette giorni in anticipo. Le corse sono solo in battello: treni, autobus e impianti di risalita non fanno parte di una corsa.',
        },
        {
          q: 'Sono a un approdo e non so dove vanno i battelli. Cosa faccio?',
          a: 'Apri il menu e scrivi il nome dell’approdo nel campo di ricerca. Si apre la ricerca del lago con il tuo approdo come partenza e l’elenco di tutti gli approdi che i battelli raggiungono da lì.',
        },
        {
          q: 'In quale fuso orario sono gli orari?',
          a: 'Sempre nell’ora svizzera, qualunque sia il fuso orario del tuo telefono o computer.',
        },
        {
          q: 'Cosa significa «Approdo 2»?',
          a: 'Alcune grandi fermate hanno più approdi: Luzern, Weggis, Zürich Bürkliplatz e Wädenswil. Il numero indica da quale approdo parte il tuo battello. Dove la posizione degli approdi è nota, tocca il numero per vederli su una piccola mappa.',
        },
      ],
    },
    {
      title: 'Orari',
      questions: [
        {
          q: 'Da dove vengono gli orari?',
          a: 'Dall’orario ufficiale dei trasporti pubblici svizzeri, pubblicato dalla Piattaforma open data Mobilità Svizzera (opentransportdata.swiss). Viene controllato ogni giorno, quindi una nuova stagione o un nuovo approdo compare appena l’operatore lo pubblica.',
        },
        {
          q: 'I battelli navigano tutto l’anno?',
          a: 'Su molti laghi sì, con molti meno battelli d’inverno; su altri i battelli di linea si fermano tra il tardo autunno e la primavera, e alcuni approdi sono serviti solo d’estate. Sono elencati solo i battelli che navigano nella data che scegli, e la guida di ogni lago ne descrive le stagioni.',
        },
        {
          q: 'Perché una corsa dell’orario stampato non compare?',
          a: 'Quando un operatore sopprime delle corse, per esempio perché il livello del lago è troppo basso, non compaiono nei giorni in cui non si effettuano. Un avviso nella ricerca e nella guida del lago spiega cosa è cambiato, con un link all’annuncio dell’operatore.',
        },
        {
          q: 'Cosa significa il punto colorato accanto a una corsa?',
          a: 'Verde vuol dire in orario, arancione in ritardo, rosso soppressa. La maggior parte delle compagnie di navigazione non pubblica i ritardi in tempo reale, quindi una corsa risulta in orario finché non viene segnalato un ritardo o una soppressione. In caso di tempesta o di acqua alta, consulta la pagina dell’operatore.',
        },
        {
          q: 'Quale battello effettua la mia corsa?',
          a: 'Sul lago dei Quattro Cantoni, sul lago di Zurigo e sul lago Lemano, dove gli operatori pubblicano quale battello effettua ogni corsa ogni giorno, ogni corsa indica il nome del battello, se è una motonave o un piroscafo a ruote e cosa offre a bordo. Dove non è pubblicato, non è indicato nessun battello: non se ne tira mai a indovinare uno.',
        },
      ],
    },
    {
      title: 'Biglietti',
      questions: [
        {
          q: 'Posso comprare i biglietti in Lacus?',
          a: 'No. Qui non si vendono biglietti né altro. Ogni corsa ha il pulsante «Acquista il biglietto», che apre il negozio online dell’operatore: su alcuni laghi direttamente su quella corsa, su altri sulla pagina dei biglietti dell’operatore.',
        },
        {
          q: 'AG, metà-prezzo e Swiss Travel Pass valgono sui battelli?',
          a: 'Sulla maggior parte dei battelli di linea dei laghi valgono l’AG e lo Swiss Travel Pass, e l’abbonamento metà-prezzo dà il 50% di sconto. Le crociere speciali di solito si vendono a parte; il negozio online di ogni operatore dà i dettagli, e la guida di ogni lago elenca i suoi abbonamenti.',
        },
      ],
    },
    {
      title: 'Crociere, taxi d’acqua e l’app',
      questions: [
        {
          q: 'Dove sono le crociere speciali?',
          a: 'Le crociere con fondue, brunch, luna piena e fuochi d’artificio, con i nomi, le date e i prezzi degli operatori, sono nell’app Lacus per iPhone e Android. Su questo sito le prossime compaiono nella ricerca e nella guida del lago, se il lago ne ha.',
        },
        {
          q: 'Posso avere un battello quando non naviga nessun battello di linea?',
          a: 'Su alcuni laghi puoi prenotare un taxi d’acqua, anche a tarda sera o fuori stagione. Sono elencati sulla guida del lago e nella ricerca, con la zona che servono e, dove l’operatore li pubblica, orari, prezzi e numero di telefono. Un taxi d’acqua non ha orario: chiama o prenota presso l’operatore.',
        },
        {
          q: 'Lacus è gratis? Serve un account?',
          a: 'Questo sito e le app per iPhone e Android, in arrivo a breve, sono gratis. Non c’è niente da comprare e non serve nessun account. Le app ti permettono anche di scegliere gli approdi su una mappa 3D del lago.',
        },
      ],
    },
  ],
  outro: 'Pronto a partire? {search|Cerca corse} o leggi le {guides|guide dei laghi}.',
};

export const HELP: Record<UiLang, HelpContent> = {
  en: HELP_EN,
  de: HELP_DE,
  fr: HELP_FR,
  it: HELP_IT,
  ar: AR.help(lakeList('ar')),
  ja: JA.help(lakeList('ja')),
  zh: ZH.help(lakeList('zh')),
  hi: HI.help(lakeList('hi')),
};

// ---- About ------------------------------------------------------------------------------------

const ABOUT_EN: AboutContent = {
  eyebrow: 'About',
  title: 'About Lacus',
  intro: 'One timetable for the boats of the twelve big Swiss lakes: every public boat and every pier, in one search.',
  pageTitle: 'About Lacus: boat timetables for twelve Swiss lakes — Lacus',
  description:
    'What Lacus is, where its boat timetables, boat names, cruises and notices come from, and what it is not: no boat company and no ticket shop.',
  whatTitle: 'What Lacus is',
  what: [
    `The boat timetables of twelve Swiss lakes, together in one place: ${lakeList('en')}. That is about 240 piers and every public boat on them, from the paddle steamers to the harbour shuttles and car ferries. Pick two piers and a date to see the trips between them, direct or with changes between boats.`,
    'This website has the trip search, the departures from each lake’s main pier and a {guides|guide to each lake}, in English, German, French, Italian, Arabic, Japanese, Chinese and Hindi. The Lacus apps for iPhone and Android, coming soon, are free and need no account; they add a 3D map of each lake to pick piers on and the special cruises of every lake.',
  ],
  dataTitle: 'Where the data comes from',
  data: [
    {
      label: 'Timetables',
      text: 'the official timetable of Swiss public transport, published by the Open Data Platform Mobility Switzerland ({otd|opentransportdata.swiss}). It is checked every day, so a new season or a new pier appears once the operator has published it. All times are Swiss time.',
    },
    {
      label: 'Boat names',
      text: 'on Lake Lucerne, Lake Zurich and Lake Geneva, the operators publish which boat runs each trip on each day (SGV, ZSG and CGN). Elsewhere no boat is named: none is ever guessed.',
    },
    {
      label: 'Special cruises',
      text: 'the operators’ own cruise and event pages (SGV, ZSG, BSG, LNM, SGZ and Vorarlberg Lines), with their own titles, dates and prices. A title an operator does not publish in a language is our translation.',
    },
    {
      label: 'Notices and water taxis',
      text: 'only what the operators announce or publish themselves, with a link to their page and the date it was last checked.',
    },
    {
      label: 'Lake guides',
      text: 'written from the operators’ official pages and the timetable; the trips and the number of boats a day in each guide are counted from the timetable itself.',
    },
    {
      label: 'Maps',
      text: 'lakes and shores © {osm|OpenStreetMap contributors}; elevation from Mapzen Terrain Tiles.',
    },
  ],
  notTitle: 'What Lacus is not',
  not: 'This is not a boat company’s website, and nothing is sold here. Tickets are bought from the operator that runs the boats on each lake; every trip links to the operator’s own shop. When the weather or the water level changes the timetable at short notice, the operator’s own page is the one to trust. More in {help|Help}.',
  creditsTitle: 'Photo credits',
  creditsIntro: 'The photos are from Wikimedia Commons contributors, under the licences named; resized and cropped.',
  cruisesLabel: 'Cruises',
  by: 'by',
};

const ABOUT_DE: AboutContent = {
  eyebrow: 'Info',
  title: 'Über Lacus',
  intro: 'Ein Fahrplan für die Schiffe der zwölf grossen Schweizer Seen: jedes öffentliche Schiff und jeder Steg, in einer Suche.',
  pageTitle: 'Über Lacus: Schiffsfahrpläne für zwölf Schweizer Seen — Lacus',
  description:
    'Was Lacus ist, woher seine Schiffsfahrpläne, Schiffsnamen, Sonderfahrten und Hinweise stammen und was es nicht ist: keine Schifffahrtsgesellschaft und kein Billettshop.',
  whatTitle: 'Was Lacus ist',
  what: [
    `Die Schiffsfahrpläne von zwölf Schweizer Seen an einem Ort: ${lakeList('de')}. Das sind rund 240 Anlegestellen und alle öffentlichen Schiffe, die dort verkehren, von den Raddampfern bis zu den Hafenshuttles und Autofähren. Wählen Sie zwei Stege und ein Datum, und Sie sehen die Fahrten dazwischen, direkt oder mit Umsteigen.`,
    'Diese Website bietet die Fahrtensuche, die Abfahrten ab dem Hauptsteg jedes Sees und einen {guides|Reiseführer zu jedem See}, auf Englisch, Deutsch, Französisch, Italienisch, Arabisch, Japanisch, Chinesisch und Hindi. Die Lacus-Apps für iPhone und Android erscheinen bald, sind kostenlos und brauchen kein Konto; sie bieten zusätzlich eine 3D-Karte jedes Sees, auf der Sie Stege wählen, und die Sonderfahrten aller Seen.',
  ],
  dataTitle: 'Woher die Daten stammen',
  data: [
    {
      label: 'Fahrpläne',
      text: 'der offizielle Fahrplan des öffentlichen Verkehrs der Schweiz, veröffentlicht von der Open-Data-Plattform Mobilität Schweiz ({otd|opentransportdata.swiss}). Er wird jeden Tag geprüft; eine neue Saison oder ein neuer Steg erscheint, sobald der Anbieter sie veröffentlicht hat. Alle Zeiten sind Schweizer Zeit.',
    },
    {
      label: 'Schiffsnamen',
      text: 'Auf dem Vierwaldstättersee, dem Zürichsee und dem Genfersee veröffentlichen die Anbieter (SGV, ZSG und CGN), welches Schiff an welchem Tag welche Fahrt übernimmt. Anderswo ist kein Schiff genannt: Es wird nie eines geraten.',
    },
    {
      label: 'Sonderfahrten',
      text: 'die eigenen Seiten der Anbieter zu Sonderfahrten und Anlässen (SGV, ZSG, BSG, LNM, SGZ und Vorarlberg Lines), mit deren Titeln, Daten und Preisen. Einen Titel, den ein Anbieter nicht auf Deutsch veröffentlicht, haben wir übersetzt.',
    },
    {
      label: 'Hinweise und Wassertaxis',
      text: 'nur, was die Anbieter selbst mitteilen oder veröffentlichen, mit einem Link auf ihre Seite und dem Datum der letzten Prüfung.',
    },
    {
      label: 'Reiseführer',
      text: 'geschrieben nach den offiziellen Seiten der Anbieter und dem Fahrplan; die Fahrten und die Zahl der Schiffe pro Tag in jedem Reiseführer sind direkt aus dem Fahrplan ermittelt.',
    },
    {
      label: 'Karten',
      text: 'Seen und Ufer © {osm|OpenStreetMap-Mitwirkende}; Höhendaten von Mapzen Terrain Tiles.',
    },
  ],
  notTitle: 'Was Lacus nicht ist',
  not: 'Dies ist nicht die Website einer Schifffahrtsgesellschaft, und hier wird nichts verkauft. Billette kaufen Sie beim Anbieter, der die Schiffe auf dem jeweiligen See betreibt; jede Fahrt verlinkt auf seinen eigenen Shop. Wenn Wetter oder Wasserstand den Fahrplan kurzfristig ändern, gilt die Seite des Anbieters. Mehr dazu in der {help|Hilfe}.',
  creditsTitle: 'Bildnachweis',
  creditsIntro: 'Die Fotos stammen von Mitwirkenden von Wikimedia Commons, unter den genannten Lizenzen; verkleinert und zugeschnitten.',
  cruisesLabel: 'Sonderfahrten',
  by: 'von',
};

const ABOUT_FR: AboutContent = frenchSpaces({
  eyebrow: 'À propos',
  title: 'À propos de Lacus',
  intro: 'Un seul horaire pour les bateaux des douze grands lacs suisses : chaque bateau public et chaque débarcadère, en une seule recherche.',
  pageTitle: 'À propos de Lacus : horaires des bateaux de douze lacs suisses — Lacus',
  description:
    'Ce qu’est Lacus, d’où viennent ses horaires, ses noms de bateaux, ses croisières et ses avis, et ce qu’il n’est pas : ni une compagnie de navigation, ni une billetterie.',
  whatTitle: 'Ce qu’est Lacus',
  what: [
    `Les horaires des bateaux de douze lacs suisses, réunis en un seul endroit : ${lakeList('fr')}. Cela représente environ 240 débarcadères et tous les bateaux publics qui les desservent, des bateaux à vapeur à roues aux navettes portuaires et aux bacs pour voitures. Choisissez deux débarcadères et une date pour voir les trajets entre les deux, directs ou avec changement.`,
    'Ce site propose la recherche de trajets, les départs du débarcadère principal de chaque lac et un {guides|guide de chaque lac}, en anglais, allemand, français, italien, arabe, japonais, chinois et hindi. Les apps Lacus pour iPhone et Android, bientôt disponibles, sont gratuites et sans compte ; elles ajoutent une carte 3D de chaque lac pour choisir les débarcadères, et les croisières spéciales de tous les lacs.',
  ],
  dataTitle: 'D’où viennent les données',
  data: [
    {
      label: 'Horaires',
      text: 'l’horaire officiel des transports publics suisses, publié par la Plateforme open data Mobilité Suisse ({otd|opentransportdata.swiss}). Il est vérifié chaque jour : une nouvelle saison ou un nouveau débarcadère apparaît dès que l’opérateur l’a publié. Toutes les heures sont indiquées en heure suisse.',
    },
    {
      label: 'Noms des bateaux',
      text: 'sur le lac des Quatre-Cantons, le lac de Zurich et le lac Léman, les opérateurs (SGV, ZSG et CGN) publient quel bateau assure chaque trajet chaque jour. Ailleurs, aucun bateau n’est indiqué : aucun n’est jamais deviné.',
    },
    {
      label: 'Croisières spéciales',
      text: 'les pages de croisières et d’événements des opérateurs eux-mêmes (SGV, ZSG, BSG, LNM, SGZ et Vorarlberg Lines), avec leurs propres titres, dates et prix. Un titre qu’un opérateur ne publie pas en français est notre traduction.',
    },
    {
      label: 'Avis et taxis-bateaux',
      text: 'uniquement ce que les opérateurs annoncent ou publient eux-mêmes, avec un lien vers leur page et la date de la dernière vérification.',
    },
    {
      label: 'Guides des lacs',
      text: 'rédigés d’après les pages officielles des opérateurs et l’horaire ; les trajets et le nombre de bateaux par jour de chaque guide sont établis d’après l’horaire lui-même.',
    },
    {
      label: 'Cartes',
      text: 'lacs et rives © {osm|contributeurs d’OpenStreetMap} ; altitudes tirées des Mapzen Terrain Tiles.',
    },
  ],
  notTitle: 'Ce que Lacus n’est pas',
  not: 'Ce site n’est pas celui d’une compagnie de navigation, et rien n’y est vendu. Les billets s’achètent auprès de l’opérateur qui exploite les bateaux de chaque lac ; chaque trajet renvoie à la boutique de l’opérateur. Quand la météo ou le niveau de l’eau modifie l’horaire à bref délai, c’est la page de l’opérateur qui fait foi. Plus de détails dans l’{help|aide}.',
  creditsTitle: 'Crédits photo',
  creditsIntro: 'Les photos proviennent de contributeurs de Wikimedia Commons, sous les licences indiquées ; elles ont été redimensionnées et recadrées.',
  cruisesLabel: 'Croisières',
  by: 'par',
} as AboutContent & Texts);

const ABOUT_IT: AboutContent = {
  eyebrow: 'Chi siamo',
  title: 'Informazioni su Lacus',
  intro: 'Un solo orario per i battelli dei dodici grandi laghi svizzeri: ogni battello pubblico e ogni approdo, in una sola ricerca.',
  pageTitle: 'Informazioni su Lacus: orari dei battelli di dodici laghi svizzeri — Lacus',
  description:
    'Cos’è Lacus, da dove vengono i suoi orari, i nomi dei battelli, le crociere e gli avvisi, e cosa non è: né una compagnia di navigazione né un negozio di biglietti.',
  whatTitle: 'Cos’è Lacus',
  what: [
    `Gli orari dei battelli di dodici laghi svizzeri, riuniti in un solo posto: ${lakeList('it')}. Sono circa 240 approdi e tutti i battelli pubblici che li servono, dai piroscafi a ruote alle navette portuali e ai traghetti per auto. Scegli due approdi e una data per vedere le corse tra i due, dirette o con cambi.`,
    'Questo sito offre la ricerca delle corse, le partenze dall’approdo principale di ogni lago e una {guides|guida per ogni lago}, in inglese, tedesco, francese, italiano, arabo, giapponese, cinese e hindi. Le app Lacus per iPhone e Android, in arrivo a breve, sono gratis e senza account; aggiungono una mappa 3D di ogni lago su cui scegliere gli approdi, e le crociere speciali di tutti i laghi.',
  ],
  dataTitle: 'Da dove vengono i dati',
  data: [
    {
      label: 'Orari',
      text: 'l’orario ufficiale dei trasporti pubblici svizzeri, pubblicato dalla Piattaforma open data Mobilità Svizzera ({otd|opentransportdata.swiss}). Viene controllato ogni giorno, quindi una nuova stagione o un nuovo approdo compare appena l’operatore lo pubblica. Tutti gli orari sono nell’ora svizzera.',
    },
    {
      label: 'Nomi dei battelli',
      text: 'sul lago dei Quattro Cantoni, sul lago di Zurigo e sul lago Lemano gli operatori (SGV, ZSG e CGN) pubblicano quale battello effettua ogni corsa ogni giorno. Altrove non è indicato nessun battello: non se ne tira mai a indovinare uno.',
    },
    {
      label: 'Crociere speciali',
      text: 'le pagine delle crociere e degli eventi degli operatori stessi (SGV, ZSG, BSG, LNM, SGZ e Vorarlberg Lines), con i loro titoli, date e prezzi. Un titolo che un operatore non pubblica in italiano è una nostra traduzione.',
    },
    {
      label: 'Avvisi e taxi d’acqua',
      text: 'solo ciò che gli operatori annunciano o pubblicano direttamente, con un link alla loro pagina e la data dell’ultimo controllo.',
    },
    {
      label: 'Guide dei laghi',
      text: 'scritte in base alle pagine ufficiali degli operatori e all’orario; le corse e il numero di battelli al giorno di ogni guida sono ricavati dall’orario stesso.',
    },
    {
      label: 'Mappe',
      text: 'laghi e rive © {osm|contributori di OpenStreetMap}; altitudini da Mapzen Terrain Tiles.',
    },
  ],
  notTitle: 'Cosa Lacus non è',
  not: 'Questo non è il sito di una compagnia di navigazione, e qui non si vende nulla. I biglietti si comprano presso l’operatore che gestisce i battelli di ogni lago; ogni corsa rimanda al suo negozio online. Quando il tempo o il livello dell’acqua cambiano l’orario all’ultimo momento, fa fede la pagina dell’operatore. Maggiori informazioni nella pagina {help|Aiuto}.',
  creditsTitle: 'Crediti fotografici',
  creditsIntro: 'Le foto sono di contributori di Wikimedia Commons, con le licenze indicate; ridimensionate e ritagliate.',
  cruisesLabel: 'Crociere',
  by: 'di',
};

export const ABOUT: Record<UiLang, AboutContent> = {
  en: ABOUT_EN,
  de: ABOUT_DE,
  fr: ABOUT_FR,
  it: ABOUT_IT,
  ar: AR.about(lakeList('ar')),
  ja: JA.about(lakeList('ja')),
  zh: ZH.about(lakeList('zh')),
  hi: HI.about(lakeList('hi')),
};

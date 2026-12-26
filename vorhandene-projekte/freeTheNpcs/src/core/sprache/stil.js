// Stil: Füllwörter, Anrede, Redensarten, Zögern, Rausch, Nachfragepartikel; Längenbudget und Sauberkeitsprüfung.
// Dazu sage(): kurze Sprechblasen außerhalb der Gespräche (Einladung, Handel, Rempler) im Ton des Sprechers.
import { klein, gross } from './grammatik.js';
import { profil } from './profil.js';
import { h32, anteil } from './zufall.js';
import { KATER, ENTZUG, formGrundSaetze } from './bau-m2.js';

const hatM = (n, id) => !!n?.marotten?.some((q) => q.id === id);
// Leichtes Lallen, gut lesbar: nur in eigenen Sätzen, nie in wörtlich übernommenem Inhalt
const lallen = (s) => s.replace(/\bnicht\b/g, 'nich').replace(/\bist\b/g, 'is').replace(/\bhabe\b/g, 'hab').replace(/\beinen\b/g, '’nen').replace(/\bgerade\b/g, 'grade');

// Schreibweisen eines wörtlich übernommenen Inhalts: wie geliefert, ohne Schlusszeichen, mit kleinem oder großem Anfang
const fassungen = (e0) => (e0 ? [e0, e0.replace(/[.!?]$/, '')].flatMap((x) => [x, x[0].toLowerCase() + x.slice(1), x[0].toUpperCase() + x.slice(1)]).filter((e) => e.length > 3) : []);
export const enthaelt = (s, e0) => fassungen(e0).some((e) => s.includes(e));
// Geschlechtliche Pronomen für Bewohner: Wortgrenzen statt Leerzeichen, klein überall, groß am Satzanfang (Er, Sie, Seine …).
// Erlaubt bleiben „sein“ als Infinitiv („freundlich sein“; nur „sein“ vor einem Hauptwort zählt) und „Ihr“ als Anrede der Mehrzahl am Satzanfang.
const NB = '(?<![\\p{L}\\p{N}])', NE = '(?![\\p{L}\\p{N}])';
export const GENDERED = [
  new RegExp(`${NB}(er|sie|ihn|ihm|ihr|ihre|ihren|ihrem|ihrer|ihnen|seine|seinen|seinem|seiner)${NE}`, 'u'),
  new RegExp(`${NB}sein(?=\\s+\\p{Lu})`, 'u'),
  new RegExp(`(?:^|[.!?…:„“"–—])\\s*(Er|Sie|Ihn|Ihm|Ihre|Ihren|Ihrem|Ihrer|Ihnen|Seine|Seinen|Seinem|Seiner|Sein)${NE}`, 'u'),
];
// Prüft eine fertige Zeile. eingebettet: wörtlich übernommene Inhalte, die nicht vom Sprachkern stammen.
export function sauber(text, eingebettet = []) {
  if (typeof text !== 'string' || text.length < 2 || text.length > 220) return false;
  if (/undefined|null|NaN|\[object|\{|\}|\$/.test(text) || / {2}| [,.!?:;]|,,|\.\.(?!\.)|^[ ,]/.test(text)) return false;
  if (!/[.!?…“"]$/.test(text)) return false;
  // doppeltes Wort nur innerhalb eines Satzes („ich ich“), nicht über die Satzgrenze („… ich. Ich …“)
  for (const teil of text.split(/[.!?…:]\s/)) {
    const w = teil.toLowerCase().replace(/[„“",.!?:;–—…()]/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 1; i < w.length; i++) if (w[i] === w[i - 1] && !['ha', 'hihi', 'na', 'la'].includes(w[i])) return false;
  }
  let rest = ` ${text} `;
  // wörtliche Inhalte auch mit anderem Anfangsbuchstaben oder ohne Schlusszeichen herausnehmen
  for (const e0 of eingebettet) for (const e of fassungen(e0)) rest = rest.split(e).join(' ');
  rest = rest.replace(/„[^“]*“/g, ' ');
  return !GENDERED.some((g) => g.test(rest));
}

const anfang = (s, namen) => klein(s, namen);
const LEICHT = ['ach', 'na', 'also', 'tja', 'hm', 'na ja', 'nun', 'ach ja', 'mensch', 'oh'];
// Setzt die Anrede vor das Schlusszeichen eines Satzes
const mitAnrede = (s, name) => (s.includes(name) || /[“:]/.test(s.slice(-3)) || s.includes(':') ? null : s.replace(/([.!?])$/, `, ${name}$1`));

// Fügt die Teile zusammen und schmückt sie nach dem Profil. teile: { reaktion, uebergang, kern, zusatz }
export function zusammen(teile, K, budget) {
  const { P, L } = K, namen = [...K.namen, ...(K.nomen ?? [])];
  const reaktion = [...(teile.reaktion ?? [])], kern = [...(teile.kern ?? [])].filter(Boolean), zusatz = [...(teile.zusatz ?? [])];
  if (kern.length && teile.uebergang && /^Und, /.test(kern[0])) kern[0] = gross(kern[0].slice(5));
  // beginnt der Kern mit einem wörtlich übernommenen Inhalt, bleibt sein Anfang unangetastet
  const fest0 = kern.length && (teile.eingebettet ?? []).some((e) => e && kern[0].startsWith(e.slice(0, Math.min(12, e.length))));
  // Übergang: vor einer Frage mit Doppelpunkt („Was ich noch sagen wollte: Macht …?“), nie doppelt „Ach, …, ach“
  const ue = teile.uebergang && kern.length && kern[0].endsWith('?') && !teile.uebergang.endsWith(':') && !/^(Und|Ach, und|Apropos)$/.test(teile.uebergang) ? `${teile.uebergang}:` : teile.uebergang;
  // Einleitungen nur, wenn noch Platz im Längenbudget ist
  const platz = (n) => [...reaktion, ...kern].join(' ').length + n <= budget;
  if (ue && platz(ue.length + 2) && !(fest0 && !ue.endsWith(':')) && !(ue.endsWith(':') && kern[0].includes(':')) && !(/^(Ach|Na|Oh)\b/.test(ue) && /^(Ach|Na|Oh)\b/.test(kern[0]))) kern[0] = ue.endsWith(':') ? `${ue} ${kern[0]}` : `${ue}, ${anfang(kern[0], namen)}`;
  // Schmuck: höchstens zwei Dinge pro Zeile, damit es nicht überladen wirkt
  let deko = 0;
  const erster = reaktion.length ? reaktion : kern, EIN = /^(Ach|Na|Tja|Hm|Oh|Hey|Also|Übrigens|Apropos|Ganz|Wo|Anderes|Was ich)\b/;
  // nicht vor einen Satz, der schon eine Einleitung mit Komma hat („Ich sag dir, …“, „Unter uns, …“)
  const davor = (l, w) => { if (l[0].toLowerCase().startsWith(w.toLowerCase()) || /^(\S+ ){0,3}\S+[,:]/.test(l[0])) return false; l[0] = `${gross(w)}, ${anfang(l[0], namen)}`; deko++; return true; };
  if (erster.length && !teile.ohneFueller && !(fest0 && erster === kern) && teile.bezugArt !== 'gegengruss' && !EIN.test(erster[0])) {
    if (L.verlegen && K.ob(0.6, 'st-verl')) davor(erster, K.w('st-zoeg', ['Ähm', 'Also, äh', 'Na ja, ähm']));
    else if (L.rausch > 0.15 && erster[0].split(/(?<=[.!?])\s/)[0].length > 25 && K.ob(0.3 + L.rausch, 'st-rausch')) davor(erster, K.w('st-rs', ['Also, ganz ehrlich', 'Hör mal', 'Weißte was']));
  }
  // das eigene Lieblingswort vor einer eigenen Aussage (nicht vor Fragen, Zitaten oder Reaktionen): daran erkennt man den Sprecher
  if (!deko && !teile.ohneFueller && !['verabschieden', 'gruessen'].includes(teile.akt) && kern[0] && !fest0 && !teile.uebergang && /^[^?]*[.!]$/.test(kern[0].split(/(?<=[.!?])\s/)[0]) && !EIN.test(kern[0]) && !/„/.test(kern[0].slice(0, 20)) && !(/^(nun gut|na schön|nun ja)$/i.test(P.fueller[0]) && (!reaktion.length || teile.bezugArt === 'gegengruss')) && K.ob(0.35 + P.redselig * 0.25, 'st-sig')) davor(kern, P.fueller[0]);
  // sonst leichte Füllwörter („Also, …“) vor Reaktion oder Kern
  else if (!deko && erster.length && !teile.ohneFueller && !(erster === kern && teile.akt === 'verabschieden') && !(fest0 && erster === kern) && teile.bezugArt !== 'gegengruss' && !EIN.test(erster[0]) && K.ob(0.1 + P.redselig * 0.15 + (P.temp === 'knapp' ? 0.1 : 0), 'st-fuell')) {
    const fw = erster === reaktion ? P.fueller.slice(1).filter((x) => LEICHT.includes(x)) : P.fueller.slice(1).filter((x) => !erster[0].endsWith('?') || ['sag mal', 'na', 'also', 'hey', 'du', 'ach', 'oh'].includes(x));
    if (fw.length && !(erster === reaktion && /^(Oje|Hihi|Haha|Ja|Nein|Genau|Stimmt|Danke|Und wie|Respekt|Nicht im Ernst|Ach was|Was|Wie|Warum|Wo|Ich lach)\b/.test(erster[0]))) davor(erster, K.w('st-f', fw));
  }
  // Nervöses Stocken am Satzanfang
  if ((K.sp.feelings?.angst ?? 0) > 40 && !fest0 && kern[0]?.startsWith('Ich ') && K.ob(0.5, 'st-stock')) kern[0] = `Ich … ${kern[0][0].toLowerCase()}${kern[0].slice(1)}`;
  // Nachfragepartikel ("…, ne?") bei kurzen Aussagen gesprächiger Leute
  const li = kern.length - 1;
  if (li >= 0 && teile.akt === 'erzaehlen' && kern[li].endsWith('.') && kern[li].length < 55 && K.ob(P.fragelust * 0.35, 'st-tag')) { kern[li] = kern[li].replace(/\.$/, `, ${P.R.frage}?`); teile.frage = teile.frage ?? 'meinung'; }
  // Anrede
  const alle = () => [...reaktion, ...kern, ...zusatz];
  if (K.an && !teile.ohneAnrede && !alle().some((s) => s.includes(K.an)) && K.ob(P.anrede * (L.stufe === 'fremd' ? 0.6 : 1) * (L.vorsichtig ? 0.5 : 1), 'st-an')) {
    const ziel = kern.findIndex((s) => s.endsWith('?')), i = ziel >= 0 ? ziel : 0, fest = (teile.eingebettet ?? []).some((e) => kern[i] && enthaelt(kern[i], e));
    let s = kern[i] && !fest && mitAnrede(kern[i], K.an);
    // wer Namen vergisst, verbessert sich mitten in der Anrede
    if (s && hatM(K.sp, 'namensvergesser') && K.ob(0.3, 'st-nv')) { const w = K.w('st-nvw', K.namen.filter((x) => x !== K.sp.name && x !== K.an && x !== 'Kleinfeld' && !alle().some((y) => y.includes(x)))); if (w) s = s.replace(new RegExp(`, ${K.an}([.!?])$`), `, ${w} – äh, ${K.an}$1`); }
    if (s) { kern[i] = s; deko++; }
  }
  const eigen = !['gruessen', 'verabschieden', 'aussage'].includes(teile.akt) && !teile.nurReaktion;
  // Kater und Entzug: kurz angebunden und gereizt
  if ((L.kater || L.entzug > 0.3) && eigen) {
    if (kern.length > 1 && !/[:?]$/.test(kern[0])) kern.length = 1;
    if (K.ob(0.5, 'st-kat')) zusatz.push(K.w(L.kater ? 'st-kat' : 'st-ent', L.kater ? KATER : ENTZUG));
  }
  // glaubt, das Gegenüber mag einen nicht: vorsichtig und höflich
  if (L.vorsichtig && eigen && kern.length && !teile.uebergang && !fest0 && platz(45) && K.ob(0.45, 'st-vors')) kern[0] = `${K.w('st-vors', ['Ich will dich nicht lange aufhalten, aber:', 'Darf ich kurz was sagen?', 'Entschuldige, wenn ich störe.', 'Nur ganz kurz:'])} ${kern[0]}`;
  // Rausch: lockerer und ehrlicher
  if (L.rausch > 0.2 && eigen && !kern.at(-1)?.endsWith('?') && !['gruessen', 'verabschieden'].includes(teile.akt) && K.ob(0.4, 'st-ehrl')) zusatz.push(K.w(`st-ehrl${Math.sign(Math.round((L.zuneigung ?? 0) / 20))}`, (L.zuneigung ?? 0) > 20 ? ['Ich mag dich, weißt du das eigentlich?', 'Du bist echt in Ordnung, das muss mal gesagt werden.'] : (L.zuneigung ?? 0) < -5 ? ['Ehrlich, manchmal gehst du mir auf die Nerven.', 'Ich sag’s jetzt einfach: Du bist mir manchmal zu ernst.'] : ['Ich sag dir das jetzt einfach mal.', 'Heute bin ich mal ganz ehrlich.']));
  // wer Stille nicht aushält, redet weiter
  if (hatM(K.sp, 'plappermaul') && eigen && !kern.at(-1)?.endsWith('?') && K.ob(0.3, 'st-plapp')) zusatz.push(K.w('st-plapp', ['Ach, ich rede schon wieder ohne Punkt und Komma.', 'Und dann wollte ich noch was erzählen, aber das hebe ich mir auf.', 'Wo war ich? Ach ja, egal.', 'Entschuldige, ich rede und rede.', 'Ich könnte ewig so weiterreden.', ...(['erzaehlen', 'klagen', 'anvertrauen'].includes(teile.akt) ? ['Davon könnte ich dir stundenlang erzählen.', 'Aber genug von mir.'] : []), 'Und das ist noch nicht alles, aber egal.']));
  // wer bei der Arbeit summt, summt auch mal vor dem Reden
  if (hatM(K.sp, 'brummer') && erster.length && erster === kern && teile.akt !== 'verabschieden' && !teile.nurReaktion && K.ob(K.sp.action === 'work' ? 0.25 : 0.1, 'st-brumm')) erster[0] = `${K.w('st-brumm', ['Hm-hm-hmm …', 'Dum-di-dum …', 'Lalala …'])} ${erster[0]}`;
  // Redensart des Sprechers
  if (deko < 2 && P.marotten.length && !teile.ohneMarotte && !kern.some((x) => /„/.test(x) || (teile.eingebettet ?? []).some((e) => e && enthaelt(x, e))) && !kern.at(-1)?.endsWith('?') && K.ob(0.07 + (P.redselig > 0.6 ? 0.05 : 0), 'st-mar')) zusatz.push(K.w('st-m', P.marotten));
  if (L.rausch > 0.35 && K.ob(0.4, 'st-hicks')) zusatz.push(K.w('st-h', ['Hicks.', 'Prost!']));
  // Längenbudget: zuerst Zusätze, dann weitere Kernsätze, dann zweite Reaktionssätze kürzen
  // Dieselbe Einleitung (Ach, Na, Also …) nicht zweimal in einer Zeile
  const auf = new Set();
  for (const l of [reaktion, kern]) for (let i = 0; i < l.length; i++) {
    const m = /^(Ach|Na|Also|Tja|Hm|Oh|Übrigens|Mensch),? /.exec(l[i] ?? '');
    if (!m) continue;
    if (auf.has(m[1]) && l[i].length > m[0].length + 2) l[i] = gross(l[i].slice(m[0].length).replace(/^(ja|so|übrigens),? /, ''));
    auf.add(m[1]);
  }
  if (L.rausch > 0.3) { const fest = (s) => (teile.eingebettet ?? []).some((e) => e && enthaelt(s, e)); for (const l of [reaktion, kern, zusatz]) for (let i = 0; i < l.length; i++) if (!fest(l[i]) && !/„/.test(l[i])) l[i] = lallen(l[i]); }
  const text = () => [...reaktion, ...kern, ...zusatz].join(' ');
  while (text().length > budget && zusatz.length) zusatz.pop();
  // ein Kernsatz fällt nur weg, wenn danach keine bloße Einleitung („Weißt du was?“) übrig bleibt
  while (text().length > budget && kern.length > 1 && !/(\?|:)$/.test(kern[kern.length - 2]) ) kern.pop();
  while (text().length > budget && reaktion.length > 1) reaktion.pop();
  // lieber nur der erste Satz der Reaktion als gar keine
  if (text().length > budget && reaktion.length === 1) { const r1 = reaktion[0].split(/(?<=[.!?])\s/)[0]; if (r1 !== reaktion[0] && !/[:]$/.test(r1)) reaktion[0] = r1; }
  // eine Antwort auf eine Frage bleibt; dann fällt eher der eigene Inhalt weg
  if (text().length > budget && reaktion.length && kern.length) { if (teile.bezugArt === 'antwort' && reaktion.join(' ').length <= budget) { kern.length = 0; zusatz.length = 0; teile.nurReaktion = true; } else { reaktion.length = 0; teile.ohneReaktion = true; } }
  return text();
}

// ---------- Sprechblasen außerhalb von Gesprächen ----------
const KURZ = {
  zusage: ['Gerne, bis dann!', 'Klar, ich komme!', 'Ja, das passt mir gut.', 'Abgemacht!', 'Da bin ich dabei!', 'Gern, ich freu mich.', 'Mach ich!', 'Na klar!'],
  absage: ['Heute lieber nicht.', 'Tut mir leid, ich kann nicht.', 'Ein andermal vielleicht.', 'Da muss ich passen.', 'Heute wird das nichts.', 'Nee, lass mal.'],
  dank: ['Oh, danke!', 'Das wäre doch nicht nötig gewesen!', 'Wie lieb von dir!', 'Danke schön!', 'Da freu ich mich aber!', 'Das ist ja nett!'],
  ankunft: ['Schön, dass du da bist!', 'Da bist du ja!', 'Na, pünktlich!', 'Hier bin ich!', 'Schön, dich zu sehen!', 'Da sind wir ja.'],
  empoert: ['Hey! Spinnst du?', 'Pass doch auf!', 'Unverschämt!', 'Geht’s noch?', 'Was soll das denn?', 'Aua! Mensch!'],
  ja: ['Abgemacht!', 'Gut, tauschen wir.', 'Einverstanden.', 'Na gut, machen wir.', 'Passt.'],
  nein: ['Lieber nicht.', 'Den behalte ich.', 'Nee, lass mal.', 'Kein Interesse.'],
  gruss: ['Schön, dich zu sehen!', 'Na, alles gut?', 'Hallo du!', 'Hey, schön!', 'Na, da bist du ja!', 'Ach, wie schön!'],
};
// Sprechblasen mit Inhalt (Betrag, Ort, Uhrzeit, Ding): c = ctx der Aufrufstelle
const MIT = {
  leihbitte: (c) => [`${c.an}, könntest du mir ${c.betrag} € leihen?`, `Ich bin gerade knapp, ${c.an}. Hättest du ${c.betrag} € für mich?`, `Kannst du mir mit ${c.betrag} € aushelfen, ${c.an}?`, `Ich bräuchte ${c.betrag} €. Hilfst du mir aus?`, `Sag mal, ${c.an}, hast du ${c.betrag} € übrig? Ich zahle es zurück.`],
  leihen: () => ['Klar, hier. Gib es mir bald zurück.', 'Gern, das geht schon in Ordnung.', 'Ich vertraue dir, hier bitte.', 'Hier, und lass dir nicht zu lange Zeit.', 'Na klar, dafür sind Nachbarn da.'],
  leihdank: () => ['Danke, ich zahle es zurück!', 'Du rettest mich, danke!', 'Vielen Dank, das vergesse ich nicht.', 'Danke, du bekommst es bald wieder.'],
  zurueck: (c) => [`Hier, ${c.an}, deine ${c.betrag} € mit Dank.`, `Deine ${c.betrag} €, ${c.an}. Danke fürs Aushelfen!`, `So, die ${c.betrag} € zurück. Danke dir!`],
  anstaendig: () => ['Danke, das ist anständig.', 'Auf dich ist Verlass.', 'Danke, das rechne ich dir hoch an.'],
  fest: (c) => [`${c.an}, ich gebe ${c.wo} ein Fest. Kommst du?`, `Ich feiere ${c.wo}, ${c.an}. Bist du dabei?`, `Kommst du zu meinem Fest ${c.wo}, ${c.an}?`, `${c.an}, ${c.wo} gibt es ein Fest. Du kommst doch?`],
  festja: () => ['Ein Fest? Gerne!', 'Da komme ich bestimmt!', 'Ein Fest, wie schön! Ich bin dabei.', 'Da lass ich mich nicht zweimal bitten!'],
  treffen: (c) => [`Hast du um ${c.zeit} Zeit? Ich bin ${c.wo}.`, `Wollen wir uns um ${c.zeit} ${c.wo} treffen, ${c.an}?`, `Komm doch um ${c.zeit} ${c.wohin}, ${c.an}!`, `Sehen wir uns um ${c.zeit} ${c.wo}?`],
  geschenk: (c) => [`Für dich, ${c.an}!`, 'Hier, das habe ich für dich.', 'Eine kleine Freude für dich!', 'Schau mal, das ist für dich.'],
  angebot: (c) => [`${c.lob} für ${c.preis} €, ${c.an}? Selbst gemacht.`, `Für ${c.preis} € bekommst du ${c.ding}, ${c.an}.`, `${c.an}, ich hätte etwas für dich: ${c.ding} für ${c.preis} €.`, `Magst du ${c.ding}? ${c.preis} €, weil du es bist.`],
  feilschen: () => ['Na gut, ein Stück komme ich dir entgegen.', 'Hm, ganz billig gebe ich es nicht her.', 'Wie wäre es mit der Mitte?', 'Für dich mache ich einen Sonderpreis.'],
  handeln: () => ['Ein bisschen weniger, oder?', 'So viel ist es mir nicht wert.', 'Da geht doch noch was, oder?', 'Ist das nicht ein bisschen viel?'],
  kauf: () => ['Abgemacht!', 'Gut, das nehme ich.', 'Einverstanden, hier ist das Geld.', 'Gekauft!'],
  verkauft: () => ['Danke, das Geld kann ich brauchen.', 'Gern geschehen!', 'Guter Handel!', 'Lass es dir schmecken!'],
  zuteuer: () => ['Das ist mir zu teuer.', 'Lieber nicht.', 'Heute nicht, tut mir leid.', 'Dafür ist mir das Geld zu schade.'],
  tausch: (c) => [`Tauschen wir, ${c.an}? Ich hätte gern ${c.will}.`, `${c.an}, magst du ${c.will} gegen ${c.gebe} tauschen?`, `Ich gebe dir ${c.gebe} für ${c.will}. Einverstanden?`],
  schenken: (c) => [`Nimm ${c.ding}, ${c.an}, ich schenke es dir.`, `Ach, nimm ${c.ding} einfach so.`, `${c.ding}? Das schenke ich dir.`],
  ermahnen: (c) => [c.an ? `${c.an}, das gehört sich nicht.` : 'Das gehört sich nicht!', 'So etwas macht man nicht!', 'Das war nicht in Ordnung!'],
  abwehr: () => ['Lass mich!', 'Nicht jetzt!', 'Lass mich in Ruhe!'],
  berichtigen: () => ['So war das nicht!', 'Moment, das war anders!', 'Das hast du falsch in Erinnerung!'],
  // mit Grund, wenn es einen gibt
  schlechtdrauf: (c) => { const g = formGrundSaetze(c.gruende ?? []).map((x) => `Heute ist nicht mein Tag, ${x}.`); return g.length ? g : ['Heute bin ich nicht gut drauf.', 'Heute geht mir alles auf die Nerven.', 'Was für ein Tag, ich sag’s dir.']; },
  summen: () => ['Hm-hm-hmm …', 'Dum-di-dum …', 'Lalala …', 'Hmmm, hm-hm …'],
  selbstlachen: () => ['Hihi, der war gut!', 'Haha, ich kann nicht mehr!', 'Hihi, köstlich!', 'Ha, der war wirklich gut!'],
  gerede: (c) => (c.gut ? [`${c.wer} sagt, du bist nett.`, `${c.wer} hat nur Gutes über dich erzählt.`, `Von ${c.wer} hört man, du bist nett.`] : [`${c.wer} hat von dir erzählt…`, `${c.wer} hat über dich geredet.`, `Pass auf, ${c.wer} redet über dich.`]),
};
const KNAPP = { zusage: ['Gut.', 'Meinetwegen.', 'Ja.'], absage: ['Nein.', 'Keine Zeit.', 'Ohne mich.'], dank: ['Danke.', 'Hm, danke.'], gruss: ['Tag.', 'Na.'] };
// Formuliert eine Sprechblase im Ton des Sprechers; ohne passenden Fall bleibt der Text bis auf eine Anrede gleich
export function sage(state, n, txt, ctx = {}) {
  if (!state || state.settings?.sprache === 'einfach' || !n?.name) return txt;
  const S = (state.sprache ??= {}), z = ((S.blasen ??= {})[n.name] ??= { n: 0, zuletzt: [] }), P = profil(n, state);
  const seed = h32(n.name, state.t, z.n++, ctx.akt ?? '');
  const st = (state.spracheStats ??= { zeilen: 0, fallback: 0 }); st.blasen = (st.blasen || 0) + 1;
  let out = txt;
  const liste = (P.temp === 'knapp' && KNAPP[ctx.akt]) || KURZ[ctx.akt] || MIT[ctx.akt]?.(ctx);
  if (liste) {
    const frei = liste.filter((x) => !z.zuletzt.includes(x)), pool = frei.length ? frei : liste;
    out = pool[h32(seed, 'k') % pool.length];
    z.zuletzt.push(out); if (z.zuletzt.length > Math.min(4, liste.length - 1)) z.zuletzt.shift();
  }
  if (ctx.an && !out.includes(ctx.an) && anteil(seed, 'an') < P.anrede * 0.6 && /[.!?]$/.test(out) && !out.includes(':')) out = out.replace(/([.!?])$/, `, ${ctx.an}$1`);
  return sauber(out) ? out : txt;
}

// Satzbau für Menschlicher Teil 2 und Rauschmittel: Wetter, Sticheleien über Eigenheiten, Lieblingsgeschichte, falscher Name,
// Sammelwunsch, Hilfe, Aussprache, spontane Laune, Sorge ums Trinken und die Antwort darauf. Dazu Tagesform in Worten.
import { satz } from './grammatik.js';

// ---------- Wetter ----------
const WETTER = {
  sonnig: { satz: ['Herrliches Wetter heute!', 'Die Sonne tut richtig gut.', 'Bei dem Wetter geht einem das Herz auf.', 'So ein Sonnentag ist ein Geschenk.', 'Endlich mal ein richtig heller Tag.', 'Was für ein blauer Himmel heute!'], lieb: ['So ein Wetter könnte ich jeden Tag haben.', 'Sonne ist mein Wetter, da blühe ich auf.'] },
  bewoelkt: { satz: ['Grau in grau heute.', 'Mal sehen, ob es noch aufklart.', 'Der Himmel hängt heute ganz schön tief.', 'Nicht Fisch, nicht Fleisch, dieses Wetter.', 'Die Wolken wollen heute gar nicht weiterziehen.'], lieb: ['Ich mag es, wenn es so bedeckt ist. Nicht zu warm, nicht zu kalt.'] },
  regen: { satz: ['Dieser Regen hört gar nicht mehr auf.', 'Bei dem Regen jagt man keinen Hund vor die Tür.', 'Ein Tag für drinnen.', 'Ganz schön nass heute.', 'Ich bin auf dem Weg hierher klatschnass geworden.'], lang: ['Es regnet jetzt schon seit Tagen.', 'So viel Regen am Stück hatten wir lange nicht.'], lieb: ['Ich mag ja Regen. Da riecht alles so frisch.', 'Andere schimpfen, aber ich gehe gern im Regen raus.', 'Ich liebe dieses Prasseln auf dem Dach.'] },
  sturm: { satz: ['Hörst du den Sturm? Das pfeift richtig.', 'Bei dem Sturm bleibe ich lieber drinnen.', 'Hoffentlich hält mein Dach.', 'Was für ein Wind heute!', 'Der Sturm hat heute Nacht ganz schön an den Fenstern gerüttelt.'], lieb: ['Ich mag Sturm, ehrlich. Da fühlt man sich lebendig.'] },
  nebel: { satz: ['Man sieht die Hand vor Augen nicht.', 'Dieser Nebel ist mir unheimlich.', 'Im Nebel verläuft man sich leicht.', 'Alles ist so still im Nebel.', 'Heute Morgen habe ich kaum das Nachbarhaus gesehen.'], lieb: ['Ich mag den Nebel. Da ist alles so gedämpft.'] },
};
const SCHLECHT = ['Mir schlägt das Wetter heute aufs Gemüt.', 'Bei so einem Wetter bin ich zu nichts zu gebrauchen.', 'Ich spüre das Wetter in allen Knochen.'];
export const wetterGut = (f) => f.liebling || (f.wetter === 'regen' && f.regenfreund) ? 1 : f.wetter === 'sonnig' ? 1 : f.wetter === 'bewoelkt' ? 0 : -1;
function wetter(f, K) {
  const W = WETTER[f.wetter] ?? WETTER.bewoelkt, mag = f.liebling || (f.wetter === 'regen' && f.regenfreund);
  const out = [K.w(`m2-we-${f.wetter}-${mag}`, mag ? W.lieb : f.seit >= 2 && W.lang ? [...W.satz, ...W.lang] : W.satz)];
  // war das Wetter schon Thema, wird es als Nachtrag angekündigt
  if (K.g?.turns?.some((m) => m.fakten?.some((x) => x.art === 'wetter'))) out.unshift(K.w('m2-we-noch', ['Ich muss es noch mal sagen:', 'Ich komme nicht drüber weg:', 'Noch mal zum Wetter:']));
  if (f.schlecht && !mag) out.push(K.w('m2-we-schl', SCHLECHT));
  else if (K.ob(0.45, 'm2-we-f')) out.push(K.w(`m2-we-f${wetterGut(f)}`, wetterGut(f) > 0 ? ['Was machst du bei so einem Wetter?', 'Gehst du nachher noch raus?', 'Da muss man doch raus, oder?'] : ['Wie hältst du es bei dem Wetter aus?', 'Magst du so ein Wetter?', 'Bleibst du heute lieber drinnen?']));
  return out;
}

// Wetter in der Plauderei (aus dem eigenen Stoff): wie oben, mit dem Geschmack des Sprechers
export function wetterSaetze(f0, K) {
  if (!WETTER[f0.wetter]) return null;
  const sp = K.sp, f = { ...f0, liebling: f0.liebling ?? sp.lieblingswetter === f0.wetter, regenfreund: f0.regenfreund ?? !!sp.marotten?.some((q) => q.id === 'regenfreund'), seit: f0.seit ?? Math.floor((K.state.t - (K.state.wetter?.seit ?? K.state.t)) / 1440) };
  return wetter(f, K).filter((s) => !s.endsWith(':')).slice(0, 1);
}

// ---------- Sticheleien über Eigenheiten ----------
const NECK = {
  unpuenktlich: [['Na, auch schon da?', 'Wie immer auf den letzten Drücker, was?', 'Bei dir geht die Uhr wohl anders.'], ['Pünktlich ist anders.', 'Auf dich muss man immer warten.', 'Kommst du eigentlich jemals pünktlich?']],
  traeumer: [['Du hast es wieder nicht eilig, was?', 'Immer mit der Ruhe, was?', 'Schön gemächlich, wie immer.'], ['Kommst du heute noch in die Gänge?', 'Bei deinem Tempo wird es Abend.']],
  brummer: [['Dein Summen höre ich bis hierher.', 'Was war das vorhin für eine Melodie?', 'Ohne dein Summen wäre es richtig still bei der Arbeit.'], ['Du summst schon wieder.', 'Dein Gesumme geht mir nicht mehr aus dem Kopf.']],
  sammler: [['Und, wie läuft die Sammlung?', 'Hast du wieder was für deine Sammlung gefunden?'], ['Dein Sammeleifer ist mir ein Rätsel.', 'Wozu brauchst du eigentlich so viel davon?']],
  erzaehler: [['Erzählst du mir heute wieder deine Geschichte?', 'Deine Geschichte kenne ich bald auswendig.'], ['Bitte nicht schon wieder die Geschichte.', 'Die Geschichte kenne ich inzwischen.']],
  plappermaul: [['Dir fällt immer etwas zu sagen ein.', 'Mit dir wird es nie still.'], ['Du schweigst wirklich nie, oder?', 'Mal fünf Minuten Ruhe, ginge das?']],
  aberglaeubisch: [['Hoffentlich ist heute kein Unglückstag für dich.', 'Klopf auf Holz, ja?'], ['Du und deine Unglückstage.', 'Glaubst du immer noch an Unglückstage?']],
  selbstlacher: [['Du lachst ja schon, bevor der Witz zu Ende ist.', 'Über deine Witze lachst du am lautesten.'], ['War das eben ein Witz? Gelacht hast nur du.', 'Gut, dass du dich selbst so lustig findest.']],
  empfindlich: [['Jetzt werd nicht gleich rot.', 'Keine Sorge, das merkt keiner.'], ['Du wirst ja schon wieder rot.', 'Sei doch nicht immer gleich verlegen.']],
  unrastig: [['Schon wieder was Neues angefangen?', 'Dir wird auch schnell langweilig, was?'], ['Bleib doch mal bei einer Sache.', 'Du hältst es nirgends lange aus.']],
  ordentlich: [['Bei dir liegt alles am rechten Platz.', 'So ordentlich wie du bin ich nie.'], ['Du räumst sogar auf, wenn niemand hinsieht.', 'Muss bei dir immer alles so genau zugehen?']],
  namensvergesser: [['Na, weißt du heute noch, wie ich heiße?', 'Namen sind nicht deine Stärke, was?'], ['Mein Name ist nicht so schwer, ehrlich.', 'Merkst du dir meinen Namen diesmal?']],
  fruehvogel: [['Du bist ja wieder vor allen wach.', 'Morgens bist du nicht zu bremsen.'], ['Wie kann man so früh schon so munter aussehen?', 'Dein Frühaufstehen ist mir unheimlich.']],
  nachteule: [['Abends blühst du richtig auf.', 'Warst du wieder die halbe Nacht wach?'], ['Morgens bist du nicht ansprechbar.', 'Geh doch mal früher ins Bett.']],
  unterbrecher: [['Lässt du mich heute mal ausreden?', 'Bei dir kommt man kaum zu Wort.'], ['Du fällst mir dauernd ins Wort.', 'Lass mich doch mal ausreden.']],
  regenfreund: [['Bei Regen strahlst du ja richtig.', 'Pfützen sind dein Revier, was?'], ['Wie kann man nur Regen mögen?', 'Du und dein Regen.']],
};
function neck(f, K) {
  const L = NECK[f.id] ?? [['Du bist schon eine Marke.'], ['Du bist manchmal schon anstrengend.']], s = f.sting ? 1 : 0;
  const out = [K.w(`m2-nk-${f.id}-${s}`, L[s])];
  if (f.sting || K.ob(0.6, 'm2-nk-z')) out.push(K.w(`m2-nk-z${s}`, s ? ['Das nervt ein bisschen, ehrlich.', 'Das muss ich mal loswerden.', 'Tut mir leid, aber das stört mich.'] : ['Ist nicht böse gemeint.', 'Ich mag das ja an dir.', 'Das gehört eben zu dir.']));
  return out;
}

// ---------- Lieblingsgeschichte ----------
const GESCHICHTE = [
  ['Einmal habe ich im Nebel den Heimweg nicht gefunden.', ['Dreimal bin ich an derselben Ecke vorbeigelaufen.', 'Erst spät in der Nacht war ich zu Hause.']],
  ['Der Bäcker hat mir einmal ein Brötchen zu viel eingepackt.', ['Ich habe es natürlich trotzdem gegessen.', 'Zurückgebracht habe ich es nie.']],
  ['Einmal bin ich im Regen bis auf die Haut nass geworden.', ['Meine Schuhe waren tagelang nass.', 'Danach habe ich drei Tage lang geniest.']],
  ['Als Kind habe ich einmal einen Fisch gefangen, so groß.', ['Keiner wollte es mir glauben.', 'So groß, ehrlich, mit beiden Händen.']],
];
function geschichte(f, K) {
  const [S, D] = GESCHICHTE[f.story] ?? GESCHICHTE[0];
  // beim ersten Mal wird die Geschichte auch erzählt, nicht nur angekündigt
  if (!f.n) return K.ob(0.5, 'm2-gs-0') && f.text ? [K.w('m2-gs-0f', [`Hab ich dir schon erzählt, ${f.text}?`, `Kennst du schon die Geschichte, ${f.text}?`]), K.w('m2-gs-d', D)] : [S, K.w('m2-gs-d', D), K.w('m2-gs-0z', ['Hab ich dir das schon erzählt?', 'Stell dir das mal vor!'])];
  if (f.n === 1) return [K.w('m2-gs-1', ['Ich muss dir noch mal was erzählen.', 'Weißt du noch, meine Geschichte?', 'Pass auf, die ist gut:']), S, K.w('m2-gs-d', D)];
  return [K.w('m2-gs-2', ['Ich weiß, die kennst du schon, aber:', 'Jaja, die Geschichte schon wieder.', 'Die muss ich einfach noch mal erzählen.']), S, K.w('m2-gs-d', D)];
}

// ---------- falscher Name: die Anrede verbessert sich selbst ----------
function verwechselt(f, K) {
  const an = K.an ?? 'du';
  return [K.w('m2-vw', [`Also, ${f.wrong} – nein, Verzeihung, ${an}!`, `Na, ${f.wrong} … äh, ${an}!`, `${f.wrong}, hör mal – ach nein, ${an}!`, `Sag mal, ${f.wrong} – Moment, ${an}!`]),
    K.w('m2-vw-2', ['Ich bringe die Namen durcheinander.', 'Mein Namensgedächtnis ist ein Elend.', 'Namen sind nicht meine Stärke.', 'Entschuldige, das passiert mir dauernd.']), K.w('m2-vw-3', ['Wie geht es dir?', 'Was gibt es Neues?', 'Alles gut bei dir?'])];
}

// ---------- Sammelwunsch ----------
const SAMMEL = { Blumen: ['Blumen', ['Ich sammle Blumen, weißt du.', 'Blumen sind meine Leidenschaft.']], Zeichnung: ['eine Zeichnung', ['Ich sammle Zeichnungen.', 'Jede Zeichnung kommt bei mir an die Wand.']], Kuchen: ['einen Kuchen', ['Kuchen kann ich nie genug haben.', 'Für Kuchen habe ich eine Schwäche.']], Fisch: ['einen Fisch', ['Ich sammle Fische, ob du es glaubst oder nicht.', 'Für einen schönen Fisch tue ich fast alles.']] };
function sammler(f, K) {
  const [ein, warum] = SAMMEL[f.item] ?? [f.item, ['Ich sammle so was.']];
  return f.hat ? [K.w('m2-sa-h', [`Du hast ja ${ein}!`, `Ich sehe, du hast ${ein}.`]), K.w(`m2-sa-w-${f.item}`, warum), K.w('m2-sa-b', ['Würdest du dich davon trennen?', 'Magst du es mir überlassen?'])]
    : [K.w('m2-sa-n', [`Hast du zufällig ${ein}?`, `Sag mal, hast du ${ein} übrig?`]), K.w(`m2-sa-w-${f.item}`, warum)];
}

// ---------- Hilfe, Aussprache, Rückzug, Laune ----------
const hilfe = (f, K) => [K.w('m2-hi', ['Du siehst aus, als könntest du Hilfe brauchen.', 'Du wirkst so bedrückt in letzter Zeit.', 'Ich habe den Eindruck, dir geht es nicht so gut.', 'Du siehst müde aus.']), K.w('m2-hi-2', ['Kann ich etwas für dich tun?', 'Sag ruhig, wenn ich helfen kann.', 'Brauchst du was?'])];
const klaerung = (f, K) => [K.w('m2-kl', ['Ich dachte, du magst mich nicht. Stimmt das?', 'Ich muss dich was fragen: Hast du etwas gegen mich?', 'Mir kam es vor, als wärst du sauer auf mich. Ist da was?']), K.w('m2-kl-2', ['Ich möchte das klären.', 'Das lässt mir keine Ruhe.', 'Ich will nicht, dass da was zwischen uns steht.'])];
const rueckzug = (f, K) => [K.w('m2-rz', ['Ist etwas? Mir kommt es vor, als gingst du mir aus dem Weg.', 'Du meidest mich in letzter Zeit. Habe ich was falsch gemacht?', 'Sag mal, gehst du mir aus dem Weg?'])];
const LAUNE_GRUND = { reue: ['Ich hatte etwas bereut und wollte es diesmal anders machen.', 'Nach der Sache neulich wollte ich es einmal anders machen.'], traum: ['Ich hatte so lebhaft geträumt, dass ich einfach etwas wagen musste.', 'Ein Traum hat mich auf die Idee gebracht.'], langeweile: ['Mir war alles zu eintönig geworden.', 'Immer dasselbe, das hielt ich nicht mehr aus.'], topform: ['Ich war an dem Tag einfach bestens in Form.', 'Ich hatte so einen guten Tag, da ging das einfach.'] };
function laune(f, K) {
  const z = f.ziel, du = z === K.li.name;
  const x = { einladen: du ? 'dich einzuladen' : `${z} einzuladen`, schenken: du ? 'dir etwas zu schenken' : `${z} etwas zu schenken`, freinehmen: 'mir einen Tag freizunehmen', ausflug: 'einen Ausflug in den Park zu machen' }[f.laune];
  if (!x || (!z && ['einladen', 'schenken'].includes(f.laune))) return null;
  return [K.w('m2-la', [`Neulich habe ich ganz spontan beschlossen, ${x}.`, `Stell dir vor, ich habe aus heiterem Himmel beschlossen, ${x}.`, `Ich habe was ganz Ungewohntes gemacht: Ich habe beschlossen, ${x}.`]), K.w(`m2-la-${f.grund}`, LAUNE_GRUND[f.grund] ?? ['Es hat sich einfach so ergeben.'])];
}

// ---------- Sorge ums Trinken ----------
const ART = { wein: ['der Wein', 'dem Wein', 'vom Wein', 'den Wein'], kraut: ['das Kraut', 'dem Kraut', 'vom Kraut', 'das Kraut'], mondtau: ['der Mondtau', 'dem Mondtau', 'vom Mondtau', 'den Mondtau'] };
export const stoff = (m, k) => (ART[m] ?? ART.wein)[k];
function sorge(f, K) {
  const [nom, dat, vom, akk] = ART[f.m] ?? ART.wein, Nom = nom[0].toUpperCase() + nom.slice(1);
  const was = f.entzug ? ['Du wirkst so gereizt in letzter Zeit.', 'Du bist so dünnhäutig geworden.'] : f.kater ? ['Du siehst heute ganz schön verkatert aus.', 'Du warst heute Morgen ganz blass.']
    : f.oft >= 6 ? [`Ich sehe dich fast jeden Tag mit ${dat}.`, `In letzter Zeit nimmst du ziemlich oft ${akk}.`] : f.auffaellig >= 2 ? ['Neulich warst du ziemlich neben der Spur.', 'Du warst zuletzt öfter nicht ganz bei dir.'] : [`Das mit ${dat} wird mehr, oder?`, `Mir ist aufgefallen, wie oft du ${akk} nimmst.`];
  const sorg = f.genesen ? [`Ich kenne das, ich bin selbst ${vom} losgekommen.`, `Ich war selbst mal ${dat} verfallen, ich weiß, wie das ist.`] : f.fam ? ['Wir sind doch eine Familie, ich mache mir Sorgen.', 'Du gehörst zu uns, ich mache mir Sorgen um dich.'] : ['Ich mache mir Sorgen um dich.', `${Nom} tut dir nicht gut, glaub mir.`, 'Ich sag das, weil du mir wichtig bist.'];
  return [K.w(`m2-so-w${f.entzug ? 'e' : f.kater ? 'k' : f.oft >= 6 ? 'o' : 'a'}`, was), K.w(`m2-so-s${f.genesen ? 'g' : f.fam ? 'f' : 'n'}`, sorg), K.w('m2-so-h', f.genesen ? ['Du musst da nicht allein durch.', 'Wenn du willst, helfe ich dir.'] : ['Wenn du reden willst, bin ich da.', 'Sag Bescheid, wenn ich helfen kann.'])];
}
// Antwort auf die Sorge: Leugnen (Lüge), Einsicht, Zweifel oder Ausweichen, wie es die Zahlen entschieden haben
export function sorgeAntwort(s, K) {
  const [, dat, , akk] = ART[s.m] ?? ART.wein;
  const L = {
    luege: ['Ach was, ich nehme kaum etwas.', 'Ach was, davon nehme ich doch kaum was.', 'Das bildest du dir ein, ich nehme kaum was.', 'Ich nehme kaum was, ich habe das im Griff.'],
    einsicht: ['Du hast recht. Ich will davon loskommen.', `Ich weiß. Mit ${dat} ist jetzt Schluss.`, 'Ich weiß, es ist zu viel geworden. Ich will aufhören.'],
    zweifel: ['Vielleicht hast du recht. Ich denke darüber nach.', `Gut möglich, dass es mit ${dat} zu viel geworden ist.`, 'Ganz unrecht hast du nicht.'],
    ausweichen: ['Lass uns ein andermal darüber reden.', 'Ich weiß nicht … eigentlich geht es mir gut.', 'Mach dir mal keine Sorgen um mich.'],
  }[s.stufe] ?? ['Ach was, ich nehme kaum etwas.'];
  const out = [K.w(`m2-sa-${s.stufe}`, L)];
  if (s.stufe !== 'luege' && s.stufe !== 'ausweichen' && K.ob(0.6, 'm2-sa-d')) out.push(K.w('m2-sa-dank', ['Danke, dass du es ansprichst.', 'Gut, dass du was sagst.', 'Das hat sonst keiner gewagt.']));
  return out;
}

// Kern für ein Thema aus talk-mensch2.js oder talk-rausch.js
export function m2Kern(msg, K) {
  const f = msg.fakten?.[0];
  if (!f) return null;
  const B = { wetter, marotte: neck, geschichte, verwechselt, sammler, hilfe, klaerung, rueckzug, laune, sorge }[f.art];
  const out = B?.(f, K);
  return out ? out.filter(Boolean).map((s) => (/[.!?…:]$/.test(s) ? s : satz(s))) : null;
}

// ---------- Tagesform in Worten ----------
const FORMGRUND = {
  'schlecht geschlafen': ['ich habe schlecht geschlafen', 'die Nacht war kurz'], Hunger: ['ich habe Hunger', 'mir knurrt der Magen'], krank: ['ich bin krank'], 'erschöpft': ['ich bin völlig erschöpft'], angeschlagen: ['ich bin etwas angeschlagen'],
  Regen: ['der Regen drückt mir aufs Gemüt'], Sturm: ['der Sturm schlägt mir aufs Gemüt'], Nebel: ['der Nebel drückt auf die Stimmung'], Wolken: ['das graue Wetter drückt'],
  'Ärger von gestern': ['mich ärgert noch was von gestern'], Trauer: ['mir ist schwer ums Herz'], Einsamkeit: ['ich fühle mich etwas allein'], Sorgen: ['ich mache mir Sorgen'], Eifersucht: ['mich plagt die Eifersucht'],
  'Nachteule am Morgen': ['morgens bin ich nie zu gebrauchen'], 'Unglückstag': ['heute ist mein Unglückstag'], 'gestern peinlich': ['mir hängt noch was Peinliches von gestern nach'],
  'gut geschlafen': ['ich habe herrlich geschlafen'], Sonne: ['die Sonne tut mir gut'], 'gestern etwas Schönes erlebt': ['gestern war ein schöner Tag'],
};
const GUT = new Set(['gut geschlafen', 'Sonne', 'gestern etwas Schönes erlebt']);
const istGut = (g) => GUT.has(g) || /^Lieblingswetter/.test(g);
const grundSatz = (g) => FORMGRUND[g] ?? (/^Lieblingswetter/.test(g) ? ['bei dem Wetter blühe ich auf'] : null);
// nur Gründe, die zur Richtung passen
export const formGrundSaetze = (gs, gut = false) => gs.filter((g) => istGut(g) === gut).map(grundSatz).filter(Boolean).flat().slice(0, 3);
// Ein Satz zur heutigen Form (schlecht oder gut), mit dem stärksten Grund; null an normalen Tagen
export function formSatz(n, w) {
  const f = n?.form; if (!f) return null;
  const g = (f.gruende ?? []).filter((x) => istGut(x) === f.wert > 0).map(grundSatz).find(Boolean), gr = g ? w('fm-gr', g) : null;
  if (f.wert <= -0.3) return gr ? `${w('fm-s', ['Ehrlich gesagt, heute ist nicht mein Tag', 'Heute geht es mir nicht so gut', 'Heute bin ich nicht gut drauf'])}: ${gr}.` : w('fm-s0', ['Heute ist nicht mein Tag.', 'Heute bin ich nicht gut drauf.']);
  if (f.wert >= 0.35) return gr ? `${w('fm-g', ['Heute bin ich bestens in Form', 'Mir geht es heute prima', 'Heute läuft alles'])}: ${gr}.` : w('fm-g0', ['Heute bin ich bestens in Form.', 'Mir geht es heute prima.']);
  return null;
}
// Kater und Entzug: kurze, gereizte Zusätze
export const KATER = ['Mir brummt der Schädel.', 'Nicht so laut, bitte.', 'Ich bin heute zu nichts zu gebrauchen.', 'Frag nicht, mein Kopf.'];
export const ENTZUG = ['Ich bin heute etwas dünnhäutig.', 'Lass mich heute lieber in Ruhe.', 'Mir ist heute alles zu viel.'];
// Gruß mit Wetter: ein kurzer Satz zum heutigen Wetter, gefärbt vom eigenen Geschmack
export function wetterGruss(state, sp) {
  const art = state.wetter?.art; if (!art) return null;
  const mag = sp.lieblingswetter === art || (art === 'regen' && sp.marotten?.some((q) => q.id === 'regenfreund'));
  return mag ? { sonnig: ['Herrliche Sonne heute, oder?', 'Mein Wetter heute!'], bewoelkt: ['Angenehm bedeckt heute, oder?', 'Nicht zu warm, nicht zu kalt, herrlich.'], regen: ['Schöner Regen heute, oder?', 'Endlich mal wieder richtig Regen!'], sturm: ['Was für ein herrlicher Wind!', 'So ein Sturm weckt die Lebensgeister.'], nebel: ['Schön geheimnisvoll, der Nebel, oder?', 'Ich mag diesen Nebel.'] }[art]
    : { sonnig: ['Herrliches Wetter, oder?', 'Was für ein Sonnenschein!', 'Schön warm heute, was?', 'Die Sonne lacht ja heute.'], bewoelkt: ['Grau heute, oder?', 'Ob es noch aufklart?', 'Trüb heute, was?', 'Ganz schön bedeckt heute.'], regen: ['Ganz schön nass heute, was?', 'Bei dem Regen unterwegs?', 'Du bist ja ganz nass!', 'Hast du keinen Schirm dabei?'], sturm: ['Hält dein Dach bei dem Sturm?', 'Was für ein Sturm, oder?', 'Dich hat der Wind ja ordentlich zerzaust.', 'Pass auf, dass es dich nicht wegweht!'], nebel: ['Man sieht ja kaum die Hand vor Augen.', 'Was für ein Nebel heute!', 'Dich hätte ich im Nebel fast nicht erkannt.', 'Ganz schön neblig heute, was?'] }[art];
}

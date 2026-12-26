// Satzbau für die besonderen Themen: Erinnerungen in eigener Fassung, Träume, Dorfkultur, Dorffragen, Regeln, Geheimnisse,
// Nachfragen, Wahlwerbung, Dorfglauben, Haltungen, Zwiespalt, Abendgedanken, Gerüchte und Mahnungen.
// Der Kern (Spruch, Traum, Beschluss, Aussage) wird wörtlich übernommen; gewählt wird nur der Rahmen.
import { satz, gross } from './grammatik.js';
import { gehirnSaetze } from '../gehirn/sprache.js';
import { FRAGEN } from '../dorf-fragen.js';
import { ruleKind } from '../recht.js';
import { RUF, ACC, NOM } from '../zwiespalt.js';
import { statementOf } from '../influence.js';
import { beliefById } from '../glaube.js';
import { faktSatz } from './fakt.js';
import { HOBBY } from './worte.js';
import { satzKuerzlich } from './kontext.js';
import { fHobby, fTier, fEpisode } from './inhalt.js';

const klein1 = (s) => s[0].toLowerCase() + s.slice(1);
const ORT = { relax: 'im Park', social: 'am Marktplatz', eat: 'in der Bäckerei', work: 'bei der Arbeit', sleep: 'zu Hause', hobby: 'beim Hobby' };
// Ruf-Dimension → Urteil über eine Person (vorangestellt, damit der Name nie am Satzanfang steht)
const URTEIL = {
  freundlich: { 1: ['ist ein feiner Mensch', 'hat das Herz am rechten Fleck', 'ist immer freundlich'], '-1': ['ist ganz schön unfreundlich', 'kann richtig garstig werden', 'grüßt nicht mal'] },
  verlaesslich: { 1: ['ist absolut zuverlässig', 'hält, was versprochen ist'], '-1': ['ist nicht zuverlässig', 'hält selten Wort'] },
  grosszuegig: { 1: ['hat ein großes Herz', 'teilt gern'], '-1': ['ist ganz schön knauserig', 'rückt nichts raus'] },
  tuechtig: { 1: ['packt ordentlich an', 'arbeitet für zwei'], '-1': ['drückt sich gern vor der Arbeit', 'nimmt es mit der Arbeit nicht so genau'] },
};
const EIN = { 1: ['ich finde ja,', 'unter uns,', 'also ich finde,', 'ganz ehrlich,', 'ich sag dir,'], '-1': ['unter uns,', 'ganz ehrlich,', 'pass auf,', 'ich sag dir,', 'also, ich weiß nicht,'] };

// Zerlegt einen wörtlichen Text in Sätze (nicht innerhalb von „…“), damit das Längenbudget hinten kürzen kann
function saetzeVon(text) {
  const out = []; let tiefe = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '„') tiefe++; else if (c === '“') tiefe = Math.max(0, tiefe - 1);
    else if (tiefe === 0 && /[.!?]/.test(c) && text[i + 1] === ' ' && /[A-ZÄÖÜ(]/.test(text[i + 2] ?? '')) { out.push(text.slice(start, i + 1)); start = i + 2; }
  }
  out.push(text.slice(start));
  return out.filter(Boolean);
}
export function extra(msg, K) {
  const f = msg.fakten?.[0] ?? {}, an = K.an;
  switch (f.art) {
    case 'episode': {
      if (msg.topicKind === 'fassung') return [...saetzeVon(f.text), K.w('fa-end', /^(Weißt du noch|Erinnerst)/.test(f.text) ? ['Das war was.', 'Ach, schöne Zeit.', 'Daran denke ich oft.'] : ['Erinnerst du dich?', 'Weißt du noch?', 'Das war was.', 'Ach, schöne Zeit.', 'Daran denke ich oft.'])];
      const z = K.wann(f.t), o = ORT[f.place] ?? null, vonDir = f.roh?.startsWith(K.li.name);
      const was = { 'gemeinsame-zeit': [`wie wir ${z}${o ? ` ${o}` : ''} zusammen waren`, `wie wir ${z} beisammensaßen`], treffen: [`unser Treffen ${z}`, `wie wir uns ${z} getroffen haben`], fest: [`das Fest ${z}`, `wie wir ${z} gefeiert haben`], arbeit: [`wie wir ${z} zusammen geschuftet haben`], hilfe: vonDir ? [`wie du mir ${z} geholfen hast`] : [`wie ich dir ${z} geholfen habe`], pflege: vonDir ? [`wie du mich ${z} gepflegt hast`] : [`wie ich dich ${z} gepflegt habe`], geschenk: vonDir ? [`dein Geschenk ${z}`] : [`mein Geschenk ${z}`] }[f.kind] ?? [`was wir ${z} zusammen erlebt haben`, `unsere Begegnung ${z}`];
      const x = K.w(`er-${f.kind}`, was);
      return [satz(K.w('er-rahmen', [`weißt du noch, ${x}`, `erinnerst du dich, ${x}`, /^(wie|was) /.test(x) ? `ich muss oft daran denken, ${x}` : `ich muss oft an ${x} denken`]), '?').replace(/ denken(, .*)?\?$/, (m, r) => ` denken${r ?? ''}.`)];
    }
    case 'person': // Verstorbene (gemeinsame Erinnerung)
      return [satz(K.w('tot', [`ich muss an ${f.name} denken`, `ich denke oft an ${f.name}`, `${f.name} fehlt mir so`])), msg.kern ? `Weißt du noch? „${msg.kern}“` : ''].filter(Boolean);
    case 'gehirn': return gehirnSaetze(f, K);
    case 'traum':
      // derselbe Traum wurde vom Sprecher gerade erst erzählt: nur ein kurzer Rückgriff statt des ganzen Textes
      if (satzKuerzlich(K.state, K.sp.name, f.text)) return [K.w('tr-b', ['Der Traum von neulich geht mir nicht aus dem Kopf.', 'Ich muss immer noch an meinen Traum denken.', 'Der Traum von vorhin beschäftigt mich noch.', 'Dieser Traum lässt mich nicht los.'])];
      return [`${K.w('tr', ['Stell dir vor, ich habe geträumt.', 'Ich hatte heute Nacht einen seltsamen Traum.', 'Du glaubst nicht, was ich geträumt habe.', 'Mir geht ein Traum nicht aus dem Kopf.', 'Heute Nacht habe ich was Verrücktes geträumt.'])} ${f.text}`];
    case 'kultur': {
      const t = f.text;
      const q = t.includes('„') ? t : `„${t}“`; // Sprüche mit eigenem Zitat nicht doppelt anführen
      const R = { spruch: t.includes(':') ? [`Kennst du den Spruch? ${q}`, `Schon gehört? ${q}`] : [`Kennst du den Spruch? ${q}`, `In Kleinfeld sagt man ja: ${q}`, `Ich sage dazu immer: ${q}`, `Wie heißt es so schön: ${q}`], witz: [`Den musst du hören: ${t}`, `Kennst du den schon? ${t}`, `Ich hab einen Witz für dich: ${t}`, `Pass auf, der ist gut: ${t}`], lied: [`Hör mal, das Lied geht so: ${t}`, `Ich muss dir was vorsingen: ${t}`, `Das singt man jetzt bei uns: ${t}`], brauch: [`Bei uns ist es Brauch: ${t}`, `Ein alter Brauch: ${t}`, `Weißt du, bei uns gilt: ${t}`] }[f.kultur] ?? [t];
      // Kennt das Gegenüber es schon, wird es nicht noch einmal ganz erzählt: nur ein kurzer Rückgriff (ändert nur den Wortlaut)
      if (f.id != null && K.state.sprache?.kennt?.[K.li.name]?.includes(f.id)) {
        const B = { witz: ['Ich muss immer noch über den Witz lachen, den ich dir erzählt habe.', 'Der Witz von neulich geht mir nicht aus dem Kopf.', 'Weißt du noch, der Witz von neulich? Ich lache immer noch.', 'Über den Witz neulich habe ich heute wieder geschmunzelt.', 'Den Witz von neulich habe ich inzwischen weitererzählt.'],
          spruch: [`Du kennst ja den Spruch: ${q}`, `Ich denke oft an den Spruch: ${q}`, 'Der Spruch von neulich stimmt schon, finde ich.', 'An den Spruch von neulich musste ich heute denken.'],
          lied: ['Das Lied von neulich summe ich immer noch.', 'Mir geht das Lied nicht aus dem Kopf, das ich dir vorgesungen habe.', 'Ich habe einen Ohrwurm von dem Lied neulich.'],
          brauch: [`Du kennst ja unseren Brauch: ${t}`, `An den Brauch halte ich mich: ${t}`, 'An unseren Brauch von neulich halte ich mich übrigens.', 'Den Brauch, von dem ich dir erzählt habe, finde ich immer noch schön.'] }[f.kultur];
        if (B) return [K.w(`ku-b-${f.kultur}`, B)];
      }
      return [K.w(`ku-${f.kultur}`, R)];
    }
    case 'dorffrage': {
      const Q = FRAGEN[f.key]; if (!Q) return null;
      const pro = (msg.side ?? f.side) === 'pro';
      return [K.w(`df-${pro}`, pro
        ? [`${Q.frage} Ich finde, das wäre gut fürs Dorf.`, `Hast du schon gehört? ${Q.frage} Ich bin dafür.`, `Bei der Frage „${Q.label}“ bin ich dafür. Und du?`, `Ich sag’s dir ehrlich: Bei „${Q.label}“ stimme ich mit Ja.`, `${Q.frage} Wenn du mich fragst: unbedingt.`]
        : [`${Q.frage} Ich finde, das braucht das Dorf nicht.`, `Hast du schon gehört? ${Q.frage} Ich bin dagegen.`, `Bei der Frage „${Q.label}“ bin ich dagegen. Und du?`, `Ich sag’s dir ehrlich: Bei „${Q.label}“ stimme ich mit Nein.`, `${Q.frage} Wenn du mich fragst: bloß nicht.`])];
    }
    case 'regel': {
      const k = ruleKind(K.state, f.kindOf); if (!k) return null;
      return [K.w(`rg-${f.aufhebung}`, f.aufhebung
        ? [`Die Regel „${k.label}“ macht mehr Ärger als Nutzen. Wir sollten sie abschaffen.`.replace(' sie ', ' die Regel '), `Mit „${k.label}“ hat sich das Dorf keinen Gefallen getan.`, `Lass uns die Regel „${k.label}“ wieder aufheben.`, `„${k.label}“ war ein Fehler, finde ich.`]
        : [`Wir sollten im Dorf eine Regel haben: ${k.beschluss}.`, `Mich ärgert das schon lange. ${k.beschluss}, das wäre gerecht.`, `Was hältst du davon? ${k.beschluss}.`, `Ich hab da einen Vorschlag: ${k.beschluss}.`])];
    }
    case 'geheimnis': {
      // mit Inhalt: „Unter uns: …“ und das Geheimnis selbst, in ich- oder du-Form
      const fs = f.fact ? faktSatz(f.fact, f.owner, K) : null;
      if (fs?.s) {
        if (f.op === 'verrat') return [`${K.w('gh-v-ein', ['Unter uns:', 'Du darfst es nicht weitersagen, aber:', 'Ich sollte das eigentlich nicht erzählen:', 'Ganz im Vertrauen:'])} ${fs.s}.`, K.w('gh-v-end', ['Aber von mir hast du das nicht.', 'Das hast du nicht von mir.', 'Behalt es für dich.'])];
        return [`${K.w('gh-a-ein', ['Unter uns:', 'Das bleibt bitte unter uns:', 'Ich muss dir was anvertrauen:', 'Ganz im Vertrauen:'])} ${fs.s}.`, ...(K.ob(0.6, 'gh-a-b') ? [K.w('gh-a-end', ['Sag es bitte niemandem.', 'Behalt das für dich, ja?', 'Das weiß sonst keiner.'])] : [])];
      }
      return [satz(K.w(`gh-${f.op}`, f.op === 'verrat'
        ? [`ich weiß da was über ${f.owner}, aber von mir hast du es nicht`, `unter uns: Über ${f.owner} gibt es etwas, das du wissen solltest`, `du darfst es nicht weitersagen, aber es geht um ${f.owner}`, `ich sollte das eigentlich nicht erzählen, es geht um ${f.owner}`]
        : ['das bleibt bitte unter uns', 'ich muss dir etwas anvertrauen, aber sag es niemandem', 'versprich mir, dass das unter uns bleibt', 'ich habe etwas auf dem Herzen, und sonst wüsste ich nicht, wem ich es sagen kann', 'kann ich dir was im Vertrauen sagen']), K.zahl('gh-z') < 0.2 ? '?' : '.').replace(/sagen\.$/, 'sagen?').replace(/sagen kann\?$/, 'sagen kann.')];
    }
    case 'nachfrage': return [satz(K.w(`nf-${f.sub}`, f.sub === 'warum' ? ['sag mal, warum bist du neulich nicht gekommen', 'ich habe auf dich gewartet, was war los', 'wo warst du eigentlich, wir waren doch verabredet'] : f.sub === 'ziel' ? ['und, wie ist es mit deinem Ziel gelaufen', 'hast du geschafft, was du dir vorgenommen hattest', 'hat das mit deinem Vorhaben geklappt'] : [`was hältst du eigentlich von ${f.about}`, `magst du ${f.about}`, `wie kommst du mit ${f.about} aus`, `sag mal, wie findest du ${f.about}`]), '?')];
    case 'wahl': {
      const T = { null: ['Ich würde gern Dorfstimme werden. Kann ich auf dich zählen?', 'Denk bei der Wahl an mich.', 'Ich bitte um deine Stimme für das Amt der Dorfstimme.', 'Bei der Wahl wär ich gern dein Kreuz.'], fest: ['Wenn ich Dorfstimme werde, gibt es ein Fest.', 'Gib mir deine Stimme, dann feiern wir bald zusammen.', 'Mit mir als Dorfstimme wird gefeiert.'], schulden: ['Als Dorfstimme sorge ich dafür, dass Schulden weniger Streit machen.', 'Wähl mich, dann kümmere ich mich um Streit ums Geld.', 'Ich helfe beim Schlichten, wenn du mich wählst.'], ruhe: ['Als Dorfstimme halte ich den Park ruhig.', 'Wähl mich, dann bleibt es im Park friedlich.', 'Mir liegt die Ruhe im Park am Herzen.'] };
      return [K.w(`wa-${f.promise}`, T[f.promise ?? 'null'] ?? T.null)];
    }
    case 'glaube': {
      const b = beliefById(K.state, f.id), say = b?.saying ?? 'Es gibt mehr als Zufall.';
      return [K.w(`gl-${f.against}`, f.against ? ['Glaub das nicht: Das ist nur Zufall.', 'An dem Gerede ist nichts dran.', 'Ich halte nichts davon. Zufall, mehr nicht.', 'Aberglaube, sag ich dir.'] : [`Hör mal: ${say}`, `Ich sag dir: ${say}`, `Mir ist aufgefallen: ${say}`, `Glaub mir: ${say}`])];
    }
    case 'haltung': {
      const S = statementOf(f.id, f.side), low = klein1(S);
      return [K.w(`hl-${f.side}`, f.side === 'pro' ? [`Glaub mir, ${low}`, `Ich sag dir, ${low}`, `Findest du nicht auch? ${S}`, `Ich bin fest überzeugt: ${S}`, `Meine Meinung: ${S}`] : [`Mal ehrlich, ${low}`, `Ich sag dir, ${low}`, `Hör auf mich, ${low}`, `Ich finde ja: ${S}`, `Weißt du was? ${S}`])];
    }
    case 'zwiespalt': {
      const { g, v, ergebnis } = f, a = `${RUF[g]}, aber ${RUF[v]}`;
      if (ergebnis === 'schoen') return saetzeVon(K.w('zw-s', [`Ich war hin- und hergerissen: ${a}. Ich habe mich für ${ACC[g]} entschieden, und das war genau richtig.`, `Neulich hieß es bei mir: ${a}. ${gross(NOM[g])} hat gewonnen, zum Glück.`]));
      const reu = ergebnis === 'reue';
      return saetzeVon(K.w(`zw-${reu}`, [`Ich war neulich hin- und hergerissen: ${a}. Ich habe mich für ${ACC[g]} entschieden${reu ? ' und bereue es ein bisschen' : ''}. Was meinst du?`, `Was hättest du gemacht? Bei mir hieß es: ${a}. Ich habe ${ACC[g]} genommen${reu ? ', aber so richtig gut fühlt sich das nicht an' : ''}.`, `Ich weiß nicht, ob ich richtig lag: ${a}. Am Ende wurde es ${ACC[g]}. Wie siehst du das?`]));
    }
    case 'abend': {
      // Zeitwort aus dem echten Zeitpunkt des Abendgedankens
      const t0 = f.t ?? K.state.t - 1440, tag = Math.floor(K.state.t / 1440) - Math.floor((t0 - 360) / 1440); // nach Mitternacht zählt noch zum Vortag
      const z = tag <= 0 ? 'heute Abend' : tag === 1 ? 'gestern Abend' : K.wann(t0), Z = gross(z), S = f.satz ? `„${f.satz}“` : null;
      // das Zitat steht im ersten Satz, damit es beim Kürzen nicht wegfällt
      if (f.so === true && S) return K.w('ab-so', [[`${Z} ist mir aufgefallen, dass es stimmt: ${S}`, 'Das tut gut.'], [`Mir ging ${z} durch den Kopf: ${S}`, 'Und das passt auch.'], [`${Z} habe ich über mich nachgedacht: ${S}`, 'Genau so war ich auch.']].map((x) => x.join('\u0001'))).split('\u0001');
      if (f.so === false && S) return K.w('ab-anders', [[`Seit ${z} frage ich mich, ob das noch stimmt: ${S}`, 'Zuletzt war ich anders.'], [`${Z} habe ich gemerkt, dass ich zuletzt anders war, als ich dachte: ${S}`, 'Das beschäftigt mich.'], [`Ich sage immer ${S}, aber ${z} kamen mir Zweifel.`, 'Zuletzt war davon wenig zu sehen.']].map((x) => x.join('\u0001'))).split('\u0001');
      return [K.w('ab-ruhig', [`${Z} war es ruhig bei mir, nichts Besonderes.`, `Bei mir war ${z} nichts los. Auch mal schön.`, `${Z} habe ich einfach mal nichts getan.`])];
    }
    case 'schuld': return [satz(K.w(`sd-${msg.intent}`, msg.intent === 'frage' ? [`sag mal, denkst du an die ${f.amount} €, die ich dir geliehen habe`, `wie sieht es mit den ${f.amount} € aus`, `wann kann ich mit den ${f.amount} € rechnen`, `hast du die ${f.amount} € für mich`] : [`ich warte noch auf meine ${f.amount} €`, `die ${f.amount} € von neulich wären längst fällig`, `Geliehenes bringt man zurück, es geht um ${f.amount} €`, `ich hätte gern meine ${f.amount} € zurück`]), msg.intent === 'frage' ? '?' : '.')];
    default: return null;
  }
}

// Gerücht über eine dritte Person: Name nie am Satzanfang (der Spieler heißt "der Neue im Dorf").
// Der Rahmen passt zur Wertung des Inhalts (gut −1…+1) und hängt davon ab, was erzählt wird: ein gehörtes Wissen, ein eigenes Erlebnis
// mit der Person oder nur ein Urteil. Gutes wird gelobt oder angekündigt, Schlechtes bedauert oder beklagt, Neutrales nur angekündigt.
// Was der Sprecher von der Person wirklich weiß: [{ s: Satzteil, fakt?: Beleg }] (Satzteile beginnen nie mit dem Namen)
function konkretes(K, msg, p, gefuehl, { X, Xd, Xa }) {
  const sp = K.sp, out = [], n = K.state.npcs.find((x) => x.name === p.name), pos = gefuehl > 0, w = (slot, l) => l[Math.floor(K.zahl(slot) * l.length)];
  // eigene Erfahrung: ein Erlebnis mit der Person, das zur Meinung passt (auch gewöhnliche wie Zeit zusammen oder ein Gespräch)
  const ep = sp.mem.episodes.filter((e) => e.who.includes(p.name) && Math.sign(e.feeling) === gefuehl && Math.abs(e.feeling) > 5 && e.kind !== 'tagesnotiz' && K.state.t - e.t < 40 * 1440).sort((a, b) => b.t - a.t)[0];
  if (ep) {
    const z = K.wann(ep.t);
    out.push({ s: pos ? w('gr-ke+', [`mit ${Xd} hatte ich ${z} eine schöne Zeit`, `die Zeit mit ${Xd} ${z} habe ich genossen`, `mit ${Xd} war es ${z} richtig angenehm`]) : w('gr-ke-', [`mit ${Xd} hatte ich ${z} Ärger`, `mit ${Xd} war es ${z} nicht schön`, `was ${z} mit ${Xd} war, habe ich nicht vergessen`]), fakt: fEpisode(K.state, sp, ep) });
  }
  const r = sp.rel?.[p.name];
  if (r && r.familiarity >= 15) {
    if (pos && r.trust >= 40) out.push({ s: w('gr-kv+', [`auf ${Xa} kann ich mich verlassen`, `${Xd} vertraue ich`]), fakt: { art: 'beziehung', other: p.name, ref: { typ: 'beziehung', npc: sp.name, other: p.name } } });
    if (!pos && r.trust <= -15) out.push({ s: w('gr-kv-', [`${Xd} traue ich nicht über den Weg`, `auf ${Xa} würde ich mich nicht verlassen`]), fakt: { art: 'beziehung', other: p.name, ref: { typ: 'beziehung', npc: sp.name, other: p.name } } });
  }
  if (n && pos) {
    const [id, h] = Object.entries(n.hobbies ?? {}).filter(([k]) => HOBBY[k]).sort((a, b) => b[1].skill - a[1].skill)[0] ?? [];
    if (id && h.skill >= 50) out.push({ s: `beim ${HOBBY[id].nomen} macht ${Xd} so schnell keiner etwas vor`, fakt: fHobby(n, id) });
    const t = fTier(K.state, n);
    if (t?.name) out.push({ s: `wie ${X} sich um ${t.name} kümmert, gefällt mir`, fakt: t });
  }
  return out.filter((x) => x.s && !x.s.startsWith(X));
}
const EP_LANGWEILIG = ['gespraech', 'tagesnotiz', 'gemeinsame-zeit', 'eigenheit', 'unterbrochen', 'erzaehlt'];
export function geruecht(msg, K, t = {}) {
  const p = msg.fakten.find((f) => f.art === 'person'), w = msg.fakten.find((f) => f.art === 'wissen');
  if (!p) return null;
  const gefuehl = (p.feeling ?? 0) >= 0 ? 1 : -1, X = K.ueber(p.name, 'nom'), Xd = K.ueber(p.name, 'dat'), Xa = K.ueber(p.name, 'akk');
  const U = URTEIL[p.dim] ?? URTEIL.freundlich, urteil = (s) => `${K.w(`gr-ein${s}`, EIN[s])} ${X} ${K.w(`gr-u${s}`, U[s])}`;
  const inhalt = w?.fact ? faktSatz(w.fact, w.about ?? p.name, K) : null;
  // ohne gehörtes Wissen: ein eigenes Erlebnis mit der Person, das zur Meinung passt
  const e = !inhalt ? msg.fakten.find((f) => f.art === 'episode' && !EP_LANGWEILIG.includes(f.kind) && Math.sign(f.feeling ?? 0) === gefuehl && Math.abs(f.feeling ?? 0) > 5 && f.text && f.text.length < 90 && (f.roh ?? f.text).includes(p.name) && !/^(Vor|Damals|Neulich)\b/.test(f.text)) : null;
  const v = inhalt ? Math.sign(inhalt.val) : gefuehl;
  let rahmen, slot;
  if (inhalt || e) {
    slot = `gr-i${v}-${gefuehl}`;
    rahmen = v > 0 && gefuehl > 0 ? [`schöne Neuigkeiten von ${Xd}`, `hast du das von ${Xd} gehört?`, `das freut mich für ${Xa}`, urteil(1), `ich schätze ${Xa} wirklich`, `${X} hat es verdient, finde ich`]
      : v < 0 && gefuehl > 0 ? [`${X} tut mir ein bisschen leid`, `ich mag ${Xa} ja, aber das hat mich überrascht`, `schade um ${Xa}, ehrlich`, `das mit ${Xd} geht mir nach`]
        : v < 0 ? [urteil(-1), `typisch ${X}`, `das sieht ${Xd} ähnlich`, `bei ${Xd} wundert mich gar nichts mehr`, `bei ${Xd} wäre ich vorsichtig`]
          : [`weißt du schon das Neueste über ${Xa}?`, `ich hab was über ${Xa} gehört`, `es gibt Neuigkeiten von ${Xd}`, `pass auf, was ich über ${Xa} weiß`];
  } else {
    // Weder gehörtes Wissen noch ein erzählbares Erlebnis: das Urteil stützt sich auf das, was der Sprecher tatsächlich über die Person weiß
    // (eigene Erfahrung, Können, Tier, Vertrauen). Nur wenn das nichts hergibt, bleibt ein allgemeines Urteil.
    const k = konkretes(K, msg, p, gefuehl, { X, Xd, Xa });
    slot = `gr-${gefuehl}-${p.dim ?? 'x'}`;
    const allg = gefuehl > 0 ? [urteil(1), urteil(1), `mit ${Xd} kommt man prima aus`, `${K.w('gr-ein1', EIN[1])} auf ${Xa} lasse ich nichts kommen`, `von ${Xd} könnten sich manche eine Scheibe abschneiden`, `${X} ist mir richtig ans Herz gewachsen`, `ich bin froh, dass es ${Xa} im Dorf gibt`, `über ${Xa} kann ich nicht klagen`, `über ${Xa} hört man hier nur Gutes`]
      : [urteil(-1), urteil(-1), `bei ${Xd} wäre ich vorsichtig`, `mit ${Xd} hatte ich nur Ärger`, `mit ${Xd} werde ich einfach nicht warm`, `${X} geht mir langsam auf die Nerven`, `bei ${Xd} wundert mich gar nichts mehr`, `${Xa} würde ich nicht um Hilfe bitten`, `über ${Xa} hört man nichts Gutes`];
    // das Allgemeine nur als Lückenfüller: ohne Konkretes die ersten Fassungen, mit Konkretem meist das Konkrete
    const nutzeK = k.length && K.ob(0.85, 'gr-konk');
    const c = nutzeK ? k[Math.floor(K.zahl('gr-kw') * k.length)] : null;
    rahmen = c ? [c.s] : K.ob(0.12, 'gr-fam') ? allg : allg.slice(0, -1); // „… hört man nur Gutes“ nur noch als seltener Lückenfüller
    if (c?.fakt) msg.fakten.push(c.fakt);
  }
  // der Name steht nie am Satzanfang
  rahmen = rahmen.filter((x) => !x.startsWith(X));
  const r = K.w(slot, rahmen), out = [satz(r, r.endsWith('?') ? '?' : '.')];
  const vi = inhalt ? Math.sign(inhalt.val) : e ? gefuehl : null;
  t.val = { rahmen: v > 0 && gefuehl > 0 ? 1 : v < 0 ? -1 : 0, inhalt: vi };
  if (inhalt?.s) {
    const ein = K.w('gr-fakt', ['man sagt, ', 'ich habe gehört, ', 'stell dir vor, ', '']);
    out.push(satz(`${ein}${inhalt.s}`));
    t.eingebettet?.push(inhalt.s);
  } else if (e) out.push(`${K.w(`gr-ep${gefuehl}`, gefuehl > 0 ? ['Neulich zum Beispiel:', 'Ich sag nur:', 'Erst neulich:'] : ['Ich sag nur:', 'Neulich erst:', 'Weißt du, was passiert ist?'])} ${e.text}`);
  return out;
}

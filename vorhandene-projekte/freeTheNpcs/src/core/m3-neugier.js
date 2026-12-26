// Menschlicher, Teil 3b, Neugier: Bewohner stellen von sich aus echte Fragen zu Dingen, die sie nicht wissen (über das Gegenüber, über
// Neuigkeiten, über dich), merken sich die Antwort und kommen später darauf zurück. Neugierige probieren eher Neues (Hobby, Ort, Person).
// Die Antwort ist immer echter Zustand des Gefragten (Hobby, Erlebtes), nie etwas Erfundenes. Zufall nur über mx3.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { activity } from './hobbies.js';
import { erwachsen } from './leben.js';
import { DAY, DU, clamp, stat, sub, tageSeit, waehle } from './m3-basis.js';
import { nachrichten } from './m3-zeit.js';

export const MAX_GELERNT = 1, MAX_OFFEN = 1;
export const neugierGrad = (n) => clamp((n.curious ? 0.9 : 0.35) + ((n.age ?? 30) < 25 ? 0.1 : 0), 0, 1);
export const neuOf = (n) => (n.m3.neu ??= { g: [], o: [] });
const label = (id) => activity(id)?.label ?? id;
const lern = (n, e) => { const N = neuOf(n); N.g = N.g.filter((x) => !(x.w === e.w && x.k === e.k)); N.g.push(e); while (N.g.length > MAX_GELERNT) N.g.shift(); };
const kennt = (n, w, k, t, tage) => neuOf(n).g.find((x) => x.w === w && x.k === k && tageSeit({ t }, x.t) < tage);

export const FRAGE = {
  hobby: ['Was machst du eigentlich gern in deiner Freizeit?', 'Hast du ein Hobby?', 'Womit verbringst du deine freie Zeit am liebsten?'],
  neuigkeit: ['Was war bei dir in letzter Zeit los?', 'Gibt es bei dir etwas Neues?', 'Wie war deine Woche?'],
  nachhaken: (l) => [`Du hattest mir von ${l} erzählt. Machst du das noch?`, `Wie läuft es eigentlich mit ${l}?`, `Und, ist ${l} noch dein Ding?`],
};
const DU_FRAGEN = ['Und was machst du so den ganzen Tag?', 'Woher kommst du eigentlich?', 'Was machst du am liebsten?'];

// Was S von L noch nicht weiß und fragen kann: { sub, hobby? } oder null
export function frageWas(state, S, L) {
  const N = neuOf(S), o = N.o.find((x) => x.w === L.name);
  if (o) return { sub: o.k, hobby: o.hobby ?? null };
  const g = N.g.find((x) => x.w === L.name && x.k === 'hobby' && !x.a && tageSeit(state, x.t) >= 2);
  if (g && L.hobby) return { sub: 'nachhaken', hobby: g.v };
  if (L.hobby && !kennt(S, L.name, 'hobby', state.t, 40)) return { sub: 'hobby', hobby: L.hobby };
  if (state.t - (S.m3.cd?.[L.name] ?? -Infinity) > 6 * DAY && nachrichten(state, L, state.t - 7 * DAY, [S.name, L.name])) return { sub: 'neuigkeit' };
  return null;
}
// Die echte Antwort des Gefragten (L) auf eine Frage von S; null, wenn L nichts zu sagen hat
export function antwortAuf(state, S, L, f) {
  if (f.sub === 'hobby') return L.hobby ? { text: `${label(L.hobby)} macht mir am meisten Freude.`, hobby: L.hobby } : null;
  if (f.sub === 'nachhaken') {
    if (L.hobby === f.hobby) return { text: `Ja, ${label(f.hobby)} macht mir immer noch Freude.`, hobby: f.hobby };
    return L.hobby ? { text: `Inzwischen ist es eher ${label(L.hobby)}.`, hobby: L.hobby } : { text: 'Im Moment mache ich dazu nichts Besonderes.', hobby: null };
  }
  const news = nachrichten(state, L, state.t - 7 * DAY, [S.name, L.name]);
  return news ? { text: `Bei mir war einiges los. ${news.text}`, news } : null;
}

// Im Gespräch: S stellt L eine Frage (Absicht frage oder plaudern); mx3 muss laufen
export function neugierChoice(state, S, L, intent) {
  const m = S.m3, ln = L.name;
  if (!['frage', 'plaudern'].includes(intent) || !erwachsen(S) || state.t - (m.cd?.[ln] ?? -Infinity) < 2 * DAY) return null;
  const f = frageWas(state, S, L); if (!f) return null;
  if (rnd(state, 0, 1) >= (intent === 'frage' ? 0.15 : 0.03) * (0.4 + neugierGrad(S))) return null;
  const reason = f.sub === 'nachhaken' ? `erinnert sich an die Antwort von ${ln} von neulich und wollte nachhaken` : f.sub === 'hobby' ? `weiß nicht, was ${ln} in der Freizeit macht, und wollte es erfahren` : `ist neugierig, was bei ${ln} in letzter Zeit los war`;
  return { intent, topic: { kind: 'neugier', ...f }, reason };
}
// Nach dem Gespräch: wurde die Frage beantwortet (eine Zeile von L folgt), merkt sich S die Antwort; sonst bleibt sie offen
export function nachNeugier(state, rec, S, L, t, i) {
  const N = neuOf(S), folge = rec.turns[i + 1], beantwortet = folge && folge.speaker === L.name && folge.intent !== 'abschied';
  const a = beantwortet ? antwortAuf(state, S, L, t.topic) : null, sub0 = t.topic.sub;
  if (!a) { if (!N.o.some((x) => x.w === L.name)) { N.o.push({ w: L.name, k: sub0, hobby: t.topic.hobby ?? null, t: state.t }); while (N.o.length > MAX_OFFEN) N.o.shift(); stat(state, 'frageOffen'); } return; }
  N.o = N.o.filter((x) => x.w !== L.name); (S.m3.cd ??= {})[L.name] = state.t;
  const id = emit(state, { type: 'frage', actor: S.name, about: L.name, cause: rec.event, reason: sub0 === 'nachhaken' ? `ist neugierig geblieben und hat nachgehakt, was aus ${label(t.topic.hobby)} bei ${L.name} wurde` : sub0 === 'hobby' ? `wusste nicht, was ${L.name} gern macht, und hat gefragt` : `wollte wissen, was bei ${L.name} los war`, text: `${S.name} fragt ${L.name} etwas und merkt sich die Antwort` });
  if (sub0 === 'neuigkeit') { addEpisode(S.mem, { t: state.t, who: [L.name], kind: 'erfahren', feeling: 5, importance: 4, event: id, text: `${L.name} hat mir erzählt, was bei ${L.name} los war: „${a.news.text}“` }); }
  else {
    if (sub0 === 'hobby') lern(S, { w: L.name, k: 'hobby', v: a.hobby, t: state.t, a: 0 });
    else { const g = N.g.find((x) => x.w === L.name && x.k === 'hobby'); if (g) { g.a = 1; g.t = state.t; if (a.hobby && a.hobby !== g.v) { g.v = a.hobby; g.a = 0; } } }
    addEpisode(S.mem, { t: state.t, who: [L.name], kind: 'erfahren', feeling: 5, importance: 4, event: id, text: a.hobby ? `${L.name} hat mir erzählt, dass ${label(a.hobby)} ${L.name} am meisten Freude macht.` : `${L.name} hat mir erzählt, dass es zu ${label(t.topic.hobby)} nichts Neues gibt.` });
  }
  adjust(S.rel, L.name, { familiarity: 2, affection: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 1, affection: 0.5 }, state.t);
  stat(state, 'frage'); sub(state, 'frageArt', sub0);
}

// ---------- Fragen an dich ----------
// Ein Satz für die Antwort an dich (oder null): eine neue Frage, eine Erinnerung an offene Fragen, oder das Aufgreifen deiner früheren Antwort
export function duFrage(state, n, intent, raum = Infinity) {
  if (!['plaudern', 'frage'].includes(intent) || n.m3.krise?.phase === 'schock' || !erwachsen(n)) return null;
  const N = neuOf(n), key = `${n.name}|${state.t}`, fertig = (text, tu) => (text.length <= raum ? (tu(), text) : null);
  const alt = N.g.find((x) => x.w === DU && !x.a && tageSeit(state, x.t) >= 1);
  if (alt) return fertig(`Du hast mir mal erzählt: „${alt.v}“ Wie ist es damit?`, () => { alt.a = 1; stat(state, 'duAufgegriffen'); });
  const o = N.o.find((x) => x.w === DU);
  if (o) return o.erinnert || tageSeit(state, o.t) < 1 ? null : fertig(`Du hast mir noch nicht gesagt, ${['woher du kommst', 'was du den ganzen Tag machst', 'was du am liebsten machst'][o.q]}.`, () => { o.erinnert = 1; });
  if (state.t - (n.m3.duGefragt ?? -Infinity) < 3 * DAY || rnd(state, 0, 1) >= 0.5 * neugierGrad(n)) return null;
  const q = Math.abs(waehle([0, 1, 2], key));
  return fertig(DU_FRAGEN[q], () => { n.m3.duGefragt = state.t; N.o.push({ w: DU, k: 'du', q, t: state.t }); while (N.o.length > MAX_OFFEN) N.o.shift(); stat(state, 'duGefragt'); });
}
// Du hast frei geantwortet (Text): die Antwort wird gemerkt, wenn eine Frage offen war
export function duAntwort(state, n, text) {
  const N = neuOf(n), o = N.o.find((x) => x.w === DU), v = `${text ?? ''}`.trim();
  if (!o || v.length < 3 || o.t >= state.t || tageSeit(state, o.t) > 3) return;
  N.o = N.o.filter((x) => x !== o); lern(n, { w: DU, k: 'du', v: v.length > 70 ? `${v.slice(0, 69)} …` : v, t: state.t, a: 0 });
  addEpisode(n.mem, { t: state.t, who: [DU], kind: 'erfahren', feeling: 8, importance: 4, text: `Du hast mir auf meine Frage geantwortet: „${v.slice(0, 80)}“` });
  adjust(n.rel, DU, { familiarity: 2, affection: 1 }, state.t); stat(state, 'duAntwort');
}

// ---------- Neues probieren ----------
// Jede Nacht: wer ein Hobby zum ersten Mal probiert hat, gilt (bei Neugierigen) als Neues-Probierer; ein Ereignis je neuem Hobby
export function neuesProbiert(state, n) {
  if (!erwachsen(n)) return;
  for (const [id, r] of Object.entries(n.hobbies ?? {})) {
    if (r.tries !== 1 || state.t - (r.last ?? -Infinity) > DAY || state.t < 3 * DAY) continue; // erst einmal gemacht, und zwar gerade eben (das Hobby vom Start zählt nicht)
    if (n.curious) emit(state, { type: 'neugier', actor: n.name, reason: `ist neugierig und hat ${label(id)} zum ersten Mal ausprobiert`, text: `${n.name} probiert ${label(id)} aus` });
    stat(state, 'neuProbiert'); sub(state, 'neuProbiertVon', n.curious ? 'neugierig' : 'andere');
  }
}
// Nutzenwerte (ohne Zufall): Neugierige zieht es zu Neuem
export function neugierNutzen(state, n, s) {
  const g = neugierGrad(n); if (!n.m3 || g < 0.5) return;
  if (s.hobby > 0 && n.hobbyPick && !n.hobbies?.[n.hobbyPick]?.tries) s.hobby += 0.06; // das noch nie Probierte reizt
}

export function describeNeugier(state, n) {
  const N = n.m3?.neu, out = [];
  if (!N) return out;
  for (const o of N.o) out.push(`Offene Frage an ${o.w === DU ? 'dich' : o.w}: ${o.k === 'du' ? DU_FRAGEN[o.q] : o.k === 'neuigkeit' ? 'Was war bei dir los?' : 'Was machst du gern?'}`);
  for (const g of N.g) out.push(`Weiß von ${g.w === DU ? 'dir' : g.w}: ${g.k === 'hobby' ? `${label(g.v)} als Hobby` : `„${g.v}“`}${g.a ? ' (schon wieder angesprochen)' : ''}`);
  return out;
}

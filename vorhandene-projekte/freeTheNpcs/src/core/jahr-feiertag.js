// Feiertage: Aus wiederkehrenden Anlässen (Erntezeit, längste Nacht, erster Schnee, Jahrestag eines Dorfereignisses) schlägt ein Bewohner einen
// Feiertag vor, aus eigenem Wunsch (Wesen, Lieblingsjahreszeit, Geselligkeit). Der Vorschlag ist ein Fest nach dem vorhandenen Ablauf (fest.js):
// Einladen, Zusagen, Einkaufen, Feiern. Findet er Mitstreiter und wird gefeiert, merkt sich das Dorf den Feiertag (höchstens 4, je mit Urheber,
// Anlass und Jahr der Entstehung); im nächsten Jahr greift ihn jemand wieder auf. Ohne Mitstreiter wird er vergessen.
// J.feier: [{ key, name, anlass, urheber, jahr, im, z, mit, last, fehl }], J.vorschlag: { id, key, name, urheber, ev, t }.
import { emit } from './events.js';
import { peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { kasseFor } from './amt.js';
import { FEST_COST } from './fest.js';
import { plog } from './planning.js';
import { fmtTime } from './world.js';
import { jahrZustand, zeitInfo, jstat, zufall01, lebt, erwachsen, DAY } from './jahr-basis.js';
import { lieblingszeit } from './jahr-zeit.js';

export const MAX_FEIERTAGE = 4, MAX_JE_JAHR = 2, ABSTAND = 3 * DAY; // höchstens zwei Vorschläge je Jahr, mit Abstand (jedes Fest bindet das Dorf einen Abend)
export const ANLASS = {
  fruehling: { z: 0, namen: ['Blütenfest', 'Frühlingsfest', 'Fest der ersten Blüte'], text: 'die ersten Blüten', grund: 'freut sich auf den Frühling und möchte mit anderen darauf anstoßen' },
  sommer: { z: 1, namen: ['Mittsommer', 'Sonnenwende', 'Fest der langen Tage'], text: 'die längsten Tage', grund: 'will die längsten Tage des Jahres nicht allein verbringen' },
  ernte: { z: 2, namen: ['Erntefest', 'Erntedank', 'Apfelfest'], text: 'die Erntezeit', grund: 'mag die Erntezeit und möchte mit anderen feiern' },
  nacht: { z: 3, namen: ['Lichterabend', 'Sternenabend', 'Fest der langen Nacht'], text: 'die längste Nacht', grund: 'will die längste Nacht des Jahres nicht allein verbringen' },
  schnee: { z: 3, namen: ['Schneetag', 'Schneefest', 'Erster Schnee'], text: 'den ersten Schnee', grund: 'freut sich über den ersten Schnee und will gemeinsam feiern' },
};
const TAGE = { wahl: 'Wahltag', paar: 'Paartag', zuzug: 'Willkommenstag', geburt: 'Kindertag', 'dorffrage-ergebnis': 'Dorftag', 'bau-fertig': 'Einweihungstag' };
const TAG_TEXT = { wahl: 'der Wahl der Dorfstimme', paar: 'eines Paares im Dorf', zuzug: 'eines Zuzugs', geburt: 'einer Geburt im Dorf', 'dorffrage-ergebnis': 'einer Entscheidung des Dorfes' };

// Anlässe von heute (täglich um Mitternacht; die Jahreszeit-Anlässe gelten drei Tage, damit ein Abstand zum letzten Fest sie nicht verschluckt): Erntezeit, längste Nacht, Jahrestag eines Eintrags der Dorfchronik
export function anlaesseHeute(state) {
  const Z = zeitInfo(state), out = [];
  if (Z.z === 0 && Z.inZeit >= 2 && Z.inZeit <= 4) out.push({ key: 'fruehling', ...ANLASS.fruehling });
  if (Z.z === 1 && Z.inZeit >= 3 && Z.inZeit <= 5) out.push({ key: 'sommer', ...ANLASS.sommer });
  if (Z.z === 2 && Z.inZeit >= 1 && Z.inZeit <= 3) out.push({ key: 'ernte', ...ANLASS.ernte });
  if (Z.z === 3 && Z.inZeit >= 2 && Z.inZeit <= 4) out.push({ key: 'nacht', ...ANLASS.nacht });
  const e = (state.chronik ?? []).find((c) => TAGE[c.type] && Z.tag > Math.floor(c.t / DAY) && (Z.tag - Math.floor(c.t / DAY)) % Z.J === 0);
  if (e) out.push({ key: `jahrestag-${e.type}-${Z.im}`, z: zeitInfo({ t: e.t, jahrTage: state.jahrTage }).z, namen: [TAGE[e.type]], text: `den Jahrestag ${e.type === 'bau-fertig' ? `der Einweihung von ${e.text.split(' ist fertig')[0]}` : TAG_TEXT[e.type]}`, grund: 'denkt daran, was vor einem Jahr im Dorf geschah' });
  return out;
}
const freunde = (state, n) => state.npcs.filter((o) => o !== n && lebt(o) && peekRelation(n.rel, o.name).affection >= 12).sort((a, b) => peekRelation(n.rel, b.name).affection - peekRelation(n.rel, a.name).affection || a.id - b.id);
// Wer kann einen Feiertag ausrichten: frei, bei Laune, mit Geld (oder Dorfkasse) und mindestens zwei Freunden oder Bekannten
function geeignet(state, n) {
  if (!lebt(n) || !erwachsen(n) || n.plan || n.invites?.length || (n.mood ?? 0) < 0) return null;
  if (n.money < FEST_COST + 5 && !kasseFor(state, n, FEST_COST)) return null;
  const m = freunde(state, n); return m.length >= 2 ? m : null;
}
const wunsch = (state, n, a, jahr) => 0.3 * ((n.attitudes?.geselligkeit ?? 0) / 100) + (n.goal?.kind === 'ansehen' ? 0.2 : 0) + (lieblingszeit(n) === a.z ? 0.3 : 0) + 0.15 * ((n.w?.social ?? 1) - 1) + 0.3 * zufall01('vorschlag', n.name, a.key, jahr);

// Ein Bewohner schlägt den Feiertag vor (a: Anlass, cause: Ereignis des Anlasses oder null). Gibt true zurück, wenn es einen Vorschlag gibt.
export function schlageVor(state, a, cause = null) {
  const J = jahrZustand(state), Z = zeitInfo(state), alt = J.feier.find((f) => f.key === a.key);
  if (state.t < 5 * DAY || J.vorschlag || J.vk === `${a.key}:${Z.jahr}` || (alt && Math.floor(alt.last / Z.J) === Math.floor(Z.tag / Z.J)) || state.t - (J.vEnde ?? -Infinity) < ABSTAND || (J.pj?.[0] === Z.jahr && J.pj[1] >= MAX_JE_JAHR) || (!alt && J.feier.length >= MAX_FEIERTAGE) || zufall01('feier', a.key, Z.jahr) >= (alt ? 0.8 : 0.85)) return false;
  const namen = alt ? [alt.urheber, ...alt.mit] : state.npcs.map((n) => n.name);
  let best = null;
  for (const name of [...new Set(namen)]) {
    const n = state.npcs.find((x) => x.name === name), m = n && geeignet(state, n); if (!m) continue;
    const w = wunsch(state, n, a, Z.jahr) + (alt && name === alt.urheber ? 0.2 : 0);
    if (!best || w > best.w) best = { n, m, w };
  }
  if (!best) return false;
  const { n, m } = best, o = m[0], name = alt?.name ?? a.namen[Math.floor(zufall01('fname', a.key, Z.jahr) * a.namen.length)];
  const reason = alt ? `erinnert sich an ${name} vom ${alt.jahr}. Jahr und will wieder feiern` : a.grund;
  const at = (Z.tag + 3) * DAY + 18 * 60; // am frühen Abend in drei Tagen, wie bei jedem Fest: genug Zeit zum Einkaufen und Einladen (Gäste muss man erst treffen)
  const id = (state.planSeq = (state.planSeq ?? 0) + 1), p = { id, kind: 'fest', owner: n.name, target: o.name, status: 'gefasst', reason, events: [], created: state.t, place: zufall01('ort', a.key, Z.jahr) < 0.5 ? 'social' : 'relax', at, until: at + 150, guests: [], invited: [], accepted: {}, feiertag: a.key };
  const ev = emit(state, { type: 'feiertag-vorschlag', actor: n.name, about: o.name, cause, reason, text: `${n.name} schlägt vor, ${a.text} zu feiern: ${name}` });
  plog(state, p, 'vorhaben', n.name, reason, `${n.name} nimmt sich vor, ein Fest zu geben (${fmtTime(at)})`, ev); n.plan = p; // wie jedes Fest: Vorhaben, dann Einladung (Ursache der Kette)
  J.pj = J.pj?.[0] === Z.jahr ? [Z.jahr, J.pj[1] + 1] : [Z.jahr, 1];
  J.vk = `${a.key}:${Z.jahr}`; J.vorschlag = { key: a.key, name, urheber: n.name, ev, t: state.t, text: a.text, z: a.z }; jstat(state, 'vorschlaege');
  return true;
}
const findePlan = (state, key) => state.npcs.find((x) => x.plan?.feiertag === key)?.plan ?? [...(state.plans ?? [])].reverse().find((p) => p.feiertag === key) ?? null;

function begangen(state, J, V, p) {
  const Z = zeitInfo(state), mit = [V.urheber, ...p.guests].filter((x, i, l) => l.indexOf(x) === i && state.npcs.some((n) => n.name === x)).slice(0, 6), festEv = p.events.find((e) => e.type === 'fest')?.id ?? p.events.at(-1)?.id ?? null;
  let f = J.feier.find((x) => x.key === V.key); const neu = !f;
  if (neu) {
    if (J.feier.length >= MAX_FEIERTAGE) vergiss(state, J, J.feier.reduce((a, b) => (b.last < a.last ? b : a)), 'ist am längsten nicht begangen worden');
    f = { key: V.key, name: V.name, anlass: V.text, urheber: V.urheber, jahr: Z.jahr, im: (Z.im + Z.J - 1) % Z.J, z: V.z, mit, last: Z.tag, fehl: 0 }; J.feier.push(f);
  } else { f.mit = mit; f.last = Z.tag; f.im = (Z.im + Z.J - 1) % Z.J; f.fehl = 0; }
  const wieder = !neu, id = emit(state, { type: neu ? 'feiertag-neu' : 'feiertag-wieder', actor: V.urheber, cause: festEv,
    reason: neu ? `hat ${V.text} vorgeschlagen und ${mit.length - 1} Mitstreiter gefunden` : `hat den Brauch vom ${f.jahr}. Jahr wieder aufgegriffen, und ${mit.length - 1} feiern mit`,
    text: neu ? `${V.name} wird in Kleinfeld begangen (Urheber: ${V.urheber})` : `${V.name} wird wieder begangen (Urheber: ${f.urheber})` });
  for (const name of mit) {
    const x = state.npcs.find((o) => o.name === name); if (!x) continue;
    stir(x, 'freude', 30, { about: V.urheber, why: `hat ${V.name} gefeiert`, t: state.t });
    addEpisode(x.mem, { t: state.t, who: mit.filter((o) => o !== name).slice(0, 3), kind: 'feiertag', feeling: 35, event: id, text: `Wir haben ${V.name} gefeiert (${V.text}).` });
    if (wieder && zufall01('jzwechsel', name, Z.jahr) < 0.2 && f.z != null) x.jz = f.z; // ein schönes Fest färbt die Vorliebe
  }
  jstat(state, wieder ? 'feierWieder' : 'feierNeu'); J.vorschlag = null; J.vEnde = state.t;
}
function vergiss(state, J, f, grund, cause = null) {
  J.feier.splice(J.feier.indexOf(f), 1); jstat(state, 'feierVergessen');
  emit(state, { type: 'feiertag-vergessen', actor: f.urheber, cause, reason: grund, text: `${f.name} gerät in Kleinfeld in Vergessenheit` });
}
function gescheitert(state, J, V, p) {
  const f = J.feier.find((x) => x.key === V.key); J.vorschlag = null; J.vEnde = state.t; jstat(state, 'feierGescheitert');
  const reason = p?.guests?.length === 0 || !p ? 'fand keine Mitstreiter, und der Anlass geriet in Vergessenheit' : 'musste das Fest absagen, und der Anlass geriet in Vergessenheit';
  if (f && ++f.fehl >= 2) return vergiss(state, J, f, 'wurde zwei Jahre hintereinander nicht mehr gefeiert', V.ev);
  if (!f) emit(state, { type: 'feiertag-vergessen', actor: V.urheber, cause: V.ev, reason, text: `${V.name} fällt aus, niemand greift es auf` });
}
// Einmal pro Nacht: Vorschlag auswerten, neue Anlässe prüfen, Vergessenes entfernen
export function feiertagDaily(state) {
  const J = jahrZustand(state), Z = zeitInfo(state), V = J.vorschlag;
  if (V) {
    const p = findePlan(state, V.key);
    if (!p || ['gescheitert', 'abgesagt'].includes(p.status)) gescheitert(state, J, V, p);
    else if (p.status === 'erfüllt') begangen(state, J, V, p);
    else if (state.t > p.until + DAY) { const o = state.npcs.find((x) => x.plan === p); if (o) o.plan = null; gescheitert(state, J, V, p); }
  }
  for (const f of [...J.feier]) if (Z.jahr - (Math.floor(f.last / Z.J) + 1) >= 3) vergiss(state, J, f, 'wurde drei Jahre nicht begangen');
  if (!J.vorschlag) for (const a of anlaesseHeute(state)) if (schlageVor(state, a, a.key === 'ernte' || a.key === 'nacht' ? J.zEv ?? null : null)) break;
}
// Für Gespräch und Anzeige: bald anstehende und gerade gefeierte Feiertage
export function bevorstehend(state) {
  const Z = zeitInfo(state), J = state.jahr; if (!J) return [];
  return J.feier.map((f) => ({ f, d: (f.im - Z.im + Z.J) % Z.J })).filter((x) => x.d >= 1 && x.d <= 4);
}
export const jungGefeiert = (state, tage = 5) => (state.jahr?.feier ?? []).filter((f) => state.t - f.last * DAY < tage * DAY && state.t >= f.last * DAY);
export const feiertagLinien = (state) => (state.jahr?.feier ?? []).map((f) => `${f.name} (${f.anlass}; Urheber ${f.urheber}, seit Jahr ${f.jahr}${f.mit.length > 1 ? `, zuletzt mit ${f.mit.join(', ')}` : ''})`);

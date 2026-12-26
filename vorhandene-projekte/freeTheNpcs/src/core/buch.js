// Bücher: Wer viel kann oder erlebt hat und Lust darauf hat, schreibt aus eigenem Antrieb ein Buch (eine Lektion, ein Handgriff oder Dorfwissen).
// Das Buch hat einen Urheber und überdauert ihn; andere lesen es und lernen daraus (Können, Lehre oder Dorfwissen).
// W.buecher: [{ id, titel, urheber, art: 'hobby' | 'lektion' | 'dorf', thema, q, t, ev, gel, lehre, fakt }] (höchstens 10, gel höchstens 12 Namen).
// W.kennt[name]: Schlüssel des Dorfwissens, das jemand kennt (höchstens 12). Alles sind Ereignisse mit Akteur, Grund und Ursache.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { activity } from './hobbies.js';
import { findLesson, lessonText } from './learning.js';
import { teach } from './lessons.js';
import { spreadRuf } from './village.js';
import { lernFaktor, phase } from './leben.js';
import { wissenZustand, wstat, zufall01, clamp, lebt, erwachsen, npcOf, deckel, DAY, MAX_BUECHER, MAX_KENNT } from './wissen-basis.js';

const LEHRBAR = ['vorsorge-essen', 'vorsorge-schlaf', 'vorsorge-geld', 'ueberarbeitung'], MAX_GEL = 12, SCHREIB_PAUSE = 10 * DAY;
const bestHobby = (n) => Object.entries(n.hobbies ?? {}).filter(([, r]) => r.tries > 0).map(([id, r]) => ({ id, skill: r.skill })).sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1))[0] ?? null;
export const hobbyLabel = (id) => activity(id)?.label ?? id;

// Dorfwissen: was das Dorf wirklich hat (Feiertage, Bauwerke, der Winter, das Nachbardorf, Rezepte); jeder Eintrag zeigt auf echten Zustand
export function dorfFakten(state) {
  const W = state.wissen, J = state.jahr, out = [];
  for (const f of J?.feier ?? []) out.push({ key: `feiertag:${f.key}`, art: 'feiertag', name: f.name, anlass: f.anlass });
  for (const d of (state.dinge ?? []).filter((x) => x.bau && !x.zustand)) out.push({ key: `bau:${d.bau}`, art: 'bau', name: d.name });
  if (state.natur) out.push({ key: 'winter', art: 'winter', name: 'der Winter' });
  if (W?.ort) out.push({ key: 'nachbar', art: 'nachbar', name: W.ort.name });
  for (const w of W?.werke ?? []) if (w.art === 'rezept') out.push({ key: `rezept:${w.id}`, art: 'rezept', name: w.titel, urheber: w.urheber });
  return out;
}
export const faktText = (f) => ({ feiertag: `${f.name} (${f.anlass})`, bau: `${f.name}, das im Dorf steht`, winter: 'wie man gut durch den Winter kommt', nachbar: `das Nachbardorf ${f.name}`, rezept: `das Rezept „${f.name}“` }[f.art] ?? f.name);
export const kennt = (W, name) => (W.kennt[name] ??= []);
export function lerneDorf(W, name, key) { const k = kennt(W, name); if (k.includes(key)) return false; k.push(key); deckel(k, MAX_KENNT); return true; }

const TITEL = { hobby: (id) => `Kleines Handbuch: ${hobbyLabel(id)}`, lektion: (u) => `Gesammelte Einsichten von ${u}`, dorf: (f) => `Vom Dorf: ${f.name}` };
function schreibStoff(state, W, n) {
  const o = [], b = bestHobby(n), l = [...(n.lessons ?? [])].filter((x) => LEHRBAR.includes(x.kind) && Math.abs(x.weight) >= 0.45).sort((x, y) => Math.abs(y.weight) - Math.abs(x.weight))[0];
  const f = dorfFakten(state).filter((x) => !W.buecher.some((k) => k.art === 'dorf' && k.fakt?.key === x.key));
  if (b && b.skill >= 50) o.push({ art: 'hobby', w: 0.5, b });
  if (l) o.push({ art: 'lektion', w: 0.3, l });
  if (f.length && (n.curious || (n.hobbies?.lesen?.liking ?? 0) >= 20 || (n.age ?? 30) >= 40)) o.push({ art: 'dorf', w: 0.2, f: f[Math.floor(zufall01('dorffakt', n.name, Math.floor(state.t / DAY)) * f.length)] });
  return o;
}
function antrieb(n, stoff) {
  const b = stoff.find((s) => s.art === 'hobby')?.b;
  return 0.2 + (b ? 0.4 * (b.skill - 50) / 50 : 0) + (n.curious ? 0.15 : 0) + ((n.hobbies?.lesen?.liking ?? 0) >= 20 ? 0.15 : 0) + (phase(n) === 'alt' ? 0.1 : 0) + ((n.w?.social ?? 1) < 0.9 ? 0.08 : 0);
}
export function buchSchreiben(state, W, T) {
  if (W.buecher.length >= MAX_BUECHER) return;
  for (let i = 0; i < state.npcs.length; i++) {
    const n = state.npcs[(i + T) % state.npcs.length];
    if (!lebt(n) || !erwachsen(n) || n.reise || W.buecher.filter((b) => b.urheber === n.name).length >= 2 || state.t - (W.letzte[`b:${n.name}`] ?? -Infinity) < SCHREIB_PAUSE) continue;
    const stoff = schreibStoff(state, W, n); if (!stoff.length) continue;
    if (zufall01('buch', n.name, T) >= antrieb(n, stoff) * 0.03) continue;
    let x = zufall01('buchart', n.name, T) * stoff.reduce((a, s) => a + s.w, 0), s = stoff[0];
    for (const c of stoff) { s = c; x -= c.w; if (x <= 0) break; }
    return verfassen(state, W, n, s);
  }
}
function verfassen(state, W, n, s) {
  const b = { id: ++W.nid, titel: '', urheber: n.name, art: s.art, thema: null, q: 50, t: Math.round(state.t), ev: null, gel: [], lehre: null, fakt: null };
  let grund;
  if (s.art === 'hobby') { b.thema = s.b.id; b.q = Math.round(s.b.skill); b.titel = TITEL.hobby(s.b.id); grund = `kann ${hobbyLabel(s.b.id)} sehr gut (Können ${Math.round(s.b.skill)}) und will es für andere festhalten`; }
  else if (s.art === 'lektion') { b.thema = s.l.kind; b.q = Math.round(40 + 60 * Math.abs(s.l.weight)); b.lehre = { kind: s.l.kind, key: s.l.key, good: s.l.weight > 0 }; b.titel = TITEL.lektion(n.name); grund = `hat daraus gelernt: „${s.l.text || lessonText(s.l)}“, und will es aufschreiben`; }
  else { b.thema = s.f.key; b.q = 55; b.fakt = s.f; b.titel = TITEL.dorf(s.f); grund = `will aufschreiben, was im Dorf zu wissen ist (${faktText(s.f)})`; }
  b.ev = emit(state, { type: 'buch-geschrieben', actor: n.name, cause: n.lastActionEvent ?? null, reason: grund, text: `${n.name} schreibt ein Buch: „${b.titel}“` });
  W.buecher.push(b); W.letzte[`b:${n.name}`] = state.t; wstat(state, 'buecher');
  stir(n, 'stolz', 25, { why: `hat das Buch „${b.titel}“ geschrieben`, t: state.t }); feel(n, 6, 'hat ein Buch geschrieben', state.t);
  addEpisode(n.mem, { t: state.t, who: [], kind: 'buch', feeling: 40, dim: 'tuechtig', event: b.ev, text: `Ich habe ein Buch geschrieben: „${b.titel}“.` });
  return b;
}

// Wie gut ein Buch zu jemandem passt (0 = gar nicht)
function passt(state, W, n, b) {
  const aff = peekRelation(n.rel, b.urheber).affection, mag = 0.3 * clamp(aff / 100, 0, 1);
  if (b.art === 'hobby') { const r = n.hobbies?.[b.thema]; if ((r?.skill ?? 0) >= b.q - 5) return 0; return 0.3 + (r?.tries ? 0.3 : 0) + (n.hobby === b.thema ? 0.3 : 0) + mag; }
  if (b.art === 'lektion') { const l = findLesson(n, b.lehre.kind, b.lehre.key); return (l && Math.sign(l.weight) === (b.lehre.good ? 1 : -1) && Math.abs(l.weight) >= 0.5 ? 0 : 0.5) + mag; }
  return kennt(W, n.name).includes(b.fakt.key) ? 0 : 0.4 + mag;
}
export function buchLesen(state, W, T) {
  for (const n of state.npcs) {
    if (!lebt(n) || n.reise || (n.age ?? 30) < 8 || !W.buecher.length) continue;
    const lies = (n.curious ? 0.4 : 0) + ((n.hobbies?.lesen?.liking ?? 0) >= 20 ? 0.4 : 0) + (n.needs.fun < 50 ? 0.2 : 0) + 0.2;
    if (zufall01('lesen', n.name, T) >= 0.02 + 0.06 * lies) continue;
    let best = null;
    for (const b of W.buecher) {
      if (b.urheber === n.name || b.gel.includes(n.name)) continue;
      const p = passt(state, W, n, b) + 0.05 * zufall01('buchwahl', n.name, b.id, T);
      if (p >= 0.3 && (!best || p > best.p)) best = { b, p };
    }
    if (best) lesen(state, W, n, best.b);
  }
}
function lesen(state, W, n, b) {
  const grund = b.art === 'hobby' ? `will besser im ${hobbyLabel(b.thema)} werden und liest das Buch von ${b.urheber}` : b.art === 'lektion' ? `ist neugierig auf die Erfahrungen von ${b.urheber} und liest das Buch` : `will mehr über das Dorf wissen und liest das Buch von ${b.urheber}`;
  const id = emit(state, { type: 'buch-gelesen', actor: n.name, about: b.urheber, cause: b.ev, reason: grund, text: `${n.name} liest „${b.titel}“ von ${b.urheber}` });
  b.gel.push(n.name); deckel(b.gel, MAX_GEL); W.lese[n.name] = { id: b.id, t: Math.round(state.t) }; wstat(state, 'gelesen');
  if (b.art === 'hobby') {
    const r = (n.hobbies[b.thema] ??= { tries: 0, liking: 0, skill: 0, xp: 0, last: null, first: null });
    r.skill = clamp(r.skill + Math.max(0, Math.min(7, (b.q / 100) * 9 * lernFaktor(n) * (1 - r.skill / 100), b.q - 2 - r.skill)), 0, 100);
  } else if (b.art === 'lektion') teach(state, n, { kind: b.lehre.kind, key: b.lehre.key, good: b.lehre.good }, `hat im Buch von ${b.urheber} gelesen: „${lessonText({ ...b.lehre, weight: b.lehre.good ? 1 : -1 })}“`, id);
  else lerneDorf(W, n.name, b.fakt.key);
  n.needs.fun = Math.min(100, n.needs.fun + 4);
  addEpisode(n.mem, { t: state.t, who: [], kind: 'buch', feeling: 25, event: id, text: `Ich habe „${b.titel}“ von ${b.urheber} gelesen.` });
  const u = npcOf(state, b.urheber);
  if (u) { adjust(n.rel, u.name, { affection: 1, familiarity: 1 }, state.t); adjust(u.rel, n.name, { affection: 1.5, familiarity: 1 }, state.t); stir(u, 'stolz', 8, { about: n.name, why: `${n.name} liest das Buch „${b.titel}“`, t: state.t }); }
  const l = state.npcs.filter((o) => o !== n && o.name !== b.urheber && lebt(o) && !o.reise).sort((x, y) => peekRelation(n.rel, y.name).affection - peekRelation(n.rel, x.name).affection)[0];
  if (l && zufall01('buchlob', n.name, b.id) < 0.4) spreadRuf(state, { teller: n.name, listener: l.name, about: b.urheber, dim: 'tuechtig', sign: 1 }, id);
}

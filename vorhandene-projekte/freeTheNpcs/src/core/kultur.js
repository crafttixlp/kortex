// Kultur: Ein Bewohner erfindet aus etwas Echtem (starkes Gefühl, jüngstes Erlebnis, Hobby, Lehre) eine Redewendung, einen Witz, ein Lied
// oder einen Brauch. Im Gespräch wird er weitergegeben (talk-dorf.js); was oft benutzt wird, ist beliebt, was keiner benutzt, verblasst.
// Wissen mehr als die Hälfte der Erwachsenen davon und wird es oft benutzt, wird es Dorfgut (Chronik). Rein; Zufall nur über withX.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { withX, npcNamed, PLAYER } from './util.js';
import { peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { FEELINGS } from './inner.js';
import { strongest, lessonText } from './learning.js';
import { activity } from './hobbies.js';
import { erwachsen } from './leben.js';
import { gehirnAnlaesse } from './gehirn/index.js';
import { KINDS, FEEL_NOUN, FEEL_WHY, KIND_WEIGHTS, makeText } from './kultur-text.js';

export const DAY = 1440, INVENT_P = 0.12, INVENT_PAUSE = 3 * DAY, MAX_ITEMS = 14, MAX_DORFGUT = 12, START_BELIEBT = 40, FADE = 2, DORFGUT_FADE = 0.5, DORFGUT_FLOOR = 40, DORFGUT_USES = 15, DORFGUT_BELIEBT = 45, FORGET_AFTER = 12 * DAY;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const initKultur = (state) => { state.kultur ??= { items: [], seq: 0 }; state.kulturStats ??= {}; state.npcs.forEach((n) => { n.kulturAt ??= null; }); };
export const kulturStat = (state, key, n = 1) => { const st = (state.kulturStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };
export const itemsOf = (state) => state.kultur?.items ?? [];
export const knowsItem = (it, name) => it.known.includes(name);
export const knownBy = (state, n) => itemsOf(state).filter((it) => knowsItem(it, n.name));
export const dorfgut = (state) => itemsOf(state).filter((it) => it.dorfgut);
const adultsKnowing = (state, it) => state.npcs.filter((n) => erwachsen(n) && it.known.includes(n.name)).length;

// ---------- Anlässe: nur Echtes, aus Gefühlen, Gedächtnis, Hobby und Lehren ----------
export function anlaesse(state, n) {
  const out = [], is = (x) => x !== n.name && x !== PLAYER && npcNamed(state, x);
  for (const f of FEELINGS) {
    const v = n.feelings?.[f] ?? 0;
    if (v >= 12) out.push({ typ: 'gefuehl', w: 1 + v / 25, feeling: f, X: is(n.feelCause?.[f]?.about) ? n.feelCause[f].about : null, cause: n.lastActionEvent ?? null });
  }
  for (const ep of n.mem.episodes) {
    if (state.t - ep.t > DAY || ['traum', 'tagesnotiz', 'kultur'].includes(ep.kind) || (ep.importance < 4 && Math.abs(ep.feeling) < 15)) continue;
    out.push({ typ: 'ereignis', w: 0.5 + ep.importance / 6 + Math.abs(ep.feeling) / 40, X: ep.who.find(is) ?? null, cause: ep.event ?? n.lastActionEvent ?? null });
  }
  const h = n.hobby && n.hobbies?.[n.hobby];
  if (h && (h.skill ?? 0) >= 5) out.push({ typ: 'hobby', w: 1 + h.skill / 100, h: activity(n.hobby).label, cause: n.lastActionEvent ?? null });
  const l = strongest(n, 1)[0];
  if (l && Math.abs(l.weight) >= 0.3) out.push({ typ: 'lehre', w: 0.8, l: lessonText(l), cause: n.lastActionEvent ?? null });
  out.push(...gehirnAnlaesse(state, n)); // bewährte Einfälle
  return out;
}
function weighted(state, list, key = (x) => x.w) {
  let x = rnd(state, 0, list.reduce((s, e) => s + key(e), 0));
  for (const e of list) { x -= key(e); if (x <= 0) return e; }
  return list.at(-1);
}
const WHY = {
  gefuehl: (a, kind) => `${FEEL_WHY[a.feeling]}${a.X ? ` wegen ${a.X}` : ''} und erfindet daraus ${KINDS[kind].art}`,
  ereignis: (a, kind) => `hat etwas Besonderes erlebt${a.X ? ` (mit ${a.X})` : ''} und macht daraus ${KINDS[kind].art}`,
  hobby: (a, kind) => `ist ganz bei ${a.h} und erfindet dazu ${KINDS[kind].art}`,
  lehre: (a, kind) => `hat aus Erfahrung gelernt und macht daraus ${KINDS[kind].art}`,
};

export function invent(state, n, anlass) {
  const K = state.kultur, kind = weighted(state, Object.entries(KIND_WEIGHTS[anlass.typ]).map(([k, w]) => ({ k, w }))).k;
  const text = makeText(state, kind, anlass.typ, { A: n.name, X: anlass.X, f: FEEL_NOUN[anlass.feeling], feeling: anlass.feeling, h: anlass.h, l: anlass.l }, K.items.map((x) => x.text));
  if (!text) return null;
  const it = { id: ++K.seq, kind, text, author: n.name, t: state.t, cause: anlass.cause, eventId: null, known: [n.name], uses: 0, beliebt: START_BELIEBT, last: state.t, dorfgut: false, anlass: anlass.typ };
  it.eventId = emit(state, { type: 'kultur-neu', actor: n.name, cause: anlass.cause, reason: WHY[anlass.typ](anlass, kind), text: `${n.name} erfindet ${KINDS[kind].art}: „${text}“` });
  K.items.push(it); n.kulturAt = state.t; kulturStat(state, 'neu');
  kulturStat(state, kind);
  addEpisode(n.mem, { t: state.t, who: [], kind: 'kultur', feeling: 12, event: it.eventId, text: `Ich habe ${KINDS[kind].art} erfunden: „${text}“` });
  return it;
}

// ---------- Weitergeben ----------
// Wahrscheinlichkeit, dass der Zuhörer ein Stück annimmt: Zuneigung zum Sprecher, Beliebtheit, Charakter
export function adoptChance(state, it, speaker, listener) {
  const aff = clamp(peekRelation(listener.rel, speaker.name).affection / 100, -1, 1), tr = listener.trait ?? '';
  return clamp(0.2 + 0.45 * aff + 0.35 * it.beliebt / 100 + (listener.curious ? 0.1 : 0) + 0.1 * ((listener.w?.social ?? 1) - 1) - (tr.includes('grantig') ? 0.15 : 0), 0.05, 0.95);
}
// Sprecher benutzt ein Stück vor dem Zuhörer; gibt 'neu' (angenommen), 'bekannt' oder 'abgelehnt' zurück
export function passOn(state, it, speaker, listener) {
  it.uses++; it.last = state.t; kulturStat(state, 'benutzt');
  if (knowsItem(it, listener.name)) { it.beliebt = Math.min(100, it.beliebt + 3); return 'bekannt'; }
  if (rnd(state, 0, 1) >= adoptChance(state, it, speaker, listener)) { it.beliebt = Math.min(100, it.beliebt + 1); kulturStat(state, 'abgelehnt'); return 'abgelehnt'; }
  it.known.push(listener.name); it.beliebt = Math.min(100, it.beliebt + 6); kulturStat(state, 'weiter');
  addEpisode(listener.mem, { t: state.t, who: [speaker.name], kind: 'kultur', feeling: 8, text: `${speaker.name} hat mir ${KINDS[it.kind].art} beigebracht: „${it.text}“` });
  return 'neu';
}

function checkDorfgut(state, it) {
  const n = state.npcs.filter(erwachsen).length;
  if (it.dorfgut || !n || adultsKnowing(state, it) * 2 <= n || it.uses < DORFGUT_USES || it.beliebt < DORFGUT_BELIEBT) return;
  it.dorfgut = true; kulturStat(state, 'dorfgut');
  emit(state, { type: 'dorfgut', actor: it.author, cause: it.eventId, reason: 'hat sich etwas einfallen lassen, das inzwischen die meisten im Dorf kennen und benutzen', text: `${KINDS[it.kind].label} wird Dorfgut: „${it.text}“ (von ${it.author})` });
}

export const kulturDaily = (state) => withX(state, () => {
  const K = state.kultur;
  if (!K) return;
  for (const it of K.items) { // Beliebtheit verblasst; wer nicht benutzt wird, verschwindet
    it.beliebt = it.dorfgut ? Math.max(DORFGUT_FLOOR, it.beliebt - DORFGUT_FADE) : it.beliebt - FADE;
    checkDorfgut(state, it);
  }
  const before = K.items.length;
  K.items = K.items.filter((it) => it.dorfgut || it.beliebt > 0 || state.t - it.last < FORGET_AFTER);
  const gut = K.items.filter((it) => it.dorfgut); // Dorfgut ist gedeckelt: das am längsten ungenutzte geht zuerst (bei Gleichstand das ältere)
  if (gut.length > MAX_DORFGUT) {
    const weg = new Set(gut.sort((a, b) => a.last - b.last || a.id - b.id).slice(0, gut.length - MAX_DORFGUT));
    K.items = K.items.filter((it) => !weg.has(it));
  }
  if (K.items.length < before) kulturStat(state, 'vergessen', before - K.items.length);
  for (const n of state.npcs) {
    if (!erwachsen(n) || K.items.filter((it) => !it.dorfgut).length >= MAX_ITEMS || (n.kulturAt != null && state.t - n.kulturAt < INVENT_PAUSE)) continue;
    const p = INVENT_P + (n.curious ? 0.06 : 0) + 0.05 * Math.max(0, (n.w?.social ?? 1) - 1) + (n.hobby ? 0.03 : 0);
    if (rnd(state, 0, 1) >= p) continue;
    const list = anlaesse(state, n);
    if (list.length) invent(state, n, weighted(state, list));
  }
});

// ---------- Anzeige ----------
export const itemLine = (it) => `${KINDS[it.kind].label}: „${it.text}“ (von ${it.author}, ${it.dorfgut ? 'Dorfgut' : `Beliebtheit ${Math.round(it.beliebt)}`})`;
export const describeKultur = (state, n) => knownBy(state, n).map(itemLine);
export const dorfgutLines = (state) => dorfgut(state).map(itemLine);
export { checkDorfgut };

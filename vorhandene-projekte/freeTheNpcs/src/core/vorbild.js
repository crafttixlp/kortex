// Vorbilder: Ein Bewohner kann jemanden bewundern (viel Können, ein Buch, ein gelobtes Werk, Unterricht, hohes Ansehen) und mag den anderen schon.
// Wer bewundert, übernimmt Haltungen und Hobbys schneller und sucht die Nähe. Fällt das Vorbild (Ansehen verloren, Lüge oder Regelbruch aufgedeckt),
// ist die Enttäuschung groß. W.vorb: [{ von, wen, seit, ruf0, grund, ev, naehe }] (höchstens 10, je Vorbild höchstens 3 Bewunderer);
// W.enttaeuscht[name]: { wen, t, ev, grund } (die letzte Enttäuschung, für Gespräch und Pause).
// Verschieden vom älteren n.vorbild (influence.js: Zuneigung und Vertrauen): hier gehört ein Grund und eine Bewunderung dazu.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel, TOPICS, gen } from './influence.js';
import { addEpisode } from './memory.js';
import { activity } from './hobbies.js';
import { rufScore } from './village.js';
import { wissenZustand, wstat, zufall01, clamp, lebt, npcOf, DAY, MAX_VORBILDER } from './wissen-basis.js';
import { hobbyLabel } from './buch.js';

const PAUSE = 8 * DAY, MAX_JE = 3, FALL = 18; // Ansehen, das das Vorbild verlieren darf, bevor die Bewunderung kippt
const BRUCH = { 'luege-aufgeflogen': (e, b) => e.about === b, verstoss: (e, b) => e.actor === b, aufgedeckt: (e, b) => e.about === b };
const best = (n) => Object.entries(n.hobbies ?? {}).filter(([, r]) => r.tries > 0).map(([id, r]) => ({ id, skill: r.skill })).sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1))[0] ?? null;

// Wie bewundernswert b für a ist: { v 0..1, grund }
export function leistung(state, W, a, b) {
  const h = best(b), mein = h ? a.hobbies?.[h.id]?.skill ?? 0 : 0, rs = clamp(rufScore(state, b.name) / 100, 0, 1);
  const wege = [];
  if (h && h.skill >= 55 && h.skill > mein + 10) wege.push({ v: h.skill / 100, grund: `kann ${hobbyLabel(h.id)} richtig gut` });
  if (rs >= 0.2) wege.push({ v: 0.3 + rs, grund: 'genießt im Dorf hohes Ansehen' });
  const buch = W.buecher.filter((x) => x.urheber === b.name).length, lob = W.werke.some((x) => x.urheber === b.name && x.q >= 60 && x.urteile.some((u) => u[1] === 'lob'));
  if (W.schule?.lehrer === b.name) wege.push({ v: 0.5, grund: 'unterrichtet die Jüngeren' });
  const top = wege.sort((x, y) => y.v - x.v)[0]; if (!top) return null;
  return { v: clamp(top.v + (buch ? 0.1 : 0) + (lob ? 0.12 : 0), 0, 1), grund: top.grund + (buch ? ' und hat ein Buch geschrieben' : lob ? ' und hat ein gelobtes Werk geschaffen' : '') };
}
export const bewundert = (W, name) => W.vorb.find((v) => v.von === name) ?? null;

export function vorbildTag(state, W, T) {
  entdecken(state, W, T);
  for (const V of [...W.vorb]) pflegen(state, W, V, T);
}
function entdecken(state, W, T) {
  if (W.vorb.length >= MAX_VORBILDER) return;
  for (const a of state.npcs) {
    if (!lebt(a) || a.reise || bewundert(W, a.name) || state.t - (W.letzte[`v:${a.name}`] ?? -Infinity) < PAUSE) continue;
    let top = null;
    for (const b of state.npcs) {
      if (b === a || !lebt(b) || W.vorb.filter((v) => v.wen === b.name).length >= MAX_JE) continue;
      const r = peekRelation(a.rel, b.name); if (r.affection < 20 || r.trust < 25) continue;
      const l = leistung(state, W, a, b); if (!l || l.v < 0.45) continue;
      const w = 0.5 * l.v + 0.3 * r.affection / 100 + 0.2 * r.trust / 100 + ((a.age ?? 30) < 18 ? 0.1 : 0);
      if (!top || w > top.w) top = { b, w, l };
    }
    if (!top || zufall01('vorbild', a.name, top.b.name, T) >= clamp((top.w - 0.4) * 0.25, 0, 0.1)) continue;
    return bewundern(state, W, a, top.b, top.l.grund);
  }
}
function bewundern(state, W, a, b, grund) {
  const ev = emit(state, { type: 'vorbild-bewundert', actor: a.name, about: b.name, cause: W.buecher.findLast((x) => x.urheber === b.name)?.ev ?? W.werke.findLast((x) => x.urheber === b.name)?.ev ?? null, reason: `bewundert ${b.name}: ${grund}`, text: `${a.name} nimmt sich ${b.name} zum Vorbild und bewundert ${b.name}` });
  W.vorb.push({ von: a.name, wen: b.name, seit: Math.round(state.t), ruf0: Math.round(rufScore(state, b.name)), grund, ev, naehe: -1e9 });
  wstat(state, 'bewundert'); stir(a, 'freude', 15, { about: b.name, why: `bewundert ${b.name}`, t: state.t });
  addEpisode(a.mem, { t: state.t, who: [b.name], kind: 'vorbild', feeling: 35, event: ev, text: `${b.name} ist mir ein Vorbild: ${grund}.` });
}
function pflegen(state, W, V, T) {
  const a = npcOf(state, V.von), b = npcOf(state, V.wen);
  if (!a || !b) { W.vorb.splice(W.vorb.indexOf(V), 1); return wstat(state, 'vorbild-verloren'); }
  const f = fall(state, V, b); if (f) return enttaeuschen(state, W, V, a, b, f);
  if (a.reise) return;
  for (const t of TOPICS) if (b.attitudes && a.attitudes) a.attitudes[t.id] = clamp(a.attitudes[t.id] + (b.attitudes[t.id] - a.attitudes[t.id]) * 0.02, -100, 100); // zusätzlich zu den 3 % aus influence.js
  const hb = b.hobby && activity(b.hobby) && a.hobby !== b.hobby ? b.hobby : null;
  if (hb) { const r = (a.hobbies[hb] ??= { tries: 0, liking: 0, skill: 0, xp: 0, last: null, first: null }); if (r.liking < 60) { r.liking = clamp(r.liking + 3, -100, 100); wstat(state, 'hobby-uebernommen'); } }
  if (zufall01('naehe', a.name, b.name, T) < 0.35 && !b.reise) {
    adjust(a.rel, b.name, { familiarity: 1.5, affection: 0.5 }, state.t); adjust(b.rel, a.name, { familiarity: 1 }, state.t); a.needs.social = Math.min(100, a.needs.social + 3); wstat(state, 'naehe');
    if (state.t - V.naehe >= 5 * DAY && zufall01('naehe-ev', a.name, b.name, T) < 0.3) { V.naehe = Math.round(state.t); emit(state, { type: 'vorbild-naehe', actor: a.name, about: b.name, cause: V.ev, reason: `bewundert ${b.name} (${V.grund})`, text: `${a.name} sucht die Nähe von ${b.name}` }); }
  }
}
// Warum das Vorbild gefallen ist: { grund, cause } oder null
function fall(state, V, b) {
  const ruf = rufScore(state, b.name);
  if (ruf < V.ruf0 - FALL || ruf < -15) return { grund: `${b.name} hat im Dorf viel Ansehen verloren`, cause: V.ev };
  for (let i = state.events.length - 1; i >= 0 && state.t - state.events[i].t < 2 * DAY; i--) { const e = state.events[i], f = BRUCH[e.type]; if (f && state.t - e.t < 2 * DAY && f(e, b.name) && e.t >= V.seit) return { grund: e.type === 'verstoss' ? `${b.name} hat gegen eine Regel verstoßen` : `${b.name} hat sich als unehrlich erwiesen`, cause: e.id }; }
  return null;
}
function enttaeuschen(state, W, V, a, b, f) {
  const ev = emit(state, { type: 'vorbild-enttaeuscht', actor: a.name, about: b.name, cause: f.cause, reason: `ist enttäuscht: ${f.grund}`, text: `${a.name} verliert den Glauben an ${b.name}, das bisherige Vorbild` });
  W.vorb.splice(W.vorb.indexOf(V), 1); W.enttaeuscht[a.name] = { wen: b.name, t: Math.round(state.t), ev, grund: f.grund }; W.letzte[`v:${a.name}`] = state.t; wstat(state, 'enttaeuscht');
  stir(a, 'trauer', 55, { about: b.name, why: `${b.name} war ein Vorbild und hat enttäuscht`, t: state.t }); stir(a, 'aerger', 35, { about: b.name, why: f.grund, t: state.t }); feel(a, -15, `${gen(b.name)} Fall`, state.t);
  adjust(a.rel, b.name, { trust: -18, affection: -12 }, state.t);
  addEpisode(a.mem, { t: state.t, who: [b.name], kind: 'enttaeuschung', feeling: -70, event: ev, text: `${b.name} war mein Vorbild, und ${f.grund}.` });
}

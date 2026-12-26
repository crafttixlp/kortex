// Gesprächsinhalt für die Feinheiten 13b: eine bemerkte oder vermisste Gewohnheit, ein Andenken, der Wettbewerb vor und nach dem Termin.
// Jeder Inhalt zeigt auf echten Zustand (n.fein.gw, state.fein.andenken, state.fein.wb). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { feinAn } from '../fein-basis.js';
import { GW_ART } from '../gewohnheit.js';
import { andenkenById, N as DEF_N, A as DEF_A, Dt as DEF_D, ANLASS } from '../andenken.js';
import { WB_ARTEN } from '../wettbewerb.js';

export const FEIN_THEMEN = ['gewohnheit', 'andenken', 'wettbewerb'];
const npc = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
const tot = (state, name) => !state.npcs.some((n) => n.name === name);

export function feinFakten(state, sp, li, topic) {
  if (!feinAn(state) || !FEIN_THEMEN.includes(topic?.kind) || !state.fein) return null;
  if (topic.kind === 'gewohnheit') {
    const g = npc(state, topic.wer)?.fein?.gw?.[topic.i]; if (!g || topic.wer !== li.name) return null;
    return [{ art: 'gewohnheit', sub: topic.sub, h: g.h, tun: GW_ART[g.akt].tun, ort: GW_ART[g.akt].ort, wer: sp.name, ref: { typ: 'fein', sub: 'gewohnheit', npc: topic.wer, i: topic.i } }];
  }
  if (topic.kind === 'andenken') {
    const a = andenkenById(state, topic.id); if (!a || a.besitzer !== sp.name) return null;
    return [{ art: 'andenken', rolle: a.von === li.name ? 'du' : tot(state, a.von) ? 'tot' : 'dritte', was: a.was, nom: DEF_N(a.was), akk: DEF_A(a.was), dat: DEF_D(a.was), von: a.von, anlass: a.anlass, anlassText: ANLASS[a.anlass], wer: sp.name, ref: { typ: 'fein', sub: 'andenken', id: a.id } }];
  }
  const w = state.fein.wb; if (!w || w.id !== topic.id) return null;
  const art = WB_ARTEN[w.art];
  return [{ art: 'wettbewerb', sub: topic.sub, name: art.name, nom: art.nom, akk: art.akk, dat: art.dat, ausr: w.ausr, rolle: w.ausr === sp.name ? 'ich' : w.ausr === li.name ? 'du' : 'dritte', sieger: w.sieger ?? null, siegerRolle: w.sieger === sp.name ? 'ich' : w.sieger === li.name ? 'du' : 'dritte', dabei: w.teil.includes(sp.name), wer: sp.name, ref: { typ: 'fein', sub: 'wettbewerb', id: w.id } }];
}
// Beleg: gibt es den Eintrag noch?
export function feinBeleg(state, ref) {
  if (ref.sub === 'gewohnheit') return npc(state, ref.npc)?.fein?.gw?.[ref.i] ?? null;
  if (ref.sub === 'andenken') return andenkenById(state, ref.id);
  return state.fein?.wb?.id === ref.id ? state.fein.wb : null;
}

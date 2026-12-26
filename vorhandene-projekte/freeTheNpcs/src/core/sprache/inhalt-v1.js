// Gesprächsinhalt für die Vertiefungen 14b (Thema 'v1', Unterart sub): Jeder Inhalt zeigt auf echten Zustand (n.v1, state.v1, Erinnerungen).
// Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { v1An, paarKey } from '../v1-basis.js';
import { VORSATZ, regelText } from '../v1-lernen.js';
import { ORT_WORT } from '../v1-erinnerung.js';
import { geschichteById } from '../v1-dorf.js';
import { VORHABEN } from '../v1-meister.js';

export const V1_THEMEN = ['v1'];
const npc = (state, name) => state.npcs.find((n) => n.name === name) ?? null;

export function v1Fakten(state, sp, li, topic) {
  if (!v1An(state) || topic?.kind !== 'v1' || !state.v1) return null;
  const sub = topic.sub, c = sp.v1 ?? {}, b = { art: 'v1', sub, wer: sp.name, du: li.name }, rolle = (x) => (!x ? 'niemand' : x === li.name ? 'du' : 'dritte');
  const mit = (extra, ref) => [{ ...b, ...extra, ref: { typ: 'v1', sub, ...ref } }];
  switch (sub) {
    case 'faden': { const u = state.v1.paare[paarKey(sp.name, li.name)]?.unterbr; return u ? mit({ grund: u.grund }, { key: paarKey(sp.name, li.name) }) : null; }
    case 'ausloeser': { const ep = sp.mem.episodes.find((e) => e.id === topic.ep); return ep ? mit({ was: topic.art, person: topic.wer, rolle: rolle(topic.wer), ort: ORT_WORT[topic.ort] ?? null }, { npc: sp.name, ep: ep.id }) : null; }
    case 'schmerz': { const ep = sp.mem.episodes.find((e) => e.id === topic.id); return ep ? mit({ person: topic.wer, rolle: rolle(topic.wer) }, { npc: sp.name, ep: ep.id }) : null; }
    case 'selbsttat': { const t = c.letzteTat; return t && t.art === topic.art ? mit({ was: t.was, tat: t.art, rolle: rolle(t.about), person: t.about }, { npc: sp.name, ep: t.id }) : null; }
    case 'verweis': return c.kennt?.[topic.wer] ? mit({ person: topic.wer, hobby: topic.was }, { npc: sp.name, wer: topic.wer }) : null;
    case 'wissensrat': return li.v1?.wg ? mit({ gebiet: topic.gebiet }, { npc: li.name, gebiet: topic.gebiet }) : null;
    case 'dorfgeschichte': { const g = geschichteById(state, topic.ev); return g ? mit({ text: g.text, legende: g.legende, var: g.var }, { ev: g.ev }) : null; }
    case 'muster': return c.muster?.some((m) => m.art === topic.art) ? mit({ was: topic.art, aendern: !!topic.aendern }, { npc: sp.name, art: topic.art }) : null;
    case 'vorsatz': return c.vorsatz?.art === topic.art ? mit({ text: VORSATZ[topic.art] }, { npc: sp.name, art: topic.art }) : null;
    case 'faustregel': { const r = c.regeln?.find((x) => x.kind === topic.kind && x.art === topic.art); return r ? mit({ text: regelText(r), sign: r.sign }, { npc: sp.name, kind: r.kind, art: r.art }) : null; }
    case 'dank': return c.fac?.[li.name] ? mit({}, { npc: sp.name, wer: li.name }) : null;
    case 'respekt': return c.fac?.[li.name] ? mit({ hobby: topic.was }, { npc: sp.name, wer: li.name }) : null;
    case 'meilenstein': return mit({ was: topic.art }, { key: paarKey(sp.name, li.name), art: topic.art });
    case 'gekraenkt': return c.gekraenkt?.[li.name] ? mit({}, { npc: sp.name, wer: li.name }) : null;
    case 'ritual': { const R = state.v1.ritual[topic.key]; return R ? mit({ wt: R.wt, hobby: R.id }, { key: topic.key }) : null; }
    case 'ermutigung': return li.v1?.durst?.[topic.was] ? mit({ hobby: topic.was }, { npc: li.name, was: topic.was }) : null;
    case 'ausruestung': return c.ausr?.[topic.was] ? mit({ hobby: topic.was, schenken: !!topic.schenken }, { npc: sp.name, was: topic.was }) : null;
    case 'kombination': return c.kombi?.[topic.was] ? mit({ kombi: topic.was, a: c.kombi[topic.was].a, b: c.kombi[topic.was].b }, { npc: sp.name, was: topic.was }) : null;
    case 'vorhaben': { const v = state.v1.vorhaben.find((x) => x.id === topic.id); return v ? mit({ vorhaben: VORHABEN[v.art].kurz }, { id: v.id }) : null; }
    case 'ort': return mit({ ort: ORT_WORT[topic.ort], wert: topic.wert }, { npc: sp.name, ort: topic.ort });
    default: return null;
  }
}
// Beleg: gibt es den Eintrag noch?
export function v1Beleg(state, ref) {
  const n = ref.npc ? npc(state, ref.npc) : null, c = n?.v1 ?? {};
  switch (ref.sub) {
    case 'faden': return state.v1?.paare?.[ref.key]?.unterbr ?? null;
    case 'ausloeser': case 'schmerz': case 'selbsttat': return n?.mem.episodes.find((e) => e.id === ref.ep) ?? null;
    case 'verweis': return c.kennt?.[ref.wer] ?? null;
    case 'wissensrat': return c.wg?.[ref.gebiet] != null ? c.wg : null;
    case 'dorfgeschichte': return geschichteById(state, ref.ev);
    case 'muster': return c.muster?.find((m) => m.art === ref.art) ?? null;
    case 'vorsatz': return c.vorsatz?.art === ref.art ? c.vorsatz : null;
    case 'faustregel': return c.regeln?.find((r) => r.kind === ref.kind && r.art === ref.art) ?? null;
    case 'dank': case 'respekt': return c.fac?.[ref.wer] ?? null;
    case 'meilenstein': return state.v1?.geschichte?.[ref.key]?.find((m) => m.art === ref.art) ?? null;
    case 'gekraenkt': return c.gekraenkt?.[ref.wer] ?? null;
    case 'ritual': return state.v1?.ritual?.[ref.key] ?? null;
    case 'ermutigung': return c.durst?.[ref.was] ?? null;
    case 'ausruestung': return c.ausr?.[ref.was] ?? null;
    case 'kombination': return c.kombi?.[ref.was] ?? null;
    case 'vorhaben': return state.v1?.vorhaben?.find((v) => v.id === ref.id) ?? null;
    case 'ort': return n ? { ort: ref.ort } : null;
    default: return null;
  }
}

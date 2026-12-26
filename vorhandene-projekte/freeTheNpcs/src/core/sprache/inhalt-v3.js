// Gesprächsinhalt für die Vertiefungen 14d. Jeder Inhalt zeigt auf echten Zustand (state.v3, n.v3). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { v3An } from '../v3-basis.js';
import { UNGLUECK_ART } from '../v3-unglueck.js';
import { RAETSEL_ART } from '../v3-raetsel.js';
import { ortGeschichten } from '../v3-orte.js';
import { themenVon, versteht } from '../v3-rede.js';
import { kennt } from '../v3-raetsel.js';

export const V3_THEMEN = ['vertiefung3'];
const npc = (state, name) => state.npcs.find((n) => n.name === name) ?? null;

export function v3Fakten(state, sp, li, topic) {
  if (!v3An(state) || !V3_THEMEN.includes(topic?.kind) || !state.v3) return null;
  const V = state.v3, ref = (r) => ({ typ: 'v3', sub: topic.sub, npc: sp.name, ...r }), f = (x, r = {}) => [{ art: 'vertiefung3', sub: topic.sub, wer: sp.name, ...x, ref: ref(r) }];
  switch (topic.sub) {
    case 'aufklaeren': { const m = V.missv.find((x) => x.a === sp.name && x.b === li.name); return m ? f({ was: m.art }, { an: li.name }) : null; }
    case 'hinweis': { const r = V.raetsel, hw = r?.hw.find((x) => x.k === topic.k); return hw && kennt(V, sp.name).includes(topic.k) ? f({ text: hw.text, o: r.o, ding: r.ding, rart: r.art }, { k: topic.k }) : null; }
    case 'unglueck': { const u = V.ungV.find((x) => x.art === topic.art && x.b === topic.wer); return u ? f({ nom: UNGLUECK_ART[u.art].nom, bei: u.b, viele: u.helfer >= 3, tag: u.tag }, { art: u.art, bei: u.b }) : null; }
    case 'mode': return V.trend ? f({ was: V.trend.was }) : null;
    case 'museum': { const s = V.mus?.stuecke.find((x) => x.id === topic.idx); return s ? f({ titel: s.titel, von: s.von, tot: s.tot, selbst: s.von === sp.name }, { idx: s.id }) : null; }
    case 'ort': { const o = ortGeschichten(state, topic.ort).find((x) => x.ev === topic.ev); return o ? f({ akk: o.akk, was: o.text.slice(o.text.indexOf(',') + 2) }, { ort: o.ort, ev: o.ev }) : null; }
    case 'lieblingsthema': return themenVon(state, li).lieb.includes(topic.thema) ? f({ thema: topic.thema }, { an: li.name }) : null;
    case 'langweiler': return themenVon(state, sp).lieb.includes(topic.thema) || themenVon(state, li).fad === topic.thema ? f({ thema: topic.thema }, { an: li.name }) : null;
    case 'ironie': return state.wetter?.art ? f({ wetter: state.wetter.art, nah: versteht(li, sp) }) : null;
    case 'schweigen': return f({ grund: topic.grund });
    case 'dorfwort': { const w = V.woerter.find((x) => x.wort === topic.wort); return w ? f({ wort: w.wort, sinn: w.sinn }, { wort: w.wort }) : null; }
    default: return null;
  }
}
// Beleg: gibt es den Eintrag noch?
export function v3Beleg(state, ref) {
  const V = state.v3; if (!V) return null; const n = npc(state, ref.npc);
  switch (ref.sub) {
    case 'aufklaeren': return V.missv.find((x) => x.a === ref.npc && x.b === ref.an) ?? null;
    case 'hinweis': return V.raetsel && kennt(V, ref.npc).includes(ref.k) ? V.raetsel : null;
    case 'unglueck': return V.ungV.find((x) => x.art === ref.art && x.b === ref.bei) ?? null;
    case 'mode': return V.trend ?? null;
    case 'museum': return V.mus?.stuecke.find((x) => x.id === ref.idx) ?? null;
    case 'ort': return ortGeschichten(state, ref.ort).find((x) => x.ev === ref.ev) ?? null;
    case 'lieblingsthema': case 'langweiler': return n?.v3?.lieb ?? null;
    case 'dorfwort': return V.woerter.find((x) => x.wort === ref.wort) ?? null;
    default: return n ?? null;
  }
}
void RAETSEL_ART;

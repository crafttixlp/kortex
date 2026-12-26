// Vertiefung: Sammlungen und Museum (14d, Mehr Welt). Schon da: Sammler als Eigenheit (marotten-katalog.js), Andenken (andenken.js), Werke (werk.js), Notfall-Sammlung (v2-geld.js).
// Neu: Ein Bewohner richtet eine Vitrine in der Gemeindestube ein, das Dorfmuseum. Dorthin kommen gelungene Werke, Fundstücke nach einem Unglück oder einem gelösten Rätsel
// und Erinnerungsstücke an Verstorbene, gestiftet von Bewohnern, die das wollen (Deckel 24 Stücke). Besucher erinnern sich dort. Einmal pro Nacht, Zufall nur über festen Hash.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { addEpisode } from './memory.js';
import { erwachsen } from './leben.js';
import { UNGLUECK_ART } from './v3-unglueck.js';
import { RAETSEL_ART } from './v3-raetsel.js';
import { v3Stat, h, nv, npcByName, sortiert, tagVon, lebendig, STELL } from './v3-basis.js';

const M = STELL.museum;
const ART = { werk: 'Werk', fund: 'Fundstück', erinnerung: 'Erinnerungsstück', raetsel: 'Fundstück' };
export const MUSEUM_ART = ART;
// Was das Dorf dem Museum geben könnte: { art, titel, von (Stifter), ev (Ursache), tot (Name des Verstorbenen oder null), key }
export function kandidaten(state, V) {
  const out = [], im = new Set((V.mus?.stuecke ?? []).map((s) => s.key));
  for (const w of state.wissen?.werke ?? []) if ((w.q ?? 0) >= M.werkQ || (w.urteile ?? []).filter((u) => u[1] === 'lob').length >= 2) out.push({ art: 'werk', titel: w.titel, von: w.urheber, ev: w.ev ?? null, tot: null, key: `w${w.id}` });
  for (const n of sortiert(state)) if (nv(n).fund && !nv(n).fundGestiftet) out.push({ art: 'fund', titel: UNGLUECK_ART[nv(n).fund.art].fund, von: n.name, ev: nv(n).fund.ev, tot: null, key: `u${nv(n).fund.ung}`, n });
  for (const f of V.fund ?? []) if (f.von && !f.gestiftet) out.push({ art: 'raetsel', titel: f.ding, von: f.von, ev: f.ev, tot: null, key: `r${f.ev}`, f });
  for (const v of state.verstorbene ?? []) {
    const erben = Object.entries(v.rels ?? {}).map(([nm, r]) => ({ nm, a: r.affection ?? 0 })).filter((x) => x.a >= 40 && npcByName(state, x.nm)).sort((a, b) => b.a - a.a)[0];
    if (erben) out.push({ art: 'erinnerung', titel: `ein Erinnerungsstück an ${v.name}`, von: erben.nm, ev: null, tot: v.name, key: `t${v.id}` });
  }
  return out.filter((c) => !im.has(c.key) && npcByName(state, c.von));
}
export function museumNacht(state) {
  const V = state.v3, tag = tagVon(state);
  if (!V.mus) { gruenden(state, V, tag); return; }
  if (tag - V.musT >= M.pause && V.mus.stuecke.length < M.stuecke) stiften(state, V, tag);
  besuchen(state, V, tag);
}
function gruenden(state, V, tag) {
  if (kandidaten(state, V).length < M.mindKandidaten || h(state, 'mus', tag) >= M.gruendung) return;
  const wert = (n) => (n.age >= 40 ? 10 : 0) + (n.curious ? 10 : 0) + (n.marotten?.some((q) => q.id === 'sammler') ? 12 : 0) + 5 * h(state, 'mus-g', tag, n.name);
  const g = sortiert(state).filter((n) => erwachsen(n) && lebendig(n)).sort((a, b) => wert(b) - wert(a))[0]; if (!g) return;
  const id = emit(state, { type: 'museum-gegruendet', actor: g.name, reason: 'findet, dass Werke, Fundstücke und Erinnerungsstücke im Dorf nicht verloren gehen sollen, und richtet in der Gemeindestube eine Vitrine ein', text: `${g.name} richtet das Dorfmuseum ein` });
  V.mus = { tag, hueter: g.name, ev: id, stuecke: [] }; V.musT = tag; v3Stat(state, 'museumGegruendet');
  addEpisode(g.mem, { t: state.t, who: [], kind: 'museum', feeling: 18, importance: 6, event: id, text: 'Ich habe im Dorf ein Museum eingerichtet.' });
}
function stiften(state, V, tag) {
  const k = kandidaten(state, V).filter((c) => h(state, 'mus-s', tag, c.key) < M.spende)[0]; if (!k) return;
  const S = npcByName(state, k.von), hueter = npcByName(state, V.mus.hueter) ?? S;
  const grund = k.art === 'erinnerung' ? `will, dass ${k.tot} im Dorf nicht vergessen wird, und gibt ${k.titel} ins Museum` : k.art === 'werk' ? `ist stolz auf das Werk „${k.titel}“ und will, dass es im Museum bleibt` : `gibt ${k.titel} ins Museum, damit das Dorf sich an das Ereignis erinnert`;
  const id = emit(state, { type: 'museum-stueck', actor: S.name, about: hueter.name, cause: k.ev ?? V.mus.ev, reason: grund, text: `${S.name} stiftet dem Dorfmuseum: ${k.titel}` });
  V.mus.stuecke.push({ id: (V.mus.n = (V.mus.n ?? 0) + 1), art: k.art, titel: k.titel.slice(0, 60), von: S.name, tot: k.tot, tag, ev: id, key: k.key }); V.musT = tag; v3Stat(state, `museum-${k.art}`);
  if (k.n) nv(k.n).fundGestiftet = true; if (k.f) k.f.gestiftet = true;
  stir(S, k.tot ? 'trauer' : 'stolz', 6, { why: 'das Stück ist jetzt im Dorfmuseum', t: state.t });
  addEpisode(S.mem, { t: state.t, who: k.tot ? [] : [hueter.name], kind: 'museum', feeling: 14, importance: 5, event: id, text: `Ich habe ${k.titel} ins Dorfmuseum gegeben.` });
}
function besuchen(state, V, tag) {
  const st = V.mus.stuecke; if (!st.length) return;
  const b = sortiert(state).filter((n) => erwachsen(n) && lebendig(n) && n.name !== V.mus.hueter).map((n) => ({ n, w: h(state, 'mus-b', tag, n.name) })).sort((a, c) => a.w - c.w)[0]; if (!b || b.w >= M.besuch * (b.n.curious ? 1.6 : 1)) return;
  const s = st[Math.floor(h(state, 'mus-p', tag, b.n.name) * st.length)], von = npcByName(state, s.von);
  emit(state, { type: 'museum-besuch', actor: b.n.name, about: s.von, cause: s.ev, reason: s.tot ? `will sehen, was von ${s.tot} im Dorf bewahrt wird` : `will sehen, was im Dorfmuseum liegt: ${s.titel}`, text: `${b.n.name} besucht das Dorfmuseum und sieht ${s.titel}` });
  v3Stat(state, 'museumBesuch');
  if (s.tot) { stir(b.n, 'trauer', 4, { why: `das Erinnerungsstück an ${s.tot} im Museum`, t: state.t }); addEpisode(b.n.mem, { t: state.t, who: [], kind: 'museum', feeling: -5, importance: 4, text: `Im Museum habe ich an ${s.tot} gedacht.` }); }
  else addEpisode(b.n.mem, { t: state.t, who: [s.von], kind: 'museum', feeling: 6, importance: 3, text: `Im Dorfmuseum habe ich ${s.titel} gesehen, gestiftet von ${s.von}.` });
  if (von && von !== b.n) adjust(b.n.rel, von.name, { familiarity: 0.5 }, state.t);
  void RAETSEL_ART; void peekRelation;
}
export const describeMuseum = (state, n) => { const m = state.v3?.mus; if (!m) return []; const k = m.stuecke.filter((s) => s.von === n.name).length; return [...(m.hueter === n.name ? [`hütet das Dorfmuseum (${m.stuecke.length} Stücke)`] : []), ...(k ? [`hat ${k} Stück${k > 1 ? 'e' : ''} ins Dorfmuseum gegeben`] : [])]; };

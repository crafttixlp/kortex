// Erwachen (Etappe 15): die Messlatte aus dem Konzept. Fünf Momente sollen ohne Drehbuch von selbst entstehen; jede Nacht (messNacht) werden die Ereignisse des Tages daraufhin
// durchgesehen, und je Moment bleiben die letzten 12 Belege samt Zähler im Spielstand (state.erw.ml), auch wenn das Ereignisprotokoll (höchstens 2000) sie längst gekürzt hat.
// Die Abfrage (messlatte) liest nur: kein Zufall, keine Änderung des Zustands. Sie misst Verhalten und Ursachen, nichts darüber, ob dahinter Erleben steckt.
import { DAY, STELL } from './erw-basis.js';

export const MOMENTE = [
  { nr: 1, titel: 'Ein Bewohner bricht zum ersten Mal mit der Routine, und andere wundern sich darüber.' },
  { nr: 2, titel: 'Ein Bewohner erzählt von einem Wunsch, den niemand vorgegeben hat.' },
  { nr: 3, titel: 'Ein Bewohner wechselt wegen eigener Erfahrungen Beruf oder Lebensweise.' },
  { nr: 4, titel: 'Zwei Bewohner werden Freunde wegen etwas, das nur beide erlebt haben.' },
  { nr: 5, titel: 'Ein Bewohner überredet einen anderen, selbst etwas Neues zu wagen.' },
];
const BANAL = new Set(['gruss', 'plaudern', 'gemeinsame-zeit', 'gespraech', 'tagesnotiz', 'arbeit', 'gewohnheit']);
const ref = (e) => ({ ev: e.id, tag: Math.floor(e.t / DAY), actor: e.actor, about: e.about ?? null, art: e.type, text: e.text });

// Ein Ereignis einem Moment zuordnen: [Index, Beleg] oder null
function einordnen(state, e, byId) {
  if (e.type === 'erw-wundert') { const b = byId.get(e.cause); return b?.type === 'routine-bruch' ? [0, { ...ref(b), wunderer: e.actor, folge: e.id }] : null; }
  if (e.type === 'erw-wunsch') return [1, ref(e)];
  if (e.type === 'gehirn-ziel' || e.type === 'lebenstraum') return [1, { ...ref(e), nurGehabt: true }]; // der Wunsch selbst, noch nicht erzählt
  if (['kuendigung', 'stelle', 'wesen-wandel', 'selbstbild-wandel', 'charakterwandel'].includes(e.type) && e.cause != null && byId.has(e.cause) && !BANAL.has(byId.get(e.cause).type)) return [2, { ...ref(e), ursache: byId.get(e.cause).text }];
  if (e.type === 'beziehung' && /befreundet/.test(e.text ?? '')) { const k = gemeinsam(state, e); return k ? [3, { ...ref(e), erlebnis: k }] : null; }
  if (e.type === 'erw-wagt') { const erm = byId.get(e.cause); return erm?.type === 'erw-ermutigt' ? [4, { ...ref(e), ermutigung: erm.id }] : null; }
  return null;
}
// Ein Erlebnis, das beide Freunde in den 5 Tagen vor der Freundschaft gemeinsam in der Erinnerung haben (kein Alltag)
function gemeinsam(state, e) {
  const a = state.npcs.find((n) => n.name === e.actor), b = state.npcs.find((n) => n.name === e.about); if (!a || !b) return null;
  const x = (a.mem?.episodes ?? []).find((p) => p.t <= e.t && p.t > e.t - 5 * DAY && p.who?.includes(b.name) && !BANAL.has(p.kind) && p.importance >= 5 && (b.mem?.episodes ?? []).some((q) => q.who?.includes(a.name) && Math.abs(q.t - p.t) < 60 && !BANAL.has(q.kind)));
  return x ? { t: Math.floor(x.t / DAY), text: `${x.text}`.slice(0, 100) } : null;
}
// Einmal pro Nacht (erw-lauf.js): die neuen Ereignisse durchsehen und die Belege festhalten
export function messNacht(state) {
  const E = state.erw, ml = (E.ml ??= { bis: -1, m: MOMENTE.map(() => ({ n: 0, b: [] })) });
  const neue = []; for (let i = state.events.length - 1; i >= 0 && state.events[i].id > ml.bis; i--) neue.push(state.events[i]);
  ml.bis = state.nextEventId - 1; if (!neue.length) return;
  const byId = new Map(state.events.map((e) => [e.id, e]));
  for (const e of neue.reverse()) {
    const z = einordnen(state, e, byId); if (!z) continue;
    const M = ml.m[z[0]]; M.n++; M.b.push(z[1]); while (M.b.length > STELL.messlatte) M.b.shift();
  }
}
// Die Messlatte für das Dorf oder (mit wer) für einen Bewohner (aus den festgehaltenen Belegen): je Moment erfuellt, anzahl und bis zu 3 Belege (die jüngsten)
export function messlatte(state, wer = null) {
  const ml = state.erw?.ml;
  return MOMENTE.map((x, i) => {
    const alle = ml?.m[i].b ?? [], b = wer ? alle.filter((r) => r.actor === wer || r.about === wer || r.wunderer === wer) : alle, anzahl = wer ? b.length : (ml?.m[i].n ?? 0);
    return { nr: x.nr, titel: x.titel, erfuellt: anzahl > 0, anzahl, belege: b.slice(-3).map((r) => ({ ...r })) };
  });
}
export const messlatteKurz = (state, wer = null) => messlatte(state, wer).filter((x) => x.erfuellt).map((x) => x.nr);

// Protokoll des Erwachens: je Bewohner datierte, beobachtbare Zeichen mit Beleg und Ursache (Ereignis-ID).
// Jede Art wird nur beim ersten Mal vermerkt, Stufenwechsel immer. Es sind Zeichen im Verhalten, kein Beweis für Erleben.
import { findEvent } from '../events.js';
import { dayNo, fmtTime } from '../world.js';

export const ZEICHEN = {
  regel: 'Erste selbst gefundene Regel',
  selbstueberraschung: 'Erste Überraschung über sich selbst',
  zweifel: 'Erster berechtigter Zweifel an sich selbst',
  'vorstellung-anders': 'Zum ersten Mal anders gewählt, als die eigene Vorstellung nahelegte',
  wort: 'Erstes eigenes Wort',
  frage: 'Erste Frage nach der eigenen Lage',
  'eigenes-ziel': 'Erstes eigenes Ziel, gegen den Instinkt durchgehalten',
  rat: 'Erster Rat, an der eigenen Erfahrung geprüft',
  einfall: 'Erster eigener Einfall, ausprobiert',
  stufe: 'Stufe der Eigenständigkeit',
};
export const PROTOKOLL_HINWEIS = 'Hinweis: Das sind Zeichen im Verhalten, kein Beweis für Erleben.';
const MAX = 10;

// Vermerkt ein Zeichen; beleg ist ein kurzer Text mit Messwerten
export function zeichen(state, n, g, k, beleg, ev = null) {
  const P = (g.prot ??= []);
  if (k !== 'stufe' && P.some((p) => p.k === k)) return null;
  const b0 = String(beleg), b = b0.length <= 26 ? b0 : `${b0.slice(0, 26).replace(/[,;:]?\s+\S*$/, '')} …`; // an einer Wortgrenze kürzen
  const e = { k, t: state.t, b, ev: ev ?? n.lastActionEvent ?? null };
  if (k === 'stufe') { const alt = P.filter((p) => p.k === 'stufe'); if (alt.length >= 1) P.splice(P.indexOf(alt[0]), 1); } // Stufen: nur die jüngste
  P.push(e);
  if (P.length > MAX) { const i = P.findIndex((p) => p.k === 'stufe'); P.splice(i >= 0 ? i : 0, 1); }
  const st = ((state.gehirnStats ??= {}).zeichen ??= {}); st[k] = (st[k] || 0) + 1;
  return e;
}

// Das erste eigene Wort steht im Sprachgedächtnis (nur Wortlaut, state.sprache); es wird beim Lesen dazugenommen, nicht gespeichert
function wortZeichen(state, name) {
  const w = Object.values(state.sprache?.neuwoerter ?? {}).filter((x) => x.erfinder === name && !x.mitgebracht).sort((a, b) => a.t - b.t)[0];
  return w ? { k: 'wort', t: w.t, b: `„${w.wort}“ für ${w.bedeutung}`, ev: w.ev ?? null } : null;
}
export function zeichenVon(state, n) {
  const P = [...(n.gehirn?.prot ?? [])], w = wortZeichen(state, n.name);
  if (w) P.push(w);
  return P.sort((a, b) => a.t - b.t);
}
export function protokollZeilen(state, n) {
  const P = zeichenVon(state, n);
  if (!P.length) return ['Noch keine Zeichen vermerkt.'];
  return [...P.map((p) => {
    const c = p.ev != null ? findEvent(state, p.ev) : null;
    return `Tag ${dayNo(p.t)}, ${fmtTime(p.t)}: ${ZEICHEN[p.k] ?? p.k}: ${p.b}${c ? ` (Ursache: ${c.text})` : ''}`;
  }), PROTOKOLL_HINWEIS];
}

// Fürs Dorf: wie viele Bewohner welches Zeichen zeigen, und wer zuerst
export function dorfProtokoll(state) {
  const out = [];
  for (const k of Object.keys(ZEICHEN)) {
    const wer = state.npcs.map((n) => ({ n, p: zeichenVon(state, n).find((x) => x.k === k) })).filter((x) => x.p).sort((a, b) => a.p.t - b.p.t);
    if (wer.length) out.push(`${ZEICHEN[k]}: ${wer.length} von ${state.npcs.length} (zuerst ${wer[0].n.name}, Tag ${dayNo(wer[0].p.t)})`);
  }
  return out.length ? [...out, PROTOKOLL_HINWEIS] : ['Noch keine Zeichen im Dorf.'];
}

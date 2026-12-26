// Körpergefühl: Meldungen von außen und Beschreibung für Inspektor und Sprache. Die Rechnung steht in koerper-basis.js,
// die Wirkung in koerper-wirkung.js, die Orte in koerper-ort.js.
import { koerperAn, R2 } from './welt-basis.js';
import { ortText, lieblingsort } from './koerper-ort.js';

// Eine geprüfte Meldung von außen (koerper-basis.js pruefeKoerper) übernehmen. Schmerz ist ein Anstoß (er klingt von selbst ab), der
// Rest überschreibt die Rechnung, solange die Meldung frisch ist.
export function koerperMelde(state, n, w) {
  if (!koerperAn(state)) return false;
  const K = (n.koerper ??= {}), A = (K.a = { ...(K.a && state.t - K.a.t < 30 ? K.a : {}), t: Math.round(state.t) });
  for (const [k, v] of Object.entries(w)) {
    if (k === 'schmerz') { K.schmerz = Math.max(K.schmerz ?? 0, v); continue; }
    A[k] = v;
    if (k.startsWith('x_') && !(state.koerperX ??= []).includes(k)) state.koerperX.push(k);
  }
  return true;
}
const WORT = (v, hoch) => (v >= 0.7 ? hoch : v >= 0.4 ? `etwas ${hoch}` : null);
// Für den Inspektor: kurze Zeilen
export function describeKoerper(state, n) {
  const K = n.koerper; if (!koerperAn(state) || !K || K.kaelte === undefined) return [];
  const w = [WORT(K.kaelte, 'kalt'), WORT(K.naesse, 'nass'), K.schmerz >= 0.2 ? (K.schmerz >= 0.6 ? 'starke Schmerzen' : 'leichte Schmerzen') : null, K.licht < 0.2 ? 'dunkel' : null, K.laerm >= 0.5 ? 'laut' : null, K.enge >= 0.5 ? 'eng' : null].filter(Boolean);
  const z = Object.keys(K).filter((k) => k.startsWith('x_')).map((k) => `${k.slice(2)} ${R2(K[k])}`);
  const out = [`Körper: Kälte ${K.kaelte}, Nässe ${K.naesse}, Schmerz ${K.schmerz}, Licht ${K.licht}, Lärm ${K.laerm}, Enge ${K.enge}${w.length ? ` (${w.join(', ')})` : ''}${z.length ? `; Zusatz: ${z.join(', ')}` : ''}`];
  const l = lieblingsort(n); if (l) out.push(`Lieblingsort: ${ortText(state, l.key)}`);
  if (n.suche) out.push(`Sucht: ${n.suche.art} (${n.suche.grund})`);
  return out;
}

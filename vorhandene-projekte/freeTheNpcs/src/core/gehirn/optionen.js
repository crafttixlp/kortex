// Pläne lernen: aus einzelnen Handlungen werden gelernte Abfolgen (Optionen). Folgt auf A, dann B ein gutes C, wird die Abfolge
// gewertet; bewährt sie sich, bekommt sie einen Namen, wird wiederverwendet (nach A und B zieht es zu C) und an Kinder weitergegeben.
// Eigene Ziele: aus einer Lage, die auf lange Sicht guttut, wird ein selbst gesetztes Ziel (nicht aus dem festen Zielkatalog).
import { emit } from '../events.js';
import { AKT, AKT_NOM } from './erleben.js';
import { teile, wertung, zahl } from './begriffe.js';
import { zeichen } from './protokoll.js';

const DAY = 1440, MAX = 3, ABSTAND = 6 * 60, NAME_N = 6, NAME_V = 30, NAMEN = 2;
const grossA = (s) => s[0].toUpperCase() + s.slice(1);
export const optionText = (k) => { const [a, b, c] = k.split('>').map((x) => AKT_NOM[AKT[+x]]); return `Erst ${a}, dann ${b}, dann ${c}`; };

// Nach jeder Handlung: Abfolge merken und werten (Werte in Hundertsteln)
export function folge(state, n, g, a, r) {
  const S = (g.seq ??= []);
  if (S.length >= 2 && state.t - (g.seqT ?? 0) < ABSTAND && S[0] !== S[1] && S[1] !== a && S[0] !== a) {
    const k = `${S[0]}>${S[1]}>${a}`, O = (g.opt ??= {});
    if (O[k] || r >= 0.25) {
      const o = (O[k] ??= { n: 0, v: 0 });
      o.n = Math.min(99, o.n + 1); o.v = Math.round(o.v * 0.8 + r * 100 * 0.2) + 0;
      if (!o.name && o.n >= NAME_N && o.v >= NAME_V && Object.values(O).filter((x) => x.name).length < NAMEN) {
        o.name = optionText(k); o.t = state.t;
        o.ev = emit(state, { type: 'gehirn-plan', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat ${o.n}-mal erlebt, dass diese Abfolge guttut (Wert ${(o.v / 100).toFixed(2)})`, text: `${n.name} hat einen eigenen Ablauf gefunden: „${o.name}“` });
        g.log.push({ t: state.t, text: `Eigener Ablauf: „${o.name}“` });
      }
      const ks = Object.keys(O); if (ks.length > MAX) { ks.sort((x, y) => (O[x].name ? 1 : 0) - (O[y].name ? 1 : 0) || O[x].n - O[y].n); delete O[ks[0]]; }
    }
  }
  S.push(a); if (S.length > 2) S.shift(); g.seqT = state.t;
}
// Nach A und B zieht ein bewährter Ablauf zu C
export function optionBias(g, k, t) {
  if (!g.opt || (g.seq?.length ?? 0) < 2 || t - (g.seqT ?? 0) > 180) return 0;
  const o = g.opt[`${g.seq[0]}>${g.seq[1]}>${AKT.indexOf(k)}`];
  return o?.name ? 0.05 * Math.min(1, o.v / 50) : 0;
}
// Ein Elternteil gibt einen benannten Ablauf an ein Kind weiter (gezieltes Lehren)
export function lehreAblauf(state, eltern, kind) {
  const best = Object.entries(eltern.gehirn?.opt ?? {}).filter(([, o]) => o.name).sort((a, b) => b[1].v - a[1].v)[0];
  if (!best || !kind.gehirn) return null;
  const O = (kind.gehirn.opt ??= {});
  if (O[best[0]]?.name) return null;
  O[best[0]] = { n: 2, v: Math.round(best[1].v * 0.6), name: best[1].name, t: state.t, von: eltern.name };
  kind.gehirn.log.push({ t: state.t, text: `Von ${eltern.name} gelernt: „${best[1].name}“` });
  return O[best[0]];
}

// ---------- Eigene Ziele aus gelernten Werten ----------
const bestAkt = (c) => { const R = wertung(c), K = zahl(c); let b = null; for (let i = 0; i < R.length; i++) if (K[i] >= 4 && (b == null || R[i] > R[b])) b = i; return b; };
export function wunschNacht(state, n, g) {
  const w = g.wunsch;
  if (w) {
    const c = g.beg.find((b) => b.id === w.c);
    if (!c || state.t - w.seit > 30 * DAY) { g.log.push({ t: state.t, text: `Ziel aufgegeben oder erledigt: „${w.text}“` }); g.wunsch = null; g.wunschT = state.t; }
    else if (w.gegen >= 5 && !w.durch) { w.durch = state.t; zeichen(state, n, g, 'eigenes-ziel', `„${w.text}“, ${w.gegen}-mal gegen den ersten Impuls gewählt, seit Tag ${Math.floor(w.seit / DAY) + 1}`, w.ev); }
    return;
  }
  if (state.t - (g.wunschT ?? -1e9) < 10 * DAY) return; // nach einem Ziel erst eine Weile ohne
  const c = [...g.beg].filter((b) => (b.lang ?? 0) >= 0.12 && b.n >= 20).sort((a, b) => b.lang - a.lang)[0];
  const a = c && bestAkt(c), tl = c && teile(g, c);
  if (a == null || !tl || wertung(c)[a] <= 0.05) return;
  const text = `${tl.adv ? `${grossA(tl.adv)} ` : ''}öfter ${AKT_NOM[AKT[a]]}${tl.wer ? `, wenn ${tl.wer} dabei ist` : ''}`;
  g.wunsch = { c: c.id, a, text, seit: state.t, gegen: 0 };
  g.wunsch.ev = emit(state, { type: 'gehirn-ziel', actor: n.name, cause: c.ev ?? n.lastActionEvent ?? null, reason: `hat gelernt, dass diese Lage auf lange Sicht guttut (Wertung ${c.lang.toFixed(2)})`, text: `${n.name} nimmt sich etwas Eigenes vor: „${text}“` });
}
export const wunschBias = (g, cid, k) => (g.wunsch && cid === g.wunsch.c && AKT[g.wunsch.a] === k ? 0.05 : 0);
// Aus waehle: hat das eigene Ziel den ersten Impuls umgestimmt?
export function wunschGegen(g, cid, alt, neu) { if (g.wunsch && cid === g.wunsch.c && neu === AKT[g.wunsch.a] && alt !== neu) g.wunsch.gegen++; }

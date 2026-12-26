// Gesprächsinhalt für Menschlicher Teil 3: Groll, Wiedersehen nach langer Zeit, Prägung, Krise, Beistand und Rolle je nach Gegenüber.
// Jeder Inhalt zeigt auf echten Zustand (n.m3). Liest nur, verändert nichts und zieht keine Zufallszahlen.
import { PRAEGUNG } from '../m3-praegung.js';
import { nachrichten } from '../m3-zeit.js';
import { rolleVon } from '../m3-rolle.js';
import { FEELINGS } from '../inner.js';
import { M3B_THEMEN, m3bFakten, m3bAufloesen } from './inhalt-m3b.js';

const DAY = 1440;
export const M3_THEMEN = ['groll', 'vermisst', 'praegung', 'krise', 'beistand', 'rolle', ...M3B_THEMEN];

const staerkstes = (n) => FEELINGS.map((f) => [f, n.feelings?.[f] ?? 0]).sort((a, b) => b[1] - a[1])[0];
const kleinstes = (n) => ['hunger', 'energy', 'fun', 'social'].map((k) => [k, n.needs?.[k] ?? 100]).sort((a, b) => a[1] - b[1])[0];

export function m3Fakten(state, sp, li, topic) {
  const m = sp.m3 ?? {};
  switch (topic?.kind) {
    case 'groll': {
      const g = m.groll?.[li.name]; if (!g) return null;
      return [{ art: 'groll', grund: g.grund, hart: !!g.hart, tage: Math.max(1, Math.floor((state.t - g.seit) / DAY)), wer: sp.name, ref: { typ: 'groll', npc: sp.name, other: li.name } }];
    }
    case 'vermisst': {
      const w = m.wieder?.[li.name]; if (!w) return null;
      const news = nachrichten(state, sp, w.ab, [sp.name, li.name]);
      return [{ art: 'vermisst', tage: w.tage, vermisst: !!w.vermisst, news: news?.text ?? null, wer: sp.name, ref: { typ: 'vermisst', npc: sp.name, other: li.name } }];
    }
    case 'praegung': { const p = m.praegung; if (!p) return null; return [{ art: 'praegung', p: p.art, ich: PRAEGUNG[p.art].ich, wer: sp.name, ref: { typ: 'praegung', npc: sp.name } }]; }
    case 'krise': { const k = m.krise; if (!k) return null; return [{ art: 'krise', k: k.art, phase: k.phase, who: k.who, wer: sp.name, ref: { typ: 'krise', npc: sp.name } }]; }
    case 'beistand': { const k = li.m3?.krise; if (!k) return null; return [{ art: 'beistand', k: k.art, phase: k.phase, who: k.who, wer: li.name, ref: { typ: 'krise', npc: li.name } }]; }
    case 'rolle': {
      const r = rolleVon(state, sp, li), [g, gw] = staerkstes(sp), [bk, bw] = kleinstes(li);
      return [{ art: 'rolle', r, bed: bw < 60 ? bk : null, gefuehl: gw >= 15 ? g : null, groll: !!m.groll?.[li.name], fam: sp.rel?.[li.name]?.familiarity ?? 0, wer: sp.name, ref: { typ: 'beziehung', npc: sp.name, other: li.name } }];
    }
    default: return m3bFakten(state, sp, li, topic);
  }
}

// Belege dieser Arten (belege.js fragt hier nach); undefined: kein Typ von hier. Erledigtes bleibt lesbar (m.vorbei, m.krisen).
export function m3Aufloesen(ref, n) {
  const m = n?.m3;
  switch (ref.typ) {
    case 'groll': return m?.groll?.[ref.other] ?? m?.vorbei?.[ref.other] ?? null;
    case 'vermisst': return m?.wieder?.[ref.other] ?? null;
    case 'praegung': return m?.praegung ?? null;
    case 'krise': return m?.krise ?? m?.krisen?.at(-1) ?? null;
    default: return m3bAufloesen(ref, n);
  }
}

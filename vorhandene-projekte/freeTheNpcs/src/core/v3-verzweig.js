// Vertiefung: Was wäre wenn (14d, Mehr Werkzeuge für dich). Du verzweigst den Spielstand an einem Punkt (verzweige: eine tiefe Kopie über Speichern und Laden, der Haupt-Strom und
// alle Stände laufen mit derselben Startzahl exakt weiter) und vergleichst beide Verläufe (vergleiche, reine Abfrage): welche Ereignisse nur im einen oder anderen geschahen,
// welche Beziehungen und Stimmungen sich unterschieden. So siehst du, was ein einziges Gespräch verändert hat. Zufall: keiner.
import { serialize, deserialize } from './save.js';
import { peekRelation } from './relations.js';

export const verzweige = (state) => deserialize(serialize(state));
const kurz = (e) => ({ id: e.id, t: Math.round(e.t), art: e.type, actor: e.actor, text: e.text.slice(0, 120) });
export function vergleiche(a, b, { limit = 6 } = {}) {
  const lim = Math.max(1, Math.min(12, limit)), ea = a.events, eb = b.events; let i = 0;
  while (i < ea.length && i < eb.length && ea[i].id === eb[i].id && ea[i].type === eb[i].type && ea[i].actor === eb[i].actor && ea[i].text === eb[i].text) i++;
  const zaehl = (es) => es.reduce((m, e) => (m[e.type] = (m[e.type] || 0) + 1, m), {}), za = zaehl(ea.slice(i)), zb = zaehl(eb.slice(i));
  const arten = [...new Set([...Object.keys(za), ...Object.keys(zb)])].map((k) => ({ art: k, a: za[k] || 0, b: zb[k] || 0 })).filter((x) => x.a !== x.b).sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b)).slice(0, lim);
  const beziehungen = [];
  for (const x of a.npcs) { const y = b.npcs.find((n) => n.name === x.name); if (!y) continue; for (const z of a.npcs) { if (z === x) continue; const ra = peekRelation(x.rel, z.name), rb = peekRelation(y.rel, z.name), d = rb.affection - ra.affection; if (Math.abs(d) >= 3) beziehungen.push({ von: x.name, zu: z.name, a: Math.round(ra.affection), b: Math.round(rb.affection), unterschied: Math.round(d) }); } }
  beziehungen.sort((p, q) => Math.abs(q.unterschied) - Math.abs(p.unterschied));
  const stimmung = a.npcs.map((x) => { const y = b.npcs.find((n) => n.name === x.name); return y ? { wer: x.name, a: Math.round(x.mood ?? 0), b: Math.round(y.mood ?? 0) } : null; }).filter((x) => x && Math.abs(x.a - x.b) >= 5).sort((p, q) => Math.abs(q.a - q.b) - Math.abs(p.a - p.b)).slice(0, lim);
  const nurA = a.npcs.map((n) => n.name).filter((n) => !b.npcs.some((m) => m.name === n)), nurB = b.npcs.map((n) => n.name).filter((n) => !a.npcs.some((m) => m.name === n));
  return { gleichBis: i === 0 ? null : ea[i - 1].id, tageA: Math.floor(a.t / 1440), tageB: Math.floor(b.t / 1440), ersteAbweichung: ea[i] || eb[i] ? { a: ea[i] ? kurz(ea[i]) : null, b: eb[i] ? kurz(eb[i]) : null } : null, nurA: ea.slice(i, i + lim).map(kurz), nurB: eb.slice(i, i + lim).map(kurz), arten, beziehungen: beziehungen.slice(0, lim * 2), stimmung, bewohner: { nurA, nurB }, gleich: !ea[i] && !eb[i] && !beziehungen.length };
}

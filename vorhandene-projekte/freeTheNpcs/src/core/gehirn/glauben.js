// Lernen durch Sagen: was eine vertraute Person (oder der Spieler) erzählt, wird ein vorläufiger Glaube. Er wird an der eigenen
// Erfahrung geprüft (in der passenden Lage ausprobiert, mit dem Üblichen verglichen) und dann behalten, angepasst oder verworfen:
// „Du hattest recht“ oder „Bei mir stimmt das nicht“. Ausgelöst vom Gespräch selbst (talk.js), nicht vom Wortlaut.
import { emit } from '../events.js';
import { peekRelation } from '../relations.js';
import { h32 } from '../sprache/zufall.js';
import { M, AKT, AKT_NOM, ZEITEN, ORTE } from './erleben.js';
import { zeichen } from './protokoll.js';
import { profil, mittelJe, regelAufnehmen } from './begriffe.js';
import { ratFolge } from '../v1-blatt.js';

const DAY = 1440, MAX = 3, PRUEF = 5, VERTRAUEN = 25;
const arg = (f, a, b, min) => { let k = a; for (let i = a; i < b; i++) if (f[i] > f[k]) k = i; return f[k] >= min ? k - a : -1; };
// Lage eines Begriffs als Tageszeit und Ort (aus seinem Profil)
const lageVon = (c) => ({ z: c ? arg(profil(c), 0, 5, 0.55) : -1, o: c ? arg(profil(c), 6, 11, 0.5) : -1 });
const passt = (b, x) => (b.z < 0 || x[M.zeit + b.z] >= 0.5) && (b.o < 0 || x[M.ort + b.o] >= 0.5);
const ALLG = { ...AKT_NOM, hobby: 'ein Hobby' };
const satz = (b) => {
  const vor = `${b.z >= 0 ? `${ZEITEN[b.z]} ` : ''}${b.o >= 0 ? `${ORTE[b.o]} ` : ''}`, g = b.s > 0 ? 'gut' : 'nicht gut', a = ALLG[AKT[b.a]];
  return vor ? `${vor[0].toUpperCase()}${vor.slice(1)}tut ${a} ${g}` : `${a[0].toUpperCase()}${a.slice(1)} tut ${g}`;
};

function glaube(state, n, b) {
  const g = n.gehirn, G = (g.glb ??= []);
  if (G.some((x) => x.a === b.a && x.z === b.z && x.o === b.o) || g.regeln.some((r) => r.text.includes(AKT_NOM[AKT[b.a]]) && r.von === b.von)) return null;
  G.push({ ...b, t: state.t, n: 0, d: 0 }); if (G.length > MAX) G.shift();
  g.log.push({ t: state.t, text: `${b.von === 'Du' ? 'Der Neue im Dorf' : b.von} meint: „${satz(b)}.“ Das probiere ich aus.` });
  return G.at(-1);
}
// Nach einem Gespräch (talk.js): wer eine eigene Regel hat, gibt sie manchmal an eine vertraute Person weiter
export function gespraechRat(state, a, b) {
  for (const [sp, li] of [[a, b], [b, a]]) {
    const gs = sp.gehirn, gl = li.gehirn; if (!gs || !gl || !li.rel) continue;
    if (peekRelation(li.rel, sp.name).affection < VERTRAUEN || h32(sp.name, li.name, state.t, 'rat') % 10) continue;
    const r = [...gs.regeln].reverse().find((x) => !x.von && x.c >= 0); if (!r) continue;
    const L = lageVon(gs.beg.find((c) => c.id === r.c));
    glaube(state, li, { a: r.a, s: r.s, z: L.z, o: L.o, von: sp.name, ev: r.ev ?? null });
  }
}
// Rat des Spielers (freier Text): eine Handlung und „gut“ oder „nicht gut“
// Tageszeit im Rat: ganze Wörter („nachmittags“ ist nicht „mittags“, „morgen“ allein heißt nicht „morgens“)
const ZT = [/\bmorgens\b|\bam morgen\b|\bvormittags?\b/, /\bmittags?\b/, /\bnachmittags?\b/, /\babends?\b/, /\bnachts\b|\bin der nacht\b/];
const WORTE = [['ess', 0], ['schlaf', 1], ['arbeit', 2], ['plauder', 3], ['ausruh', 4], ['hobby', 5], ['bummel', 6], ['spazier', 6]];
export function spielerRat(state, n, text) {
  if (!n.gehirn || !text) return null;
  const t = text.toLowerCase(), w = WORTE.find(([k]) => t.includes(k));
  if (!w || !/(gut|schlecht|solltest|lieber)/.test(t)) return null;
  const s = /(nicht gut|schlecht|lieber nicht|solltest nicht|nicht so gut)/.test(t) ? -1 : 1;
  const zt = ZT.findIndex((re) => re.test(t)), o = ORTE.findIndex((x) => t.includes(x.split(' ').at(-1).toLowerCase()));
  const b = glaube(state, n, { a: w[1], s, z: zt, o, von: 'Du', ev: null });
  if (b) ((n.gehirn.du ??= { n: 0, i: {}, f: 30, gel: [] }).gel ??= []).push(satz(b));
  if (b && n.gehirn.du.gel.length > 6) n.gehirn.du.gel.shift(); // fester Deckel
  return b;
}
// Ausprobieren: in der passenden Lage schiebt der Glaube die Handlung leicht an (oder bremst sie)
export function glaubeBias(g, x, k) {
  let v = 0; for (const b of g.glb ?? []) if (AKT[b.a] === k && passt(b, x)) v += 0.04 * b.s;
  return v;
}
// Prüfen: in der passenden Lage getan? Dann mit dem Üblichen dieser Lage vergleichen; nach fünf Versuchen urteilen
export function glaubePruefe(state, n, g, ep, r, c) {
  if (!g.glb?.length) return;
  for (const b of [...g.glb]) {
    if (state.t - b.t > 20 * DAY) { g.glb.splice(g.glb.indexOf(b), 1); continue; }
    if (b.a !== ep.a || !passt(b, ep.x)) continue;
    b.d = Math.round((b.d + (r - (mittelJe(g)[b.a] ?? 0)) * 100)) + 0; b.n++; // gegen das, was diese Handlung mir sonst bringt
    if (b.n < PRUEF) continue;
    const mitte = b.d / 100 / b.n, recht = Math.sign(mitte) === b.s && Math.abs(mitte) > 0.02;
    g.glb.splice(g.glb.indexOf(b), 1);
    const text = satz(b);
    g.urteil = { t: state.t, von: b.von, ok: recht, text, d: Math.round(mitte * 100) };
    if (recht) regelAufnehmen(g, { id: ++g.rid, c: c.id, a: b.a, s: b.s, t: state.t, text: `${text}.`, von: b.von, geprueft: true, w: 0.1 });
    const id = emit(state, { type: 'rat-geprueft', actor: n.name, cause: b.ev ?? n.lastActionEvent ?? null,
      reason: `hat den Rat von ${b.von === 'Du' ? 'dem Neuen im Dorf' : b.von} ${b.n}-mal selbst ausprobiert (im Schnitt ${mitte >= 0 ? '+' : ''}${mitte.toFixed(2)} gegenüber dem Üblichen)`,
      text: `${n.name} ${recht ? 'bestätigt' : 'verwirft'} einen Rat: „${text}“` });
    ratFolge(state, n, b.von, recht); // 14b: wer richtig lag, gewinnt Vertrauen (v1-lernen.js; ohne Vertiefungen ohne Wirkung)
    zeichen(state, n, g, 'rat', `„${text}“ von ${b.von}: ${recht ? 'bestätigt' : 'verworfen'} nach ${b.n} Versuchen`, id);
    g.log.push({ t: state.t, text: recht ? `${b.von === 'Du' ? 'Der Neue im Dorf hatte' : `${b.von} hatte`} recht: „${text}.“` : `Bei mir stimmt das nicht: „${text}.“` });
  }
}

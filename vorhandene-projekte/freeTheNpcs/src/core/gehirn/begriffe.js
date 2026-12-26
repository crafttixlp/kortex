// Eigene Begriffe: wiederkehrende Lagen werden im verborgenen Raum des Netzes zu Begriffen gebündelt (Prototypen, online gelernt).
// Ein Begriff bekommt einen Namen aus seinen vorherrschenden Merkmalen und eine gelernte Wertung. Aus einem Begriff mit klarer
// Wertung für eine Handlung entsteht eine selbst gefundene Regel (Ereignis einsicht, Ursache: das Erlebnis, das sie auslöste).
import { emit } from '../events.js';
import { R2, alsZahlen, alsText } from './netz.js';
import { AKT, AKT_NOM, ZEITEN, ORTE, PROFIL } from './erleben.js';
import { zeichen } from './protokoll.js';

export const MAX_BEGRIFFE = 4, MAX_REGELN = 2, REGEL_W = 0.07, RUHE = 10 * 1440;
// Eigensinn (state.settings.eigensinn = 'an', im Gehirn als g.es vermerkt): mehr eigene Begriffe und Regeln, die stärker wirken
// Mit Eigensinn hat das Gehirn keinen Deckel für Begriffe und Regeln: es behält, was sich bewährt, und verliert nur, was widerlegt wird oder verblasst.
export const maxRegeln = (g) => (g.es ? Infinity : MAX_REGELN), maxBegriffe = (g) => (g.es ? Infinity : MAX_BEGRIFFE), regelW = (g) => (g.es ? 0.11 : REGEL_W);
// Ab so vielen eigenen Regeln zählt die Eigenständigkeit voll (früher der Deckel mit Eigensinn)
export const VOLL_REGELN = 4;
// Fester Deckel für gespeicherte Regeln je Bewohner: überzählige fallen weg, die schwächste (kleinstes Gewicht w, bei Gleichstand die älteste) zuerst.
// Eigene Regeln tragen ihren Vorteil als w, gelehrte und geprüfte Ratschläge ein kleines Grundgewicht.
export function regelAufnehmen(g, rg) {
  g.regeln.push(rg);
  while (g.regeln.length > maxRegeln(g)) {
    let w = 0;
    for (let i = 1; i < g.regeln.length; i++) { const a = g.regeln[i], b = g.regeln[w]; if ((a.w ?? 0.05) < (b.w ?? 0.05) || ((a.w ?? 0.05) === (b.w ?? 0.05) && a.t < b.t)) w = i; }
    g.regeln.splice(w, 1);
  }
  return g.regeln.includes(rg);
}
export const schwaechsteRegel = (g) => g.regeln.reduce((m, r) => (m == null || (r.w ?? 0.05) < (m.w ?? 0.05) ? r : m), null);
const gross = (s) => s[0].toUpperCase() + s.slice(1);
const abstand = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - (b[i] ?? 0); s += d * d; } return Math.sqrt(s); };
const schwelle = (h) => 0.32 * Math.sqrt(h.length);
// Prototyp (p, im verborgenen Raum) und Profil (f, Merkmale) eines Begriffs: im Spielstand als Text in Hundertsteln
export const proto = (c) => alsZahlen(c.p, 100), profil = (c) => alsZahlen(c.f, 100);
// Wertung je Handlung (r, Hundertstel) und Anzahl Erlebnisse (k) eines Begriffs, ebenso als Text; Mittel je Handlung (g.mu, Tausendstel)
export const wertung = (c) => alsZahlen(c.r, 100), zahl = (c) => alsZahlen(c.k, 1), mittelJe = (g, k = 'mu') => alsZahlen(g[k] ?? [], 1000);

// Nächster Begriff zu h (ohne Lernen); null, wenn keiner nah genug ist
export function naechster(g, h) {
  let best = null, bd = Infinity;
  for (const c of g.beg) { const d = abstand(h, proto(c)); if (d < bd) { bd = d; best = c; } }
  return best && bd <= schwelle(h) * 1.3 ? best : null;
}
// Ordnet eine Lage ein (lernt den Prototyp nach) oder bildet einen neuen Begriff
export function ordne(g, h, x, t) {
  let best = null, bd = Infinity;
  for (const c of g.beg) { const d = abstand(h, proto(c)); if (d < bd) { bd = d; best = c; } }
  if ((!best || bd > schwelle(h)) && g.beg.length < maxBegriffe(g)) {
    best = { id: ++g.cid, p: alsText(h.map(R2), 100), f: alsText(PROFIL.map((i) => x[i]), 100), n: 0, v: 0, r: alsText(Array(AKT.length).fill(0), 100), k: alsText(Array(AKT.length).fill(0)), e: 0.2, t, ev: null };
    g.beg.push(best);
  }
  const eta = Math.max(0.04, 1 / (best.n + 2));
  best.p = alsText(proto(best).map((v, i) => R2(v + eta * ((h[i] ?? 0) - v))), 100);
  best.f = alsText(profil(best).map((v, i) => R2(v + eta * (x[PROFIL[i]] - v))), 100);
  best.n++; best.t = t;
  return best;
}

// Teile des Namens: { adv: 'abends allein im Park', wer: 'Otto' }; null, wenn nichts vorherrscht
export function teile(g, c) {
  const f = profil(c), arg = (a, b) => { let k = a; for (let i = a; i < b; i++) if (f[i] > f[k]) k = i; return k; };
  const z = arg(0, 5), o = arg(6, 11), s = arg(13, 16), parts = [];
  if (f[z] >= 0.55) parts.push(ZEITEN[z]); else if (f[5] >= 0.85) parts.push('werktags'); else if (f[5] <= 0.15) parts.push('am Wochenende');
  if (f[11] >= 0.65) parts.push('allein'); else if (f[12] >= 0.45) parts.push('unter Leuten');
  if (f[o] >= 0.5) parts.push(ORTE[o - 6]);
  const wer = f[s] >= 0.5 ? g.slots[s - 13] ?? null : null;
  if (!parts.length && !wer) return null;
  return { adv: parts.length ? parts.join(' ') : null, wer };
}
export function name(g, c) { const t = teile(g, c); return t ? [t.adv, t.wer && `wenn ${t.wer} dabei ist`].filter(Boolean).join(', ') : null; }
// Satz einer Regel: „Abends am Marktplatz, wenn Otto dabei ist, tut mir Plaudern gut.“
export function regelText(t, a, s) {
  const vor = t.adv && t.wer ? `${gross(t.adv)}, wenn ${t.wer} dabei ist,` : t.wer ? `Wenn ${t.wer} dabei ist,` : gross(t.adv);
  return `${vor} tut mir ${AKT_NOM[AKT[a]]} ${s > 0 ? 'gut' : 'nicht gut'}.`;
}

// Nach einem Erlebnis: Wertung des Begriffs und der Handlung darin; prüft, ob daraus eine Regel wird
export function erfahre(state, n, g, c, a, r, fehler, ev) {
  c.v = R2(c.v * 0.95 + r * 0.05);
  const R = [...wertung(c)], K = [...zahl(c)];
  R[a] = R2(R[a] + (r - R[a]) / Math.min(12, K[a] + 1)); K[a] = Math.min(99, K[a] + 1);
  c.r = alsText(R, 100); c.k = alsText(K);
  c.e = R2(c.e * 0.9 + Math.abs(fehler) * 0.1);
  if (ev != null) c.ev = ev; // das jüngste Erlebnis dieser Lage (Ursache einer Einsicht)
  return pruefeRegel(state, n, g, c, a);
}
// Vorteil einer Handlung in dieser Lage: wie viel besser als sonst (eigenes Mittel je Handlung, g.mu), verglichen mit den anderen
// Handlungen hier. So entstehen Regeln über die Lage („abends im Park“), nicht über Handlungen, die immer schnell guttun (Essen).
function vorteil(g, c, a) {
  const mu = mittelJe(g), R = wertung(c), K = zahl(c), rel = (b) => R[b] - (mu[b] ?? 0);
  let s = 0, m = 0;
  for (let b = 0; b < AKT.length; b++) if (b !== a && K[b] >= 3) { s += rel(b); m++; }
  return m ? rel(a) - s / m : null;
}
function pruefeRegel(state, n, g, c, a) {
  const alt = g.regeln.find((x) => x.c === c.id && x.a === a), adv = vorteil(g, c, a);
  if (adv == null || zahl(c)[a] < 8 || c.n < 15) return null;
  if (alt) { // bestätigt die Erfahrung die eigene Regel, wächst ihr Gewicht; widerspricht die Erfahrung der eigenen Regel, wird sie verworfen: ein bemerkter Irrtum
    if (Math.sign(adv) !== alt.s && Math.abs(adv) > 0.03) {
      g.regeln.splice(g.regeln.indexOf(alt), 1);
      if (g.es) c.nein = [a, state.t]; // eben widerlegt: eine Weile keine neue Regel zu derselben Handlung hier (sonst kippt sie nach wenigen Erlebnissen ins Gegenteil)
      g.irrtum = { t: state.t, text: alt.text }; g.st.irr++;
      g.log.push({ t: state.t, text: `Verworfen: „${alt.text}“ stimmt doch nicht.` });
    } else if (Math.sign(adv) === alt.s && !alt.von) alt.w = Math.max(alt.w ?? 0, Math.round(Math.abs(adv) * 100) / 100);
    return null;
  }
  if (Math.abs(adv) < 0.06) return null;
  if (g.es && c.nein && c.nein[0] === a && state.t - c.nein[1] < RUHE) return null;
  if (g.regeln.length >= maxRegeln(g) && Math.abs(adv) <= (schwaechsteRegel(g).w ?? 0.05) + 0.02) return null; // voll: nur eine deutlich stärkere verdrängt die schwächste
  const tl = teile(g, c); if (!tl) return null;
  const s = Math.sign(adv), text = regelText(tl, a, s);
  if (g.regeln.some((x) => x.text === text)) return null;
  const rg = { id: ++g.rid, c: c.id, a, s, t: state.t, text, w: Math.round(Math.abs(adv) * 100) / 100 };
  regelAufnehmen(g, rg);
  const id = emit(state, { type: 'einsicht', actor: n.name, cause: c.ev ?? n.lastActionEvent ?? null,
    reason: `hat ${zahl(c)[a]}-mal erlebt, wie ${AKT_NOM[AKT[a]]} in der Lage „${name(g, c)}“ wirkt (im Schnitt ${adv > 0 ? 'besser' : 'schlechter'} als anderes, um ${Math.abs(adv).toFixed(2)})`,
    text: `${n.name} hat selbst herausgefunden: „${text}“` });
  rg.ev = id; g.letzteEinsicht = id; g.st.eins++;
  g.log.push({ t: state.t, text: `Selbst herausgefunden: „${text}“` });
  zeichen(state, n, g, 'regel', `„${text}“ nach ${zahl(c)[a]} Erlebnissen (Vorteil ${adv > 0 ? '+' : ''}${adv.toFixed(2)})`, id);
  if (!g.meil.some((m) => m.k === 'einsicht')) g.meil.push({ t: state.t, k: 'einsicht', text: "Zum ersten Mal selbst etwas herausgefunden.", ev: id });
  const st = (state.gehirnStats ??= {}); st.einsichten = (st.einsichten || 0) + 1;
  return rg;
}
// Gelernte Gewohnheit: in der Lage eines Begriffs schiebt die eigene Regel die Handlung leicht an oder bremst sie
export function regelBias(g, cid, k, stufe) {
  let v = 0;
  for (const r of g.regeln) if ((r.c === cid || r.c === -1) && AKT[r.a] === k) v += r.s * regelW(g) * (r.c === -1 ? 0.4 : 1) * (1 + 0.2 * (stufe - 1)); // Gelehrtes wirkt schwächer und überall
  return v;
}
// Hält den verborgenen Raum der Begriffe passend, wenn Einheiten dazukommen oder wegfallen
export function begriffeWachsen(g) { for (const c of g.beg) c.p = alsText([...proto(c), 0], 100); }
export function begriffeSchrumpfen(g, weg) { for (const c of g.beg) { const p = [...proto(c)]; for (const j of weg) p.splice(j, 1); c.p = alsText(p, 100); } }
// Ein Personenplatz bedeutet jetzt jemand anderen: das Merkmal im Profil zurücksetzen
export function profilVergiss(c, i) { const f = [...profil(c)]; f[i] = 0; c.f = alsText(f, 100); }
// Nachts: lange ungenutzte, schwache Begriffe vergessen (ihre Regeln bleiben als Text in der Erinnerung, wirken aber nicht mehr)
export function begriffeAufraeumen(g, t) {
  g.beg = g.beg.filter((c) => c.n >= 12 || t - c.t < 6 * 1440);
  const ids = new Set(g.beg.map((c) => c.id));
  g.regeln = g.regeln.filter((r) => ids.has(r.c) || r.von);
}

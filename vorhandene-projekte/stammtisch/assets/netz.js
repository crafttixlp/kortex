'use strict';
/* Unveraendert aus freeTheNpcs: src/core/gehirn/netz.js (nur als Kapsel statt Modul) */
const NETZ = (() => {
// Kleines neuronales Netz eines Bewohners: Merkmale → verborgene Schicht (tanh) → ein gelernter Wert je Handlung.
// Reines JSON und klein: Gewichte in Tausendsteln, je Zeile als Text (Eingang zwei Zeichen je Gewicht, ±2047; Ausgang drei, ±3000);
// Nutzung in Hundertsteln.
// Gelernt wird online mit dem Vorhersagefehler (TD-Lernen). Das Netz kann wachsen (neue Einheit) und schrumpfen.
const R4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
const R2 = (v) => Math.round(v * 100) / 100 + 0;
const R3 = (v) => Math.round(v * 1000) / 1000 + 0;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ganz = (v) => Math.round(v) + 0;
const MAXW = 2047, MAX2 = 3000, BREIT = { w1: 2, w2: 3 };

// ---------- Zeilen als Text: je Gewicht zwei Zeichen (64 × 64 Stufen) ----------
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const CC = [...ABC].map((c) => c.charCodeAt(0)), WC = new Array(128).fill(0);
CC.forEach((c, i) => { WC[c] = i; });
function kodiere(row, b = 2) {
  const mitte = b === 2 ? 2048 : 131072, out = new Array(row.length * b); let o = 0;
  for (let i = 0; i < row.length; i++) {
    let u = Math.round(row[i]); u = (u < -mitte ? -mitte : u > mitte - 1 ? mitte - 1 : u) + mitte;
    if (b === 3) out[o++] = CC[u >> 12];
    out[o++] = CC[(u >> 6) & 63]; out[o++] = CC[u & 63];
  }
  return String.fromCharCode.apply(null, out);
}
function dekodiere(s, b = 2) {
  if (typeof s !== 'string') return Array.from(s ?? []);
  const out = new Array(Math.floor(s.length / b));
  if (b === 2) for (let i = 0; i < out.length; i++) out[i] = WC[s.charCodeAt(2 * i)] * 64 + WC[s.charCodeAt(2 * i + 1)] - 2048;
  else for (let i = 0; i < out.length; i++) out[i] = (WC[s.charCodeAt(3 * i)] * 64 + WC[s.charCodeAt(3 * i + 1)]) * 64 + WC[s.charCodeAt(3 * i + 2)] - 131072;
  return out;
}
// Entschlüsselte Zeilen bleiben außerhalb des Spielstands zwischengespeichert; gültig, solange der Text derselbe ist
const CACHE = new WeakMap();
function zeilen(net, k) {
  let c = CACHE.get(net); if (!c) { c = { w1: { s: [], a: [] }, w2: { s: [], a: [] } }; CACHE.set(net, c); }
  const C = c[k], src = net[k];
  if (C.a.length !== src.length) { C.s.length = src.length; C.a.length = src.length; }
  for (let j = 0; j < src.length; j++) if (C.s[j] !== src[j] || typeof src[j] !== 'string') { C.a[j] = dekodiere(src[j], BREIT[k]); C.s[j] = src[j]; }
  return C.a;
}
const lies = (net, k, j) => zeilen(net, k)[j];
// Allgemein: eine Zahlenreihe als Text (zwei Zeichen je Zahl, ganzzahlig nach Skala f). Gelesenes wird zwischengespeichert
// (nur lesen, nie verändern); Arrays (alte Stände, Tests) werden unverändert gelesen.
const MEMO = {};
function alsZahlen(s, f = 1) {
  if (typeof s !== 'string') return s ?? [];
  const c0 = s.charCodeAt(0), art = c0 === 126 ? 'L' : c0 === 33 ? 'Z' : f; // „~“ Lage, „!“ Zählwerte: ein Zeichen je Zahl, Skala steckt im Text
  const M = (MEMO[art] ??= new Map()); let v = M.get(s);
  if (!v) {
    if (M.size > 4000) M.clear();
    if (art === 'L' || art === 'Z') { v = new Array(s.length - 1); for (let i = 1; i < s.length; i++) v[i - 1] = art === 'L' ? (WC[s.charCodeAt(i)] - 32) / 31 : WC[s.charCodeAt(i)]; }
    else { v = dekodiere(s, 2); if (f !== 1) v = v.map((x) => x / f); }
    M.set(s, v);
  }
  return v;
}
const alsText = (row, f = 1) => kodiere(f === 1 ? row : row.map((x) => x * f), 2);
// Eine Lage (Merkmale, etwa −1 bis 1) in einem Zeichen je Merkmal: 1/31 genau, 0 und 1 exakt
const alsLage = (row) => { const o = [126]; for (const v of row) { const u = Math.round(v * 31); o.push(CC[(u < -32 ? -32 : u > 31 ? 31 : u) + 32]); } return String.fromCharCode.apply(null, o); };
// Zählwerte 0 bis 63, ein Zeichen je Wert
const alsZaehler = (row) => { const o = [33]; for (const v of row) { const u = Math.round(v); o.push(CC[u < 0 ? 0 : u > 63 ? 63 : u]); } return String.fromCharCode.apply(null, o); };
function schreibe(net, k, j, row) {
  const s = kodiere(row, BREIT[k]), mitte = BREIT[k] === 2 ? 2048 : 131072; net[k][j] = s;
  const c = CACHE.get(net); if (c) { c[k].s[j] = s; c[k].a[j] = row.map((v) => clamp(ganz(v), -mitte, mitte - 1)); } // genau das, was dekodiere(s) gäbe
}

// Eigener Zufallsstrom des Gehirns (g.z, einmal aus dem zweiten Strom gesät): gleicher Start, gleicher Verlauf
function zufall(g) {
  g.z = (g.z + 0x6d2b79f5) >>> 0;
  let t = g.z;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const zwischen = (g, a, b) => a + zufall(g) * (b - a);

// D Eingänge, H verborgene Einheiten, A Handlungen; die Ausgänge starten bei null (ein neues Gehirn weiß nichts)
function neuesNetz(g, D, H, A, skala = 0.35) {
  const net = { D, A, w1: [], w2: Array.from({ length: A }, () => ''), b2: Array(A).fill(0), nutz: [], neu: [], nv: 2 };
  for (let j = 0; j < H; j++) zeile(g, net, null, skala);
  net.neu = [];
  return net;
}
// Fügt eine Einheit an; richtung (Merkmalsvektor) gibt ihr eine Vorliebe für eine Gegend von Lagen
function zeile(g, net, richtung, skala) {
  const len = richtung ? Math.hypot(...richtung) || 1 : 1;
  net.w1.push(kodiere(Array.from({ length: net.D }, (_, i) => 1000 * ((richtung ? (1.2 * richtung[i]) / len : 0) + zwischen(g, -skala, skala) * (richtung ? 0.3 : 1)))));
  for (let a = 0; a < net.w2.length; a++) net.w2[a] = kodiere([...dekodiere(net.w2[a], 3), 0], 3);
  net.nutz.push(30 * (net.nv === 2 ? NUTZ : 1));
  (net.neu ??= []).push(0);
}
const einheiten = (net) => net.w1.length;
// Nutzung je Einheit als ganze Zahl in feiner Skala (nv 2: Hundertstel der alten Einheit). In der alten, groben Skala blieb der Wert
// durch das Runden bei 25 hängen, weit über der Grenze zum Wegfallen: ungenutzte Einheiten fielen nie weg. Alte Stände werden umgerechnet.
// Die feine Skala gilt nur für Netze mit net.nv === 2; die schaltet Eigensinn ein (lernen.js). Ohne sie bleibt alles wie zuvor.
const NUTZ = 100;
function nutzFein(net) { if (net.nv !== 2) { net.nutz = net.nutz.map((v) => v * NUTZ); net.nv = 2; } }

function vorwaerts(net, x) {
  const W1 = zeilen(net, 'w1'), W2 = zeilen(net, 'w2');
  const h = W1.map((row) => { let s = 0; for (let i = 0; i < row.length; i++) if (x[i]) s += row[i] * x[i]; return Math.tanh(s / 1000); });
  const q = W2.map((row, a) => { let s = net.b2[a]; for (let j = 0; j < h.length; j++) s += row[j] * h[j]; return s / 1000; });
  return { h, q };
}

// Ein Lernschritt zum Ziel für Handlung a; lrIn = Lernrate der verborgenen Schicht (Plastizität). Gibt den Fehler δ zurück.
function lerne(net, x, a, ziel, lr, lrIn) {
  const fein = net.nv === 2;
  const { h, q } = vorwaerts(net, x), d = clamp(ziel - q[a], -1, 1), w2 = [...lies(net, 'w2', a)];
  for (let j = 0; j < h.length; j++) {
    const grad = d * (w2[j] / 1000) * (1 - h[j] * h[j]);
    if (lrIn > 0 && grad) {
      const row = [...lies(net, 'w1', j)]; let geaendert = false;
      for (let i = 0; i < row.length; i++) if (x[i]) { const v = clamp(ganz(row[i] + 1000 * lrIn * grad * x[i]), -MAXW, MAXW); if (v !== row[i]) { row[i] = v; geaendert = true; } }
      if (geaendert) schreibe(net, 'w1', j, row);
    }
    w2[j] = clamp(ganz(w2[j] + 1000 * lr * d * h[j] * (fein && net.neu?.[j] > 0 ? 3 : 1)), -MAX2, MAX2); // eine eben gewachsene Einheit lernt ihren Ausgang schneller (sonst trägt sie nie bei und fällt gleich wieder weg)
    net.nutz[j] = ganz(net.nutz[j] * 0.98 + 8 * (fein ? NUTZ : 1) * Math.abs(h[j] * w2[j] / 1000));
  }
  schreibe(net, 'w2', a, w2);
  net.b2[a] = clamp(ganz(net.b2[a] + 500 * lr * d), -2000, 2000);
  return d;
}

// Neubildung: eine Einheit, die auf die Lage x anspricht; ihr Ausgang startet bei null (das Verhalten ändert sich erst durch Lernen)
function neueEinheit(g, net, x) { zeile(g, net, x, 0.15); net.neu[net.neu.length - 1] = 1; return einheiten(net) - 1; }

const kos = (a, b) => { let s = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return na && nb ? s / Math.sqrt(na * nb) : 0; };
// Beschneiden: kaum genutzte Einheiten fallen weg, fast gleiche werden verschmolzen. Gibt die entfernten Stellen zurück (absteigend).
function beschneide(net, { minNutz = 0.02, minH = 3, gleich = 0.97 } = {}) {
  const fein = net.nv === 2;
  const weg = [], W1 = zeilen(net, 'w1').map((r) => [...r]), W2 = zeilen(net, 'w2').map((r) => [...r]);
  for (let j = einheiten(net) - 1; j >= 0 && einheiten(net) - weg.length > minH; j--) {
    if (fein && net.neu?.[j] > 0) continue; // eben gewachsene Einheiten bleiben drei Nächte geschützt
    if (net.nutz[j] < minNutz * 100 * (fein ? NUTZ : 1)) { weg.push(j); continue; }
    for (let k = 0; k < j; k++) {
      if (weg.includes(k) || kos(W1[j], W1[k]) < gleich) continue;
      for (const row of W2) row[k] = clamp(row[k] + row[j], -MAX2, MAX2); // der Doppelte gibt seinen Beitrag weiter
      weg.push(j); break;
    }
  }
  if (!weg.length) return weg;
  weg.sort((a, b) => b - a);
  for (const j of weg) { W1.splice(j, 1); net.nutz.splice(j, 1); net.neu?.splice(j, 1); for (const row of W2) row.splice(j, 1); }
  net.w1 = W1.map((r) => kodiere(r, 2)); net.w2 = W2.map((r) => kodiere(r, 3));
  return weg;
}

// Vergessen im Schlaf: schwache Gewichte schrumpfen, starke bleiben; neue Einheiten gelten danach als eingewöhnt.
function vergiss(net, schwach = 0.03, faktor = 0.6) {
  let n = 0;
  const f = (k) => { for (let j = 0; j < net[k].length; j++) { const row = [...lies(net, k, j)]; let ch = false;
    for (let i = 0; i < row.length; i++) { const v = row[i]; if (v && Math.abs(v) < schwach * 1000) { row[i] = Math.abs(v) < 2 ? 0 : ganz(v * faktor); n++; ch = true; } }
    if (ch) schreibe(net, k, j, row); } };
  f('w2'); f('w1');
  if (net.neu) net.neu = net.neu.map((v) => (v > 0 && v < 3 ? v + 1 : 0)); // drei Nächte lang „neu“
  return n;
}
// Ein Merkmal bedeutet jetzt etwas anderes (anderer Mensch im Platz): seine Eingangsgewichte zurücksetzen
function vergissMerkmal(net, i) { for (let j = 0; j < net.w1.length; j++) { const row = [...lies(net, 'w1', j)]; if (row[i]) { row[i] = 0; schreibe(net, 'w1', j, row); } } }

// Abstand zweier Netze (für Tests und Bericht): mittlerer Unterschied der Ausgänge über eine feste Reihe von Lagen
function netzAbstand(a, b, lagen) {
  let s = 0, n = 0;
  for (const x of lagen) { const qa = vorwaerts(a, x).q, qb = vorwaerts(b, x).q; for (let i = 0; i < qa.length; i++) { s += Math.abs(qa[i] - qb[i]); n++; } }
  return n ? s / n : 0;
}
return { zufall, neuesNetz, einheiten, nutzFein, vorwaerts, lerne, neueEinheit, beschneide, vergiss, alsText, alsZahlen, alsLage };
})();

// Abwechslung ohne Zufallsstrom: alle Auswahl im Sprachkern hängt nur an einem Hash stabiler Eingaben.
// So bleibt state.rng unberührt, und dieselbe Startzahl ergibt denselben Text.

// FNV-1a über beliebige Teile (Zahlen, Texte)
export function h32(...teile) {
  let h = 0x811c9dc5;
  for (const t of teile) {
    const s = String(t);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    h ^= 0x1f; h = Math.imul(h, 0x01000193) >>> 0;
  }
  // Nachmischen, damit nahe Eingaben weit auseinanderliegen
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; h ^= h >>> 16;
  return h >>> 0;
}
// Zahl 0..1 aus einem Samen und einem Zusatz
export const anteil = (samen, ...zusatz) => h32(samen, ...zusatz) / 4294967296;
// Ein Element aus einer Liste (leere Liste → null)
export const wahl = (samen, liste, ...zusatz) => (liste?.length ? liste[h32(samen, ...zusatz) % liste.length] : null);
// Gewichtete Wahl: liste = [[wert, gewicht], ...]
export function gewichtet(samen, liste, ...zusatz) {
  const summe = liste.reduce((s, [, w]) => s + Math.max(0, w), 0);
  if (summe <= 0) return liste[0]?.[0] ?? null;
  let x = anteil(samen, ...zusatz) * summe;
  for (const [v, w] of liste) { if (w > 0 && (x -= w) <= 0) return v; }
  return liste.at(-1)[0];
}
// Ja/Nein mit Wahrscheinlichkeit p
export const ob = (samen, p, ...zusatz) => anteil(samen, ...zusatz) < p;

// Umrechnung zwischen der Kern-Karte (960 x 600, x nach rechts, y nach unten) und Minecraft-Blöcken (x, z).
// Grundregel: linear (ursprung + Kern-Punkt mal bloeckeProEinheit). Für Orte und Häuser kann man in den
// Einstellungen eine eigene Mitte in Minecraft angeben ("anker"). Alles innerhalb eines verankerten Ortes wird
// dann um diese Mitte herum abgebildet, alles außerhalb bleibt linear. Reine Funktionen, ohne Netz.

const zahl = (v) => typeof v === 'number' && Number.isFinite(v);
const runde = (v) => Math.round(v * 100) / 100;

// Baut aus der hallo-Nachricht des Kerns und den Einstellungen die Liste der Bereiche (Orte und Häuser).
export function baueKarte(hallo, einstellungen = {}) {
  const massstab = einstellungen.bloeckeProEinheit ?? 0.1;
  if (!zahl(massstab) || massstab <= 0) throw new Error('bloeckeProEinheit muss eine Zahl größer 0 sein.');
  const ursprung = { x: einstellungen.ursprung?.x ?? 0, z: einstellungen.ursprung?.z ?? 0 };
  const anker = einstellungen.orte ?? {};
  const bereiche = [];
  for (const o of hallo?.orte ?? []) bereiche.push({ id: o.id, name: o.name, x: o.x, y: o.y, w: o.w, h: o.h, mitteX: o.mitteX, mitteY: o.mitteY, anker: anker[o.id] ?? null });
  for (const h of hallo?.haeuser ?? []) bereiche.push({ id: `haus${h.id + 1}`, name: h.name, x: h.x, y: h.y, w: h.w, h: h.h, mitteX: h.mitteX, mitteY: h.mitteY, anker: anker[`haus${h.id + 1}`] ?? null });
  for (const b of bereiche) {
    if (b.anker && (!zahl(b.anker.x) || !zahl(b.anker.z))) throw new Error(`Ort "${b.id}": x und z müssen Zahlen sein.`);
  }
  return { massstab, ursprung, bereiche, breite: hallo?.karte?.breite ?? 960, hoehe: hallo?.karte?.hoehe ?? 600 };
}

// Rand um einen Bereich (in Kern-Einheiten), der noch zum Ort zählt: Türen liegen knapp außerhalb.
const RAND = 15;
const drin = (b, x, y) => x >= b.x - RAND && x <= b.x + b.w + RAND && y >= b.y - RAND && y <= b.y + b.h + RAND;

// Kern-Punkt → Minecraft { x, z }.
export function kernZuMc(karte, x, y) {
  const b = karte.bereiche.find((e) => e.anker && drin(e, x, y));
  if (b) return { x: runde(b.anker.x + (x - b.mitteX) * karte.massstab), z: runde(b.anker.z + (y - b.mitteY) * karte.massstab) };
  return { x: runde(karte.ursprung.x + x * karte.massstab), z: runde(karte.ursprung.z + y * karte.massstab) };
}

// Minecraft { x, z } → Kern-Punkt { x, y }, auf die Karte begrenzt.
export function mcZuKern(karte, mx, mz) {
  const m = karte.massstab;
  let p = null;
  for (const b of karte.bereiche) {
    if (!b.anker) continue;
    const x = b.mitteX + (mx - b.anker.x) / m, y = b.mitteY + (mz - b.anker.z) / m;
    if (drin(b, x, y)) { p = { x, y }; break; }
  }
  p ??= { x: (mx - karte.ursprung.x) / m, y: (mz - karte.ursprung.z) / m };
  return { x: runde(Math.min(karte.breite, Math.max(0, p.x))), y: runde(Math.min(karte.hoehe, Math.max(0, p.y))) };
}

// Wo liegt der Ort in Minecraft? Für die Liste beim Start und die Anleitung.
export function ortsListe(karte) {
  return karte.bereiche.map((b) => ({ id: b.id, name: b.name, ...kernZuMc(karte, b.mitteX, b.mitteY), verankert: Boolean(b.anker) }));
}

// Minecraft: Körpersprache der Bewohner (Etappe 13a, Protokoll 4, Felder im stand). Reine Funktionen, ohne Server getestet in ../tests/minecraft-koerpersprache.test.js.
// Der Kern meldet je Bewohner `haltung`, `geste`, `zugewandt`, `abgewandt`, `abstand` ({ Name: Wunschabstand in Kern-Pixeln }) und `blickGrad`; hier wird daraus,
// was ein Bot tun kann: sneaken, den Kopf wegdrehen oder zuwenden, näher oder weiter weg stehen, hüpfen und winken. Der Bot handelt nie von sich aus:
// er stellt nur dar, was der Kern über den Bewohner sagt. Unbekannte Felder und Werte werden ignoriert. Kern-Karte: x nach Osten, y nach Süden.

export const HALTUNG_SNEAK = ['gebeugt', 'geduckt', 'zurueckgezogen', 'schwach'], HALTUNG_SCHWER = ['muede', 'gebeugt'];
export const TOLERANZ = 10; // Pixel Spielraum um den Wunschabstand, sonst wird nicht nachgerückt
export const MAX_SCHRITT = 24; // höchstens so viele Kern-Pixel pro Korrektur

const zahl = (v) => typeof v === 'number' && Number.isFinite(v);

// Kern-Richtung in Grad (0 = Osten, 90 = Süden) -> Minecraft-Blick { yaw, pitch }; Minecraft: yaw 0 = Süden (+z), 90 = Westen (-x), Kern-y entspricht z
export function blickVonGrad(grad, pitch = 0) {
  if (!zahl(grad)) return null;
  const dx = Math.cos((grad * Math.PI) / 180), dz = Math.sin((grad * Math.PI) / 180);
  return { yaw: Math.round((((Math.atan2(-dx, dz) * 180) / Math.PI) + 360) % 360), pitch };
}

// Aus einem Bewohner im stand: was der Bot darstellen soll
// -> { sneaken, huepfen, winken, stapfen, kopf: { yaw, pitch } | null, zugewandt, abgewandt, abstaende: [{ name, soll }] } (alles ruhig, wenn der Kern keine Felder meldet)
export function deuteKoerpersprache(b) {
  const leer = { sneaken: false, huepfen: false, winken: false, stapfen: false, kopf: null, zugewandt: null, abgewandt: null, abstaende: [] };
  if (!b || typeof b !== 'object' || typeof b.haltung !== 'string') return leer;
  const abst = b.abstand && typeof b.abstand === 'object' && !Array.isArray(b.abstand) ? Object.entries(b.abstand).filter(([k, v]) => k && zahl(v)).map(([name, soll]) => ({ name, soll })) : [];
  let kopf = zahl(b.blickGrad) ? blickVonGrad(b.blickGrad) : null;
  if (b.haltung === 'gebeugt' || b.geste === 'kopfhaengen') kopf = { yaw: kopf?.yaw ?? 0, pitch: 40 }; // Trauer: Kopf nach unten
  return {
    sneaken: HALTUNG_SNEAK.includes(b.haltung) && b.haltung !== 'liegt', huepfen: b.haltung === 'offen' && b.geste === 'winken', winken: b.geste === 'winken', stapfen: b.geste === 'stapfen',
    kopf, zugewandt: typeof b.zugewandt === 'string' ? b.zugewandt : null, abgewandt: typeof b.abgewandt === 'string' ? b.abgewandt : null, abstaende: abst,
  };
}

// Wie weit soll der Bewohner rücken, damit der Abstand zu Freunden und Zerstrittenen stimmt? Gibt { dx, dy } in Kern-Pixeln (Länge höchstens MAX_SCHRITT) oder null.
// bewohner: { x, y, abstand }, andere: [{ name, x, y }] aus dem stand
export function abstandsKorrektur(b, andere) {
  if (!b || !zahl(b.x) || !zahl(b.y) || !b.abstand) return null;
  let sx = 0, sy = 0;
  for (const o of andere ?? []) {
    const soll = b.abstand[o.name]; if (!zahl(soll) || !zahl(o.x) || !zahl(o.y)) continue;
    const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy); if (d < 1e-6) continue;
    const fehl = d - soll; if (Math.abs(fehl) <= TOLERANZ) continue; // zu weit weg (fehl > 0): hin; zu nah (fehl < 0): weg
    sx += (dx / d) * fehl; sy += (dy / d) * fehl;
  }
  const l = Math.hypot(sx, sy); if (l < 1e-6) return null;
  const k = Math.min(1, MAX_SCHRITT / l);
  return { dx: Math.round(sx * k * 10) / 10, dy: Math.round(sy * k * 10) / 10 };
}

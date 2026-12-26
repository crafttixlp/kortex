// Zuschauen: erkennt, was der Spieler in der Nähe eines Bewohners tut, und macht daraus Nachrichten an die Brücke
// (vormachen, zeigen). Reine Funktionen über Ereignislisten; die Ereignisse sammelt der Mineflayer-Adapter (blockUpdate, Chat).
import { eigenschaften } from './sinne.js';

const LUFT = new Set(['air', 'cave_air', 'void_air']);
const UNSTET = new Set(['water', 'lava', 'fire', 'soul_fire', 'bubble_column']); // fließt oder brennt von selbst: kein Vormachen
export const MAX_SCHRITTE = 64;

// Ein Blockwechsel (Name vorher, Name nachher) → 'setzen', 'abbauen' oder null
export function deuteBlockwechsel(alt, neu) {
  const a = String(alt ?? 'air'), b = String(neu ?? 'air');
  if (a === b || UNSTET.has(a) || UNSTET.has(b)) return null;
  if (LUFT.has(a) && !LUFT.has(b)) return 'setzen';
  if (!LUFT.has(a) && LUFT.has(b)) return 'abbauen';
  return null;
}

// Gesammelte Blockereignisse [{ tat, ziel, pos: {x,y,z}, t (ms) }] → Schritte wie im Kern (ort relativ zum ersten Block, nach in ms).
// Wer einen eben gesetzten Block gleich wieder abbaut, hat sich vertan: beides fällt weg.
export function schritteAusBloecken(ereignisse) {
  const liste = [];
  for (const e of ereignisse ?? []) {
    if (!e?.pos || !e.tat) continue;
    const vor = liste.at(-1);
    if (vor && e.tat === 'abbauen' && vor.tat === 'setzen' && vor.pos.x === e.pos.x && vor.pos.y === e.pos.y && vor.pos.z === e.pos.z) { liste.pop(); continue; }
    liste.push(e);
  }
  if (!liste.length) return [];
  const o = liste[0].pos;
  return liste.slice(0, MAX_SCHRITTE).map((e, i) => {
    const s = { tat: e.tat, ziel: String(e.ziel ?? '').slice(0, 40), ort: [e.pos.x - o.x, e.pos.y - o.y, e.pos.z - o.z] };
    const nach = i ? Math.round((e.t ?? 0) - (liste[i - 1].t ?? 0)) : 0;
    if (nach > 0) s.nach = Math.min(600000, nach);
    if (!s.ziel) delete s.ziel;
    return s;
  });
}

// Ein Name für einen Bau ohne !zeig: nach dem häufigsten Block
export function bauName(schritte) {
  const z = {}; for (const s of schritte) if (s.ziel) z[s.ziel] = (z[s.ziel] ?? 0) + 1;
  const top = Object.keys(z).sort((a, b) => z[b] - z[a] || (a < b ? -1 : 1))[0];
  return `Bau aus ${top ?? 'Blöcken'}`.slice(0, 28);
}

// Zustand des Zuschauens. Ohne !zeig: setzt oder baut der Spieler ab, wird gesammelt und nach ruheMs Ruhe gesendet (ab minSchritte).
// Mit !zeig <Name>: gesammelt bis !fertig (oder spätestens nach sitzungMs Ruhe).
export function erzeugeZuschauer({ ruheMs = 4000, sitzungMs = 120000, minSchritte = 2 } = {}) {
  let name = null, liste = [], zuletzt = -Infinity, sitzung = false;
  const abschluss = () => {
    const schritte = schritteAusBloecken(liste), ort = liste[0]?.pos ?? null;
    const r = schritte.length >= (sitzung ? 1 : minSchritte) ? { name: (name ?? bauName(schritte)).slice(0, 28), schritte, ort } : null;
    name = null; liste = []; sitzung = false; zuletzt = -Infinity;
    return r;
  };
  return {
    beginne(n, jetzt) { liste = []; name = String(n ?? '').trim().slice(0, 28) || null; sitzung = true; zuletzt = jetzt; },
    block(e) {
      if (!e?.tat || !e.pos) return;
      if (liste.length >= MAX_SCHRITTE * 2) return;
      liste.push(e); zuletzt = e.t ?? zuletzt;
    },
    fertig() { return abschluss(); },
    takt(jetzt) {
      if (!liste.length && !sitzung) return null;
      if (jetzt - zuletzt >= (sitzung ? sitzungMs : ruheMs)) return abschluss();
      return null;
    },
    get sammelt() { return liste.length > 0 || sitzung; },
    get sitzung() { return sitzung; },
  };
}

// Fertiges Rezept „Wasser-Sprung“ (Water MLG): Eimer nehmen, von der Kante springen, kurz vor dem Boden Wasser setzen, wieder aufheben.
export const MLG = Object.freeze({
  name: 'Wasser-Sprung',
  schritte: [
    { tat: 'nehmen', ziel: 'water_bucket' },
    { tat: 'springen', ziel: 'nach vorn' },
    { tat: 'setzen', ziel: 'water', wann: 'kurz vor dem Boden', genau: true },
    { tat: 'aufheben', ziel: 'water', nach: 500 },
  ],
});

// Blickrichtung aus yaw und pitch (Mineflayer-Winkel) als Einheitsvektor
export function blickRichtung(yaw, pitch) {
  const c = Math.cos(pitch);
  return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}

// Was zeigt der Spieler bei !das? Zuerst den Gegenstand in der Hand, sonst den Block, auf den er schaut.
// gehalten: { name, foodPoints? } | null, angeschaut: { name, hardness?, emitLight?, diggable? } | null → { schluessel, art, eig } | null
export function zeigeZiel({ gehalten = null, angeschaut = null } = {}) {
  if (gehalten?.name && !LUFT.has(gehalten.name)) return { schluessel: gehalten.name, art: 'gegenstand', eig: eigenschaften('gegenstand', gehalten) };
  if (angeschaut?.name && !LUFT.has(angeschaut.name)) return { schluessel: angeschaut.name, art: 'block', eig: eigenschaften('block', angeschaut) };
  return null;
}

// Die nächste Figur zu einem Punkt (Minecraft x, z): figuren [{ id, pos: {x, z} }] → Figur oder null (weiter als maxAbstand)
export function naechsteFigur(figuren, punkt, maxAbstand = 16) {
  let best = null, bd = maxAbstand;
  for (const f of figuren) {
    if (!f?.pos || !punkt) continue;
    const d = Math.hypot(f.pos.x - punkt.x, f.pos.z - punkt.z);
    if (d <= bd) { bd = d; best = f; }
  }
  return best;
}

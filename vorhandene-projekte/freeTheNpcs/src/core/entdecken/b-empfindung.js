// Bereich Empfindung: aus rohen Körper- und Sinnessignalen bilden Bewohner eigene Empfindungen (keine feste Liste).
// Rohsignale: was der Kern schon weiß (Wetter, Tageszeit, Hunger, Müdigkeit, Krankheit, Gedränge) und, falls vorhanden,
// n.koerper = { kaelte, naesse, schmerz, licht, laerm, enge } (aus dem Körpergefühl oder von Godot/Minecraft gemeldet).
// Wiedererkannt färbt eine Empfindung die Gefühle (eine gute löst Freude aus, eine schlechte Ärger, bei Dunkel Angst).
import { hourOf } from '../world.js';
import { stir } from '../inner.js';
import { registriereBereich } from './schicht.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const EMPF = ['kalt', 'nass', 'heiß', 'dunkel', 'hell', 'laut', 'still', 'eng', 'hungrig', 'müde', 'wund', 'satt und ausgeruht'];
const FRAG = ['Frost', 'Nass', 'Glut', 'Dunkel', 'Licht', 'Lärm', 'Still', 'Dräng', 'Hunger', 'Matt', 'Weh', 'Wohl'];
const urg = (v) => 1 - clamp(v ?? 50, 0, 100) / 100;
export function empfindungRoh(state, n) {
  const k = n.koerper ?? {}, art = state.wetter?.art ?? '', h = hourOf(state.t), nd = n.needs ?? {};
  const nahe = state.npcs.filter((o) => o !== n && Math.hypot(o.x - n.x, o.y - n.y) < 60).length;
  const drinnen = n.action === 'sleep' || (n.action === 'work' && n.arrived);
  const kalt = k.kaelte ?? (/schnee|kalt|frost/i.test(art) ? 0.9 : /nebel|sturm|regen/i.test(art) ? 0.5 : 0) * (drinnen ? 0.3 : 1);
  const nass = k.naesse ?? (/regen|gewitter|schnee/i.test(art) ? 0.8 : /nebel/i.test(art) ? 0.4 : 0) * (drinnen ? 0 : 1);
  const heiss = /hitze|heiß/i.test(art) ? 0.9 * (drinnen ? 0.5 : 1) : 0;
  const licht = k.licht ?? (h >= 7 && h < 19 ? (/sonn|heiter|klar/i.test(art) ? 1 : 0.6) : h >= 5 && h < 21 ? 0.35 : 0.05);
  const laerm = k.laerm ?? clamp(nahe / 4, 0, 1);
  return { x: [kalt, nass, heiss, licht < 0.3 ? 1 - licht : 0, licht > 0.8 ? licht : 0, laerm, laerm < 0.1 && nahe === 0 ? 0.8 : 0, k.enge ?? clamp((nahe - 2) / 3, 0, 1),
    urg(nd.hunger) > 0.6 ? urg(nd.hunger) : 0, urg(nd.energy) > 0.6 ? urg(nd.energy) : 0, k.schmerz ?? (n.gesund?.krank ? 0.8 : 0), urg(nd.hunger) < 0.25 && urg(nd.energy) < 0.25 ? 0.7 : 0, ...(state.koerperX ?? []).map((z) => clamp(k[z] ?? 0, 0, 1))] }; // dazu freie Zusatzsignale x_<name> von außen (höchstens 6)
}
registriereBereich({
  id: 'empfindung', art: 'Empfindung', mehrzahl: 'Empfindungen', namen: EMPF, frag: FRAG, minN: 6,
  namenVon: (state) => [...EMPF, ...(state?.koerperX ?? []).map((z) => z.slice(2))], fragVon: (state) => [...FRAG, ...(state?.koerperX ?? []).map((z) => z.slice(2, 6).replace(/^./, (c) => c.toUpperCase()))],
  wege: ['hineinspüren', 'ausprobieren', 'vergleichen', 'jemanden fragen', 'abwarten und beobachten'],
  merkmale: empfindungRoh,
  erkannt(state, n, kon, nahe) {
    const s = clamp(Math.abs(kon.wert) * nahe * 4, 0, 3); if (s < 0.3) return;
    if (kon.wert > 0) stir(n, 'freude', s, { about: kon.wort, why: `spürt ${kon.wort} (${kon.bedeutung})`, t: state.t });
    else stir(n, kon.merk?.includes(3) ? 'angst' : 'aerger', s, { about: kon.wort, why: `spürt ${kon.wort} (${kon.bedeutung})`, t: state.t });
  },
  // Eine Empfindung, die guttut (und in der letzten Stunde da war), erhöht relax um d; eine, die nicht guttut und mit Kälte, Nässe, Hitze oder Dunkel zu tun hat, erhöht relax um d/2 (nur wenn sleep überhaupt zur Wahl steht); nach Hause treibt sie nicht
  wahl(state, n, kon, scores, k) {
    if (state.t - k.t > 60 || Math.abs(kon.wert) < 0.15) return;
    const d = clamp(Math.abs(kon.wert) * 0.12, 0, 0.08);
    if (kon.wert > 0) { if (scores.relax != null) scores.relax += d; } else if (scores.sleep != null && kon.merk?.some((i) => i <= 3)) scores.relax = (scores.relax ?? 0) + d / 2;
  },
  satz: (kon) => `${kon.wort} nenne ich das Gefühl am Leib, wenn es ${kon.bedeutung} ist`,
});

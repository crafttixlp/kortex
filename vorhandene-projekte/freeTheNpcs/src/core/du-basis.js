// Du als Bewohner, Grundlagen: Orte, Ergebnisse der Taten, Ruf weitertragen und die kleinen Folgen für Bewegung und Gespräche.
// Importiert bewusst weder sim.js noch player.js (beide ziehen dieses Modul herein).
import { PLACES, HOMES, dist, clamp } from './world.js';
import { peekRelation } from './relations.js';
import { spreadRuf } from './village.js';

export const DU = 'Du', DAY = 1440, HOURLY_HELP_BELOW = 15, SLOW_BELOW = 10;
export const fail = (text) => ({ ok: false, text });
export const good = (text, extra = {}) => ({ ok: true, text, ...extra });
export const bereit = (state) => (state.du ? null : 'Du bist nur Besucher. Zieh erst ein.');

// Wo du sein musst: Namen für Sätze und die Orte (Haus = dein Haus)
export const ORT_WORT = { baeckerei: 'in der Bäckerei', buero: 'im Büro', platz: 'auf dem Marktplatz', park: 'im Park', home: 'zu Hause' };
export function amOrt(state, key) {
  const p = state.player;
  if (key === 'home') return dist(p, HOMES[state.du.home].door) < 90;
  const pl = PLACES[key];
  return pl.area ? p.x > pl.x - 20 && p.x < pl.x + pl.w + 20 && p.y > pl.y - 20 && p.y < pl.y + pl.h + 20 : dist(p, pl.door) < 90;
}
export const ortFehlt = (state, key) => (amOrt(state, key) ? null : `Dafür musst du ${ORT_WORT[key]} sein.`);

// Der nächste Bewohner innerhalb von radius Pixeln (wie nearestNpc in player.js)
export function naechster(state, radius) {
  let best = null, bd = radius;
  for (const n of state.npcs) { const d = dist(n, state.player); if (d < bd) { bd = d; best = n; } }
  return best;
}
export const duWort = (s) => s.replace(/\bDu\b/g, 'dir'); // "vertraut Du nicht" -> "vertraut dir nicht"

// Der Bewohner teller erzählt dem, dem er am meisten vertraut, etwas über dich: so ändert sich dein Ruf (village.js)
export function erzaehle(state, teller, dim, sign, cause = null) {
  const l = state.npcs.filter((x) => x !== teller).sort((a, b) => peekRelation(teller.rel, b.name).trust - peekRelation(teller.rel, a.name).trust)[0];
  return l ? spreadRuf(state, { teller: teller.name, listener: l.name, about: DU, dim, sign }, cause) : null;
}

// Hunger oder Erschöpfung ganz unten: du kommst nur noch langsam voran
export const duSpeed = (d) => (d.needs.hunger < SLOW_BELOW || d.needs.energy < SLOW_BELOW ? 0.5 : 1);
// Ein Gespräch tut dem Bedürfnis nach Gesellschaft gut (wie bei den Bewohnern, siehe playerSay)
export function duSocial(state, intent) { const nd = state.du.needs; nd.social = clamp(nd.social + (intent === 'spott' ? 0 : 6), 0, 100); }

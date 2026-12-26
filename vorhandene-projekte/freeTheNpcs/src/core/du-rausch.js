// Du als Bewohner: ein Getränk oder Kraut nehmen. Dieselben Wirkungen auf deine Bedürfnisse wie bei den Bewohnern (Spaß und Gesellschaft hoch,
// Energie runter) und am nächsten Morgen ein Kater. Wein gibt es am Marktplatz und in der Bäckerei, alles andere nur von Bewohnern in deiner Nähe.
import { emit } from './events.js';
import { clamp, dist } from './world.js';
import { flow } from './economy.js';
import { erwachsen } from './leben.js';
import { fail, good, amOrt } from './du-basis.js';
import { MITTEL, an, rstat } from './rausch-daten.js';

export function duDrink(state, mittel) {
  const d = state.du, M = Object.hasOwn(MITTEL, mittel) ? MITTEL[mittel] : null;
  if (!d) return fail('Du bist nur Besucher. Zieh erst ein.');
  if (!an(state) || !M) return fail('Das gibt es hier nicht.');
  if (d.money < M.preis) return fail(`${M.name} kostet ${M.preis} €, so viel hast du nicht.`);
  if (state.t - (d.rausch?.t ?? -Infinity) < 120) return fail('Du hast gerade erst etwas genommen.');
  let von = null;
  if (mittel === 'wein') {
    if (!amOrt(state, 'platz') && !amOrt(state, 'baeckerei')) return fail('Dorfwein gibt es am Marktplatz und in der Bäckerei.');
    flow(state, d, -M.preis);
  } else {
    const s = state.npcs.find((o) => erwachsen(o) && (o.rausch?.lager?.[mittel] ?? 0) > 0 && dist(o, state.player) < 90);
    if (!s) return fail(`${M.name} bekommst du nur von jemandem, der es verkauft, und der ist nicht in der Nähe.`);
    s.rausch.lager[mittel]--; s.money += M.preis; d.money -= M.preis; von = s.name; rstat(state, `verkauf-${mittel}`); rstat(state, 'umsatz', M.preis);
  }
  d.rausch = { t: state.t, mittel, morgen: (Math.floor(state.t / 1440) + 1) * 1440 + 7 * 60, kater: false };
  d.needs.fun = clamp(d.needs.fun + 12, 0, 100); d.needs.social = clamp(d.needs.social + 6, 0, 100); d.needs.energy = clamp(d.needs.energy - 16 * M.staerke, 0, 100);
  rstat(state, `du-${mittel}`);
  emit(state, { type: 'rausch', actor: 'Du', reason: von ? `kaufst ${M.name} von ${von}` : `kaufst ${M.name}`, text: `Du nimmst ${M.name}` });
  return good(`Du nimmst ${M.name}. Es wird lockerer, aber morgen früh wirst du es spüren.`);
}
// Stündlich (rausch.js): der Kater am nächsten Morgen
export function duStunde(state) {
  const d = state.du;
  if (!d.rausch || d.rausch.kater || state.t < d.rausch.morgen) return;
  d.rausch.kater = true;
  const s = MITTEL[d.rausch.mittel].staerke;
  d.needs.energy = clamp(d.needs.energy - 20 * s, 0, 100); d.needs.fun = clamp(d.needs.fun - 12 * s, 0, 100);
}

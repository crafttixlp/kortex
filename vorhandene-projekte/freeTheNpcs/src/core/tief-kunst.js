// Tiefe des Erlebens (Etappe 16): Kunst über die eigene Welt. Lieder, Tagebücher, Kunstwerke (m3-werk.js, werk.js), Urteile (Lob, Spott) und Vorträge gab es schon.
// Neu: die Deutung. Aus einem Erlebnis der letzten Tage macht ein Bewohner ein Werk im eigenen Ton: Heldengeschichte, Warnung oder Witz, je nach Charakter. Das Dorf erinnert sich
// dann auch so. Auch über dich entstehen Geschichten (wenn das Erlebnis dich betraf); die Abfrage zeigt, wie das Dorf dich sieht. Die Deutungen stehen gedeckelt im Paketzustand.
import { emit, findEvent } from './events.js';
import { adjust } from './relations.js';
import { erwachsen } from './leben.js';
import { h, tn, tagVon, sortiert, lebendig, merke, tiefStat, npcByName, PRONOMEN, STELL, DAY, DU } from './tief-basis.js';

const K = STELL.kunst;
const WERKE = new Set(['werk', 'kunstwerk', 'lied-vorgetragen']);
const BANAL = new Set(['gruss', 'plaudern', 'gemeinsame-zeit', 'gespraech', 'tagesnotiz', 'arbeit', 'gewohnheit', 'traum', 'erkenntnis', 'koerper', 'ding']);
export const TON = { held: 'Heldengeschichte', warnung: 'Warnung', witz: 'Witz' };
export function tonVon(n) {
  const t = `${n.trait ?? ''}`;
  if (/verspielt|gesellig|redet gern|lustig|witzig/i.test(t) || (n.w?.social ?? 1) >= 1.6) return 'witz';
  if ((n.grudge ?? 1) >= 1.3 || /grantig|ängstlich|vorsichtig|misstrauisch/i.test(t) || (n.feelings?.trauer ?? 0) >= 25) return 'warnung';
  return 'held';
}
// Einmal pro Nacht: neue Werke der letzten Nacht deuten
export function kunstNacht(state) {
  const V = state.tief, tag = tagVon(state), seit = V.kunstT; V.kunstT = state.t;
  for (const e of state.events) {
    if (e.t <= seit || !WERKE.has(e.type) || V.deutung.some((x) => x.werk === e.id)) continue;
    const n = npcByName(state, e.actor); if (!n || !lebendig(n) || !erwachsen(n) || h(state, 'deut', e.id) >= K.pro) continue;
    const ep = (n.mem?.episodes ?? []).filter((x) => x.t > state.t - K.stoffFenster * DAY && !BANAL.has(x.kind) && !PRONOMEN.test(x.text) && x.source === 'selbst').sort((a, b) => (b.importance - a.importance) || (Math.abs(b.feeling) - Math.abs(a.feeling)) || (a.id - b.id))[0];
    if (!ep) continue;
    const ton = tonVon(n), stoff = `${ep.text}`.slice(0, 90), ev = ep.event != null ? findEvent(state, ep.event) : null, du = (ep.who ?? []).includes(DU) || ev?.about === DU || ev?.actor === DU;
    const id = emit(state, { type: 'tief-deutung', actor: n.name, cause: e.id, reason: `deutet das Erlebnis „${stoff}“ in dem Werk als ${TON[ton]}${du ? ' (es geht um dich)' : ''}`, text: `${n.name} macht aus einem Erlebnis eine ${TON[ton]}` });
    merke(state, V.deutung, { ev: id, werk: e.id, kuenstler: n.name, ton, stoff, du, tag }, K.verlauf); tiefStat(state, `deutung-${ton}`); if (du) tiefStat(state, 'deutung-du');
    if (ton === 'held' && du) adjust(n.rel, DU, { affection: 0.3 }, state.t); // wer Gutes über dich erzählt, mag dich ein wenig mehr (nur wenn es um dich geht)
  }
}
// Abfrage (nur lesen): die Deutungen und wie das Dorf dich sieht
export function kunst(state) {
  const l = state.tief?.deutung ?? [], du = l.filter((x) => x.du), tone = (a) => ({ heldengeschichte: a.filter((x) => x.ton === 'held').length, warnung: a.filter((x) => x.ton === 'warnung').length, witz: a.filter((x) => x.ton === 'witz').length });
  return { deutungen: l.map((x) => ({ ev: x.ev, werk: x.werk, kuenstler: x.kuenstler, ton: TON[x.ton], stoff: x.stoff, ueberDich: x.du, tag: x.tag })), ueberDich: { anzahl: du.length, ton: tone(du), von: [...new Set(du.map((x) => x.kuenstler))] }, imDorf: tone(l) };
}

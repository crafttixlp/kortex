// Vertiefung: Glaube (14c). Schon da: Dorfglauben aus auffälligen Häufungen, Weitergabe, Zweifel und Abkehr (glaube.js, bekehrung.js), gemeinsame Andacht (ritual.js), Wandel durch Erlebnisse.
// Neu: Ursprungsgeschichten (jeder erzählt sie etwas anders, nur aus echtem Gründungsstand), Glaubenstag am Jahrestag mit Gästen auch ohne Glauben, Hüter (wer am stärksten
// glaubt und angesehen ist, ohne Amt), besondere Orte (Missachtung kränkt Gläubige), Aberglaube und Glücksbringer ohne Gemeinschaft, Streit unter Gläubigen (Austritt).
// Einmal pro Nacht, Zufall nur über festen Hash; jedes Ereignis mit Akteur, Grund und Ursache. Eine neue Richtung (Abspaltung) bleibt bewusst aus (siehe Bericht).
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { rufScore } from './village.js';
import { living, claimOf, whereOf, dropFollower } from './glaube.js';
import { erwachsen, jahrTage } from './leben.js';
import { v2Stat, zufall01, clamp, nv, npcByName, sortiert, tagVon, DAY } from './v2-basis.js';

export const GLUECKSBRINGER = ['ein glatter Kieselstein', 'ein Stück Faden', 'eine Holzperle', 'ein vierblättriges Kleeblatt'];
export const WOCHENTAG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const conv = (b, n) => b.followers[n.name] ?? 0;

// Ursprungsgeschichte: nur aus dem echten Gründungsstand (Gründer, Tag, Umstand, Vorzeichen); jeder betont etwas anderes (fester Hash je Erzähler)
export const AKZENT = ['zeichen', 'zufall', 'warnung', 'dank'];
export function sagaVon(state, b, teller) {
  const gruender = b.founder, tag = Math.floor(b.since / DAY) + 1, akz = AKZENT[Math.floor(zufall01('v2-saga', teller, b.id) * AKZENT.length)];
  return { b: b.id, gruender, tag, akz, glueck: b.sign === 'glück', claim: claimOf(b), wo: whereOf(b.circumstance), selbst: teller === gruender };
}

export function glaubeNacht(state) {
  const V = state.v2, tag = tagVon(state);
  for (const b of [...living(state)]) {
    if (!state.glaube.beliefs.includes(b)) continue;
    hueter(state, b); glaubenstag(state, b, tag); ortMissachtet(state, b, tag); streit(state, b, tag);
  }
  for (const n of sortiert(state)) aberglaube(state, n, tag);
  for (const id of Object.keys(V.hueter)) if (!living(state).some((b) => `${b.id}` === id)) delete V.hueter[id];
}
function hueter(state, b) {
  const V = state.v2, f = Object.keys(b.followers).map((nm) => npcByName(state, nm)).filter((n) => n && erwachsen(n)); if (f.length < 2) return;
  const best = f.map((n) => ({ n, v: conv(b, n) + rufScore(state, n.name) / 2 })).sort((x, y) => y.v - x.v)[0];
  if (conv(b, best.n) < 50) { delete V.hueter[b.id]; return; }
  if (V.hueter[b.id] !== best.n.name) {
    const alt = V.hueter[b.id] && npcByName(state, V.hueter[b.id]);
    if (alt && f.includes(alt) && conv(b, alt) + rufScore(state, alt.name) / 2 + 6 >= best.v) return; // der bisherige bleibt bei knappem Abstand
    V.hueter[b.id] = best.n.name; v2Stat(state, 'hueter');
    emit(state, { type: 'hueter', actor: best.n.name, cause: b.eventId, reason: `glaubt an ${claimOf(b)} am stärksten und hat im Dorf Ansehen, darum leiten die anderen die Rituale gern ${best.n.name} an`, text: `${best.n.name} hütet den Glauben, dass ${claimOf(b)}` });
  }
  const h = npcByName(state, V.hueter[b.id]);
  if (h) for (const n of f) if (n !== h && aff(n, h) >= 20 && b.followers[n.name] < 95) b.followers[n.name] = clamp(b.followers[n.name] + 0.4, 0, 100); // wer zum Hüter aufschaut, bleibt eher dabei
}
// Glaubenstag: am Jahrestag der Gründung ein fester Tag mit Ritual; wer den Hüter oder Gläubige mag, kommt auch ohne zu glauben
function glaubenstag(state, b, tag) {
  const J = jahrTage(state), d0 = Math.floor(b.since / DAY);
  if (tag <= d0 || (tag - d0) % J !== 0 || nv(b).gt === tag) return;
  b.v2 = { ...(b.v2 ?? {}), gt: tag };
  const h = npcByName(state, state.v2.hueter[b.id]) ?? npcByName(state, b.founder); if (!h) return;
  const gaeste = sortiert(state).filter((n) => erwachsen(n) && !n.reise && n !== h && (b.followers[n.name] != null || (aff(n, h) >= 40 && zufall01('v2-gt', n.name, b.id, tag) < 0.6)));
  if (!gaeste.length) return;
  for (const g of gaeste) { const gl = b.followers[g.name] != null; if (gl) b.followers[g.name] = clamp(b.followers[g.name] + 3, 0, 100); else { adjust(g.rel, h.name, { familiarity: 0.5, affection: 0.3 }, state.t); adjust(h.rel, g.name, { affection: 0.3 }, state.t); v2Stat(state, 'glaubenstagOhneGlauben'); } feel(g, 3, 'war am Glaubenstag dabei', state.t); }
  v2Stat(state, 'glaubenstag');
  emit(state, { type: 'glaubenstag', actor: h.name, cause: b.eventId, reason: `begeht den Jahrestag des Glaubens, dass ${claimOf(b)}, ${whereOf(b.circumstance)} und hat auch Nichtgläubige eingeladen`, text: `${h.name} feiert den Glaubenstag mit ${gaeste.length} Gästen` });
}
// Besondere Orte: wer den Ort des Glaubens nicht achtet, kränkt die Gläubigen
function ortMissachtet(state, b, tag) {
  if (b.circumstance.kind !== 'ort' || tag - (b.v2?.omT ?? -99) < 15) return;
  for (const n of sortiert(state)) {
    if (!n.glaube?.skeptic?.[b.id] || b.followers[n.name] != null || !erwachsen(n) || zufall01('v2-ort', n.name, b.id, tag) >= 0.05) continue;
    const gl = Object.keys(b.followers).map((x) => npcByName(state, x)).filter((x) => x && conv(b, x) >= 50); if (!gl.length) return;
    b.v2 = { ...(b.v2 ?? {}), omT: tag }; v2Stat(state, 'ortMissachtet');
    for (const g of gl) { adjust(g.rel, n.name, { affection: -2 }, state.t); stir(g, 'aerger', 6, { about: n.name, why: `${n.name} macht sich über den Ort lustig, der den Gläubigen etwas bedeutet`, t: state.t }); }
    emit(state, { type: 'ort-missachtet', actor: n.name, about: gl[0].name, cause: b.eventId, reason: `hält nichts vom Glauben, dass ${claimOf(b)}, und macht sich ${whereOf(b.circumstance)} darüber lustig`, text: `${n.name} missachtet einen Ort, der Gläubigen wichtig ist` });
    return;
  }
}
// Streit unter Gläubigen: sind sich zwei Feste uneins, tritt der weniger Überzeugte nach einem zweiten Streit aus
function streit(state, b, tag) {
  const f = Object.keys(b.followers).map((x) => npcByName(state, x)).filter((n) => n && erwachsen(n) && conv(b, n) >= 60); if (f.length < 2 || tag - (b.v2?.stT ?? -99) < 15) return;
  for (const a of f) for (const c of f) {
    if (a.id >= c.id || aff(a, c) >= 10 || aff(c, a) >= 10) continue;
    const dk = Math.abs((a.attitudes?.fremde ?? 0) - (c.attitudes?.fremde ?? 0)) >= 60 || Math.abs((a.attitudes?.geselligkeit ?? 0) - (c.attitudes?.geselligkeit ?? 0)) >= 60; if (!dk || zufall01('v2-gs', a.name, c.name, tag) >= 0.2) continue;
    b.v2 = { ...(b.v2 ?? {}), stT: tag, st: (b.v2?.st ?? 0) + 1 }; v2Stat(state, 'glaubensstreit');
    const id = emit(state, { type: 'glaubensstreit', actor: a.name, about: c.name, cause: b.eventId, reason: `glaubt wie ${c.name} daran, dass ${claimOf(b)}, aber beide sind sich uneins, wie der Glaube gelebt wird`, text: `${a.name} und ${c.name} streiten über den Glauben` });
    if (b.v2.st >= 2) { const geht = conv(b, a) <= conv(b, c) ? a : c; b.v2.st = 0; dropFollower(state, geht, b, `ist sich mit ${geht === a ? c.name : a.name} im Streit über den Glauben nicht mehr einig und tritt aus`); v2Stat(state, 'glaubensAustritt'); void id; }
    return;
  }
}
// Aberglaube und Glücksbringer: kleine Überzeugungen ohne Gemeinschaft, aus Zufällen, die sich einprägen
function aberglaube(state, n, tag) {
  const c = nv(n); if (!erwachsen(n) || n.reise || c.aber || zufall01('v2-aber', n.name, tag) >= 0.02) return;
  const ep = n.mem.episodes.find((e) => state.t - e.t < DAY && e.feeling >= 30 && e.source === 'selbst'); if (!ep) return;
  const wd = Math.floor(ep.t / DAY) % 7, art = zufall01('v2-aber-art', n.name) < 0.5 ? 'glueckstag' : 'talisman';
  c.aber = art === 'glueckstag' ? { art, wd } : { art, was: GLUECKSBRINGER[Math.floor(zufall01('v2-tal', n.name) * GLUECKSBRINGER.length)] }; v2Stat(state, 'aberglaube');
  emit(state, { type: 'aberglaube', actor: n.name, cause: ep.event ?? null, reason: art === 'glueckstag' ? `hat an einem ${WOCHENTAG[wd]} etwas Schönes erlebt und hält den ${WOCHENTAG[wd]} seitdem für einen Glückstag` : `hat etwas Schönes erlebt, als ${c.aber.was} dabei war, und trägt es seitdem als Glücksbringer`, text: art === 'glueckstag' ? `${n.name} hält den ${WOCHENTAG[wd]} für einen Glückstag` : `${n.name} hat ${c.aber.was} als Glücksbringer` });
}
// Am Glückstag oder mit dem Talisman etwas bessere Laune (einmal am Tag, über die bestehende feel-Funktion)
export function aberglaubeMorgen(state) {
  const tag = tagVon(state);
  for (const n of state.npcs) { const a = n.v2?.aber; if (!a || n.v2.aberT === tag) continue; if (a.art === 'talisman' || tag % 7 === a.wd) { n.v2.aberT = tag; feel(n, 2, 'glaubt an das eigene Glück', state.t); } }
}
export const describeGlaubeV2 = (state, n) => {
  const out = [], a = n.v2?.aber;
  if (a) out.push(a.art === 'glueckstag' ? `Aberglaube: ${WOCHENTAG[a.wd]} ist ein Glückstag` : `Glücksbringer: ${a.was}`);
  for (const b of living(state)) if (state.v2?.hueter?.[b.id] === n.name) out.push(`Hüter des Glaubens: „${b.saying}“`);
  return out;
};

// Vertiefung: Lebenswege (14c). Schon da: Lebensabschnitte mit eigenen Bedürfnissen (leben.js), Paare, Geburt, Aufwachsen, Abschied und Trauerfeier (paar.js, kind.js, abschied.js), Rat der Älteren.
// Neu: Feste des Lebens (Verlobung, Geburt, Einzug: wer eingeladen wird und wer nicht), Erziehung (Eltern geben Haltungen weiter, streng oder locker; beim Erwachsenwerden übernimmt
// das Kind vieles und lehnt manches ab), Kinderfreundschaften, die ins Erwachsenenalter halten, Hausgemeinschaft (Streit über Kleinigkeiten, gelegentlich hilft einer mit Geld aus).
// Einmal pro Nacht, Zufall nur über festen Hash; jedes Ereignis mit Akteur, Grund und Ursache.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel, TOPICS, topicOf } from './influence.js';
import { erwachsen, isKind, residents, elternVon, DAY } from './leben.js';
import { HOMES } from './world.js';
import { v2Stat, zufall01, clamp, nv, npcByName, sortiert, tagVon } from './v2-basis.js';

export const FEST_ART = { paar: 'Verlobung', geburt: 'Geburt', umzug: 'Einzug' };
export const HAUS_STREIT = ['den Abwasch', 'die Lautstärke am Abend', 'das letzte Stück Brot', 'die Ordnung im Flur'];
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const streng = (n) => (n.grudge ?? 1) >= 1.3 || (n.w?.work ?? 1) >= 1.4;

export function lebenNacht(state) {
  const V = state.v2, tag = tagVon(state); V.evL ??= state.nextEventId;
  for (const e of state.events) if (e.id >= V.evL) { if (FEST_ART[e.type]) fest(state, e); else if (e.type === 'erwachsen') erwachsenGeworden(state, e); }
  V.evL = state.nextEventId;
  erziehung(state); kinderfreunde(state); haus(state, tag);
}
// Feste des Lebens: wer eingeladen wird, sagt viel über die Beziehung
function fest(state, e) {
  const h = npcByName(state, e.actor), h2 = e.about && npcByName(state, e.about); if (!h) return;
  const ns = sortiert(state).filter((n) => erwachsen(n) && !n.reise && n !== h && n !== h2);
  const ein = ns.filter((g) => aff(h, g) >= 30), uebergangen = ns.filter((g) => aff(h, g) < 30 && aff(g, h) >= 40 && !ein.includes(g));
  if (!ein.length && !uebergangen.length) return;
  for (const g of ein) { adjust(g.rel, h.name, { affection: 0.6, familiarity: 0.5 }, state.t); adjust(h.rel, g.name, { familiarity: 0.5 }, state.t); feel(g, 4, `war bei ${FEST_ART[e.type] === 'Geburt' ? 'der Feier zur Geburt' : FEST_ART[e.type] === 'Einzug' ? 'der Einzugsfeier' : 'der Verlobungsfeier'} dabei`, state.t); }
  const id = emit(state, { type: 'lebensfest', actor: h.name, about: h2?.name ?? ein[0]?.name ?? h.name, cause: e.id, reason: `feiert ${FEST_ART[e.type] === 'Geburt' ? 'die Geburt' : FEST_ART[e.type] === 'Einzug' ? 'den Einzug' : 'die Verlobung'} und lädt ${ein.length} aus dem Freundeskreis ein`, text: `${h.name} feiert: ${FEST_ART[e.type]} mit ${ein.length} Gästen` });
  v2Stat(state, 'lebensfest');
  for (const g of uebergangen.slice(0, 1)) { // wer sich als enger Freund sieht und nicht dabei ist, merkt es
    adjust(g.rel, h.name, { affection: -2, trust: -1 }, state.t); stir(g, 'trauer', 8, { about: h.name, why: `wurde zum Fest von ${h.name} nicht eingeladen`, t: state.t }); v2Stat(state, 'nichtEingeladen');
    emit(state, { type: 'nicht-eingeladen', actor: g.name, about: h.name, cause: id, reason: `zählt ${h.name} zu den engen Freunden und war beim Fest nicht dabei`, text: `${g.name} wurde zum Fest von ${h.name} nicht eingeladen` });
  }
}
// Erziehung: Eltern geben Haltungen weiter, streng (zäher, stärker) oder locker
function erziehung(state) {
  for (const k of state.npcs) {
    if (erwachsen(k) || !k.eltern?.length) continue;
    const ps = elternVon(state, k); if (!ps.length) continue;
    const rate = ps.some(streng) ? 0.012 : 0.007;
    for (const t of TOPICS) { const m = ps.reduce((s, p) => s + (p.attitudes?.[t.id] ?? 0), 0) / ps.length; k.attitudes[t.id] = clamp((k.attitudes?.[t.id] ?? 0) + (m - (k.attitudes?.[t.id] ?? 0)) * rate, -100, 100); }
  }
}
function erwachsenGeworden(state, e) {
  const k = npcByName(state, e.actor); if (!k) return;
  const ps = elternVon(state, k); if (!ps.length) return;
  const t = TOPICS.map((x) => ({ x, d: (ps.reduce((s, p) => s + (p.attitudes?.[x.id] ?? 0), 0) / ps.length) - (k.attitudes?.[x.id] ?? 0) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
  const lehnt = k.curious || zufall01('v2-erz', k.name) < 0.3;
  if (Math.abs(t.d) >= 40 && lehnt) { k.attitudes[t.x.id] = clamp(k.attitudes[t.x.id] - Math.sign(t.d) * 8, -100, 100); v2Stat(state, 'erziehungAbgelehnt'); emit(state, { type: 'erziehung-abgelehnt', actor: k.name, about: ps[0].name, cause: e.id, reason: `wurde von ${ps.map((p) => p.name).join(' und ')} geprägt, sieht aber bei ${topicOf(t.x.id).label} jetzt bewusst anders`, text: `${k.name} lehnt als Erwachsener ein Stück der Erziehung ab` }); }
  else { v2Stat(state, 'erziehungUebernommen'); adjust(k.rel, ps[0].name, { affection: 1, trust: 1 }, state.t); emit(state, { type: 'erziehung-uebernommen', actor: k.name, about: ps[0].name, cause: e.id, reason: `hat von ${ps.map((p) => p.name).join(' und ')} vieles übernommen, etwa bei ${topicOf(t.x.id).label}, und steht dazu`, text: `${k.name} führt als Erwachsener weiter, was die Eltern mitgegeben haben` }); }
  const f = nv(k).kf && npcByName(state, nv(k).kf); // Kinderfreundschaft hält bis ins Erwachsenenalter
  if (f && aff(k, f) >= 30) { adjust(k.rel, f.name, { affection: 3, trust: 2 }, state.t); adjust(f.rel, k.name, { affection: 3, trust: 2 }, state.t); v2Stat(state, 'kinderfreundHaelt'); emit(state, { type: 'kinderfreundschaft', actor: k.name, about: f.name, cause: e.id, reason: `kennt ${f.name} aus Kindertagen, und die Freundschaft hat gehalten`, text: `${k.name} und ${f.name} sind seit Kindertagen befreundet` }); }
}
function kinderfreunde(state) { // Kinder haben eigene Freundeskreise: der beste Freund unter den Kindern wird gemerkt
  const kinder = state.npcs.filter(isKind);
  for (const k of kinder) { const f = kinder.filter((o) => o !== k && aff(k, o) >= 30).sort((a, b) => aff(k, b) - aff(k, a))[0]; if (f) nv(k).kf = f.name; }
}
// Hausgemeinschaft: wer zusammen wohnt, streitet über Kleinigkeiten; gelegentlich hilft einer dem anderen mit ein paar Euro aus
function haus(state, tag) {
  for (let h = 0; h < HOMES.length; h++) {
    const r = residents(state, h).filter((n) => erwachsen(n) && !n.reise); if (r.length < 2) continue;
    const c = nv(r[0]); if (tag - (c.hausT ?? -99) < 8) continue;
    const z = zufall01('v2-haus', h, tag); if (z >= 0.06) continue;
    const a = r[Math.floor(zufall01('v2-haus-a', h, tag) * r.length)], b = r.find((x) => x !== a);
    c.hausT = tag;
    if (z < 0.02 && a.money >= 30 && b.money < 5) { // Hilfe aus der Hausgemeinschaft: eine kleine Summe wechselt im Haus
      a.money -= 3; b.money += 3; adjust(b.rel, a.name, { affection: 1, trust: 1 }, state.t); v2Stat(state, 'hausHilft');
      emit(state, { type: 'haus-hilft', actor: a.name, about: b.name, reason: `wohnt mit ${b.name} zusammen, sieht dass bei ${b.name} das Geld knapp ist, und legt 3 € dazu`, text: `${a.name} hilft ${b.name} im Haus mit 3 € aus` });
    } else {
      const was = HAUS_STREIT[Math.floor(zufall01('v2-haus-w', h, tag) * HAUS_STREIT.length)];
      adjust(a.rel, b.name, { affection: -1 }, state.t); adjust(b.rel, a.name, { affection: -1 }, state.t); stir(a, 'aerger', 6, { about: b.name, why: `Streit mit ${b.name} über ${was}`, t: state.t }); v2Stat(state, 'hausStreit');
      emit(state, { type: 'haus-streit', actor: a.name, about: b.name, reason: `wohnt mit ${b.name} zusammen, und beide sind über ${was} aneinandergeraten`, text: `${a.name} und ${b.name} streiten über ${was}` });
    }
  }
}
export const describeLebenV2 = (state, n) => {
  const out = [], k = n.v2?.kf; if (k) out.push(`Bester Freund aus Kindertagen: ${k}`);
  return out;
};
void DAY;

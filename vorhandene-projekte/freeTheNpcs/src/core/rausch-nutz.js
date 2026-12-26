// Wer nimmt was, wann und von wem: Lust aus eigenen Zahlen, Beschaffung (Verkauf zwischen Bewohnern), Herstellung und der Konsum selbst.
// Nichts davon ist festgelegt: jeder entscheidet stündlich aus Neigung, Gefühlen, Freunden, Gewohnheit und Gelegenheit. Zufall nur über withX (Aufrufer).
import { emit } from './events.js';
import { rnd } from './rng.js';
import { dist } from './world.js';
import { peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { feel } from './influence.js';
import { stir, dominantFeeling, feelingWord, NEGATIVE } from './inner.js';
import { flow, wealthWord } from './economy.js';
import { erwachsen } from './leben.js';
import { maybeSecret } from './geheimnis.js';
import { activeRule, regeltreue } from './recht.js';
import { recordViolation } from './verstoss.js';
import { MITTEL, IDS, DAY, LAGER_MAX, clamp, gesamt, abhaengig, suchtWort, pegelWort, rstat, rr } from './rausch-daten.js';
import { zeugen } from './rausch-folgen.js';
import { gehirnMass } from './gehirn/index.js';

export const kummer = (n) => clamp(((n.feelings?.trauer ?? 0) * 0.5 + (n.feelings?.einsamkeit ?? 0) * 0.45 + (n.feelings?.angst ?? 0) * 0.3 + (n.feelings?.aerger ?? 0) * 0.2) / 100 + Math.max(0, -(n.mood ?? 0)) / 250 + (n.gesund?.erschoepft ?? 0) / 400, 0, 1);
// Auf einem laufenden Fest wird Wein geteilt
const feiert = (state, n) => n.arrived && state.plans.some((p) => p.kind === 'fest' && p.status === 'läuft' && (p.owner === n.name || p.guests?.includes(n.name)));

// Freunde in der Nähe, die gerade denselben Stoff nehmen, ziehen mit
function mitTrinker(state, n, m) {
  let c = 0, who = null;
  for (const o of state.npcs) {
    if (o === n || !o.arrived || o.action !== n.action || !erwachsen(o) || dist(n, o) > 90 || state.t - (o.rausch?.letzte?.[m] ?? -Infinity) > 180 || peekRelation(n.rel, o.name).affection < 30) continue;
    c += 0.3; who ??= o.name;
  }
  return { v: Math.min(0.6, c), who };
}

// Lust auf Stoff m jetzt: { d 0..1, grund, mate } oder null. Bremsen: eigene Einsicht, schon betrunken, Begleitung. kauf: nur die Lust, nicht der Ort (zum Einkaufen)
export function lust(state, n, r, m, h, kauf = false) {
  const M = MITTEL[m], hal = r.haltung[m], s = r.sucht[m], fest = m === 'wein' && feiert(state, n);
  const daheim = n.action === 'sleep' && n.arrived && h >= 18 && h < 23.5 && n.needs.energy > 25; // am Abend allein zu Hause
  if ((!kauf && !fest && !daheim && !M.ort.includes(n.action) && !(m === 'wein' && n.action === 'eat' && h >= 17)) || (hal <= 0 && s < 0.3) || gesamt(n) >= 0.75) return null;
  const kum = kummer(n), peer = hal > 0 && !kauf ? mitTrinker(state, n, m) : { v: 0, who: null }, tage = r.sauber?.tage ?? 0;
  const anbieter = hal > 0 && m !== 'wein' && !(r.vorrat[m] > 0) ? verkaeufer(state, n, m) : null;
  const teile = [
    ['gewohnheit', (s * 1.5 + 0.45 * r.gewoehnung[m] * clamp(1 - (state.t - (r.letzte[m] ?? -Infinity)) / (5 * DAY), 0, 1)) * (1 - 0.8 * (r.pegel[m] ?? 0)) * (1 - 0.7 * clamp(tage / 30, 0, 1))],
    ['fest', fest ? 0.7 : 0], ['kummer', hal > 0 && kum > 0.25 ? 0.55 * kum : 0], ['peer', peer.v * Math.max(0.3, hal)],
    ['angebot', anbieter ? 0.6 * hal : 0], ['neugier', hal > 0 && !r.erstes[m] ? (n.curious ? 0.4 : 0.12) * hal : 0], ['gesellig', m === 'wein' && hal > 0 ? (h >= 17 ? 0.41 : 0.05) * hal : 0],
  ];
  const top = teile.reduce((b, x) => (x[1] > b[1] ? x : b));
  const willen = r.einsicht * (r.stoppt || r.entzug ? 1 : 0.4) + (r.begleiter ? 0.2 : 0);
  let d = clamp(teile.reduce((a, x) => a + x[1], 0) * (1 - 0.93 * clamp(willen, 0, 1)), 0, 1);
  d = clamp(d * gehirnMass(state, n), 0, 1); // gelernt: Maß halten oder Gewohnheit (bei 'aus' genau 1)
  if (n.goal?.kind === 'sparen' && s < 0.3) d *= m === 'wein' ? 0.2 : 0.4; // wer spart, greift seltener zum Glas
  if (m === 'wein' && n.action === 'social' && (h >= 22 || h < 5) && activeRule(state, 'platz-trunk')) d *= 1 - 0.8 * regeltreue(state, n, 'platz-trunk'); // die Dorfregel bremst, wer sich daran hält
  return d > 0 ? { d, grund: top[0], mate: top[0] === 'angebot' ? anbieter.name : peer.who } : null;
}
function anlassText(n, r, m, l) {
  const M = MITTEL[m], dom = dominantFeeling(n);
  switch (l.grund) {
    case 'fest': return `feiert auf einem Fest mit und trinkt ${M.kurz} mit den anderen`;
    case 'kummer': return `${dom && NEGATIVE.includes(dom.feeling) ? feelingWord(n) : 'ist seit Tagen bedrückt'} und greift zu ${M.name}`;
    case 'angebot': return `bekommt von ${l.mate} ${M.name} angeboten und nimmt es`;
    case 'peer': return `sitzt mit ${l.mate} zusammen, der auch ${M.kurz} nimmt, und macht mit`;
    case 'neugier': return `ist neugierig und will ${M.name} einmal probieren`;
    case 'gewohnheit': return r.sucht[m] < 0.15 ? `greift noch einmal zu ${M.name}` : `verspürt Verlangen nach ${M.name} (${suchtWort(r.sucht[m])})`;
    default: return `trinkt abends gern ein Glas ${M.name}`;
  }
}

// ---------- Beschaffung: Wein gibt es im Dorf zu kaufen, alles andere nur von Bewohnern ----------
function verkaeufer(state, n, m) {
  return state.npcs.find((o) => o !== n && erwachsen(o) && o.arrived && o.action !== 'sleep' && (o.rausch?.lager?.[m] ?? 0) > 0 && dist(n, o) < 70 && peekRelation(o.rel, n.name).affection > -20);
}
function beschaffen(state, n, r, m) {
  const M = MITTEL[m];
  if (m === 'wein') return feiert(state, n) ? { typ: 'fest' } : n.money >= M.preis + (r.sucht[m] > 0.4 ? 0 : 8) ? { typ: 'bar' } : null;
  if (r.vorrat[m] > 0) return { typ: 'vorrat' };
  return null;
}
// Ein Verkauf zwischen zwei Bewohnern: echtes Geld, höchstens drei Dosen; Mondtau wird beobachtet und kann gegen eine Dorfregel verstoßen
export function kaufen(state, n, r, m, s) {
  const M = MITTEL[m], rs = rr(s), menge = Math.min(r.sucht[m] >= 0.5 ? 3 : 2, rs.lager[m], Math.floor(n.money / M.preis)), preis = menge * M.preis;
  n.money -= preis; s.money += preis; rs.lager[m] -= menge; r.vorrat[m] += menge;
  rstat(state, `verkauf-${m}`, menge); rstat(state, 'umsatz', preis);
  rs.kennt[n.name] = { t: state.t, mittel: m, kaeufer: true }; if (rs.herstellt[m]) rs.herstellt[m].letzter = state.t;
  if (m === 'mondtau') zeugen(state, s, m, s.lastActionEvent, true);
  if (m === 'mondtau') recordViolation(state, { kind: 'kein-mondtau', offender: s, harmed: null, cause: s.lastActionEvent, reason: `verkauft ${M.name}, weil ${s.money < 60 ? `das Geld knapp ist (${Math.round(s.money)} €)` : 'es sich lohnt'}` });
}

// ---------- Konsum ----------
export function konsum(state, n, r, m, l, q) {
  const M = MITTEL[m], first = !r.erstes[m], grund = anlassText(n, r, m, l), cause = n.lastActionEvent;
  if (q.typ === 'bar') flow(state, n, -M.preis);
  else if (q.typ === 'vorrat') r.vorrat[m]--;
  const g = r.gewoehnung[m], wirk = M.staerke * (1 - 0.65 * g);
  r.pegel[m] = clamp((r.pegel[m] ?? 0) + wirk, 0, 1); r.gewoehnung[m] = clamp(g + M.gewoehnung * (1 - g), 0, 1);
  r.letzte[m] = state.t; r.heute[m] = (r.heute[m] ?? 0) + 1; r.tagMax = Math.max(r.tagMax, gesamt(n)); r.erstes[m] ||= state.t;
  r.konsumAt = [...r.konsumAt, state.t].slice(-40);
  rstat(state, m); rstat(state, 'konsum');
  n.needs.fun = clamp(n.needs.fun + 10 * wirk, 0, 100); feel(n, 4 * wirk * 3, null, state.t);
  const rueck = (r.entzug?.mittel === m || (r.sauber && r.sauber.mittel === m)) ? rueckfall(state, n, r, m, grund) : null;
  let ev = rueck;
  if (first) {
    ev = emit(state, { type: 'rausch-erstes-mal', actor: n.name, cause, reason: grund, text: `${n.name} nimmt zum ersten Mal ${M.name}` });
    addEpisode(n.mem, { t: state.t, who: [], kind: 'rausch', feeling: 5, importance: 4, event: ev, text: `Ich habe zum ersten Mal ${M.name} genommen.` });
  }
  const p = gesamt(n), schwer = p >= 0.7;
  if (schwer && !first && !rueck && state.t - (r.ereignisAt.rausch ?? -Infinity) >= 2 * DAY) {
    r.ereignisAt.rausch = state.t; r.notableAt = [...r.notableAt, state.t].slice(-8); rstat(state, 'rausch');
    ev = emit(state, { type: 'rausch', actor: n.name, cause, reason: `${grund} und ist ${pegelWort(p)}`, text: m === 'wein' ? `${n.name} hat zu tief ins Glas geschaut` : `${n.name} ist völlig benommen von ${M.name}` });
  }
  if (schwer || m !== 'wein' || first || r.konsumAt.filter((t) => state.t - t < 7 * DAY).length >= 6) zeugen(state, n, m, ev ?? cause, schwer);
  r.lastEv = ev ?? r.lastEv;
  return ev;
}
function rueckfall(state, n, r, m, grund) {
  const M = MITTEL[m], tage = r.entzug ? Math.max(1, Math.round((state.t - r.entzug.seit) / DAY)) : r.sauber?.tage ?? 0, cause = r.entzug?.event ?? r.sauber?.event ?? n.lastActionEvent;
  const laut = state.t - (r.ereignisAt.rueckfall ?? -Infinity) >= 6 * DAY; // sonst still: wiederholte Rückfälle fluten das Protokoll nicht
  let id = null;
  if (laut) { r.ereignisAt.rueckfall = state.t; id = emit(state, { type: 'rueckfall', actor: n.name, cause, reason: `hat nach ${tage} ${tage === 1 ? 'Tag' : 'Tagen'} ohne ${M.name} wieder zugegriffen: ${grund}`, text: `${n.name} greift wieder zu ${M.name}` }); }
  r.entzug = null; r.sauber = null; r.stoppt = null; r.einsicht = clamp(r.einsicht - 0.15, 0, 1); r.rueckfaelle++; rstat(state, laut ? 'rueckfall' : 'rueckfall-still');
  stir(n, 'trauer', 20, { why: `hat nach ${tage} Tagen wieder ${M.name} genommen`, t: state.t }); feel(n, -6, 'ist rückfällig geworden', state.t);
  if (id) addEpisode(n.mem, { t: state.t, who: [], kind: 'rausch', feeling: -30, importance: 6, event: id, text: `Ich bin rückfällig geworden: wieder ${M.name}.` });
  const b = r.begleiter && state.npcs.find((x) => x.name === r.begleiter);
  if (b) { stir(b, 'trauer', 12, { about: n.name, why: `${n.name} ist rückfällig geworden`, t: state.t }); b.rausch.begleitet = null; r.begleiter = null; }
  return id;
}

// ---------- Stündlich: wer kauft, wer greift zu? (höchstens ein Stoff je Stunde) ----------
export function nimm(state, n, r, h) {
  if (n.action === 'work' || (n.action === 'sleep' && !(h >= 18 && h < 23.5 && n.needs.energy > 25))) return;
  for (const m of IDS) {
    if (m !== 'wein' && !(r.vorrat[m] > 0) && n.arrived) { // einkaufen, wenn man einen Verkäufer trifft und Lust hat
      const k = lust(state, n, r, m, h, true), s = k && n.money >= MITTEL[m].preis ? verkaeufer(state, n, m) : null;
      if (s && rnd(state, 0, 1) < k.d * 0.5) kaufen(state, n, r, m, s);
    }
    if (!n.arrived) continue;
    const l = lust(state, n, r, m, h);
    if (!l || rnd(state, 0, 1) >= l.d * 0.5) continue;
    const q = beschaffen(state, n, r, m);
    if (!q) { if (l.d > 0.4 && r.sucht[m] >= 0.3) rstat(state, 'unversorgt'); continue; }
    konsum(state, n, r, m, l, q);
    return;
  }
}

// ---------- Herstellung: wer kann und ein Motiv hat, fängt von selbst an ----------
const KOENNEN = { kraut: ['gaertnern'], mondtau: ['gaertnern', 'backen'] };
const SKILL_MIN = { kraut: 25, mondtau: 35 };
const koennen = (n, m) => Math.max(0, ...KOENNEN[m].map((id) => n.hobbies?.[id]?.skill ?? 0));
function herstellWunsch(state, n, r, m) {
  if (!erwachsen(n) || r.herstellt[m] || koennen(n, m) < SKILL_MIN[m] || r.haltung[m] <= -0.3 || state.t < 10 * DAY || state.t - (r.ereignisAt[`herst|${m}`] ?? -Infinity) < 30 * DAY) return null;
  if (state.npcs.filter((o) => o.rausch?.herstellt?.[m]).length >= 2 || (m === 'mondtau' && activeRule(state, 'kein-mondtau') && regeltreue(state, n, 'kein-mondtau') > 0.6)) return null;
  const knapp = wealthWord(state, n) === 'knapp bei Kasse' || n.money < 40, eigen = r.sucht[m] >= 0.4;
  const motiv = knapp ? ['geld', 0.6] : eigen ? ['eigen', 0.6] : n.curious && r.haltung[m] > 0 ? ['neugier', 0.4] : null;
  if (!motiv) return null;
  const k = koennen(n, m);
  return { p: 0.02 + 0.05 * motiv[1] * (k / 100 + 0.5), motiv: motiv[0], k };
}
export function herstellungDaily(state) {
  for (const n of state.npcs) {
    const r = rr(n);
    for (const m of ['kraut', 'mondtau']) {
      const h = r.herstellt[m], M = MITTEL[m];
      if (h) {
        if ((n.money > 220 && r.sucht[m] < 0.3) || (r.lager[m] >= LAGER_MAX && state.t - (h.letzter ?? h.seit) > 20 * DAY) || (m === 'mondtau' && activeRule(state, 'kein-mondtau') && regeltreue(state, n, 'kein-mondtau') > 0.6)) { delete r.herstellt[m]; r.ereignisAt[`herst|${m}`] = state.t; continue; }
        r.lager[m] = Math.min(LAGER_MAX, r.lager[m] + (rnd(state, 0, 1) < 0.6 ? 1 : 0) + (koennen(n, m) >= 50 ? 1 : 0));
        continue;
      }
      const w = herstellWunsch(state, n, r, m);
      if (!w || rnd(state, 0, 1) >= w.p) continue;
      const wie = m === 'kraut' ? 'baut Rauchkraut an und verkauft es im Dorf' : 'braut heimlich Mondtau und verkauft es leise';
      const grund = w.motiv === 'geld' ? `ist knapp bei Kasse (${Math.round(n.money)} €), kann das gut (Können ${Math.round(w.k)}) und ${wie}` : w.motiv === 'eigen' ? `will den Eigenbedarf an ${M.name} decken, kann das gut (Können ${Math.round(w.k)}) und ${wie}` : `ist neugierig, kann das gut (Können ${Math.round(w.k)}) und ${wie}`;
      const id = emit(state, { type: 'rausch-herstellung', actor: n.name, cause: n.lastActionEvent, reason: grund, text: `${n.name} ${wie}` });
      r.herstellt[m] = { seit: state.t, event: id, motiv: w.motiv }; r.lager[m] = 2; rstat(state, 'herstellung');
      addEpisode(n.mem, { t: state.t, who: [], kind: 'rausch', feeling: m === 'mondtau' ? -5 : 5, importance: 4, event: id, text: `Ich habe angefangen, ${M.name} herzustellen.` });
      if (m === 'mondtau') maybeSecret(state, n, 'rausch', { about: 'Mondtau', fact: `${n.name} braut heimlich Mondtau und verkauft es`, eventId: id });
    }
  }
}

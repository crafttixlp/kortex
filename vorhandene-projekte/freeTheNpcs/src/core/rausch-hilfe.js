// Das Dorf hilft: Freunde und Familie (und Genesene) begleiten jemanden durch den Entzug und die Zeit danach.
// Wie die Pflege in gesundheit.js: Besuche, weniger Rückfallgefahr (siehe lust in rausch-nutz.js), tiefere Beziehung. Zufall nur über withX (Aufrufer).
import { emit } from './events.js';
import { rnd } from './rng.js';
import { dist } from './world.js';
import { npcNamed } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { erwachsen, verwandt } from './leben.js';
import { MITTEL, rstat, rr } from './rausch-daten.js';

const braucht = (r) => !!r.entzug || (!!r.sauber && !r.sauber.frei && r.sauber.tage < 14);

// Einmal pro Nacht: wer Hilfe braucht, bekommt einen Begleiter; wer nicht mehr gebraucht wird oder selbst abstürzt, hört auf
export function begleitungDaily(state) {
  for (const n of state.npcs) {
    const r = rr(n);
    if (!erwachsen(n)) continue;
    if (r.begleitet && !npcNamed(state, r.begleitet)) r.begleitet = null; // der Begleitete ist gestorben
    if (r.begleiter) {
      const b = npcNamed(state, r.begleiter);
      if (!braucht(r) || !b || b.rausch.entzug) { if (b) b.rausch.begleitet = null; r.begleiter = null; }
      continue;
    }
    if (!braucht(r)) continue;
    let best = null;
    for (const o of state.npcs) {
      const ro = rr(o);
      if (o === n || !erwachsen(o) || ro.begleitet || ro.entzug) continue;
      const a = peekRelation(o.rel, n.name), fam = verwandt(state, o, n), genesen = ro.frei.length > 0;
      if (!(r.kennt[o.name] || fam) || a.affection < (fam ? 20 : genesen ? 10 : 35)) continue;
      const v = a.affection + (fam ? 25 : 0) + (genesen ? 20 : 0) + 0.3 * a.trust;
      if (!best || v > best.v) best = { o, v, a, fam, genesen };
    }
    if (!best || rnd(state, 0, 1) > 0.4) continue;
    const { o, a, fam, genesen } = best, M = MITTEL[r.entzug?.mittel ?? r.sauber.mittel];
    const id = emit(state, { type: 'sorge', actor: o.name, about: n.name, cause: r.entzug?.event ?? r.sauber?.event ?? null,
      reason: fam ? `gehört zur Familie von ${n.name} und will ${n.name} beistehen, solange es schwer ist` : genesen ? `weiß aus eigener Erfahrung, wie schwer der Weg weg von ${M.name} ist, und will ${n.name} beistehen` : `mag ${n.name} (Zuneigung ${Math.round(a.affection)}) und will ${n.name} beistehen, solange es schwer ist`,
      text: `${o.name} begleitet ${n.name} ${r.entzug ? 'durch den Entzug' : 'auf dem Weg zurück'}` });
    r.begleiter = o.name; rr(o).begleitet = n.name; rstat(state, 'begleitung');
    addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'rausch', feeling: 10, importance: 5, event: id, text: `Ich begleite ${n.name} durch eine schwere Zeit.` });
    addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'rausch', feeling: 25, importance: 5, event: id, dim: 'grosszuegig', text: `${o.name} steht mir in der schweren Zeit bei.` });
  }
}

// Stündlich für den Begleiteten: ist der Begleiter in der Nähe, tut das beiden gut
export function begleitenStunde(state, n, r) {
  const b = npcNamed(state, r.begleiter);
  if (!b || n.action === 'sleep' || b.action === 'sleep' || !n.arrived || !b.arrived || dist(n, b) >= 80) return;
  adjust(n.rel, b.name, { affection: 0.8, trust: 0.5, familiarity: 1 }, state.t); adjust(b.rel, n.name, { affection: 0.4, trust: 0.3, familiarity: 1 }, state.t);
  stir(n, 'dankbarkeit', 4, { about: b.name, why: `wird von ${b.name} begleitet`, t: state.t }); feel(n, 2, `wird von ${b.name} begleitet`, state.t);
  n.needs.social = Math.min(100, n.needs.social + 3); rstat(state, 'besuch');
}

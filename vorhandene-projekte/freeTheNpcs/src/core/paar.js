// Paare: fragen und antworten, gemeinsames Leben, Eifersucht, Zusammenziehen und Trennung. Alles nach eigenen Zahlen der Beteiligten.
// Rein; Zufall nur über withX. Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { withX, npcNamed } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir, relieve } from './inner.js';
import { feel, gen } from './influence.js';
import { teach } from './lessons.js';
import { noteStageChange } from './social.js';
import { DAY, lebenStat, freeHomes, residents, erwachsen, isKind, kinderVon } from './leben.js';
import { loveOf, canLove, LIEBE } from './liebe.js';

export const FRAGE_PAUSE = 6 * DAY, ZUSAMMEN_NACH = 12 * DAY, TRENNUNG_TAGE = 10, JEALOUS = 30;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const has = (n, t) => `${n.trait ?? ''}`.includes(t);

export const paarOf = (state, name) => (state.paare ?? []).find((p) => p.a === name || p.b === name) ?? null;
export const partnerOf = (state, n) => { const p = paarOf(state, n.name); return p ? npcNamed(state, p.a === n.name ? p.b : p.a) : null; };
export const paarMit = (state, x, y) => (state.paare ?? []).some((p) => (p.a === x.name && p.b === y.name) || (p.b === x.name && p.a === y.name));

// Eine laufende Schwangerschaft/ein Kinderwunsch (p.kind) endet, ohne dass das Kind geboren wird: kein stilles Verschwinden. Das Paar-Objekt trägt das Kind nicht über die Trennung hinaus.
export function kinderwunschEnde(state, p, actor, about, reason, cause = null) {
  lebenStat(state, 'kinderwunschEnde');
  return emit(state, { type: 'kinderwunsch-ende', actor, about, cause: cause ?? p.kind?.eventId ?? null, reason, text: `${p.a} und ${p.b} bekommen kein Kind: ${reason}` });
}

// Nach einem Treffen zu zweit fragt der, der mehr liebt (ab 60), ob die beiden ein Paar werden wollen; der andere antwortet nach der eigenen Liebe.
export function paarFrage(state, p, owner, other, cause) {
  if (!p.zuZweit || paarOf(state, owner.name) || paarOf(state, other.name)) return null;
  const [asker, other2] = loveOf(owner, other) >= loveOf(other, owner) ? [owner, other] : [other, owner];
  if (loveOf(asker, other2) < LIEBE.ASK || state.t - (asker.liebe.frage[other2.name] ?? -Infinity) < FRAGE_PAUSE || !canLove(state, asker, other2)) return null;
  return withX(state, () => frage(state, asker, other2, cause));
}
function frage(state, asker, other, cause) {
  asker.liebe.frage[other.name] = state.t;
  const fid = emit(state, { type: 'frage-paar', actor: asker.name, about: other.name, cause, reason: `hat ${other.name} sehr gern und möchte, dass die beiden ein Paar werden`, text: `${asker.name} fragt ${other.name}, ob die beiden ein Paar werden wollen` });
  const r = peekRelation(other.rel, asker.name), lv = loveOf(other, asker) + (r.trust - 50) / 10 + rnd(state, -5, 5);
  if (lv >= LIEBE.ASK) return werdenPaar(state, asker, other, cause, fid);
  if (lv >= 35) { // noch nicht: die Frage kam zu früh
    const id = emit(state, { type: 'liebe-antwort', actor: other.name, about: asker.name, cause: fid, reason: `hat ${asker.name} gern, ist aber noch nicht so weit`, text: `${other.name} sagt ${asker.name}: noch nicht` });
    stir(asker, 'trauer', 15, { about: other.name, why: `hat von ${other.name} ein „noch nicht“ gehört`, t: state.t }); lebenStat(state, 'nochNicht');
    for (const [x, y] of [[asker, other], [other, asker]]) addEpisode(x.mem, { t: state.t, who: [y.name], kind: 'liebe', feeling: x === asker ? -15 : 5, event: id, text: x === asker ? `${y.name} war noch nicht so weit, mit mir ein Paar zu werden.` : `${asker.name} hat gefragt, ob wir ein Paar werden, und ich war noch nicht so weit.` });
    return id;
  }
  return absage(state, asker, other, fid);
}
function werdenPaar(state, asker, other, cause, fid) {
  const id = emit(state, { type: 'paar', actor: asker.name, about: other.name, cause, reason: `hat ${other.name} gefragt, ob die beiden ein Paar werden wollen, und ${other.name} hat Ja gesagt`, text: `${asker.name} und ${other.name} sind jetzt ein Paar` });
  state.paare.push({ a: asker.name, b: other.name, since: state.t, eventId: id, zusammen: asker.home === other.home ? state.t : null, low: 0 });
  lebenStat(state, 'paare');
  for (const [x, y] of [[asker, other], [other, asker]]) {
    stir(x, 'freude', 55, { about: y.name, why: `ist mit ${y.name} ein Paar geworden`, t: state.t }); feel(x, 18, `ist mit ${y.name} ein Paar geworden`, state.t); relieve(x, 'einsamkeit', 0.6);
    noteStageChange(state, x, y.name, adjust(x.rel, y.name, { affection: 4, trust: 3 }, state.t), `ist mit ${y.name} ein Paar geworden`);
    addEpisode(x.mem, { t: state.t, who: [y.name], kind: 'paar', feeling: 80, importance: 9, event: id, text: `${x === asker ? `Ich habe ${y.name} gefragt, und ${y.name} hat Ja gesagt` : `${asker.name} hat mich gefragt, und ich habe Ja gesagt`}: wir sind jetzt ein Paar.` });
  }
  return id;
}
function absage(state, asker, other, fid) {
  const r = peekRelation(other.rel, asker.name), friendly = r.affection >= 25;
  const id = emit(state, { type: 'liebe-absage', actor: other.name, about: asker.name, cause: fid, reason: friendly ? `schätzt ${asker.name}, sieht darin aber nicht mehr als Freundschaft` : `sieht in ${asker.name} nicht mehr als eine Bekanntschaft`, text: `${other.name} sagt ${asker.name} ab` });
  lebenStat(state, 'absagen');
  stir(asker, 'trauer', 50, { about: other.name, why: `wurde von ${other.name} abgewiesen`, t: state.t }); feel(asker, -22, `wurde von ${other.name} abgewiesen`, state.t);
  const l = loveOf(asker, other); asker.rel[other.name].love = l * 0.7; asker.liebe.fast[other.name] = state.t + 10 * DAY; // die Liebe kühlt schneller ab
  teach(state, asker, { kind: 'korb', key: other.name, good: false }, `wurde von ${other.name} abgewiesen`, id);
  addEpisode(asker.mem, { t: state.t, who: [other.name], kind: 'liebe', feeling: -65, importance: 8, event: id, text: `${other.name} hat mich abgewiesen, als ich nach einem Paar fragte.` });
  addEpisode(other.mem, { t: state.t, who: [asker.name], kind: 'liebe', feeling: -10, event: id, text: `${asker.name} wollte mehr als Freundschaft, ich nicht.` });
  if (has(other, 'grantig') || r.affection < 20 || (other.w?.social ?? 1) < 0.5) { // manche machen sich darüber lustig
    if (rnd(state, 0, 1) < 0.5 + (has(other, 'grantig') ? 0.2 : 0) - (other.forgive ?? 1) * 0.15) {
      const sid = emit(state, { type: 'spott', actor: other.name, about: asker.name, cause: id, reason: `kann mit dem Werben von ${asker.name} nichts anfangen und macht sich darüber lustig`, text: `${other.name} spottet über ${gen(asker.name)} Werben` });
      noteStageChange(state, asker, other.name, adjust(asker.rel, other.name, { affection: -22, trust: -8 }, state.t), `wurde von ${other.name} verspottet`);
      stir(asker, 'aerger', 40, { about: other.name, why: `wurde von ${other.name} verspottet`, t: state.t }); lebenStat(state, 'spott');
      return sid;
    }
  }
  return id;
}

// Aufgerufen nach einem erfüllten Treffen: Liebe nähren und eventuell fragen
export function afterTreffen(state, p, owner, other, ev) { paarFrage(state, p, owner, other, ev); }

// ---------- Gemeinsames Leben ----------
// Zug zum Partner in der Freizeit: gemeinsam essen, im Park oder am Marktplatz sein
export function paarBonus(state, n) {
  const pr = partnerOf(state, n);
  if (!pr || !erwachsen(n) || !pr.arrived || !['eat', 'social', 'relax'].includes(pr.action)) return [];
  return [{ action: pr.action, v: 0.14, with: pr.name }];
}
// Im Gespräch sind Paare vertrauter: mehr Zuspruch und Erinnerungen
export function paarTalk(state, s, speaker, listener) {
  if (!paarMit(state, speaker, listener)) return;
  if (s.kompliment > 0) s.kompliment += 0.15;
  s.klagen += 0.08; s.erinnerung = Math.max(s.erinnerung, 0.2); s.plaudern += 0.08;
}
// Wer Freizeit mit einem Dritten verbringt, wird gemerkt (für die Eifersucht): Stunden Gesellschaft je Person
export function zeitTrack(n, o, hours) { if (n.liebe) n.liebe.zeit[o.name] = (n.liebe.zeit[o.name] ?? 0) + hours; }

// ---------- Jede Nacht ----------
export const paarDaily = (state) => withX(state, () => daily(state));
function daily(state) {
  for (const n of state.npcs) for (const k of Object.keys(n.liebe.zeit)) { n.liebe.zeit[k] *= 0.8; if (n.liebe.zeit[k] < 0.05) delete n.liebe.zeit[k]; }
  for (const p of [...state.paare]) {
    const a = npcNamed(state, p.a), b = npcNamed(state, p.b);
    if (!a || !b) {
      const bleibt = a ?? b; // wer noch da ist, hat das Kind nicht mehr zu erwarten (sonst verschwände der Wunsch ohne Spur)
      if (p.kind && bleibt) kinderwunschEnde(state, p, bleibt.name, a ? p.b : p.a, `${a ? p.b : p.a} ist nicht mehr im Dorf, der gemeinsame Kinderwunsch endet`);
      state.paare = state.paare.filter((x) => x !== p); continue;
    }
    eifersucht(state, a, b); eifersucht(state, b, a);
    const low = loveOf(a, b) < 30 && loveOf(b, a) < 30;
    p.low = low ? (p.low ?? 0) + 1 : 0;
    const mistrust = [a, b].find((x) => peekRelation(x.rel, x === a ? b.name : a.name).trust < 20);
    if (p.low >= TRENNUNG_TAGE || mistrust) { trennung(state, p, a, b, mistrust); continue; }
    if (p.zusammen == null) ziehen(state, p, a, b);
  }
}
// Eifersucht: x sieht, dass y viel mehr Freizeit mit einem Dritten verbringt, den y liebt (ab 30)
function eifersucht(state, x, y) {
  if (state.t - (x.liebe.eifersuchtAt ?? -Infinity) < 3 * DAY) return;
  for (const z of state.npcs) {
    if (z === x || z === y || !canLove(state, y, z) || loveOf(y, z) < JEALOUS) continue;
    const mitZ = y.liebe.zeit[z.name] ?? 0, mitX = y.liebe.zeit[x.name] ?? 0;
    if (mitZ < 1.5 * mitX + 1) continue;
    x.liebe.eifersuchtAt = state.t; lebenStat(state, 'eifersucht');
    stir(x, 'eifersucht', 50, { about: y.name, why: `sieht, dass ${y.name} viel Zeit mit ${z.name} verbringt`, t: state.t });
    return;
  }
}
// Zusammenziehen: nach 12 Tagen (ZUSAMMEN_NACH) fragt der mit dem kleineren Polster (sonst der, der stärker liebt)
function ziehen(state, p, a, b) {
  if (state.t - p.since < ZUSAMMEN_NACH || state.t - (p.umzugAt ?? -Infinity) < 8 * DAY || rnd(state, 0, 1) > 0.3) return;
  p.umzugAt = state.t;
  const poorer = a.money === b.money ? (loveOf(a, b) >= loveOf(b, a) ? a : b) : a.money < b.money ? a : b, other = poorer === a ? b : a;
  const lv = loveOf(other, poorer) + (peekRelation(other.rel, poorer.name).trust - 50) / 8 + rnd(state, -5, 5);
  const target = residents(state, other.home);
  const kinder = kinderVon(state, poorer).filter((c) => isKind(c) && c.home === poorer.home); // Kinder unter 14 bleiben nicht allein im alten Haus
  if (lv < 55 || target.length + kinder.length > 2 || (target.some((x) => x !== other && !isKind(x)))) return; // der andere ist noch nicht bereit oder das Haus ist voll
  const uid = umzug(state, poorer, other.home, other, poorer.money < other.money ? `will mit ${other.name} zusammenleben, und zu zweit kommt man leichter über die Runden` : `will mit ${other.name} zusammenleben`, p.eventId);
  for (const c of kinder) umzug(state, c, other.home, poorer, `zieht mit ${poorer.name} um, weil Kinder nicht allein im alten Haus bleiben`, uid);
  p.zusammen = state.t;
}
export function umzug(state, n, home, partner, reason, cause) {
  const from = n.home;
  n.home = home;
  lebenStat(state, 'umzuege');
  return emit(state, { type: 'umzug', actor: n.name, about: partner?.name ?? null, cause, reason, text: partner ? `${n.name} zieht zu ${partner.name}` : `${n.name} zieht in ein eigenes Haus`, from });
}

// Trennung: beide lieben unter 30 seit zehn Tagen oder das Vertrauen ist unter 20; wer weniger liebt (oder misstraut), beendet es
function trennung(state, p, a, b, mistrust) {
  const [ender, other] = mistrust ? (mistrust === a ? [a, b] : [b, a]) : loveOf(a, b) <= loveOf(b, a) ? [a, b] : [b, a];
  const reason = mistrust ? `vertraut ${other.name} nicht mehr und will nicht länger zusammenbleiben` : `liebt ${other.name} nicht mehr so wie früher und will nichts vorspielen`;
  const id = emit(state, { type: 'trennung', actor: ender.name, about: other.name, cause: p.eventId, reason, text: `${ender.name} trennt sich von ${other.name}` });
  state.paare = state.paare.filter((x) => x !== p); lebenStat(state, 'trennungen');
  if (p.kind) kinderwunschEnde(state, p, ender.name, other.name, `${ender.name} hat sich von ${other.name} getrennt, damit endet der gemeinsame Kinderwunsch`, id);
  for (const [x, y, amount] of [[ender, other, 30], [other, ender, 55]]) {
    stir(x, 'trauer', amount, { about: y.name, why: x === ender ? `hat sich von ${y.name} getrennt` : `wurde von ${y.name} verlassen`, t: state.t }); feel(x, x === ender ? -10 : -25, 'Trennung', state.t);
    if (x.rel[y.name]) x.rel[y.name].love = (x.rel[y.name].love ?? 0) * 0.5;
    x.liebe.fast[y.name] = state.t + 10 * DAY;
    addEpisode(x.mem, { t: state.t, who: [y.name], kind: 'liebe', feeling: -55, importance: 8, event: id, text: x === ender ? `Ich habe mich von ${y.name} getrennt.` : `${ender.name} hat sich von mir getrennt.` });
  }
  for (const z of state.npcs) { // Freunde schlagen sich ein wenig auf die Seite dessen, den sie mehr mögen
    if (z === a || z === b) continue;
    const za = peekRelation(z.rel, a.name).affection, zb = peekRelation(z.rel, b.name).affection;
    if (Math.abs(za - zb) < 5) continue;
    const [fav, other2] = za > zb ? [a, b] : [b, a];
    adjust(z.rel, fav.name, { affection: 1.5 }, state.t); adjust(z.rel, other2.name, { affection: -1.5 }, state.t);
  }
  if (ender.home === other.home) { // wer geht, zieht aus, wenn ein Haus frei ist
    const free = freeHomes(state)[0];
    if (free != null) umzug(state, ender, free, null, `will nach der Trennung von ${other.name} ein eigenes Zuhause`, id);
  }
  return id;
}

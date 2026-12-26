// Folgen im Dorf: wer es sieht und davon erzählt, Streit und Wärme im Rausch, ausgeplauderte Geheimnisse,
// nächtlicher Lärm und die Belastung der Beziehungen. Rein; Zufall nur über den zweiten Strom (der Aufrufer läuft in withX).
import { emit } from './events.js';
import { rnd } from './rng.js';
import { dist } from './world.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { spreadRuf } from './village.js';
import { erwachsen } from './leben.js';
import { note } from './recht.js';
import { recordViolation } from './verstoss.js';
import { confide } from './geheimnis.js';
import { MITTEL, DAY, clamp, abhaengig, gesamt, pegelWort, rstat, rr } from './rausch-daten.js';

const wach = (o) => o.action !== 'sleep' && erwachsen(o);
const SEE = 90;

// Wer in der Nähe ist, bekommt es mit: er merkt es sich, urteilt (Wein in Maßen gilt als normal) und erzählt es womöglich weiter.
export function zeugen(state, n, m, cause, schwer) {
  const r = rr(n), M = MITTEL[m], urteil = m !== 'wein' || schwer;
  const wit = state.npcs.filter((o) => o !== n && wach(o) && dist(o, n) < SEE);
  for (const w of wit) {
    const alt = r.kennt[w.name];
    if (alt && alt.mittel === m && state.t - alt.t < 720) continue; // dieselbe Beobachtung zählt höchstens alle zwölf Stunden
    r.kennt[w.name] = { t: state.t, mittel: m, erinnert: !alt || state.t - (alt.erinnert ?? alt.t) >= 7 * 1440 ? state.t : alt.erinnert ?? alt.t }; // eine Erinnerung höchstens einmal je Woche (das Gedächtnis läuft nicht über)
    if (m === 'mondtau') note(w, 'mondtau', state.t, cause);
    if (!urteil) continue;
    if (!alt || state.t - (alt.erinnert ?? alt.t) >= 7 * 1440) addEpisode(w.mem, { t: state.t, who: [n.name], kind: 'rausch', feeling: -8 - Math.round(12 * (1 - M.ansehen)), event: cause, dim: 'verlaesslich', text: `${n.name} war ${pegelWort(gesamt(n))} (${M.kurz}), das habe ich gesehen.` });
    const tratsch = Math.max(0, (w.attitudes?.tratsch ?? 0) / 100);
    if (rnd(state, 0, 1) >= 0.2 + 0.3 * tratsch + 0.25 * (1 - M.ansehen)) continue;
    const l = state.npcs.filter((x) => x !== n && x !== w).sort((a, b) => peekRelation(w.rel, b.name).trust - peekRelation(w.rel, a.name).trust)[0];
    if (!l) continue;
    spreadRuf(state, { teller: w.name, listener: l.name, about: n.name, dim: 'verlaesslich', sign: -1 }, cause);
    r.kennt[l.name] ??= { t: state.t, mittel: m, von: w.name }; rstat(state, 'weitererzaehlt');
    if (m === 'mondtau') note(l, 'mondtau', state.t, cause);
  }
  rstat(state, 'zeugen', wit.length);
  return wit;
}

const nearest = (state, n, d, same = false) => state.npcs.filter((x) => x !== n && wach(x) && x.arrived && dist(x, n) < d && (!same || x.action === n.action)).sort((a, b) => dist(a, n) - dist(b, n))[0] ?? null;
const einmal = (state, r, key, tage) => { if (state.t - (r.ereignisAt[key] ?? -Infinity) < tage * DAY) return false; r.ereignisAt[key] = state.t; return true; };

// Enthemmt: mehr Streit mit dem, den man nicht mag, mehr Wärme mit Freunden (stündlich, ab leichtem Rausch)
export function enthemmt(state, n, g, nurStreit = false) {
  const r = rr(n), o = nearest(state, n, 60, true);
  if (!o) return;
  const aff = peekRelation(n.rel, o.name).affection;
  if (aff < -10 && rnd(state, 0, 1) < 0.2 * g && einmal(state, r, `streit|${o.name}`, 1)) {
    adjust(n.rel, o.name, { affection: -3, trust: -2 }, state.t); adjust(o.rel, n.name, { affection: -3, trust: -1 }, state.t);
    stir(o, 'aerger', 20, { about: n.name, why: `wurde von ${n.name} im Rausch angegangen`, t: state.t }); stir(n, 'aerger', 10, { about: o.name, why: 'hat sich im Rausch gestritten', t: state.t });
    const id = emit(state, { type: 'rausch', actor: n.name, about: o.name, cause: n.lastActionEvent, reason: `ist ${pegelWort(g)} und hat die Zurückhaltung verloren; ${o.name} und ${n.name} verstehen sich ohnehin nicht (Zuneigung ${Math.round(aff)})`, text: `${n.name} gerät im Rausch mit ${o.name} aneinander` });
    addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'streit', feeling: -25, event: id, dim: 'freundlich', text: `${n.name} hat mich im Rausch angegangen.` });
    rstat(state, 'streit'); r.notableAt = [...(r.notableAt ?? []), state.t].slice(-8);
  } else if (!nurStreit && aff >= 20 && rnd(state, 0, 1) < 0.25 * g) {
    adjust(n.rel, o.name, { affection: 1.2, trust: 0.5, familiarity: 1 }, state.t); adjust(o.rel, n.name, { affection: 1, familiarity: 1 }, state.t);
    n.needs.social = clamp(n.needs.social + 5, 0, 100); rstat(state, 'waerme');
  }
}
// Zungenlöser: im Rausch rutscht ein Geheimnis heraus, das der andere noch nicht kennt
export function plaudert(state, n, g) {
  const r = rr(n), o = nearest(state, n, 70);
  if (!o || !n.secrets?.length || rnd(state, 0, 1) >= 0.12 * g) return;
  const s = n.secrets.filter((x) => !x.knownBy.includes(o.name) && x.about !== o.name).sort((a, b) => b.weight - a.weight)[0];
  if (!s || !einmal(state, r, 'plaudert', 1)) return;
  const id = emit(state, { type: 'rausch', actor: n.name, about: o.name, cause: n.lastActionEvent, reason: `ist ${pegelWort(g)} und plaudert in Gegenwart von ${o.name} mehr aus, als gedacht`, text: `${n.name} plaudert im Rausch ein Geheimnis aus` });
  confide(state, n, o, s, id); rstat(state, 'ausgeplaudert'); r.notableAt = [...(r.notableAt ?? []), state.t].slice(-8);
}
// Nachts am Marktplatz: wer berauscht laut ist, weckt die Schlafenden (zählt für „Nachtruhe“ und für Regelvorschläge)
export function laerm(state, n, g) {
  const r = rr(n), key = Math.floor((state.t - 6 * 60) / DAY);
  if (n.action !== 'social' || !n.arrived || g < 0.3 || r.laermNacht === key) return;
  r.laermNacht = key;
  const sleepers = state.npcs.filter((x) => x !== n && x.action === 'sleep' && x.arrived && dist(x, { x: 470, y: 295 }) < 230);
  for (const s of sleepers) note(s, 'rauschlaerm', state.t, n.lastActionEvent);
  note(n, 'trunkenheit', state.t, n.lastActionEvent); rstat(state, 'laerm');
  const hurt = sleepers.sort((a, b) => dist(a, n) - dist(b, n))[0];
  if (hurt) recordViolation(state, { kind: 'platz-trunk', offender: n, harmed: hurt, cause: n.lastActionEvent, reason: `trinkt nachts am Marktplatz weiter und ist laut (${pegelWort(g)})` });
}
// Jede Nacht: wer abhängig ist und es sich nicht verbergen lässt, belastet die Beziehungen derer, die davon wissen
export function belastung(state, n) {
  const r = rr(n); if (!abhaengig(n)) return;
  for (const [name, k] of Object.entries(r.kennt)) {
    const w = state.npcs.find((x) => x.name === name);
    if (!w || state.t - k.t > 20 * DAY || peekRelation(w.rel, n.name).affection < 20) continue;
    adjust(w.rel, n.name, { trust: -0.8, affection: -0.3 }, state.t); rstat(state, 'belastung');
    if (peekRelation(w.rel, n.name).affection >= 45) stir(w, 'angst', 5, { about: n.name, why: `macht sich Sorgen um ${n.name}`, t: state.t });
  }
}

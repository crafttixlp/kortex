// Absichten erraten: eine leichte Theorie des Geistes. Jeder Bewohner hält Vermutungen über die anderen:
// n.vermutung[name] = { mag: -1..1 (was ich glaube, was name von mir hält), will: Schlüssel (was name gerade will), sicher: 0..1, t }.
// Sie entstehen nur aus Wahrgenommenem (wie name mit mir sprach, Einladungen, belauschter Tratsch, sichtbares Tun), nie aus den echten Zahlen.
// Menschenkenntnis (n.menschenkenntnis 0..1) verringert Fehldeutungen. Verhalten folgt der Vermutung, nicht der Wahrheit;
// ein starker Irrtum kann zum Missverständnis führen, das ein Gespräch später klärt. Zufall nur über withX.
import { rnd } from './rng.js';
import { emit } from './events.js';
import { npcNamed } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { feel } from './influence.js';
import { dist } from './world.js';
import { rufWord } from './village.js';
import { isKind } from './leben.js';
import { DAY, clamp, m2stat, WILL, mx } from './m2-basis.js';

const TON = { kompliment: 1, erinnerung: 0.8, entschuldigung: 0.4, plaudern: 0.1, klagen: 0.05, geruecht: 0.05, frage: 0, gruss: 0, spott: -1, ueberzeugen: 0 };
const WILLE_AUS = { klagen: 'hilfe', spott: 'streit', entschuldigung: 'versoehnung', kompliment: 'gesellschaft', plaudern: 'gesellschaft', frage: 'gesellschaft', erinnerung: 'gesellschaft', geruecht: 'tratsch' };
const SICHTBAR = { work: 'arbeit', relax: 'ruhe', hobby: 'ruhe', social: 'gesellschaft', eat: 'essen' };
export const MV_PAUSE = 8 * DAY, MV_FRIST = 6 * DAY, MV_MAG = -0.35, SICHER_MIN = 0.3;

export function initVermuten(state, n) {
  n.menschenkenntnis ??= Math.round(rnd(state, 0.1, 1) * 100) / 100;
  n.vermutung ??= {}; n.vermutRuf ??= { wert: 0, sicher: 0 }; n.missv ??= null;
}
export const guess = (n, name) => ((n.vermutung ??= {})[name] ??= { mag: 0, will: 'nichts', sicher: 0, t: 0 });

// Die Wahrheit (nur für Anzeige, Tests und Bericht, nie für Entscheidungen)
export const wahrMag = (state, X, me) => clamp(peekRelation(X.rel, me.name).affection / 60, -1, 1);
export function wahrWille(state, X, me) {
  if (X.goal?.kind === 'versoehnen' && X.goal.target === me.name) return 'versoehnung';
  const nd = X.needs;
  if (X.gesund?.krank || (X.money < 10 && nd.hunger < 40)) return 'hilfe';
  if (nd.hunger < 22) return 'essen';
  if (nd.energy < 22) return 'ruhe';
  return SICHTBAR[X.action] ?? 'nichts';
}
export const magWort = (m) => (m > 0.55 ? 'schätzt mich sehr' : m > 0.2 ? 'mag mich' : m > -0.2 ? 'steht mir neutral gegenüber' : m > -0.55 ? 'mag mich nicht besonders' : 'kann mich nicht leiden');

// me nimmt wahr, wie X sich ihm gegenüber verhält. ton: -1..1 (Freundlichkeit des Auftretens), will: Schlüssel.
export function beobachte(state, me, X, { ton = null, will = null, staerke = 1 } = {}) {
  if (!me.vermutung || me === X) return;
  const mk = me.menschenkenntnis ?? 0.5, fehl = 1 - mk, g = guess(me, X.name);
  if (ton !== null) {
    let obs = ton * (0.8 + 0.6 * mk); // wer Menschen liest, nimmt Zwischentöne stärker wahr
    if (rnd(state, 0, 1) < 0.5 * fehl) obs = -obs * 0.8; // Ironie, Laune, falsch verstanden
    obs += rnd(state, -1, 1) * 1.5 * fehl - ((me.grudge ?? 1) - 1) * 0.12 + fehl * 0.6 * clamp((me.mood ?? 0) / 40, -1, 1); // wer wenig Menschenkenntnis hat, deutet auch die eigene Stimmung in die anderen hinein
    const a = Math.min(0.6, 0.3 * staerke * (g.sicher < 0.2 ? 1.6 : 1));
    g.mag = clamp(g.mag * (1 - a) + clamp(obs, -1, 1) * a, -1, 1);
    g.sicher = clamp(g.sicher + (0.04 + 0.06 * mk) * Math.min(1, staerke * 2), 0, 1);
  }
  if (will) { g.will = will; g.sicher = clamp(g.sicher + 0.04, 0, 1); }
  g.t = state.t;
}
export const beobachteTurn = (state, me, X, turn) => beobachte(state, me, X, { ton: TON[turn.intent] ?? null, will: WILLE_AUS[turn.intent] ?? null, staerke: Math.abs(TON[turn.intent] ?? 0) >= 0.8 ? 1.6 : 0.5 });

// Stündlich: sichtbares Tun in der Nähe und Ereignisse, die jemanden betreffen
const EREIGNIS_TON = { einladung: 0.45, zusage: 0.4, absage: -0.5, geschenk: 0.8, 'vorhaben-gescheitert': -0.5 };
export function vermutenStunde(state) {
  mx(state, () => {
    for (const me of state.npcs) {
      if (!me.vermutung || me.action === 'sleep') continue;
      for (const X of state.npcs) if (X !== me && X.action !== 'sleep' && X.arrived && dist(me, X) < 80 && SICHTBAR[X.action]) beobachte(state, me, X, { will: SICHTBAR[X.action] });
    }
    const cur = state.m2Cursor ?? 0; let max = cur;
    for (let i = state.events.length - 1; i >= 0 && state.events[i].id > cur; i--) {
      const e = state.events[i], t = EREIGNIS_TON[e.type];
      if (t === undefined || !e.about) continue;
      const me = npcNamed(state, e.about), X = npcNamed(state, e.actor);
      if (me && X && me !== X) beobachte(state, me, X, { ton: t, staerke: 1.3 });
    }
    for (const e of state.events) if (e.id > max) max = e.id;
    state.m2Cursor = max;
  });
}

// Nutzenwerte: wer glaubt, nicht gemocht zu werden, geht aus dem Weg; wer sich ausgesprochen will, sucht den anderen auf
export function vermutScores(state, n, s) {
  let angewandt = false;
  for (const [name, g] of Object.entries(n.vermutung ?? {})) {
    if (g.sicher < SICHER_MIN || g.mag > MV_MAG) continue;
    const X = npcNamed(state, name);
    if (!X || !X.arrived) continue;
    if (s[X.action] > 0 && ['eat', 'work', 'social', 'relax'].includes(X.action) && !(n.arrived && n.action === X.action && n.missv?.mit !== name)) { s[X.action] *= 0.75; angewandt = true; }
  }
  const mv = n.missv;
  if (mv?.art === 'ausbuegeln') { const X = npcNamed(state, mv.mit); if (X?.arrived && s[X.action] > 0 && ['social', 'relax', 'eat'].includes(X.action)) { s[X.action] += 0.45; angewandt = true; } }
  return angewandt;
}
// Gesprächsneigung (talk-mensch2.js ruft auf): Versöhnung oder Rückzug bei vermuteter Abneigung, Hilfe bei vermuteter Not
export function vermutTalk(state, S, L, s) {
  const g = S.vermutung?.[L.name]; if (!g || g.sicher < SICHER_MIN) return;
  const r = peekRelation(S.rel, L.name);
  if (g.mag <= MV_MAG) { if (r.affection > 5) s.entschuldigung = Math.max(s.entschuldigung, 0.5); else { s.plaudern *= 0.7; s.kompliment = 0; } }
  else if (g.will === 'hilfe' && g.sicher >= 0.35 && g.mag > -0.2 && r.affection >= 10) s.plaudern = Math.max(s.plaudern, 0.55);
}

// ---------- Nachts: Vertrauen in die eigene Einschätzung verblasst, Ruf in den Augen der anderen, Missverständnis ----------
export function vermutenDaily(state, n) {
  for (const k of Object.keys(n.vermutung ?? {})) if (k !== 'Du' && !npcNamed(state, k)) delete n.vermutung[k]; // wer nicht mehr da ist, wird vergessen
  const gs = Object.entries(n.vermutung ?? {}).filter(([k]) => npcNamed(state, k));
  for (const [, g] of gs) { g.sicher = clamp(g.sicher - 0.02, 0, 1); if (g.sicher < 0.1) g.will = 'nichts'; }
  let sum = 0, w = 0;
  for (const [, g] of gs) if (g.sicher > 0.15) { sum += g.mag * g.sicher; w += g.sicher; }
  n.vermutRuf = { wert: w ? Math.round((sum / w) * 100) / 100 : 0, sicher: Math.min(1, w / 3) };
  if (n.missv && state.t - n.missv.t > MV_FRIST) { n.missv = null; m2stat(state, 'missvVerlaufen'); }
  if (n.missv || isKind(n) || state.t - (n.m2.mvAt ?? -Infinity) < MV_PAUSE) return;
  let best = null;
  for (const [name, g] of gs) {
    const X = npcNamed(state, name);
    if (!X || isKind(X) || g.sicher < 0.4 || g.mag > -0.4) continue;
    const wahr = wahrMag(state, X, n);
    if (wahr < 0.1) continue; // die Vermutung stimmt: kein Irrtum
    if (!best || wahr - g.mag > best.d) best = { X, g, d: wahr - g.mag };
  }
  if (!best || rnd(state, 0, 1) > 0.3) return;
  const { X } = best, art = peekRelation(n.rel, X.name).affection >= 20 ? 'ausbuegeln' : 'meiden';
  n.m2.mvAt = state.t;
  const id = emit(state, { type: 'missverstaendnis', actor: n.name, about: X.name, reason: `hält sich bei ${X.name} für unbeliebt, und ${art === 'meiden' ? `geht ${X.name} deshalb aus dem Weg` : `will deshalb alles wieder einrenken`}`, text: `${n.name} versteht ${X.name} falsch und ${art === 'meiden' ? 'meidet' : 'umwirbt'} ${X.name}` });
  n.missv = { mit: X.name, t: state.t, art, event: id }; m2stat(state, 'missverstaendnis');
  addEpisode(n.mem, { t: state.t, who: [X.name], kind: 'missverstaendnis', feeling: -10, importance: 4, event: id, text: `Ich dachte, ${X.name} mag mich nicht.` });
}

// Ein Gespräch klärt das Missverständnis (a hielt b für abgeneigt oder umgekehrt)
export function missvKlaeren(state, a, b, cause) {
  for (const [x, y] of [[a, b], [b, a]]) {
    const mv = x.missv; if (!mv || mv.mit !== y.name) continue;
    x.missv = null;
    const g = guess(x, y.name); g.mag = 0.5; g.sicher = 0.6; g.will = 'gesellschaft'; g.t = state.t;
    for (const [p, q] of [[x, y], [y, x]]) adjust(p.rel, q.name, { affection: 3, trust: 2 }, state.t);
    const id = emit(state, { type: 'klaerung', actor: x.name, about: y.name, cause: mv.event, reason: `hat mit ${y.name} gesprochen und das Missverständnis ausgeräumt`, text: `${x.name} und ${y.name} klären ein Missverständnis` });
    for (const [p, q] of [[x, y], [y, x]]) {
      feel(p, 6, `hat sich mit ${q.name} ausgesprochen`, state.t);
      addEpisode(p.mem, { t: state.t, who: [q.name], kind: 'missverstaendnis', feeling: 25, importance: 6, event: id, text: `${p === x ? 'Ich hatte' : `${q.name} hatte`} das Falsche vermutet; wir haben uns ausgesprochen.` });
    }
    m2stat(state, 'klaerung');
    return id;
  }
  return null;
}

// Zeilen fürs Inspektor-Fenster: Was jemand glaubt und was tatsächlich stimmt
export function describeVermutung(state, n) {
  const out = [];
  const gs = Object.entries(n.vermutung ?? {}).filter(([k, g]) => g.sicher > 0 && npcNamed(state, k)).sort((a, b) => b[1].sicher - a[1].sicher);
  for (const [name, g] of gs) {
    const X = npcNamed(state, name), wm = wahrMag(state, X, n);
    out.push(`${name} – glaubt: ${magWort(g.mag)}, will ${WILL[g.will]} (${Math.round(g.sicher * 100)} % sicher) / tatsächlich: ${magWort(wm)}, will ${WILL[wahrWille(state, X, n)]}`);
  }
  if (n.missv) out.push(`Missverständnis mit ${n.missv.mit}: ${n.missv.art === 'meiden' ? 'geht aus dem Weg' : 'will es einrenken'}`);
  const rw = state.ruf?.[n.name] ? rufWord(state, n.name) : null;
  out.push(`Glaubt, im Dorf gelte man als ${n.vermutRuf?.wert > 0.15 ? 'beliebt' : n.vermutRuf?.wert < -0.15 ? 'unbeliebt' : 'ganz gewöhnlich'}${rw ? ` / tatsächlicher Ruf: ${rw}` : ''}`);
  out.push(`Menschenkenntnis ${Math.round((n.menschenkenntnis ?? 0) * 100)} %`);
  return out;
}

// Mittlerer Fehler der Vermutungen über die Zuneigung (für Tests und Bericht): [{ mk, fehler, sicher }]
export function vermutFehler(state) {
  const out = [];
  for (const n of state.npcs) for (const [name, g] of Object.entries(n.vermutung ?? {})) {
    const X = npcNamed(state, name);
    if (X && g.sicher > 0.2) out.push({ mk: n.menschenkenntnis ?? 0.5, fehler: Math.abs(g.mag - wahrMag(state, X, n)), sicher: g.sicher });
  }
  return out;
}

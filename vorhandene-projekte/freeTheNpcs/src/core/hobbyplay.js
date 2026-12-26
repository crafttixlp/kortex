// Hobbys im Alltag: üben, Ereignisse dazu und gegenseitiges Beibringen.
import { lehreFaktor } from './leben.js';
import { clamp, dist } from './world.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { activity, levelOf, practice, teach as teachHobby, imText } from './hobbies.js';
import { feel } from './influence.js';
import { stir } from './inner.js';
import { adjust, peekRelation } from './relations.js';
import { emitHobby, remember } from './util.js';
import { maybeProduce } from './village.js';
import { erfindenAn, uebeErfindung, erfindungImGespraech } from './erfinden.js';

// Ein Bewohner übt seine Tätigkeit; Schach geht nur mit jemandem vom Marktplatz, sonst bricht er ab.
export function doHobby(state, n, h) {
  const a = activity(n.doing);
  if (!a) return;
  if (a.erf && erfindenAn(state)) return uebeErfindung(state, n, a, h); // eine Erfindung (erfinden.js): eigener kleiner Pfad
  const nd = n.needs;
  let partner = null;
  if (!a.solo) {
    partner = state.npcs.find((o) => o !== n && o.action === 'social' && dist(n, o) < 90);
    if (!partner) { n.action = 'wander'; n.doing = null; n.arrived = false; n.target = null; n.lock = 0; n.thought = 'Niemand da zum Spielen.'; return; }
  }
  for (const k in a.needs) nd[k] += a.needs[k] * h;
  noteHobby(state, n, a, practice(state, n, a.id, h, { partner }));
  maybeProduce(state, n, a.id, h); // aus dem Hobby entsteht manchmal etwas Handfestes
  if (!partner) return;
  noteHobby(state, partner, a, practice(state, partner, a.id, h, { partner: n }));
  for (const [x, y] of [[n, partner], [partner, n]]) adjust(x.rel, y.name, { affection: peekRelation(x.rel, y.name).affection < 50 ? 1.2 * h : 0, familiarity: 1 * h }, state.t);
}

// Nur Wichtiges kommt ins Protokoll: erster Versuch, Hobby gefunden oder aufgegeben, neue Stufe.
export function noteHobby(state, n, a, res) {
  const r = n.hobbies[a.id], feeling = Math.round(clamp(r.liking, -40, 40));
  const mem = (text, event) => addEpisode(n.mem, { t: state.t, place: a.place, who: [], kind: 'hobby', feeling, text, event });
  if (res.first) {
    const reason = n.curious ? `ist neugierig auf ${a.label}` : n.needs.fun < 40 ? `langweilte sich (Spaß ${Math.round(n.needs.fun)}) und wollte etwas Neues` : `wollte mal ${a.label} ausprobieren`;
    r.first = emitHobby(state, { type: 'hobby', actor: n.name, reason, text: `${n.name} probiert ${a.label} aus`, cause: n.lastActionEvent });
    mem(`Ich habe ${a.label} ausprobiert.`, r.first);
  }
  if (res.became) emitHobby(state, { type: 'hobby', actor: n.name, reason: `hat gemerkt, wie viel Freude ${a.label} macht`, text: `${n.name} hat ein Hobby gefunden: ${a.label}`, cause: r.first });
  if (res.dropped) hobbyDropped(state, n, a);
  if (res.levelUp) {
    feel(n, 5, 'ist im Können besser geworden', state.t);
    stir(n, 'stolz', 35, { why: 'ist im Können besser geworden', t: state.t });
    const l = levelOf(r.skill);
    const id = emitHobby(state, { type: 'koennen', actor: n.name, reason: 'hat viel geübt', text: `${n.name} ist jetzt ${l.say} ${imText(a.id)}`, cause: r.first });
    mem(`Ich bin jetzt ${l.say} ${imText(a.id)}.`, id);
    for (const o of state.npcs) if (o !== n && dist(o, n) < 70) addEpisode(o.mem, { t: state.t, place: a.place, who: [n.name], kind: 'koennen', feeling: 25, dim: 'tuechtig', text: `${n.name} ist jetzt ${l.say} ${imText(a.id)}.`, event: id }); // wer zusieht, kann davon erzählen
  }
}
export function hobbyDropped(state, n, a) {
  emitHobby(state, { type: 'hobby', actor: n.name, reason: `hat die Lust an ${a.label} verloren (Zuneigung ${Math.round(n.hobbies[a.id].liking)})`, text: `${n.name} hat das Hobby ${a.label} aufgegeben`, cause: n.hobbies[a.id].first });
}

// Beim Plaudern zeigt jemand mit Können (ab 50) dem anderen etwas, höchstens einmal je Paar in drei Tagen.
export const LEHRE_PAUSE = 3 * 1440, LEHRE_CHANCE = 0.5, LEHRE_MIN_SKILL = 50, LEHRE_MIN_TRUST = 30;
export function maybeTeach(state, a, b, cause) {
  if (erfindenAn(state)) erfindungImGespraech(state, a, b, cause); // Erfindungen weitererzählen (eigener Zufallsstrom)
  if (state.t - Math.max(a.lastLehre?.[b.name] ?? -Infinity, b.lastLehre?.[a.name] ?? -Infinity) < LEHRE_PAUSE) return;
  for (const [t, l] of [[a, b], [b, a]]) {
    if (peekRelation(l.rel, t.name).trust < LEHRE_MIN_TRUST) continue;
    const opts = Object.keys(t.hobbies).filter((id) => {
      const x = t.hobbies[id].skill, y = l.hobbies[id];
      if (y?.taughtBy && y.taughtBy !== t.name) return false; // wer es von jemandem gelernt hat, lernt es nicht noch einmal von einem anderen (taughtBy bleibt wahr)
      return x >= LEHRE_MIN_SKILL && x > (y?.skill ?? 0) + 10 && (y?.tries > 0 || activity(id).fits(l) >= 0.5 || l.curious);
    }).sort((p, q) => t.hobbies[q].skill - t.hobbies[p].skill);
    if (!opts.length || rnd(state, 0, 1) >= LEHRE_CHANCE * lehreFaktor(t)) continue; // Ältere geben gern weiter
    const act = activity(opts[0]), res = teachHobby(state, t, l, act.id);
    (t.lastLehre ??= {})[l.name] = state.t;
    const id = emitHobby(state, { type: 'lehre', actor: t.name, about: l.name, reason: `wollte ${l.name} zeigen, wie man ${act.how}`, text: `${t.name} bringt ${l.name} ${act.label} bei`, cause });
    remember(state, l, { who: [t.name], text: `${t.name} hat mir ${act.label} gezeigt.`, kind: 'hobby', feeling: 25, event: id });
    adjust(l.rel, t.name, { trust: 2 }, state.t);
    if (res.levelUp) noteLevel(state, l, act, id);
    return;
  }
}
export function noteLevel(state, n, a, cause) {
  const r = n.hobbies[a.id], lv = levelOf(r.skill);
  feel(n, 5, `hat von ${r.taughtBy} viel gelernt`, state.t);
  stir(n, 'stolz', 25, { about: r.taughtBy, why: `hat von ${r.taughtBy} viel gelernt`, t: state.t });
  emitHobby(state, { type: 'koennen', actor: n.name, reason: `hat viel von ${r.taughtBy} gelernt`, text: `${n.name} ist jetzt ${lv.say} ${imText(a.id)}`, cause });
}

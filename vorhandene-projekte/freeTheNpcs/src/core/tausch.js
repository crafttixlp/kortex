// Tauschen: Wer lieber einen anderen Gegenstand hätte, fragt jemanden, der ihn hat. Der Gefragte rechnet nach seinen Vorlieben.
import { dist, clamp } from './world.js';
import { rnd, pick } from './rng.js';
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { ITEM_TEXT, want, keepValue, addItem, stat, likes } from './village.js';
import { learnLikes } from './economy.js';
import { attitudeBias, feel } from './influence.js';
import { stir } from './inner.js';
import { noteStageChange } from './social.js';
import { giveUp, endPlan, plog, applyEffects } from './planning.js';
import { say } from './util.js';

// Der Gefragte tauscht, wenn ihm das Angebot (mit etwas Wohlwollen) mindestens so viel wert ist wie sein eigener Gegenstand.
// Sonst sagt er ab oder, wenn er den anderen sehr mag (Zuneigung ab 30), schenkt ihn gleich her. Gibt {result, reason} zurück.
export function answerTausch(state, owner, other, give, take) {
  const r = peekRelation(other.rel, owner.name);
  const goodwill = 0.2 * clamp(r.affection, -100, 100) / 100 + 0.15 * (r.trust - 30) / 100 + attitudeBias(other, 'geben'); // Zuneigung, Vertrauen und Großzügigkeit
  const gets = want(other, give), loses = keepValue(other, take);
  if (gets + goodwill >= loses) return { result: 'tausch', reason: `findet ${give.name} nicht schlecht und tauscht mit ${owner.name}` };
  if (r.affection >= 30 && rnd(state, 0, 1) < 0.4 + 0.3 * clamp((attitudeBias(other, 'geben') + 0.1) / 0.2, 0, 1)) return { result: 'geschenk', reason: `mag ${owner.name} und gibt ${take.name} auch ohne Gegenleistung her` };
  return { result: 'absage', reason: `will ${take.name} lieber behalten` };
}

// Beide Seiten: Vertrauen und Stimmung steigen, jeder merkt sich den fairen Handel (Stoff für den Ruf "verlässlich").
function fairTrade(state, a, b, p, id, gave, got) {
  for (const [x, y, g, t] of [[a, b, gave, got], [b, a, got, gave]]) {
    noteStageChange(state, x, y.name, adjust(x.rel, y.name, { trust: 2 }, state.t), `hat mit ${y.name} getauscht`);
    feel(x, 6, `hat mit ${y.name} getauscht`, state.t); stir(x, 'freude', 20, { about: y.name, why: `hat mit ${y.name} getauscht`, t: state.t });
    addEpisode(x.mem, { t: state.t, who: [y.name], kind: 'tausch', feeling: 25, dim: 'verlaesslich', event: id, text: `Ich habe mit ${y.name} getauscht: ${g.name} gegen ${t.name}.` });
  }
}

// Läuft jede Spielminute für den, der tauschen will (n) und den Angefragten (o).
export function runTausch(state, n, o, p) {
  if (state.t > p.until) return giveUp(state, p, n.name, `hat ${o.name} nicht angetroffen`, `${n.name} gibt den Tausch mit ${o.name} auf`);
  if (!(dist(n, o) < 70 && n.action !== 'sleep' && o.action !== 'sleep')) return;
  const give = n.items.find((i) => i.name === p.give.name && i.t === p.give.t), take = o.items.find((i) => i.name === p.take.name && i.t === p.take.t);
  if (!give || !take) return giveUp(state, p, n.name, give ? `hat gehört, dass ${o.name} ${take?.name ?? p.take.name} nicht mehr hat` : 'hat den eigenen Gegenstand nicht mehr', `${n.name} gibt den Tausch mit ${o.name} auf`);
  say(n, pick(state, [`Tauschen wir, ${o.name}? Ich hätte gern ${take.name}.`, `${o.name}, magst du ${take.name} gegen ${give.name} tauschen?`]), state, { akt: 'tausch', an: o.name, will: take.name, gebe: give.name });
  const a = answerTausch(state, n, o, give, take), cause = p.events[0]?.id ?? null;
  learnLikes(n, o, take.name, likes(o, take.name)); learnLikes(n, o, give.name, likes(o, give.name)); // Zu- oder Absage zeigt, wie der andere dazu steht
  if (a.result === 'tausch') {
    n.items.splice(n.items.indexOf(give), 1); o.items.splice(o.items.indexOf(take), 1); addItem(n, take); addItem(o, give);
    const id = emit(state, { type: 'tausch', actor: n.name, about: o.name, cause, reason: p.reason, text: `${n.name} tauscht mit ${o.name}: ${give.name} gegen ${take.name}` });
    p.events.push({ type: 'tausch', id }); stat(state, 'tausch');
    fairTrade(state, n, o, p, id, give, take);
    say(o, pick(state, ['Abgemacht!', 'Gut, tauschen wir.']), state, { akt: 'ja', an: n.name });
    return endPlan(state, p, 'erfüllt');
  }
  if (a.result === 'geschenk') {
    o.items.splice(o.items.indexOf(take), 1); addItem(n, take);
    const id = emit(state, { type: 'geschenk', actor: o.name, about: n.name, cause, reason: a.reason, text: `${o.name} schenkt ${n.name} ${ITEM_TEXT[take.name]}` });
    p.events.push({ type: 'geschenk', id }); stat(state, 'tauschGeschenk');
    applyEffects(state, { owner: o.name, target: n.name, item: take.name, place: null, events: p.events }, 'geschenk'); // wie ein Geschenk
    say(o, `Nimm ${take.name}, ${n.name}, ich schenke ihn dir.`, state, { akt: 'schenken', an: n.name, ding: take.name });
    return endPlan(state, p, 'erfüllt');
  }
  const id = plog(state, p, 'absage', o.name, a.reason, `${o.name} lehnt den Tausch mit ${n.name} ab`, cause, n.name);
  stat(state, 'tauschAbsage');
  noteStageChange(state, n, o.name, adjust(n.rel, o.name, { affection: -1 }, state.t), `wurde von ${o.name} beim Tausch abgewiesen`);
  addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'absage', feeling: -8, event: id, text: `${o.name} wollte nicht mit mir tauschen.` });
  say(o, pick(state, ['Lieber nicht.', 'Den behalte ich.']), state, { akt: 'nein', an: n.name });
  endPlan(state, p, 'abgesagt');
}

// Gemeinsames Ritual (Andacht): Wenn mindestens drei an einen Glauben glauben, lädt der Überzeugteste die anderen ein.
// Ablauf wie bei einem Fest, aber ohne Kosten. Nichtgläubige werden nur eingeladen, wenn sie den Einladenden sehr mögen, und dürfen absagen.
import { adjust, peekRelation } from './relations.js';
import { feel } from './influence.js';
import { stir } from './inner.js';
import { addEpisode } from './memory.js';
import { answerInvite } from './plans.js';
import { plog, giveUp } from './planning.js';
import { makeGathering, gatherStep, names } from './gathering.js';
import { living, beliefById, claimOf, bump, glaubeStat, DAY, RITUAL_MIN } from './glaube.js';

export const ANDACHT_PAUSE = 6 * DAY, ANDACHT_MIN_FOLLOWERS = 3, HOST_MIN = 50, OUTSIDER_AFFECTION = 40, GAIN = 8;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Wunsch des Überzeugtesten, die anderen zur Andacht zu laden (target = der zweitüberzeugteste Anhänger)
export function andachtWish(state, n, o) {
  for (const b of living(state)) {
    const f = Object.entries(b.followers).sort((x, y) => y[1] - x[1]);
    if (f.length < ANDACHT_MIN_FOLLOWERS || f[0][0] !== n.name || f[0][1] < HOST_MIN || state.t - (b.andachtAt ?? -Infinity) < ANDACHT_PAUSE) continue;
    return f[1][0] === o.name ? { strength: 0.5 + 0.3 * clamp(f[0][1] / 100, 0, 1), target: o.name, reason: `ist überzeugt, dass ${claimOf(b)}, und will mit den anderen Anhängern gemeinsam innehalten`, plan: { beliefId: b.id, place: b.ritual.action === 'social' ? 'social' : 'relax' } } : null;
  }
  return null;
}
export const makeAndacht = (state) => makeGathering(state, 'relax');

const cfg = (state, p) => {
  const b = beliefById(state, p.beliefId);
  return {
    inviteText: `zu einer gemeinsamen Andacht ${b?.ritual.place ?? 'im Park'}`, minGuests: 2, noun: 'andacht',
    say: (o) => `${o.name}, wollen wir ${b?.ritual.place ?? 'im Park'} gemeinsam innehalten?`,
    eligible: (x) => !!b && !x.glaube.skeptic[b.id] && (b.followers[x.name] >= RITUAL_MIN || (b.followers[x.name] == null && peekRelation(state.npcs.find((h) => h.name === p.owner).rel, x.name).affection >= OUTSIDER_AFFECTION)),
    accept: (st, plan, o, host) => (b?.followers[o.name] == null && peekRelation(o.rel, host.name).affection < OUTSIDER_AFFECTION
      ? { accepted: false, reason: `hat mit dem Glauben nichts zu tun und mag ${host.name} nicht genug, um mitzukommen` } : answerInvite(st, { ...plan, kind: 'fest' }, o, host)),
    hold: (st, host, here, gone, plan) => hold(st, host, here, plan, b),
  };
};
export const runAndacht = (state, n, o, p) => gatherStep(state, n, p, cfg(state, p));

function hold(state, host, here, p, b) {
  if (!b) return giveUp(state, p, host.name, 'der Glaube besteht nicht mehr, an den die Andacht erinnern sollte', `${host.name} muss die Andacht absagen`); // der Glaube starb zwischen Einladung und Andacht
  const all = [host, ...here], ids = here.map((g) => g.name);
  const id = plog(state, p, 'andacht', host.name, `ist überzeugt, dass ${claimOf(b)}, und hat die anderen eingeladen, ${b.ritual.place} gemeinsam innezuhalten`, `${host.name} hält mit ${names(ids)} ${b.ritual.place} eine Andacht: „${b.saying}“`, p.events.at(-1)?.id ?? null);
  b.andachtAt = state.t; glaubeStat(state, 'andacht');
  for (const x of all) {
    if (b.followers[x.name] != null) bump(state, x, b, GAIN, state.t);
    stir(x, 'freude', 30, { about: host.name, why: 'hat gemeinsam innegehalten', t: state.t }); feel(x, 6, 'hat an einer Andacht teilgenommen', state.t);
    for (const y of all) if (y !== x) adjust(x.rel, y.name, { familiarity: 2 }, state.t);
    addEpisode(x.mem, { t: state.t, place: p.place, who: all.filter((y) => y !== x).map((y) => y.name), kind: 'andacht', feeling: 35, event: id, text: `Wir haben ${b.ritual.place} gemeinsam innegehalten: ${b.saying}` });
  }
  return id;
}
export { hold as holdAndacht }; // für Tests

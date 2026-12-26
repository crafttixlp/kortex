// Vorhaben und Besitz: Einladungen, Treffen und Geschenke zwischen Bewohnern.
import { dist, clamp, fmtTime } from './world.js';
import { pick } from './rng.js';
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { findWish, makePlan, answerInvite, planEffects, retime, SHARED_ACTIONS, ITEMS, AT, DEST, hourText } from './plans.js';
import { lessonWeight } from './learning.js';
import { attitudeBias, nudge, feel } from './influence.js';
import { adjust, peekRelation } from './relations.js';
import { teach, experience } from './lessons.js';
import { noteStageChange } from './social.js';
import { stir, innerHour } from './inner.js';
import { npcNamed, say } from './util.js';
import { addItem, likes } from './village.js';
import { runVerkauf } from './handel.js';
import { runLeihe, stepDebts } from './leihe.js';
import { flow, learnLikes, econStat } from './economy.js';
import { runFest } from './fest.js';
import { runTausch } from './tausch.js';
import { runKandidatur } from './wahl.js';
import { runSchlichtung } from './schlichtung.js';
import { runAndacht } from './ritual.js';
import { runAbstimmung } from './abstimmung.js';
import { afterNoShow } from './verstoss.js';
import { maybeSecret } from './geheimnis.js';
import { whiteLie } from './luege.js';
import { runTrauerfeier } from './abschied.js';
import { liebeEffects, liebeNoShow, liebeAbsage } from './liebe.js';
import { afterTreffen } from './paar.js';

const near = (a, b) => dist(a, b) < 70;
const present = (p, x) => x.arrived && x.action === p.place;
export const NOSHOW = {
  sleep: 'war zu müde und ist schlafen gegangen', eat: 'ist lieber essen gegangen', work: 'ist lieber arbeiten gegangen',
  social: 'ist lieber plaudern gegangen', relax: 'ist lieber in den Park gegangen', wander: 'ist stattdessen herumgebummelt',
  pflege: 'hat sich um eine kranke Person gekümmert', hobby: 'ist lieber dem Hobby nachgegangen', avoid: 'ist jemandem aus dem Weg gegangen', greet: 'wollte lieber jemanden begrüßen',
};

const STILL_FEIERTAG = new Set(['einladung', 'zusage', 'absage', 'kauf']);
export function plog(state, p, type, actor, reason, text, cause, about = null) {
  if (p.feiertag && STILL_FEIERTAG.has(type) && (type !== 'einladung' || p.eingeladen)) return p.events.at(-1)?.id ?? null;
  if (p.feiertag && type === 'einladung') p.eingeladen = 1; // die erste Einladung bleibt im Protokoll: sie hält den Vorschlag als Ursache des Festes am Leben
  // Feiertage des Jahreslaufs: weitere Einladungen, Zu- und Absagen und der Einkauf stehen im Fest-Ereignis, nicht einzeln im Protokoll
  const id = emit(state, { type, actor, about, reason, text, cause: cause === undefined ? (p.events.at(-1)?.id ?? null) : cause });
  p.events.push({ type, id });
  return id;
}

export function learnFromPlan(state, p, ev, opts, owner, other) {
  const cause = p.events.at(-1)?.id ?? null;
  if (ev === 'absage') feel(owner, -3, `wurde von ${other.name} abgewiesen`, state.t);
  if (ev === 'absage') stir(owner, 'trauer', 12, { about: other.name, why: `wurde von ${other.name} abgewiesen`, t: state.t });
  if (ev === 'absage') teach(state, owner, { kind: 'korb', key: other.name, good: false }, `wurde von ${other.name} abgewiesen`, cause);
  if (ev === 'zusage' && lessonWeight(owner, 'korb', other.name) < 0) teach(state, owner, { kind: 'korb', key: other.name, good: true }, `hat erlebt, dass ${other.name} diesmal zugesagt hat`, cause);
  if (ev === 'treffen') {
    for (const [x, y] of [[owner, other], [other, owner]]) {
      nudge(x, 'geselligkeit', 2); feel(x, 6, `hat sich mit ${y.name} getroffen`, state.t);
      stir(x, 'freude', 40, { about: y.name, why: `hat sich mit ${y.name} getroffen`, t: state.t });
      teach(state, x, { kind: 'verlass', key: y.name, good: true }, `hat erlebt, dass ${y.name} zur Verabredung kommt`, cause);
      teach(state, x, { kind: 'ort', key: p.place, good: true }, `hat sich ${AT[p.place]} wohlgefühlt`, cause);
      experience(state, x, y.name, true, cause);
    }
  }
  if (ev === 'geschenk') {
    experience(state, other, owner.name, true, cause);
    if (p.item && !p.cash && likes(other, p.item) < 0.4) whiteLie(state, other, owner, { kind: 'lob', claim: 'Das Geschenk gefällt mir sehr!', fact: `${other.name} mag das Geschenk von ${owner.name}`, truth: `${other.name} mag ${p.item} kaum`, sub: `${other.name} ${p.item} kaum mochte`, item: p.item, cause });
    nudge(other, 'geben', 3); nudge(owner, 'geben', 1);
    feel(other, 8, `hat von ${owner.name} ein Geschenk bekommen`, state.t); feel(owner, 3, `hat ${other.name} etwas geschenkt`, state.t);
    stir(other, 'dankbarkeit', 40, { about: owner.name, why: `hat von ${owner.name} ein Geschenk bekommen`, t: state.t });
    stir(other, 'freude', 25, { about: owner.name, why: `hat von ${owner.name} ein Geschenk bekommen`, t: state.t });
  }
  if (ev === 'noshow') {
    const [gone, waiter] = opts.absent === 'owner' ? [owner, other] : [other, owner];
    teach(state, waiter, { kind: 'verlass', key: gone.name, good: false }, `hat vergeblich auf ${gone.name} gewartet`, cause);
    teach(state, waiter, { kind: 'ort', key: p.place, good: false }, `wurde ${AT[p.place]} versetzt`, cause);
    experience(state, waiter, gone.name, false, cause);
    feel(waiter, -12, `wurde von ${gone.name} versetzt`, state.t);
    stir(waiter, 'aerger', 35, { about: gone.name, why: `wurde von ${gone.name} versetzt`, t: state.t });
    stir(waiter, 'trauer', 20, { about: gone.name, why: `wurde von ${gone.name} versetzt`, t: state.t });
    if (gone.action === 'sleep' || gone.needs.energy < 25) teach(state, gone, { kind: 'vorsorge-schlaf', key: 'sleep', good: true }, `hat vor Müdigkeit eine Verabredung verpasst`, cause);
    else maybeSecret(state, gone, 'versetzt', { about: waiter.name, fact: `${gone.name} hat ${waiter.name} bei der Verabredung ${AT[p.place]} absichtlich versetzt`, eventId: cause }); // nicht aus Not: das will man lieber verbergen
    (waiter.geh.waited ??= {})[gone.name] = { t: state.t, ev: cause };
    afterNoShow(state, gone, waiter, cause, NOSHOW[gone.action] ?? 'ist nicht gekommen');
  }
}

export function applyEffects(state, p, ev, opts = {}) {
  const owner = npcNamed(state, p.owner), other = npcNamed(state, p.target);
  const eff = planEffects(ev, p, { ...opts, rels: { owner: peekRelation(owner.rel, other.name), other: peekRelation(other.rel, owner.name) } });
  for (const [role, who, partner] of [['owner', owner, other], ['other', other, owner]]) {
    const e = eff[role];
    if (!e) continue;
    if (e.delta) noteStageChange(state, who, partner.name, adjust(who.rel, partner.name, e.delta, state.t), e.why);
    addEpisode(who.mem, { t: state.t, place: p.place, who: [partner.name], kind: e.kind, feeling: e.feeling, text: e.text, event: p.events.at(-1)?.id ?? null, dim: e.dim ?? null });
  }
  if (ev === 'geschenk' && !p.cash && p.item) learnLikes(owner, other, p.item, likes(other, p.item)); // an der Freude sieht man, was jemand mag
  learnFromPlan(state, p, ev, opts, owner, other);
  liebeEffects(state, p, ev, owner, other);
  if (ev === 'noshow') liebeNoShow(state, opts.absent === 'owner' ? owner : other, opts.absent === 'owner' ? other : owner); // wer versetzt wird, liebt weniger
  if (ev === 'absage') liebeAbsage(state, owner, other);
}

export function endPlan(state, p, status) {
  const owner = npcNamed(state, p.owner);
  p.status = status; owner.plan = null; owner.lastPlanEnd = state.t;
  for (const x of state.npcs) x.invites = x.invites.filter((id) => id !== p.id);
  state.plans.push(p);
  if (state.plans.length > 40) state.plans.shift();
  const st = ((state.planStats ??= {})[p.kind] ??= {});
  st[status] = (st[status] || 0) + 1;
}

export function giveUp(state, p, actor, reason, text) {
  const id = plog(state, p, 'vorhaben-gescheitert', actor, reason, text);
  endPlan(state, p, 'gescheitert');
  return id;
}

export function invite(state, n, o, p) {
  p.status = 'eingeladen'; retime(state, p);
  const h = hourText(p.at);
  plog(state, p, 'einladung', n.name, p.reason, `${n.name} lädt ${o.name} ${DEST[p.place]} ein (${fmtTime(p.at)})`, undefined, o.name);
  say(n, pick(state, [`Hast du um ${h} Zeit? Ich bin ${AT[p.place]}.`, `Wollen wir uns um ${h} ${AT[p.place]} treffen, ${o.name}?`, `Komm doch um ${h} ${DEST[p.place]}, ${o.name}!`]), state, { akt: 'treffen', an: o.name, zeit: h, wo: AT[p.place], wohin: DEST[p.place] });
  const a = answerInvite(state, p, o, n);
  plog(state, p, a.accepted ? 'zusage' : 'absage', o.name, a.reason, a.accepted ? `${o.name} sagt ${n.name} zu` : `${o.name} sagt ${n.name} ab`, undefined, n.name);
  applyEffects(state, p, a.accepted ? 'zusage' : 'absage');
  if (a.accepted) {
    p.status = 'zugesagt'; o.invites.push(p.id);
    say(o, pick(state, ['Gerne, bis dann!', 'Klar, ich komme!', 'Ja, das passt mir gut.']), state, { akt: 'zusage', an: n.name });
  } else {
    say(o, pick(state, ['Heute lieber nicht.', 'Tut mir leid, ich kann nicht.', 'Ein andermal vielleicht.']), state, { akt: 'absage', an: n.name });
    if (/lieber/.test(a.reason)) whiteLie(state, o, n, { kind: 'ausrede', claim: 'Ich habe leider keine Zeit.', fact: `${o.name} hat keine Zeit`, truth: `${o.name} hatte Zeit, wollte aber lieber allein sein`, sub: `${o.name} Zeit gehabt hätte`, excuse: 'Zeitmangel', cause: p.events.at(-1)?.id });
    endPlan(state, p, 'abgesagt');
  }
}

export function runTreffen(state, n, o, p) {
  const t = state.t;
  if (p.status === 'gefasst') {
    if (t > p.created + 2 * 1440) giveUp(state, p, n.name, `hat ${o.name} nicht angetroffen`, `${n.name} hat ${o.name} nicht angetroffen und gibt das Vorhaben auf`);
    else if (n.arrived && o.arrived && n.action === o.action && SHARED_ACTIONS.includes(n.action) && near(n, o)) invite(state, n, o, p);
  } else if (p.status === 'zugesagt' && t >= p.at - 30 && present(p, n) && present(p, o) && near(n, o)) {
    p.status = 'läuft';
    plog(state, p, 'treffen', n.name, `hat sich mit ${o.name} verabredet und ist gekommen`, `${n.name} und ${o.name} treffen sich ${AT[p.place]}`, undefined, o.name);
    applyEffects(state, p, 'treffen');
    say(n, pick(state, ['Schön, dass du da bist!', 'Da bist du ja!', 'Na, pünktlich!']), state, { akt: 'ankunft', an: o.name });
    say(o, pick(state, ['Schön, dich zu sehen!', 'Hier bin ich!', 'Das war eine gute Idee.']), state, { akt: 'ankunft', an: n.name });
    for (const x of [n, o]) x.needs.social = clamp(x.needs.social + 20, 0, 100);
    afterTreffen(state, p, n, o, p.events.at(-1)?.id ?? null); // bei einem Treffen zu zweit kann die Frage nach einem Paar kommen
  } else if (t >= p.until) {
    if (p.status === 'läuft') return endPlan(state, p, 'erfüllt');
    const gone = [n, o].filter((x) => !present(p, x)), who = gone[0] || n;
    const reason = gone.length ? (who.action === p.place ? 'war noch unterwegs' : NOSHOW[who.action]) : `hat ${o.name} ${AT[p.place]} nicht gefunden`;
    plog(state, p, 'vorhaben-gescheitert', who.name, reason, `${who.name} ist nicht zum Treffen mit ${who === n ? o.name : n.name} gekommen`, undefined, who === n ? o.name : n.name);
    if (gone.length === 1) applyEffects(state, p, 'noshow', { absent: who === n ? 'owner' : 'other' });
    endPlan(state, p, 'gescheitert');
  }
}

export function runGeschenk(state, n, o, p) {
  if (state.t > p.until) return giveUp(state, p, n.name, p.item ? `hat ${o.name} nicht angetroffen` : 'ist nicht zur Bäckerei gekommen', `${n.name} gibt das Geschenk für ${o.name} auf`);
  if (!p.item) {
    if (!(n.arrived && n.action === 'eat')) return;
    if (n.money < 8) {
      const id = giveUp(state, p, n.name, 'hatte nicht mehr genug Geld', `${n.name} kann das Geschenk für ${o.name} nicht bezahlen`);
      return teach(state, n, { kind: 'vorsorge-geld', key: 'work', good: true }, `konnte ${o.name} kein Geschenk bezahlen (${Math.round(n.money)} €)`, id);
    }
    p.item = pick(state, Object.keys(ITEMS)); if (n.money > 150) p.item = 'Kuchen'; // wer genug hat, nimmt das Schönere
    p.itemAt = state.t; p.status = 'läuft';
    flow(state, n, -8); addItem(n, { name: p.item, from: n.name, t: state.t });
    plog(state, p, 'kauf', n.name, `will ${o.name} etwas schenken`, `${n.name} kauft ${ITEMS[p.item]} für ${o.name}`, p.events[0].id, o.name);
    n.lock = 0;
  } else if (near(n, o) && n.action !== 'sleep' && o.action !== 'sleep') {
    const i = p.cash ? 0 : n.items.findIndex((x) => x.name === p.item && x.t === p.itemAt);
    if (i < 0 || (p.cash && n.money < p.cash + 40)) return giveUp(state, p, n.name, 'hat das Geschenk nicht mehr', `${n.name} hat nichts mehr für ${o.name}`);
    if (p.cash) { n.money -= p.cash; o.money += p.cash; econStat(state, 'geldgeschenke'); } else addItem(o, ...n.items.splice(i, 1));
    plog(state, p, 'geschenk', n.name, p.cash ? p.reason : `will ${o.name} eine Freude machen`, `${n.name} schenkt ${o.name} ${p.cash ? p.item : ITEMS[p.item]}`, p.events[0].id, o.name);
    applyEffects(state, p, 'geschenk');
    say(n, pick(state, [`Für dich, ${o.name}!`, 'Hier, das habe ich für dich.', 'Eine kleine Freude für dich!']), state, { akt: 'geschenk', an: o.name });
    say(o, pick(state, [`Oh, danke, ${n.name}!`, 'Das wäre doch nicht nötig gewesen!', 'Wie lieb von dir!']), state, { akt: 'dank', an: n.name });
    endPlan(state, p, 'erfüllt');
  }
}

// Läuft jede Spielminute: laufende Vorhaben voranbringen und einmal pro Stunde nach neuen Wünschen sehen.
export function stepPlans(state) {
  const hour = Math.floor(state.t / 60);
  if (state.debts?.length) stepDebts(state);
  for (const n of state.npcs) {
    if (n.plan) {
      const o = npcNamed(state, n.plan.target);
      ({ treffen: runTreffen, geschenk: runGeschenk, tausch: runTausch, fest: runFest, verkauf: runVerkauf, leihe: runLeihe, kandidatur: runKandidatur, schlichtung: runSchlichtung, andacht: runAndacht, abstimmung: runAbstimmung, trauerfeier: runTrauerfeier })[n.plan.kind](state, n, o, n.plan);
    }
    if (n.innerHour !== hour) { n.innerHour = hour; innerHour(state, n); }
    if (n.wishHour === hour) continue;
    n.wishHour = hour;
    const wish = n.action === 'sleep' ? null : findWish(state, n, state.npcs, attitudeBias(n, 'geben'));
    if (!wish) continue;
    const p = n.plan = makePlan(state, n, wish);
    if (p.kind === 'geschenk') n.giftAt[p.target] = state.t;
    if (p.kind === 'tausch') (n.tauschAt ??= {})[p.target] = state.t;
    if (p.kind === 'verkauf') (n.verkaufAt ??= {})[p.target] = state.t;
    if (p.kind === 'leihe') (n.leiheAt ??= {})[p.target] = (n.leiheAt['*'] = state.t);
    const text = { geschenk: `${p.target} etwas zu schenken`, tausch: `mit ${p.target} zu tauschen`, verkauf: `${p.target} ${p.goods?.name ?? 'etwas'} zu verkaufen`, leihe: `${p.target} um Geld zu bitten`, fest: `ein Fest ${AT[p.place]} zu geben (${fmtTime(p.at)})`, treffen: `${p.target} ${DEST[p.place]} einzuladen`, kandidatur: 'für das Amt der Dorfstimme zu kandidieren', schlichtung: `zwischen ${p.target} und ${p.other} zu vermitteln`, andacht: 'mit den anderen Anhängern gemeinsam innezuhalten', abstimmung: 'das Dorf über eine Regel abstimmen zu lassen', trauerfeier: `zur Trauerfeier für ${p.deceased} einzuladen` }[p.kind];
    plog(state, p, 'vorhaben', n.name, wish.reason, `${n.name} nimmt sich vor, ${text}`, null, ['fest', 'kandidatur', 'andacht', 'abstimmung', 'trauerfeier'].includes(p.kind) ? null : p.target);
    if (p.kind === 'fest') addEpisode(n.mem, { t: state.t, who: [], kind: 'fest', feeling: 20, text: 'Ich habe mir vorgenommen, ein Fest zu geben.', event: p.events[0].id });
  }
}

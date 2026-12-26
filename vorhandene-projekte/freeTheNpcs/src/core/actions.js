// Handlungen und Entscheidungen: Jede Handlung bekommt einen Nutzenwert, die beste gewinnt.
import { PLACES, HOMES, W, hourOf, dayOf, dist } from './world.js';
import { rnd } from './rng.js';
import { emit } from './events.js';
import { SHARED_ACTIONS, planBonus } from './plans.js';
import { lessonText, findLesson, scoreBias, avoidDistance } from './learning.js';
import { activity, pickActivity, gernVerb } from './hobbies.js';
import { attitudeBias } from './influence.js';
import { feelBias, goalBias, habitBias } from './inner.js';
import { peekRelation, stageOf } from './relations.js';
import { opinionOf, say, MEAL_COST } from './util.js';
import { debtBias } from './economy.js';
import { glaubeBias } from './glaube.js';
import { rechtBias } from './verstoss.js';
import { workFactor, isKind, moneyFor } from './leben.js';
import { paarBonus } from './paar.js';
import { careBonus } from './kind.js';
import { gesundheitBias, pflegeHome } from './gesundheit.js';
import { tierBias } from './tier.js';
import { ortOf } from './beruf-katalog.js';
import { dorfBias } from './dorf-wirkung.js';
import { menschBias, zwiespalt } from './menschlich.js';
import { gehirnSehen, gehirnWahl, gehirnWechsel } from './gehirn/index.js';
import { m2Scores } from './menschlich2.js';
import { m3Nutzen } from './menschlich3.js';
import { weltteileNutzen } from './weltteile.js';
import { erfindenAn, waehleErfindung } from './erfinden.js';
import { entdeckenWahl, entdeckenWechsel } from './entdecken/index.js';
import { rauschBias } from './rausch.js';
import { eigeneWahl } from './eigentat.js';
import { essVorrat } from './natur-ernte.js';

export const NEED_LABELS = { hunger: 'Sattheit', energy: 'Energie', social: 'Kontakte', fun: 'Spaß' };

// Jede Handlung nennt ihren Ort, einen Gedanken und den Grund, aus dem ein Bewohner sie wählt.
export const ACTIONS = {
  eat: {
    label: 'Essen', place: () => PLACES.baeckerei, where: 'in der Bäckerei',
    thought: (n) => (n.needs.hunger < 25 ? 'Mir knurrt der Magen, schnell zur Bäckerei.' : 'Ein Brötchen wär jetzt gut.'),
    reason: (n) => `hat Hunger (Sattheit ${Math.round(n.needs.hunger)})`,
  },
  sleep: {
    label: 'Schlafen', place: (n) => HOMES[n.home],
    thought: () => 'Ich bin müde, ab nach Hause.',
    reason: (n) => `ist müde (Energie ${Math.round(n.needs.energy)})`,
  },
  work: {
    label: 'Arbeiten', place: (n) => PLACES[ortOf(n)], where: 'im Büro', // der Ort hängt vom Beruf ab (siehe whereOf)
    thought: (n) => (n.money < 20 ? 'Ich brauche Geld, also ins Büro.' : 'Die Arbeit ruft.'),
    reason: (n) => (n.money < 20 ? `braucht Geld (${Math.round(n.money)} €)` : 'will die Arbeit erledigen'),
  },
  social: {
    label: 'Plaudern', place: () => PLACES.platz, where: 'am Marktplatz',
    thought: () => 'Mal sehen, wer am Marktplatz ist.',
    reason: (n) => `sucht Gesellschaft (Kontakte ${Math.round(n.needs.social)})`,
  },
  relax: {
    label: 'Entspannen', place: () => PLACES.park, where: 'im Park',
    thought: () => 'Ein bisschen Ruhe im Park.',
    reason: (n) => `will sich erholen (Spaß ${Math.round(n.needs.fun)})`,
  },
  hobby: {
    label: 'Hobby', where: 'beim Hobby',
    place: (n) => { const a = activity(n.action === 'hobby' && n.doing ? n.doing : n.hobbyPick); return a ? ACTIONS[a.place].place(n) : null; },
    thought: (n) => ((n.hobbies[n.doing] ?? n.erfinden?.kann?.[n.doing])?.tries ? `Zeit für ${activity(n.doing).label}.` : `Ich probiere mal ${activity(n.doing).label} aus.`),
    reason: (n) => { const a = activity(n.doing), r = n.hobbies[n.doing] ?? n.erfinden?.kann?.[n.doing]; return r?.tries ? `${gernVerb(a)} (Zuneigung zum Hobby ${Math.round(r.liking)})` : `will ${a.label} ausprobieren`; },
  },
  wander: {
    label: 'Bummeln', place: () => null,
    thought: () => 'Ich lass mich treiben.',
    reason: () => 'hat gerade nichts Dringendes vor',
  },
  pflege: {
    label: 'Pflegen', place: (n) => pflegeHome(n), where: 'beim Kranken',
    thought: (n) => `Ich schaue nach ${n.pflegeBei}.`,
    reason: (n) => `macht sich auf den Weg zu ${n.pflegeBei}, um der kranken Person beizustehen`,
  },
  avoid: {
    label: 'Ausweichen', place: () => null,
    thought: () => 'Bloß weg, ich bin eben geschubst worden!',
    reason: (n) => `will dir aus dem Weg gehen (Meinung ${Math.round(opinionOf(n))})`,
  },
  greet: {
    label: 'Zu dir gehen', place: () => null,
    thought: () => 'Oh, da ist ja jemand, den ich mag!',
    reason: (n) => `mag dich und will dich begrüßen (Meinung ${Math.round(opinionOf(n))})`,
  },
};

// Wo man eine Handlung ausführt, für Texte: beim Arbeiten nach dem Beruf
const WERK_WO = { buero: 'im Büro', baeckerei: 'in der Bäckerei', park: 'im Park', platz: 'am Marktplatz' };
export const whereOf = (n, a) => (a === 'work' ? WERK_WO[ortOf(n)] : ACTIONS[a].where);
export const LOGGED_ACTIONS = ['eat', 'work', 'sleep', 'social', 'relax', 'hobby', 'avoid', 'greet', 'pflege'];
export const HOBBY_WEIGHT = 1, LEISURE_VARIETY = 0.15, COMPANY_DRIVE = 0.04, FULL = 85;
// Wer genug Geld hat, arbeitet weniger: Faktor 1 bis 160 €, dann linear auf 0,3 bei 360 €, weiter auf 0,05 bei 560 €.
// So bleibt das Vermögen von selbst unter der Dorfgrenze von 600 € (gemessen vorher: Höchstwert je Dorf 225 bis 715 €, einzelne Ausreißer durch Beförderung und Ziele).
export const workDrive = (money) => 1 - 0.7 * Math.min(1, Math.max(0, (money - 160) / 200)) - 0.25 * Math.min(1, Math.max(0, (money - 360) / 200));
// Wer wenig hat, will etwas zurücklegen, bis es für drei Tage Essen reicht (90 €, also auch über das Wochenende ohne Arbeit); vorher 0,15 bis 60 €: Geringverdiener lebten von der Hand in den Mund.
export const WORK_BUFFER = 4, WORK_STAY = 1.6, POOR_DRIVE = 0.4, POOR_RANGE = 90, BROKE_HUNGER = 0.9; // wer hungrig und pleite ist, arbeitet, damit er essen kann
export const urgency = (v) => Math.pow(1 - v / 100, 1.6);

// ---------- Entscheiden: die Handlung mit dem höchsten Nutzenwert gewinnt ----------
export function score(state, n) {
  const h = hourOf(state.t), weekday = dayOf(state.t) < 5, s = {}, nd = n.needs, pd = dist(n, state.player);
  const night = h >= 22 || h < n.wake, op = opinionOf(n);
  const mealtime = (h >= 7 && h < 8.5) || (h >= 12 && h < 13.5) || (h >= 18 && h < 19.5);
  s.eat = moneyFor(state, n) >= MEAL_COST || essVorrat(state, n) ? urgency(nd.hunger) * 1.3 * n.w.eat + (mealtime ? 0.18 : 0) : 0;
  s.sleep = urgency(nd.energy) * n.w.sleep + (night ? 0.75 : 0) + (h >= 1 && h < 5 ? 0.6 : 0);
  s.work = weekday && h >= 8 && h < 17 ? (0.42 * n.w.work * workFactor(n) + (n.money < 20 ? 0.3 : 0) + POOR_DRIVE * Math.max(0, Math.min(1, (POOR_RANGE - n.money) / POOR_RANGE)) + (n.money < MEAL_COST ? 0.25 + BROKE_HUNGER * urgency(nd.hunger) : 0) - (nd.energy < 20 ? 0.3 : 0) + (n.action === 'work' && n.arrived && n.money < WORK_BUFFER * MEAL_COST ? WORK_STAY : 0)) * workDrive(n.money) : 0; // Lust zu arbeiten: Jugendliche und Ältere weniger; wer Geld braucht, arbeitet gleich viel (Kinder gar nicht, siehe unten)
  const free = !night && !(weekday && h >= 8 && h < 17 && n.w.work >= 0.8), pick = free ? pickActivity(state, n, undefined, (id) => goalBias(n, 'tryScore', { id })) : null;
  s.social = (urgency(nd.social) * (night ? 0.3 : 1) + (free ? COMPANY_DRIVE : 0)) * n.w.social; // in der Freizeit zieht es einen auch ohne Not zu anderen
  s.relax = urgency(nd.fun) * n.w.relax * (night ? 0.3 : 1);
  n.hobbyPick = pick?.id ?? null;
  s.hobby = pick ? urgency(nd.fun) * n.w.relax * HOBBY_WEIGHT * (0.25 + pick.v + (n.hobby ? 0 : 0.12)) : 0;
  if (n.action !== 'relax' && n.action !== 'hobby') { // Abwechslung: nach dem einen reizt das andere
    if (n.lastLeisure === 'relax' && s.hobby > 0) s.hobby += LEISURE_VARIETY;
    if (n.lastLeisure === 'hobby') s.relax += LEISURE_VARIETY / 2;
  }
  if (s.work > 0) s.work += attitudeBias(n, 'arbeit') + goalBias(n, 'work') + debtBias(state, n); // Haltungen, Gefühle und Ziele: kleine Verschiebungen
  if (s.social > 0) s.social += attitudeBias(n, 'geselligkeit') + feelBias(n, 'social');
  if (s.relax > 0) s.relax += feelBias(n, 'relax');
  if (s.eat > 0 && nd.hunger > 30) s.eat += goalBias(n, 'eat');
  s.wander = 0.08;
  const fremde = attitudeBias(n, 'fremde');
  s.avoid = op < -25 && pd < avoidDistance(n) + feelBias(n, 'avoid') - 200 * fremde ? 0.6 + -op / 100 : 0;
  s.greet = op > 30 && pd < 130 && pd > 28 && !night ? 0.25 + urgency(nd.social) * 0.8 + op / 250 : 0;
  if (n.curious && pd < 90 && op > -10 && !night) s.greet = Math.max(s.greet, 0.3);
  if (s.greet > 0) s.greet += fremde;
  // Gelerntes verschiebt Nutzenwerte leicht; n.bias merkt sich, wie stark und wegen welcher Lehre (für die Begründung in decide).
  n.bias = {};
  if (n.lessons?.length) {
    const ctx = { hour: h, hunger: nd.hunger, working: s.work > 0 };
    for (const k of ['eat', 'sleep', 'work', 'social', 'relax', 'greet']) {
      const b = s[k] > 0 ? scoreBias(n, k, ctx) : null;
      if (b?.v) { s[k] += b.v; n.bias[k] = { v: b.v, text: lessonText(b.lesson) }; }
    }
    if (s.avoid > 0 && pd >= 110) n.bias.avoid = { v: s.avoid, text: findLesson(n, 'fremder', 'Du') ? lessonText(findLesson(n, 'fremder', 'Du')) : 'mag dich nicht' };
  }
  // Wer dort ist, zählt mit: Freunde ziehen an, wen man nicht mag, den meidet man.
  n.pull = {};
  const goalMate = n.goal?.target && state.npcs.find((o) => o.name === n.goal.target);
  for (const k of SHARED_ACTIONS) {
    if (s[k] <= 0) continue;
    let friends = 0, foes = 0, best = null, bestAffection = 0;
    for (const o of state.npcs) {
      if (o === n || o.action !== k || !o.arrived) continue;
      const r = peekRelation(n.rel, o.name), stage = stageOf(r);
      if (stage === 'freund' || stage === 'enger-freund') { friends++; if (r.affection > bestAffection) { bestAffection = r.affection; best = o.name; } }
      else if (stage === 'abneigung' || stage === 'feindschaft') foes++;
    }
    s[k] += 0.12 * Math.min(2, friends) - 0.1 * Math.min(2, foes);
    if (best) n.pull[k] = best;
    if (goalMate && goalMate.action === k && goalMate.arrived && goalBias(n, 'pull', { who: goalMate.name })) { s[k] += goalBias(n, 'pull', { who: goalMate.name }); n.pull[k] ??= goalMate.name; }
  }
  for (const b of planBonus(state, n)) { s[b.action] += b.v; if (b.with) n.pull[b.action] = b.with; } // Verabredungen und Vorhaben
  for (const b of [...paarBonus(state, n), ...careBonus(state, n)]) if (s[b.action] > 0) { s[b.action] += b.v; n.pull[b.action] ??= b.with; } // Partner und kleine Kinder ziehen an
  if (isKind(n)) { s.work = 0; s.social = 0; s.avoid = 0; s.greet = 0; } // Kinder: essen, schlafen, spielen, bummeln
  gesundheitBias(state, n, s); tierBias(state, n, s); // Krankheit, Pflege und Tiere (Etappe 11d)
  m2Scores(state, n, s); // Wetter, Tagesform, Eigenheiten, Laune, vermutete Abneigung (menschlich2.js)
  m3Nutzen(state, n, s); // Krise, Prägung, Vermissen (menschlich3.js)
  weltteileNutzen(state, n, s); // Körpergefühl und Lieblingsding (weltteile.js)
  for (const k in s) if (s[k] > 0) s[k] += habitBias(n, h, k) + glaubeBias(state, n, k, h) + rechtBias(state, n, k, h) + dorfBias(state, n, k, h) + menschBias(n, k, state.t) + rauschBias(state, n, k); // Reue, Rat, Selbstbild; Verlangen, Rausch, Kater und Entzug; der gewohnte Tagesablauf, der eigene Glaube und die Dorfregeln
  // Entfernung kostet etwas, eine laufende Handlung bekommt einen Bonus (Trägheit).
  for (const k in s) {
    const p = ACTIONS[k].place(n);
    if (p) {
      const d = p.door || { x: p.x + p.w / 2, y: p.y + p.h / 2 };
      s[k] -= (dist(n, d) / W) * 0.08;
    }
    if (k === n.action) s[k] += n.arrived ? 0.1 : 0.3;
    if (k === 'eat' && n.action === 'eat' && n.arrived && nd.hunger < FULL) s[k] += 0.35; // erst aufessen, dann weiter
    s[k] = Math.max(0, s[k]);
  }
  return s;
}

export function decide(state, n) {
  n.scores = score(state, n);
  gehirnSehen(state, n); // Aufmerksamkeit und Gedanken (gehirn/)
  const busy = n.lock > 0 || (!n.arrived && n.target && n.lock > -60);
  if (busy && !(n.scores.avoid > 0 && n.action !== 'avoid')) return;
  gehirnWahl(state, n); // gelernte Verschiebung der Nutzenwerte (gehirn/)
  entdeckenWahl(state, n); // selbst Entdecktes verschiebt die Nutzenwerte (entdecken/)
  let best = 'wander', bestValue = -1;
  for (const k in n.scores) if (n.scores[k] > bestValue) { bestValue = n.scores[k]; best = k; }
  const tat = eigeneWahl(state, n, best, bestValue); // eine eigene Tätigkeit tritt selbst gegen die festen Handlungen an (eigentat.js, nur mit Eigensinn)
  if (tat) best = 'hobby';
  if (best === n.action) return;
  if (!planBonus(state, n).some((b) => b.action === best) && zwiespalt(state, n, best)) return; // innerer Widerspruch: kurz zögern, nur ohne Verabredung (zwiespalt.js)
  // Hat eine Lehre den Ausschlag gegeben (ohne sie gewänne eine andere Handlung)? Höchstens einmal am Tag nennen.
  let hint = '';
  const b = n.bias?.[best], day = Math.floor(state.t / 1440);
  if (b && b.v > 0 && n.hintDay !== day) {
    let plain = 'wander', pv = -1;
    for (const k in n.scores) { const v = n.scores[k] - (n.bias[k]?.v || 0); if (v > pv) { pv = v; plain = k; } }
    if (plain !== best) { hint = ` und hat gelernt: ${b.text}`; n.hintDay = day; }
  }
  if (n.action === 'hobby') n.doing = null;
  if (best === 'relax' || best === 'hobby') n.lastLeisure = best;
  if (best === 'hobby') n.doing = tat ? tat.id : pickActivity(state, n, () => rnd(state, 0, 0.2), (id) => goalBias(n, 'tryScore', { id }))?.id ?? n.hobbyPick;
  if (best === 'hobby' && !tat && erfindenAn(state)) waehleErfindung(state, n); // vielleicht lieber eine eigene oder gelernte Erfindung (erfinden.js)
  gehirnWechsel(state, n, best); // aus der vorigen Handlung lernen (gehirn/)
  entdeckenWechsel(state, n, best); // Abläufe und Gewohnheiten entdecken (entdecken/)
  n.action = best; n.arrived = false; n.target = null;
  n.lock = best === 'avoid' ? 20 : best === 'greet' ? 15 : 30;
  const plan = tat ? null : planBonus(state, n).find((b) => b.action === best && b.v >= 0.8); // ein Vorhaben ist der Grund
  n.thought = plan ? plan.thought : ACTIONS[best].thought(n);
  if (LOGGED_ACTIONS.includes(best)) {
    const touchesPlayer = best === 'avoid' || best === 'greet';
    const friend = n.pull[best];
    n.lastActionEvent = emit(state, {
      type: 'handlung', actor: n.name,
      reason: tat ? tat.grund : (plan ? plan.reason : ACTIONS[best].reason(n) + (friend && !hint ? ` und will ${friend} treffen` : '')) + hint,
      text: tat ? `${n.name} → ${activity(n.doing).label} (eigene Wahl)` : `${n.name} → ${ACTIONS[best].label}${best === 'hobby' ? `: ${activity(n.doing).label}` : ''}`, cause: plan ? plan.cause : touchesPlayer ? n.lastPlayerEvent : null,
    });
  }
  if (best === 'avoid') say(n, 'Lass mich!', state, { akt: 'abwehr' });
}

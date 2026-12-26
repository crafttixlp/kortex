// Feste: Ein Bewohner lädt ein, kauft ein und feiert abends mit denen, die zugesagt haben. Entsteht nur aus dem Wunsch des Gastgebers.
import { dist, clamp, fmtTime, PLACES } from './world.js';
import { rnd, pick } from './rng.js';
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { answerInvite, SHARED_ACTIONS, AT } from './plans.js';
import { plog, giveUp, endPlan, applyEffects, NOSHOW } from './planning.js';
import { contagion, feel, nudge } from './influence.js';
import { noteStageChange } from './social.js';
import { stir } from './inner.js';
import { teach } from './lessons.js';
import { npcNamed, say } from './util.js';
import { stat } from './village.js';
import { flow, wealthWord } from './economy.js';
import { kasseFor, payKasse } from './amt.js';
import { maybeSecret } from './geheimnis.js';

const DAY = 1440;
export const FEST_COST = 25, FEST_PAUSE = 10 * DAY, FEST_MIN_GUESTS = 2, FEST_MIN_MONEY = 60, FEST_MIN_GESEL = 20, FEST_MIN_MOOD = 15;
const near = (a, b) => dist(a, b) < 70;
// da ist, wer den Ort gewählt hat und dort (auch beim Umherschlendern) steht
const present = (p, x) => { const r = PLACES[p.place === 'social' ? 'platz' : 'park']; return x.action === p.place && x.x > r.x - 20 && x.x < r.x + r.w + 20 && x.y > r.y - 20 && x.y < r.y + r.h + 20; };
const names = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}` : xs[0] ?? '');
// Aus der eigenen Erinnerung: war in den letzten zehn Tagen schon ein Fest (besucht, geplant oder ausgerichtet)?
export const knowsRecentFest = (state, n) => n.mem.episodes.some((e) => e.kind === 'fest' && state.t - e.t < FEST_PAUSE);

// Wunsch, ein Fest zu geben: gesellig oder auf Ansehen aus, gute Laune, genug Geld und mindestens zwei Freunde oder Bekannte.
export function festWish(state, n) {
  const kasse = kasseFor(state, n, FEST_COST), gesel = n.attitudes?.geselligkeit ?? 0, ansehen = n.goal?.kind === 'ansehen' || kasse; // die Dorfstimme lädt gern aus der Kasse ein
  const geburtstag = n.geburtstagFeier != null && state.t - n.geburtstagFeier < 3 * DAY; // wer Geburtstag hat und gern feiert, lädt ein
  if ((gesel < FEST_MIN_GESEL && !ansehen && !geburtstag) || (n.mood ?? 0) < FEST_MIN_MOOD || (n.money < FEST_MIN_MONEY && !kasse) || knowsRecentFest(state, n)) return null;
  const mates = state.npcs.filter((o) => o !== n && peekRelation(n.rel, o.name).affection >= 20).sort((a, b) => peekRelation(n.rel, b.name).affection - peekRelation(n.rel, a.name).affection);
  if (mates.length < 2) return null;
  const strength = 0.3 + 0.25 * clamp(gesel / 100, 0, 1) + (ansehen ? 0.15 : 0) + 0.12 * clamp((mates.length - 2) / 3, 0, 1) + 0.1 * clamp(((n.mood ?? 0) - FEST_MIN_MOOD) / 60, 0, 1) + 0.1 * clamp((n.money - FEST_MIN_MONEY) / 100, 0, 1) + (wealthWord(state, n) === 'wohlhabend' && (n.attitudes?.geben ?? 0) > 0 ? 0.05 : 0);
  const reason = geburtstag ? 'hat Geburtstag und lädt zu einem Fest ein' : kasse ? 'ist Dorfstimme und lädt aus der Dorfkasse zu einem Fest ein' : ansehen ? 'will mehr Ansehen im Dorf und lädt deshalb zu einem Fest ein' : `ist gut gelaunt, hat ${mates.length} Freunde und Bekannte und lädt gern zu einem Fest ein`;
  return { strength, reason, target: mates[0].name };
}

// Zeit und Ort stehen von Anfang an fest: zwei bis vier Tage später, 18 bis 21 Uhr, Marktplatz oder Park.
export function makeFest(state) {
  const day = Math.floor(state.t / DAY) + Math.floor(rnd(state, 2, 5)), at = day * DAY + (18 + Math.floor(rnd(state, 0, 3))) * 60;
  return { place: pick(state, ['social', 'relax']), at, until: at + 150, guests: [], invited: [], accepted: {} };
}

// Zwischenplan für die Folgen zwischen Gastgeber und einem Gast; teilt die Ereignisliste mit dem Fest
const duo = (p, guest) => ({ owner: p.owner, target: guest, place: p.place, events: p.events, kind: 'treffen' });

function invite(state, host, o, p) {
  p.invited.push(o.name);
  plog(state, p, 'einladung', host.name, p.reason, `${host.name} lädt ${o.name} zu einem Fest ${AT[p.place]} ein (${fmtTime(p.at)})`, p.events[0].id, o.name);
  say(host, `${o.name}, ich gebe ${AT[p.place]} ein Fest. Kommst du?`, state, { akt: 'fest', an: o.name, wo: AT[p.place] });
  const a = answerInvite(state, p, o, host);
  const id = plog(state, p, a.accepted ? 'zusage' : 'absage', o.name, a.reason, a.accepted ? `${o.name} sagt ${host.name} für das Fest zu` : `${o.name} sagt ${host.name} für das Fest ab`, undefined, host.name);
  if (!a.accepted) applyEffects(state, duo(p, o.name), 'absage'); // die Zusage allein macht noch keine Freundschaft; das tut erst das Fest
  if (!a.accepted) return say(o, pick(state, ['Heute lieber nicht.', 'Tut mir leid, ich kann nicht.']), state, { akt: 'absage', an: host.name });
  p.guests.push(o.name); p.accepted[o.name] = id; o.invites.push(p.id);
  addEpisode(o.mem, { t: state.t, who: [host.name], kind: 'fest', feeling: 15, text: `${host.name} hat mich zu einem Fest eingeladen.`, event: id });
  say(o, pick(state, ['Ein Fest? Gerne!', 'Da komme ich bestimmt!']), state, { akt: 'festja', an: host.name });
}

// Zur Zeit des Festes: genug Gäste da? Dann wird gefeiert, sonst scheitert es mit wahrem Grund.
function hold(state, host, p) {
  const guests = p.guests.map((g) => npcNamed(state, g)), here = guests.filter((g) => present(p, g)), gone = guests.filter((g) => !present(p, g));
  const hostHere = present(p, host);
  if (hostHere && here.length >= FEST_MIN_GUESTS) {
    const id = emit(state, { type: 'fest', actor: host.name, cause: p.events[0]?.id ?? null, reason: p.reason, text: `${host.name} feiert ${AT[p.place]} ein Fest mit ${names(here.map((g) => g.name))}` });
    p.events.push({ type: 'fest', id }); p.status = 'läuft'; stat(state, 'fest'); stat(state, 'festGaeste', here.length);
    const all = [host, ...here];
    for (const x of all) {
      const others = all.filter((y) => y !== x);
      x.needs.social = clamp(x.needs.social + 25, 0, 100); x.needs.fun = clamp(x.needs.fun + 25, 0, 100); x.needs.hunger = clamp(x.needs.hunger + 25, 0, 100);
      feel(x, 12, 'hat auf einem Fest gefeiert', state.t); stir(x, 'freude', 40, { about: host.name, why: 'hat auf einem Fest gefeiert', t: state.t });
      for (const y of others) {
        contagion(x, y, 2);
        const d = y === host ? { affection: 1, familiarity: 1.5 } : { familiarity: 1.5 };
        noteStageChange(state, x, y.name, adjust(x.rel, y.name, d, state.t), `hat mit ${y.name} auf einem Fest gefeiert`);
      }
      const who = x === host ? here.map((g) => g.name) : [host.name];
      addEpisode(x.mem, { t: state.t, place: p.place, who, kind: 'fest', feeling: 45, event: id, ...(x === host ? {} : { dim: 'grosszuegig' }),
        text: x === host ? `Mein Fest ${AT[p.place]} war ein Erfolg: ${names(who)} waren da.` : `${host.name} hat uns ${AT[p.place]} zu einem Fest eingeladen und bewirtet.` });
      teach(state, x, { kind: 'ort', key: p.place, good: true }, `hat ${AT[p.place]} ein schönes Fest gefeiert`, id, true);
    }
    nudge(host, 'geben', 2);
    for (const g of gone) noShow(state, host, g, p, id);
    return;
  }
  const reason = !guests.length ? 'hat niemanden gefunden, der zum Fest kommen wollte'
    : !hostHere ? 'war selbst nicht rechtzeitig da' : `hat nur ${here.length} von ${guests.length} Gästen angetroffen`;
  const id = giveUp(state, p, host.name, reason, `${host.name} muss das Fest ${AT[p.place]} absagen`);
  stat(state, 'festGescheitert'); maybeSecret(state, host, 'misserfolg', { about: null, fact: `${host.name} musste ein Fest ${AT[p.place]} absagen und schämt sich dafür`, eventId: id });
  stir(host, 'trauer', 30, { why: 'musste ein Fest absagen', t: state.t }); feel(host, -15, 'musste ein Fest absagen', state.t);
  teach(state, host, { kind: 'ort', key: p.place, good: false }, `hat ${AT[p.place]} ein Fest absagen müssen`, id);
  addEpisode(host.mem, { t: state.t, place: p.place, who: guests.map((g) => g.name), kind: 'fest', feeling: -40, event: id, text: `Mein Fest ${AT[p.place]} ist gescheitert: ${reason.replace(/^hat |^war /, '')}.` });
  for (const g of gone) noShow(state, host, g, p, id);
}
function noShow(state, host, g, p, cause) {
  stat(state, 'festAbsagen');
  if (!p.feiertag) emit(state, { type: 'vorhaben-gescheitert', actor: g.name, about: host.name, cause, reason: g.action === p.place ? 'war noch unterwegs' : NOSHOW[g.action], text: `${g.name} ist nicht zum Fest von ${host.name} gekommen` });
  applyEffects(state, { ...duo(p, g.name), events: [{ id: cause }] }, 'noshow', { absent: 'other' });
}

// Läuft jede Spielminute für den Gastgeber (n); o wird nicht gebraucht.
export function runFest(state, n, o, p) {
  const t = state.t;
  if (p.status === 'läuft') return t >= p.until ? endPlan(state, p, 'erfüllt') : undefined;
  if (p.status === 'gefasst') {
    if (t > p.at - 150) return giveUp(state, p, n.name, 'hat das Essen für das Fest nicht rechtzeitig besorgt', `${n.name} sagt das Fest ab`);
    if (!(n.arrived && n.action === 'eat')) return;
    const kasse = kasseFor(state, n, FEST_COST);
    if (n.money < FEST_COST && !kasse) return giveUp(state, p, n.name, 'hatte nicht mehr genug Geld fürs Essen', `${n.name} kann das Fest nicht bezahlen`);
    if (kasse) payKasse(state, n, FEST_COST); else flow(state, n, -FEST_COST); // die Dorfstimme zahlt aus der Kasse
    p.status = 'einladend'; n.lock = 0;
    return plog(state, p, 'kauf', n.name, 'will auf dem Fest etwas zu essen anbieten', `${n.name} kauft in der Bäckerei Essen für ein Fest${kasse ? ' aus der Dorfkasse' : ''}`, p.events[0].id);
  }
  if (t >= p.at + 45) return hold(state, n, p);
  if (t >= p.at - 120) { // zu wenig Zusagen: lieber vorher absagen
    if (p.guests.length < FEST_MIN_GUESTS) { stat(state, 'festGescheitert'); return giveUp(state, p, n.name, `${p.guests.length ? 'hat nur eine Zusage' : 'hat keine Zusage'} und sagt das Fest lieber ab`, `${n.name} sagt das Fest ${AT[p.place]} ab`); }
    return;
  }
  for (const x of state.npcs) { // Gäste lädt man ein, wenn man sich trifft
    if (x === n || p.invited.includes(x.name) || !(n.arrived && x.arrived && n.action === x.action && SHARED_ACTIONS.includes(n.action) && near(n, x))) continue;
    invite(state, n, x, p);
  }
}

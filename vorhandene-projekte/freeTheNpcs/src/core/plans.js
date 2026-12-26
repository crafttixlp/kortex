// Vorhaben und Besitz: Wunsch → Vorhaben → Einladung → Zusage/Absage → Tat → Folgen.
// Reine Funktionen: hier wird nichts ins Protokoll geschrieben, das tut die Simulation.
import { lebhaft, LEBHAFT } from './dorfleben.js';
import { rnd, pick } from './rng.js';
import { peekRelation } from './relations.js';
import { hourOf, fmtTime, clamp } from './world.js';
import { wishBias, acceptBias } from './learning.js';
import { wishBonus, feelBias } from './inner.js';
import { gen } from './influence.js';
import { bestSwap, rufOf, ITEM_PLURAL, ITEM_TEXT } from './village.js';
import { festWish, FEST_COST, makeFest } from './fest.js';
import { verkaufWish } from './handel.js';
import { leiheWish, debtPull } from './leihe.js';
import { cashGiftWish, wealthWord } from './economy.js';
import { kandidaturWish } from './macht.js';
import { makeKandidatur, wahlBonus } from './wahl.js';
import { schlichtungWish, makeSchlichtung } from './schlichtung.js';
import { andachtWish, makeAndacht } from './ritual.js';
import { kasseFor } from './amt.js';
import { abstimmungWish, makeAbstimmung } from './abstimmung.js';
import { wortBias, rechtCool } from './recht.js';
import { rechtPull } from './verstoss.js';
import { planAllowed } from './leben.js';
import { liebeWish, liebeGeschenk } from './liebe.js';
import { trauerWish, makeTrauerfeier } from './abschied.js';

const DAY = 1440, THRESHOLD = 0.45, GIFT_COST = 8;
export const SHARED_ACTIONS = ['eat', 'work', 'social', 'relax']; // Handlungen an Orten, an denen man sich begegnet
export const ITEMS = { Brot: 'ein Brot', Kuchen: 'einen Kuchen', Brezel: 'eine Brezel' };
export const AT = { relax: 'im Park', social: 'am Marktplatz' };
export const DEST = { relax: 'in den Park', social: 'zum Marktplatz' };
const talkAge = (state, n, o) => Math.min(5, (state.t - (n.lastTalk?.[o.name] ?? -Infinity)) / DAY);

// Nächste volle Stunde zwischen 10 und 19 Uhr, mindestens zwei Stunden entfernt (gern erst morgen).
function nextSlot(t) {
  let h = Math.ceil((t + 120) / 60);
  while (h % 24 < 10 || h % 24 > 19) h++;
  return h * 60;
}

export const PLAN_KINDS = {
  treffen: {
    label: 'Treffen',
    wish(state, n, o) {
      const aff = peekRelation(n.rel, o.name).affection;
      if (aff < 15) return null;
      const days = talkAge(state, n, o), love = liebeWish(state, n, o, days);
      if (love) return love; // Werben: Zeit zu zweit
      const lonely = (200 - n.needs.social - n.needs.fun) / 200;
      const strength = clamp((aff - 15) / 60, 0, 1) * 0.5 + lonely * 0.35 + (days / 5) * 0.25;
      const reason = days >= 3 ? `mag ${o.name} und vermisst die Gespräche`
        : lonely > 0.5 ? `mag ${o.name} und fühlt sich allein` : `mag ${o.name} und will die Bekanntschaft vertiefen`;
      return { strength, reason };
    },
    make(state) {
      const at = nextSlot(state.t);
      return { place: pick(state, ['relax', 'social']), at, until: at + 90 };
    },
    intent: (p) => `${p.target} ${DEST[p.place]} einzuladen`,
  },
  geschenk: {
    label: 'Geschenk',
    wish(state, n, o) {
      const aff = peekRelation(n.rel, o.name).affection, cash = cashGiftWish(state, n, o);
      if (cash) return cash; // ein wohlhabender Freund hilft mit Geld aus
      const recent = (x, y) => state.t - (x.giftAt?.[y.name] ?? -Infinity) < 7 * DAY;
      if (n.money < 20 || aff < 20 || recent(n, o) || recent(o, n)) return null;
      return liebeGeschenk(state, n, o, { strength: clamp((aff - 20) / 40, 0, 1) * 0.5 + clamp((n.money - 20) / 40, 0, 1) * 0.3 + 0.25, reason: `mag ${o.name} und möchte eine Freude machen` });
    },
    make: (state) => ({ place: null, at: state.t, until: state.t + 2 * DAY }), // until = Frist
    intent: (p) => `${p.target} etwas zu schenken`,
  },
  tausch: {
    label: 'Tausch',
    wish(state, n, o) {
      const sw = bestSwap(state, n, o);
      if (!sw) return null;
      return { strength: 0.3 + 0.9 * sw.gain, reason: `hat lieber ${sw.take.name} als ${ITEM_PLURAL[sw.give.name]}`, plan: { give: { name: sw.give.name, t: sw.give.t }, take: { name: sw.take.name, t: sw.take.t } } };
    },
    make: (state) => ({ place: null, at: state.t, until: state.t + 2 * DAY }),
    intent: (p) => `mit ${p.target} zu tauschen`,
  },
  verkauf: {
    label: 'Verkauf',
    wish: verkaufWish,
    make: (state) => ({ place: null, at: state.t, until: state.t + 2 * DAY }),
    intent: (p) => `${p.target} etwas zu verkaufen`,
  },
  leihe: {
    label: 'Leihe',
    wish: leiheWish,
    make: (state) => ({ place: null, at: state.t, until: state.t + 2 * DAY }),
    intent: (p) => `${p.target} um Geld zu bitten`,
  },
  fest: {
    label: 'Fest',
    wish: (state, n, o) => { const w = festWish(state, n); return w && w.target === o.name ? w : null; }, // einmal je Bewohner: das Ziel ist der beste Freund
    make: makeFest,
    intent: (p) => `ein Fest ${AT[p.place]} zu geben`,
  },
  kandidatur: { // Dorfstimme werden: der Wunsch kommt aus Ehrgeiz, Rückhalt und Anlass (macht.js), die Wahl läuft in wahl.js
    label: 'Kandidatur',
    wish: (state, n, o) => { const w = kandidaturWish(state, n); return w && w.target === o.name ? { ...w } : null; },
    make: makeKandidatur,
    intent: () => 'für das Amt der Dorfstimme zu kandidieren',
  },
  schlichtung: { label: 'Schlichtung', wish: schlichtungWish, make: makeSchlichtung, intent: (p) => `zwischen ${p.target} und ${p.other} zu vermitteln` },
  andacht: { label: 'Andacht', wish: andachtWish, make: makeAndacht, intent: () => 'mit den anderen Anhängern gemeinsam innezuhalten' },
  abstimmung: { label: 'Abstimmung', wish: abstimmungWish, make: makeAbstimmung, intent: () => 'das Dorf über eine Regel abstimmen zu lassen' },
  trauerfeier: { label: 'Trauerfeier', wish: trauerWish, make: makeTrauerfeier, intent: (p) => `zur Trauerfeier für ${p.deceased} einzuladen` },
};

// Der stärkste Wunsch über der Schwelle oder null.
export function findWish(state, n, npcs, giveBias = 0) {
  const since = state.t - (n.lastPlanEnd ?? -Infinity);
  if (n.plan || n.invites?.length || since < DAY / 2) return null;
  let best = null;
  for (const o of npcs) {
    if (o === n) continue;
    for (const [kind, def] of Object.entries(PLAN_KINDS)) {
      if (!planAllowed(state, n, o, kind)) continue; // Kinder spielen nur, Jugendliche haben keine Ämter und Geldgeschäfte
      if (since < (lebhaft(state) ? LEBHAFT.wishWait : 2) * DAY && kind !== 'fest' && kind !== 'leihe' && kind !== 'trauerfeier' && !(kind === 'verkauf' && n.money < 300)) continue; // ein Fest ist ein längerer Wunsch und darf früher aufkommen; wer Geld braucht, wartet nicht; ein Verkauf ist ein kurzer Handel und darf gleich folgen, solange man nicht schon wohlhabend ist
      const w = def.wish(state, n, o);
      if (w && kind === 'treffen') w.strength += wishBias(n, o.name); // Erfahrungen mit o: Verlass, Körbe
      if (w && kind === 'geschenk') w.strength += giveBias + (n.money > 150 ? 0.1 : 0) + (wealthWord(state, n) === 'wohlhabend' && giveBias > 0 ? 0.1 : 0); // Haltung zur Großzügigkeit; wer genug hat, schenkt lieber
      if (w) w.strength += wishBonus(n, kind, o.name) + (lebhaft(state) ? LEBHAFT.wishBonus : 0); // Gefühle und Ziele; lebhaft: Wünsche kommen leichter auf
      if (w && w.strength >= THRESHOLD && (!best || w.strength > best.strength)) best = { kind, target: o.name, ...w };
    }
  }
  return best;
}

// Ist der geplante Zeitpunkt beim Einladen zu knapp geworden, wird ein neuer gewählt.
export function retime(state, p) {
  if (p.at - state.t >= 120) return;
  p.at = nextSlot(state.t); p.until = p.at + 90;
}

export function makePlan(state, n, wish) {
  const id = (state.planSeq = (state.planSeq ?? 0) + 1);
  return { id, kind: wish.kind, owner: n.name, target: wish.target, status: 'gefasst', reason: wish.reason, events: [], created: state.t, ...PLAN_KINDS[wish.kind].make(state, n), ...(wish.plan ?? {}) };
}

// Der Eingeladene entscheidet nach seinen Zahlen: Zuneigung, Vertrauen, Bedürfnisse, Charakter und etwas Zufall.
export function answerInvite(state, plan, invitee, owner) { // plan.kind 'fest': zu einem Fest sagt man leichter zu
  const r = peekRelation(invitee.rel, owner.name), nd = invitee.needs, o = owner.name;
  const jitter = rnd(state, -0.1, 0.1);
  const busy = invitee.invites.length > 0 || (invitee.plan && ['treffen', 'fest'].includes(invitee.plan.kind)); // wer selbst ein Treffen plant, verspricht sich nicht doppelt
  const want = 0.2 + (0.9 * r.affection) / 100 + (0.3 * (r.trust - 30)) / 100 + 0.3 * (1 - nd.social / 100)
    + (invitee.w.social - 1) * 0.25 + clamp(rufOf(state, o, 'verlaesslich') / 40, -1, 1) * 0.1 + (plan.kind === 'fest' ? 0.2 : 0) + acceptBias(invitee, o) + feelBias(invitee, 'accept') - rechtCool(state, o) - (nd.energy < 25 ? 0.3 : 0) - (nd.hunger < 20 ? 0.2 : 0) + (invitee.mood ?? 0) / 1000 + jitter;
  if (busy) return { accepted: false, reason: 'hat schon etwas anderes vor' };
  if (want >= 0.55) return { accepted: true, reason: r.affection >= 25 ? `mag ${o} und hat ${nd.social < 50 ? 'Lust auf Gesellschaft' : 'Zeit'}` : `hat Lust auf Gesellschaft und kennt ${o} schon ein wenig` };
  if (nd.energy < 25) return { accepted: false, reason: 'ist zu müde' };
  if (r.affection < 0) return { accepted: false, reason: `mag ${o} nicht besonders` };
  return { accepted: false, reason: r.familiarity < 15 ? `kennt ${o} kaum und will lieber allein sein` : 'will lieber Ruhe haben' };
}

// Folgen für beide Seiten (owner = wer geplant hat, other = Eingeladener oder Beschenkter).
// rels: die Beziehungen owner→other und other→owner; opts.absent: 'owner' oder 'other' beim Platzen.
export function planEffects(ev, p, { rels = {}, absent = null } = {}) {
  const [a, b] = [p.owner, p.target], damp = (r) => clamp(((r?.affection ?? 0) < 80 ? 80 - (r?.affection ?? 0) : 8) / 80, 0.1, 1);
  const at = AT[p.place];
  switch (ev) {
    case 'zusage': return {
      owner: { delta: { affection: 2, trust: 1 }, feeling: 12, kind: 'zusage', text: `${b} hat meine Einladung angenommen.`, why: `hat mit ${b} etwas verabredet` },
      other: { delta: { affection: 1 }, feeling: 8, kind: 'zusage', text: `${a} hat mich eingeladen und ich habe zugesagt.`, why: `hat sich von ${a} einladen lassen` } };
    case 'absage': return {
      owner: { delta: { affection: -3 }, feeling: -15, kind: 'absage', text: `${b} hat meine Einladung abgelehnt.`, why: `wurde von ${b} abgewiesen` },
      other: null };
    case 'treffen': return ['owner', 'other'].reduce((o, role) => {
      const partner = role === 'owner' ? b : a;
      o[role] = { delta: { affection: 6 * damp(rels[role]), trust: 3, familiarity: 5 }, feeling: 35, dim: 'verlaesslich', kind: 'treffen', text: `Treffen mit ${partner} ${at}: das war schön.`, why: `hat sich mit ${partner} ${at} getroffen` };
      return o;
    }, {});
    case 'noshow': {
      const waiter = absent === 'owner' ? 'other' : 'owner', gone = absent === 'owner' ? a : b, other = waiter === 'owner' ? b : a;
      return {
        [waiter]: { delta: { affection: -6, trust: -6 }, feeling: -35, dim: 'verlaesslich', kind: 'verabredung-geplatzt', text: `${gone} ist nicht zu unserer Verabredung ${at} gekommen.`, why: `wurde von ${gone} versetzt` },
        [absent]: { delta: null, feeling: -10, kind: 'verabredung-verpasst', text: `Ich habe die Verabredung mit ${other} verpasst.`, why: '' } };
    }
    case 'geschenk': return {
      owner: { delta: { affection: 1, familiarity: 1 }, feeling: 30, kind: 'geschenk', text: `Ich habe ${b} ${ITEM_TEXT[p.item] ?? p.item} geschenkt.`, why: `hat ${b} etwas geschenkt` },
      other: { delta: { affection: 8 * damp(rels.other), trust: 3 }, feeling: 40, dim: 'grosszuegig', kind: 'geschenk', text: `${a} hat mir ${ITEM_TEXT[p.item] ?? p.item} geschenkt.`, why: `hat von ${a} ein Geschenk bekommen` } };
    default: throw new Error(`Unbekannte Folge ${ev}`);
  }
}

export const planById = (state, id) => state.npcs.find((o) => o.plan?.id === id)?.plan ?? null;

// Das Treffen oder Fest, das gerade ansteht (30 Minuten vorher bis zum Ende), außer bei Not.
const FEST_LEAD = 90; // zum Fest macht man sich früher auf den Weg
const GATHER = ['fest', 'andacht', 'schlichtung', 'abstimmung', 'trauerfeier']; // Treffen mehrerer Bewohner nach dem Muster des Festes
const festOn = (p, n) => GATHER.includes(p.kind) && ['einladend', 'läuft'].includes(p.status) && (p.owner === n.name || p.guests.includes(n.name));
const GATHER_TEXT = {
  fest: ['richtet ein Fest aus', 'Gleich beginnt mein Fest.', (o) => `ist zu ${gen(o)} Fest eingeladen`, (o) => `Ich gehe zu ${gen(o)} Fest.`],
  andacht: ['hat zur gemeinsamen Andacht eingeladen', 'Gleich halten wir gemeinsam inne.', (o) => `ist zu ${gen(o)} Andacht eingeladen`, (o) => `Ich gehe zu ${gen(o)} Andacht.`],
  schlichtung: ['will einen Streit schlichten', 'Gleich spreche ich mit den beiden.', (o) => `ist zu einem klärenden Gespräch bei ${o} eingeladen`, (o) => `Ich gehe zum Gespräch bei ${o}.`],
  abstimmung: ['will, dass das Dorf über eine Regel abstimmt', 'Gleich stimmen wir am Marktplatz ab.', (o) => `ist zu ${gen(o)} Abstimmung eingeladen`, (o) => `Ich gehe zu ${gen(o)} Abstimmung.`],
  trauerfeier: ['hat zur Trauerfeier eingeladen', 'Gleich beginnt die Trauerfeier.', (o) => `ist zu ${gen(o)} Trauerfeier eingeladen`, (o) => `Ich gehe zu ${gen(o)} Trauerfeier.`],
};
export function activePlan(state, n) {
  if (n.needs.energy < 12 || n.needs.hunger < 12) return null;
  return [n.plan, ...n.invites.map((id) => planById(state, id))].find((p) => p && state.t >= p.at - (GATHER.includes(p.kind) ? FEST_LEAD : 30) && state.t < p.until
    && (p.kind === 'treffen' ? ['zugesagt', 'läuft'].includes(p.status) : festOn(p, n))) || null;
}

// Zusätzliche Nutzenwerte für die Entscheidung. v >= 0.8 heißt: das Vorhaben ist der Grund.
export function planBonus(state, n) {
  const out = [], p = activePlan(state, n), q = n.plan;
  if (p && GATHER.includes(p.kind)) {
    const host = p.owner === n.name, T = GATHER_TEXT[p.kind];
    out.push({ action: p.place, v: 0.9, reason: host ? T[0] : T[2](p.owner), thought: host ? T[1] : T[3](p.owner), cause: host ? p.events[0]?.id ?? null : p.accepted?.[n.name] ?? null });
  } else if (p) {
    const who = p.owner === n.name ? p.target : p.owner;
    out.push({ action: p.place, v: 0.9 + wortBias(state, n), with: who, reason: `ist mit ${who} verabredet`, thought: `Ich bin mit ${who} verabredet.`, cause: p.events.find((e) => e.type === 'zusage')?.id ?? null });
  }
  if (q?.kind === 'geschenk' && !q.item && n.money >= GIFT_COST) {
    out.push({ action: 'eat', v: 0.9, reason: `will für ${q.target} etwas Kleines kaufen`, thought: `Ich hole etwas für ${q.target}.`, cause: q.events[0]?.id ?? null });
  }
  if (q?.kind === 'fest' && q.status === 'gefasst' && (n.money >= FEST_COST || kasseFor(state, n, FEST_COST))) {
    out.push({ action: 'eat', v: 0.9, reason: 'will für das Fest einkaufen', thought: 'Ich besorge etwas für das Fest.', cause: q.events[0]?.id ?? null });
  }
  if (q && ((q.kind === 'treffen' && q.status === 'gefasst') || (q.kind === 'geschenk' && q.item) || ['tausch', 'verkauf', 'leihe'].includes(q.kind))) {
    const o = state.npcs.find((x) => x.name === q.target);
    if (o.arrived && SHARED_ACTIONS.includes(o.action)) out.push({ action: o.action, v: 0.75, with: q.target });
  }
  if (q && GATHER.includes(q.kind) && q.status === 'einladend' && state.t < q.at - 120) { // Gäste trifft man, wo Leute sind
    const o = state.npcs.find((x) => x !== n && !q.invited.includes(x.name) && x.arrived && SHARED_ACTIONS.includes(x.action) && peekRelation(n.rel, x.name).affection >= 15);
    if (o) out.push({ action: o.action, v: 0.6, with: o.name });
  }
  out.push(...wahlBonus(state, n)); // zur Wahl der Dorfstimme gehen
  const pull = debtPull(state, n); // Schulden begleichen bzw. einfordern
  if (pull && !q) out.push({ action: pull.action, v: 0.6, with: pull.name });
  const sorry = rechtPull(state, n); // eine verlangte Entschuldigung bringen
  if (sorry && !q) out.push({ action: sorry.action, v: 0.55, with: sorry.name });
  return out;
}

export function initPlanFields(n) {
  n.items ??= []; n.plan ??= null; n.invites ??= []; n.giftAt ??= {}; n.lastPlanEnd ??= null; n.wishHour ??= null;
}

// Ein Satz über das Vorhaben, aus Sicht von viewer (Besitzer oder Eingeladener).
export function describePlan(p, viewer) {
  const mine = p.owner === viewer.name, other = mine ? p.target : p.owner;
  if (p.kind === 'tausch') return `Will mit ${other} tauschen: ${p.give.name} gegen ${p.take.name}.`;
  if (p.kind === 'fest') {
    if (!mine) return `Ist zu ${gen(p.owner)} Fest ${AT[p.place]} eingeladen: ${fmtTime(p.at)}.`;
    return p.status === 'gefasst' ? 'Will ein Fest geben und muss erst Essen besorgen.' : p.status === 'läuft' ? 'Feiert gerade ein Fest.' : `Gibt ein Fest ${AT[p.place]} (${fmtTime(p.at)}), ${p.guests.length} Zusagen.`;
  }
  if (p.kind === 'kandidatur') return p.status === 'gefasst' ? 'Will Dorfstimme werden.' : 'Kandidiert für das Amt der Dorfstimme.';
  if (p.kind === 'schlichtung') return mine ? `Will zwischen ${p.target} und ${p.other} vermitteln (${fmtTime(p.at)}).` : `Ist zu einem klärenden Gespräch bei ${p.owner} eingeladen: ${fmtTime(p.at)}.`;
  if (p.kind === 'abstimmung') return mine ? `Lädt zu einer Abstimmung über eine Dorfregel ein (${fmtTime(p.at)}), ${p.guests.length} Zusagen.` : `Ist zu ${gen(p.owner)} Abstimmung über eine Dorfregel eingeladen: ${fmtTime(p.at)}.`;
  if (p.kind === 'trauerfeier') return mine ? `Lädt zur Trauerfeier für ${p.deceased} ein (${fmtTime(p.at)}), ${p.guests.length} Zusagen.` : `Ist zu ${gen(p.owner)} Trauerfeier für ${p.deceased} eingeladen: ${fmtTime(p.at)}.`;
  if (p.kind === 'andacht') return mine ? `Lädt zu einer Andacht ein (${fmtTime(p.at)}), ${p.guests.length} Zusagen.` : `Ist zu ${gen(p.owner)} Andacht eingeladen: ${fmtTime(p.at)}.`;
  if (p.kind === 'verkauf') return `Will ${other} ${p.goods.name} verkaufen.`;
  if (p.kind === 'leihe') return `Will ${other} um Geld bitten (${p.amount} €).`;
  if (p.kind === 'geschenk') return p.cash ? `Will ${p.target} ${p.item} schenken.` : p.item ? `Hat ${p.item} für ${p.target} gekauft und sucht ${p.target}.` : `Will ${p.target} etwas schenken und muss erst zur Bäckerei.`;
  const when = fmtTime(p.at), dest = DEST[p.place];
  if (p.status === 'gefasst') return `Will ${p.target} ${dest} einladen (${when}).`;
  if (p.status === 'läuft') return `Trifft sich gerade mit ${other} ${AT[p.place]}.`;
  return `Ist mit ${other} ${AT[p.place]} verabredet: ${when}.`;
}
export const hourText = (t) => `${Math.floor(hourOf(t))} Uhr`;

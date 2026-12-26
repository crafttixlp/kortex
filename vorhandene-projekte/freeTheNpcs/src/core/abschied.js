// Abschied: natürlicher Tod (Natur), Nachlass, letzter Wille und Trauerfeier. Die Folgen entstehen aus den Zahlen der Lebenden.
// Rein; Zufall nur über withX. Importiert bewusst nicht sim.js.
import { emit, findEvent, URHEBER_NATUR } from './events.js';
import { rnd } from './rng.js';
import { withX, npcNamed } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir, relieve } from './inner.js';
import { feel } from './influence.js';
import { addItem } from './village.js';
import { biography } from './story.js';
import { answerInvite } from './plans.js';
import { endPlan } from './planning.js';
import { closeTerm } from './amt.js';
import { makeGathering, gatherStep, names } from './gathering.js';
import { living } from './glaube.js';
import { DAY, TOD_AB, ALT_AB, MIN_VILLAGERS, jahrTage, lebenStat, erwachsen, verwandt, kinship } from './leben.js';
import { partnerOf } from './paar.js';
import { gesundFaktor } from './gesundheit.js';
import { spracheVergiss } from './sprache/index.js';
import { schuldUebernahme } from './erbe.js';

export const MAX_VERSTORBENE = 40, FEIER_BLEIB = 30 * DAY, TOD_PAUSE = 20 * DAY, HAZARD_BASE = 0.1, HAZARD_STEP = 0.04, WILL_P = 0.06;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Wahrscheinlichkeit zu sterben pro Dorfjahr: erst ab 70, dann steigend
export const hazard = (age) => (age < TOD_AB ? 0 : clamp(HAZARD_BASE + HAZARD_STEP * (age - TOD_AB), 0, 0.9));

// ---------- Jede Nacht ----------
export const abschiedDaily = (state) => withX(state, () => { willeDaily(state); todDaily(state); state.leben.trauerfeiern = state.leben.trauerfeiern.filter((e) => !(e.done || state.t > e.until) || state.t - e.until < FEIER_BLEIB); }); // abgeschlossene oder verstrichene Trauerfeiern verschwinden nach 30 Tagen
export function todDaily(state) {
  const L = state.leben;
  if ((L.lastDeath != null && state.t - L.lastDeath < TOD_PAUSE) || state.npcs.length <= MIN_VILLAGERS) return null;
  for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) {
    if ((n.age ?? 0) >= TOD_AB && rnd(state, 0, 1) < (hazard(n.age) * gesundFaktor(n)) / jahrTage(state)) return sterben(state, n);
  }
  return null;
}

// ---------- Letzter Wille ----------
function bestHeir(state, n) {
  const pr = partnerOf(state, n);
  let best = null;
  for (const o of state.npcs) {
    if (o === n || !erwachsen(o) && !(n.kinder ?? []).includes(o.name)) continue;
    const r = peekRelation(n.rel, o.name), v = r.affection + 0.3 * r.trust + (pr === o ? 100 : 0) + (verwandt(state, n, o) ? 60 : 0);
    if (!best || v > best.v) best = { o, v };
  }
  return best?.o ?? null;
}
function willeDaily(state) {
  for (const n of state.npcs) {
    if (n.will || (n.age ?? 0) < ALT_AB || rnd(state, 0, 1) > WILL_P * ((n.age ?? 0) >= 75 ? 2 : 1)) continue;
    const heir = bestHeir(state, n);
    if (heir) n.will = { heir: heir.name, t: state.t, told: false };
  }
}
// Im Gespräch erfährt der Erbe (oder die Dorfstimme) vom letzten Willen: erst dann ist er öffentlich
export function willeErzaehlt(state, a, b, cause) {
  for (const [x, y] of [[a, b], [b, a]]) {
    const w = x.will;
    if (!w || w.told || (y.name !== w.heir && y.name !== state.macht?.stimme)) continue;
    w.told = true;
    const heir = npcNamed(state, w.heir);
    if (!heir) continue;
    const reason = partnerOf(state, x) === heir ? `liebt ${heir.name} und will, dass ${heir.name} alles erhält` : (x.kinder ?? []).includes(heir.name) ? `will, dass das eigene Kind ${heir.name} alles erhält` : `schätzt ${heir.name} im Dorf am meisten und will, dass ${heir.name} alles erhält`;
    emit(state, { type: 'letzter-wille', actor: x.name, about: heir.name, cause, reason, text: `${x.name} bestimmt: ${heir.name} soll einmal alles erben` });
    lebenStat(state, 'wille');
  }
}

// ---------- Tod ----------
export function sterben(state, n) {
  const name = n.name, t = state.t, pr = partnerOf(state, n);
  const tid = emit(state, { type: 'tod', actor: URHEBER_NATUR, about: name, reason: 'das Alter', text: `${name} ist im Alter von ${n.age} Jahren gestorben` });
  const rels = {}, near = {};
  for (const x of state.npcs) if (x !== n) {
    const r = peekRelation(x.rel, name); rels[x.name] = { affection: r.affection, trust: r.trust, familiarity: r.familiarity, love: r.love ?? 0 };
    near[x.name] = clamp(10 + 0.5 * Math.max(0, r.affection) + 0.5 * (r.love ?? 0) + 45 * kinship(state, x, n) + (pr === x ? 40 : 0), 0, 100);
  }
  const rec = { id: n.id, name, col: n.col, trait: n.trait, age: n.age, t, lines: biography(state, n).lines, items: n.items.map((i) => ({ ...i })), money: Math.round(n.money * 100) / 100, eltern: [...n.eltern], kinder: [...n.kinder], partner: pr?.name ?? null, home: n.home, rels, eventId: tid };
  state.verstorbene.push(rec);
  for (const v of state.verstorbene.slice(0, -MAX_VERSTORBENE)) if (v.rels && Object.keys(v.rels).length) Object.assign(v, { lines: [], items: [], rels: {}, eltern: [], kinder: [], partner: null, money: 0 }); // ältere behalten nur Name, Alter, Todestag und Haus (der Name bleibt vergeben)
  const heirs = erben(state, n, pr), will = heirs.art === 'will';
  schliesse(state, n, tid, heirs.liste[0]);
  nachlass(state, n, heirs, will, tid);
  state.npcs = state.npcs.filter((x) => x !== n);
  spracheVergiss(state, name); // Einträge der Sprachschicht zu diesem Namen fallen weg
  state.paare = state.paare.filter((p) => p.a !== name && p.b !== name);
  state.leben.lastDeath = t; lebenStat(state, 'tode');
  for (const x of state.npcs) { // Beziehungen zum Verstorbenen bleiben nur noch in rec.rels (nur lesen)
    delete x.rel[name]; if (x.vorbild === name) x.vorbild = null;
    if (x.rausch?.begleitet === name) x.rausch.begleitet = null; // wer den Verstorbenen begleitet hat, kann wieder jemanden begleiten
    if (x.goal?.target === name) { x.goal = null; x.goalEnd = t; }
    const a = near[x.name];
    stir(x, 'trauer', a, { about: name, why: `${name} ist gestorben`, t }); feel(x, -a / 3, `${name} ist gestorben`, t);
    addEpisode(x.mem, { t, who: [name], kind: 'verlust', feeling: -Math.round(30 + a / 2), importance: a >= 40 ? 9 : 6, event: tid, text: `${name} ist gestorben.` });
  }
  planeTrauerfeier(state, name, near, tid);
  return tid;
}

// Erben: letzter Wille, sonst Partner, sonst Kinder zu gleichen Teilen, sonst der engste Freund
function erben(state, n, pr) {
  const alive = (x) => x && x !== n && state.npcs.includes(x);
  const w = n.will?.told ? npcNamed(state, n.will.heir) : null;
  if (alive(w)) return { liste: [w], art: 'will' };
  if (alive(pr)) return { liste: [pr], art: 'partner' };
  const kids = (n.kinder ?? []).map((k) => npcNamed(state, k)).filter(alive);
  if (kids.length) return { liste: kids, art: 'kinder' };
  const friend = [...state.npcs].filter((x) => x !== n).sort((a, b) => peekRelation(n.rel, b.name).affection - peekRelation(n.rel, a.name).affection)[0];
  return { liste: friend ? [friend] : [], art: 'freund' };
}
// Nachlass: erst die Schulden aus dem Vermögen, dann Geld und Dinge an die Erben (das Geld im Dorf bleibt erhalten)
function nachlass(state, n, heirs, will, tid) {
  const liste = heirs.liste, first = liste[0];
  let estate = n.money;
  for (const d of [...(state.debts ?? [])]) {
    if (d.to === n.name) {
      const L = npcNamed(state, d.from), pay = Math.min(estate, d.amount);
      state.debts = state.debts.filter((x) => x !== d);
      if (!L || !first) continue;
      L.money += pay; estate -= pay;
      if (pay > 0) emit(state, { type: 'schuld-beglichen', actor: first.name, about: L.name, cause: tid, reason: `verwaltet den Nachlass von ${n.name} und begleicht dessen Schulden`, text: `${first.name} zahlt ${L.name} ${Math.round(pay)} € aus dem Nachlass von ${n.name}` });
      if (pay < d.amount && !schuldUebernahme(state, first, L, n, d.amount - pay, tid)) emit(state, { type: 'erlass', actor: L.name, about: n.name, cause: tid, reason: `${n.name} ist gestorben und kann nicht mehr zahlen`, text: `${L.name} erlässt die Restschuld von ${Math.round(d.amount - pay)} € von ${n.name}` });
    } else if (d.from === n.name) { if (first && first.name !== d.to) d.from = first.name; else state.debts = state.debts.filter((x) => x !== d); } // Forderungen gehen an den Erben
  }
  if (!first) return;
  const share = estate / liste.length;
  liste.forEach((h) => { h.money += share; });
  n.items.forEach((it, i) => addItem(liste[i % liste.length], it));
  n.money = 0;
  const things = n.items.length;
  if (estate < 1 && !things) return;
  const text = `${names(liste.map((h) => h.name))} ${liste.length > 1 ? 'erben' : 'erbt'} von ${n.name}: ${Math.round(estate)} €${things ? ` und ${things} ${things === 1 ? 'Ding' : 'Dinge'}` : ''}`;
  const id = will ? emit(state, { type: 'erbe', actor: n.name, about: first.name, cause: tid, reason: `hat zu Lebzeiten bestimmt, dass ${first.name} alles erhält`, text })
    : emit(state, { type: 'erbe', actor: URHEBER_NATUR, about: first.name, cause: tid, reason: heirs.art !== 'freund' ? 'ohne letzten Willen fällt der Besitz an die nächsten Angehörigen' : 'ohne letzten Willen und ohne Angehörige fällt der Besitz an den engsten Vertrauten', text });
  for (const h of liste) addEpisode(h.mem, { t: state.t, who: [n.name], kind: 'erbe', feeling: 10, event: id, text: `Ich habe von ${n.name} geerbt.` });
  lebenStat(state, 'erbe');
}

// ---------- Alles, was den Verstorbenen betraf, wird geschlossen ----------
function schliesse(state, n, tid) {
  const name = n.name, t = state.t, m = state.macht;
  for (const x of state.npcs) { // Vorhaben anderer, die den Verstorbenen betreffen
    const p = x.plan;
    if (!p || x === n) continue;
    const gather = ['fest', 'andacht', 'abstimmung', 'trauerfeier'].includes(p.kind); // eine Schlichtung mit dem Verstorbenen als Streitendem fällt aus (unten wie jedes Vorhaben, das ihn betrifft)
    if (gather) {
      for (const k of ['guests', 'invited']) if (p[k]) p[k] = p[k].filter((g) => g !== name);
      if (p.accepted) delete p.accepted[name];
      if (p.target === name || p.other === name) { p.target = p.guests?.[0] ?? state.npcs.find((o) => o !== x && o !== n)?.name; if (p.other === name) p.other = p.target; }
    } else if (p.target === name || p.other === name) {
      emit(state, { type: 'vorhaben-gescheitert', actor: x.name, cause: tid, reason: `${name} ist gestorben`, text: `${x.name} gibt das Vorhaben auf: ${name} ist gestorben` });
      endPlan(state, p, 'gescheitert');
    }
  }
  if (n.plan) { // das eigene Vorhaben fällt aus
    const who = npcNamed(state, n.plan.target);
    if (who && who !== n) emit(state, { type: 'vorhaben-gescheitert', actor: who.name, about: name, cause: tid, reason: `${name} ist gestorben`, text: `${who.name}: ${name} kann nicht mehr einladen` });
    endPlan(state, n.plan, 'gescheitert');
  }
  for (const x of state.npcs) x.invites = (x.invites ?? []).filter((id) => state.npcs.some((o) => o.plan?.id === id));
  if (m?.stimme === name) { emit(state, { type: 'amtsende', actor: URHEBER_NATUR, about: name, cause: tid, reason: `${name} ist gestorben`, text: `${name} ist nicht mehr Dorfstimme: das Amt endet mit dem Tod` }); closeTerm(state, 'gestorben'); }
  const w = m?.wahl;
  if (w) {
    w.candidates = w.candidates.filter((c) => c.name !== name);
    if (w.owner === name || !w.candidates.length) { for (const c of w.candidates) { const x = npcNamed(state, c.name); if (x?.plan?.kind === 'kandidatur') endPlan(state, x.plan, 'abgesagt'); } m.wahl = null; }
  }
  if (m) m.promises = m.promises.map((p) => (p.by === name || p.to === name) && ['offen', 'aktiv'].includes(p.status) ? { ...p, status: 'verfallen' } : p);
  const r = state.recht;
  if (r) { r.proposals = r.proposals.filter((p) => p.by !== name); for (const c of r.cases) if (c.offender === name || c.harmed === name) c.status = 'erledigt'; }
  for (const x of state.npcs) {
    if (x.recht) x.recht.owes = x.recht.owes.filter((o) => !Object.values(o).includes(name));
    x.secrets = x.secrets.filter((s) => s.about !== name);
    for (const s of x.secrets) { s.knownBy = s.knownBy.filter((k) => k !== name); delete s.via?.[name]; s.leaked = s.leaked.filter((k) => k !== name); }
    x.knownSecrets = x.knownSecrets.filter((k) => k.owner !== name);
    x.lies = x.lies.filter((l) => l.to !== name && l.about !== name);
    if (x.macht) delete x.macht.support[name];
    if (x.will?.heir === name) delete x.will; // der Erbe ist gestorben: ein neuer letzter Wille kann entstehen
  }
  const g = state.glaube;
  if (g) for (const b of [...living(state)]) { // der Glaube behält den Namen seines Gründers, verliert aber den Anhänger
    if (b.followers[name] == null) continue;
    delete b.followers[name];
    if (!Object.keys(b.followers).length) { const ev = findEvent(state, b.eventId); if (ev) delete ev.keep; g.beliefs = g.beliefs.filter((x) => x !== b); g.history.push({ ...b, died: t, followers: {} }); }
  }
}

// ---------- Trauerfeier: ein enger Mensch lädt ein, die anderen erinnern sich gemeinsam ----------
function planeTrauerfeier(state, name, near, tid) {
  const mourners = state.npcs.filter((x) => erwachsen(x) && near[x.name] >= 25).sort((a, b) => near[b.name] - near[a.name]);
  if (mourners.length < 2) return;
  state.leben.trauerfeiern.push({ id: Math.max(0, ...state.leben.trauerfeiern.map((e) => e.id)) + 1, name, host: mourners[0].name, second: mourners[1].name, until: state.t + 8 * DAY, tries: 0, planned: false, done: false, tod: tid });
}
export function trauerWish(state, n, o) {
  const e = state.leben?.trauerfeiern.find((x) => !x.done && x.host === n.name && x.second === o.name && state.t < x.until && x.tries < 2);
  if (!e) return null;
  if (e.planned && !n.plan) { e.planned = false; e.tries++; if (e.tries >= 2) return null; } // der erste Versuch ist gescheitert
  return e.planned ? null : { strength: 0.9, reason: `trauert um ${e.name} und will mit den anderen gemeinsam Abschied nehmen`, plan: { deceased: e.name, entry: e.id, place: 'relax' } };
}
export const makeTrauerfeier = (state) => makeGathering(state, 'relax');
const sicht = (state, name) => state.verstorbene.find((v) => v.name === name);
const cfg = (state, p) => {
  const d = p.deceased, v = sicht(state, d);
  return {
    inviteText: `zur Trauerfeier für ${d} im Park`, minGuests: 1, noun: 'trauerfeier',
    say: (o) => `${o.name}, ich lade zur Trauerfeier für ${d} in den Park ein. Kommst du?`,
    eligible: (x) => { const r = v?.rels?.[x.name]; return !!r && (r.affection >= 10 || r.familiarity >= 30); },
    accept: (st, plan, o, host) => { const r = v?.rels?.[o.name]; return r && (r.affection >= 40 || r.love >= 20) ? { accepted: true, reason: `hat ${d} sehr gemocht und will Abschied nehmen` } : answerInvite(st, { ...plan, kind: 'fest' }, o, host); },
    hold: (st, host, here, gone, plan) => halten(st, host, here, plan),
  };
};
export function runTrauerfeier(state, n, o, p) {
  const e = state.leben.trauerfeiern.find((x) => x.id === p.entry);
  if (e) e.planned = true;
  return gatherStep(state, n, p, cfg(state, p));
}
function halten(state, host, here, p) {
  const d = p.deceased, all = [host, ...here], e = state.leben.trauerfeiern.find((x) => x.id === p.entry);
  const id = emit(state, { type: 'trauerfeier', actor: host.name, cause: e?.tod ?? null, reason: `trauert um ${d} und hat die anderen eingeladen, gemeinsam Abschied zu nehmen`, text: `${host.name} hält mit ${names(here.map((g) => g.name))} im Park eine Trauerfeier für ${d}` });
  if (e) e.done = true;
  lebenStat(state, 'trauerfeiern');
  for (const x of all) {
    const ep = x.mem.episodes.filter((q) => q.who.includes(d) && !['verlust', 'trauerfeier', 'tagesnotiz', 'gespraech'].includes(q.kind)).sort((a, b) => b.importance * b.strength - a.importance * a.strength || b.t - a.t)[0];
    relieve(x, 'trauer', 0.35); feel(x, 6, `hat an der Trauerfeier für ${d} teilgenommen`, state.t);
    for (const y of all) if (y !== x) adjust(x.rel, y.name, { familiarity: 2 }, state.t);
    addEpisode(x.mem, { t: state.t, place: 'relax', who: [d, ...all.filter((y) => y !== x).map((y) => y.name)], kind: 'trauerfeier', feeling: 25, importance: 7, event: id, text: ep ? `Bei der Trauerfeier für ${d} habe ich mich erinnert: „${ep.text}“` : `Wir haben gemeinsam von ${d} Abschied genommen.` });
  }
  return id;
}

// ---------- Erinnerung an Verstorbene im Gespräch ----------
// Eine schöne Episode, die der Sprecher mit dem Verstorbenen hatte, wenn auch der Zuhörer ihn kannte
export function totenErinnerung(state, speaker, listener) {
  let best = null;
  for (const v of state.verstorbene ?? []) {
    if (!v.rels?.[listener.name] || !v.rels?.[speaker.name]) continue;
    for (const e of speaker.mem.episodes) {
      if (!e.who.includes(v.name) || e.feeling <= 0 || ['gespraech', 'trauerfeier', 'tagesnotiz'].includes(e.kind)) continue;
      if (!best || e.importance > best.e.importance) best = { e, name: v.name };
    }
  }
  return best;
}

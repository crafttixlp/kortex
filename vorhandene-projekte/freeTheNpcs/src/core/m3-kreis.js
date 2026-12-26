// Menschlicher, Teil 3b, Gruppen und Außenseiter: Aus wiederholtem Zusammensein und Nähe bilden sich Freundeskreise (Cliquen) mit Wir-Gefühl.
// Wer kaum Anschluss hat, gilt als Außenseiter und spürt es (Einsamkeit, vorsichtiger oder trotziger Ton). Mitglieder bevorzugen einander;
// warmherzige und neugierige Bewohner holen Außenseiter von sich aus dazu, und mit der Zeit wird es wahrscheinlicher: niemand bleibt für immer draußen.
// Zufall nur über mx3 (ob jemand einen Außenseiter einlädt). Alles andere ist deterministisch.
import { emit, findEvent } from './events.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { makePlan } from './plans.js';
import { planAllowed, isKind, erwachsen } from './leben.js';
import { stir } from './inner.js';
import { DAY, clamp, stat, sub, tageSeit } from './m3-basis.js';

export const MAX_KREISE = 5, MAX_MITGLIEDER = 6, AUSSEN_AB = 40, BAND = 28, BAND_HALTEN = 12;
const AU_ANSTIEG = 4, AU_ABBAU = 6;

export const kreisOf = (state, n) => (n.m3?.kr != null ? (state.m3.kreise ?? []).find((k) => k.id === n.m3.kr) ?? null : null);
export const gleicherKreis = (state, a, b) => a.m3?.kr != null && a.m3.kr === b.m3?.kr;
export const istAussen = (n) => (n.m3?.au ?? 0) >= AUSSEN_AB;
export const warm = (n) => !!n.curious || (n.forgive ?? 1) >= 1.5 || /gutmütig|gesellig|verspielt/.test(n.trait ?? '');
// Ton eines Außenseiters: Wer eher leise ist, tritt vorsichtig auf; wer nachträgt oder laut ist, wird trotzig
export const aussenTon = (n) => ((n.grudge ?? 1) > 1.2 || (n.w?.social ?? 1) >= 1.2 ? 'trotzig' : 'vorsichtig');

const aff = (a, b) => peekRelation(a.rel ?? {}, b.name);
const bund = (a, b, schwelle = BAND) => { const r = aff(a, b), q = aff(b, a); return Math.min(r.affection, q.affection) >= schwelle && Math.min(r.familiarity, q.familiarity) >= 40; };
const staerke = (a, b) => aff(a, b).affection + aff(b, a).affection;
const kreisKandidaten = (state) => state.npcs.filter((n) => n.m3 && erwachsen(n) && !isKind(n));

function bilden(state, mitglieder) {
  const K = state.m3, id = (K.kreisSeq = (K.kreisSeq ?? 0) + 1);
  const summen = mitglieder.map((n) => [n, mitglieder.reduce((s, o) => s + (o === n ? 0 : aff(n, o).affection), 0)]).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id);
  const gruender = summen[0][0], namen = mitglieder.map((n) => n.name), rest = namen.filter((x) => x !== gruender.name);
  const k = { id, m: namen, wir: 30, seit: state.t, event: null };
  k.event = emit(state, { type: 'kreis', actor: gruender.name, reason: `verbringt viel Zeit mit ${rest.join(' und ')} und fühlt sich in dieser Runde zu Hause`, text: `${namen.join(', ')} sind jetzt ein Freundeskreis` });
  K.kreise.push(k); stat(state, 'kreis');
  for (const n of mitglieder) beitritt(state, n, k);
  return k;
}
function beitritt(state, n, k) {
  n.m3.kr = k.id; n.m3.au = Math.max(0, (n.m3.au ?? 0) - 40);
  stir(n, 'freude', 8, { why: 'gehört zu einem Freundeskreis', t: state.t });
  addEpisode(n.mem, { t: state.t, who: k.m.filter((x) => x !== n.name), kind: 'kreis', feeling: 25, importance: 5, event: k.event, text: `Ich gehöre jetzt zu einem Freundeskreis mit ${k.m.filter((x) => x !== n.name).join(' und ')}.` });
}
function verlassen(state, n) { if (n.m3) n.m3.kr = null; }

// Jede Nacht: Kreise pflegen, erweitern, auflösen, neue bilden; Außenseiter spüren, wie es ist
export function kreisDaily(state) {
  const K = state.m3; K.kreise ??= [];
  const alle = kreisKandidaten(state), byName = new Map(alle.map((n) => [n.name, n]));
  const frueher = new Map(K.kreise.map((k) => [k.id, [...k.m]]));
  for (const k of K.kreise) { // Mitglieder, die niemanden im Kreis mehr leiden können oder weg sind, gehen
    for (const name of [...k.m]) {
      const n = byName.get(name); if (!n) { k.m = k.m.filter((x) => x !== name); if (n) verlassen(state, n); continue; }
      if (!k.m.some((o) => o !== name && byName.get(o) && bund(n, byName.get(o), BAND_HALTEN))) { k.m = k.m.filter((x) => x !== name); verlassen(state, n); }
    }
    const da = k.m.map((x) => byName.get(x)).filter(Boolean); let gesehen = 0, paare = 0;
    for (let i = 0; i < da.length; i++) for (let j = i + 1; j < da.length; j++) { paare++; if (tageSeit(state, da[i].m3.gesehen?.[da[j].name] ?? -1e9) <= 2) gesehen++; }
    k.wir = clamp(k.wir + (paare && gesehen * 2 >= paare ? 2 : -1), 0, 100);
  }
  const ende = K.kreise.filter((k) => k.m.length < 3);
  for (const k of ende) {
    const alle0 = frueher.get(k.id) ?? k.m, x = alle0.map((name) => byName.get(name)).find(Boolean); for (const name of k.m) { const n = byName.get(name); if (n) verlassen(state, n); }
    if (x) emit(state, { type: 'kreis-ende', actor: x.name, cause: k.event, reason: 'hat sich mit dem Kreis auseinandergelebt: es sind zu wenige übrig, die sich nahe sind', text: `Der Freundeskreis um ${alle0.join(', ')} löst sich auf` });
    stat(state, 'kreisEnde');
  }
  K.kreise = K.kreise.filter((k) => k.m.length >= 3);
  const frei = () => alle.filter((n) => n.m3.kr == null);
  for (const k of K.kreise) { // wer mit der Mehrheit des Kreises eng ist, kommt dazu
    if (k.m.length >= MAX_MITGLIEDER) continue;
    const da = k.m.map((x) => byName.get(x));
    const c = frei().map((n) => [n, da.filter((o) => bund(n, o)).length]).filter(([, z]) => z * 3 >= da.length * 2).sort((a, b) => b[1] - a[1] || a[0].id - b[0].id)[0];
    if (c) { k.m.push(c[0].name); beitritt(state, c[0], k); stat(state, 'kreisBeitritt'); }
  }
  while (K.kreise.length < MAX_KREISE) { // neue Kreise: drei, die einander alle nahe sind
    const f = frei(); let beste = null, bw = 0;
    for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) {
      if (!bund(f[i], f[j])) continue;
      for (let l = j + 1; l < f.length; l++) if (bund(f[i], f[l]) && bund(f[j], f[l])) { const w = staerke(f[i], f[j]) + staerke(f[i], f[l]) + staerke(f[j], f[l]); if (w > bw) { bw = w; beste = [f[i], f[j], f[l]]; } }
    }
    if (!beste) break;
    bilden(state, beste);
  }
  for (const n of alle) aussenTag(state, n, alle);
  einbeziehenDaily(state, alle);
}

// Anschluss zählen: Wer in keinem Kreis ist und höchstens einen Menschen näher kennt, rutscht nach draußen
function aussenTag(state, n, alle) {
  const m = n.m3, freunde = alle.filter((o) => o !== n && aff(n, o).affection >= 20).length, neu = state.t < 5 * DAY;
  const ohne = m.kr == null && freunde <= 1 && !neu && !n.gesund?.krank;
  m.au = clamp((m.au ?? 0) + (ohne ? AU_ANSTIEG : m.kr != null ? -10 : -AU_ABBAU), 0, 100);
  if (m.au >= AUSSEN_AB) {
    if (!m.aussenSeit) {
      m.aussenSeit = state.t;
      const id = m.aussenEv = emit(state, { type: 'aussenseiter', actor: n.name, reason: `hat kaum Anschluss (${freunde ? 'nur eine nähere Bekanntschaft' : 'niemanden, der nahesteht'}) und fühlt sich ${aussenTon(n) === 'vorsichtig' ? 'unsicher am Rand' : 'trotzig am Rand'}`, text: `${n.name} fühlt sich außen vor` });
      addEpisode(n.mem, { t: state.t, who: [], kind: 'aussen', feeling: -25, importance: 5, event: id, text: 'Ich gehöre nirgends so richtig dazu.' });
      stat(state, 'aussenseiter');
    }
    stir(n, 'einsamkeit', 5, { why: 'gehört nirgends so richtig dazu', t: state.t });
  } else if (m.aussenSeit && m.au < 20) {
    delete m.aussenSeit; delete m.aussenEv; stat(state, 'aussenEnde');
    addEpisode(n.mem, { t: state.t, who: [], kind: 'aussen', feeling: 25, importance: 4, text: 'Ich gehöre wieder dazu.' });
  }
}

// Warmherzige und Neugierige holen Außenseiter dazu; je länger jemand draußen ist, desto eher findet sich jemand
function einbeziehenDaily(state, alle) {
  for (const o of alle.filter(istAussen).sort((a, b) => a.id - b.id)) {
    const tage = Math.floor(tageSeit(state, o.m3.aussenSeit ?? state.t));
    if (o.m3.eingeladenAt != null && tageSeit(state, o.m3.eingeladenAt) < 3) continue;
    const helfer = alle.filter((a) => a !== o && !istAussen(a) && !a.plan && !a.invites?.length && !a.gesund?.krank && planAllowed(state, a, o, 'treffen') && aff(a, o).affection > -5 && !a.m3.groll?.[o.name]);
    for (const a of helfer.sort((x, y) => x.id - y.id)) {
      const p = clamp((warm(a) ? 0.07 : 0.015) + 0.012 * Math.min(40, tage) + (a.m3.kr != null ? 0.02 : 0), 0, 0.6);
      if (rnd(state, 0, 1) < p) { einbeziehen(state, a, o); break; }
    }
  }
}
export function einbeziehen(state, a, o) {
  const reason = `hat bemerkt, dass ${o.name} kaum Anschluss hat, und will ${o.name} dazuholen`;
  const id = emit(state, { type: 'einbezogen', actor: a.name, about: o.name, cause: findEvent(state, o.m3.aussenEv) ? o.m3.aussenEv : null, reason, text: `${a.name} bezieht ${o.name} mit ein` });
  a.plan = makePlan(state, a, { kind: 'treffen', target: o.name, reason });
  const vid = emit(state, { type: 'vorhaben', actor: a.name, about: o.name, cause: id, reason, text: `${a.name} nimmt sich vor, ${o.name} einzuladen` });
  a.plan.events.push({ type: 'vorhaben', id: vid });
  o.m3.eingeladenAt = state.t; o.m3.au = Math.max(0, o.m3.au - 25);
  adjust(o.rel, a.name, { affection: 3, trust: 1.5, familiarity: 2 }, state.t); adjust(a.rel, o.name, { familiarity: 2, affection: 0.5 }, state.t);
  stir(o, 'dankbarkeit', 10, { about: a.name, why: `wurde von ${a.name} einbezogen`, t: state.t });
  addEpisode(o.mem, { t: state.t, who: [a.name], kind: 'einbezogen', feeling: 30, importance: 5, event: id, text: `${a.name} hat mich einbezogen, das tat gut.` });
  addEpisode(a.mem, { t: state.t, who: [o.name], kind: 'einbezogen', feeling: 12, importance: 4, event: id, text: `Ich habe ${o.name} einbezogen, damit ${o.name} nicht allein bleibt.` });
  const k = kreisOf(state, a);
  if (k && k.m.length < MAX_MITGLIEDER && o.m3.kr == null && bund(o, a, 14)) { k.m.push(o.name); beitritt(state, o, k); stat(state, 'kreisBeitritt'); }
  stat(state, 'einbezogen'); sub(state, 'einbezogenVon', warm(a) ? 'warm' : 'andere');
}

// Nutzenwerte: Kreismitglieder suchen einander, Außenseiter wagen von selbst gelegentlich den ersten Schritt (ohne Zufall)
export function kreisNutzen(state, n, s) {
  const m = n.m3; if (!m) return;
  const k = kreisOf(state, n);
  if (k && s.social > 0) s.social += 0.06 * (k.wir / 100);
  if ((m.au ?? 0) >= AUSSEN_AB && s.social > 0) s.social += 0.04 + 0.0015 * Math.min(40, tageSeit(state, m.aussenSeit ?? state.t));
}
// Gesprächsabsichten: Wer im selben Kreis ist, redet lieber miteinander; Außenseiter sind vorsichtig oder trotzig
export function kreisScores(state, S, L, s) {
  if (gleicherKreis(state, S, L)) { const k = kreisOf(state, S); s.plaudern += 0.04 + 0.08 * (k?.wir ?? 0) / 100; if (s.kompliment > 0) s.kompliment += 0.04; s.spott *= 0.5; }
  if (istAussen(S)) {
    if (aussenTon(S) === 'vorsichtig') { s.plaudern *= 0.85; if (s.kompliment > 0) s.kompliment *= 0.8; s.klagen *= 0.8; } else { s.spott += 0.04; s.klagen += 0.06; if (s.kompliment > 0) s.kompliment *= 0.8; }
  }
}

export function describeKreis(state, n) {
  const out = [], k = kreisOf(state, n), m = n.m3;
  if (k) out.push(`Gehört zum Freundeskreis mit ${k.m.filter((x) => x !== n.name).join(', ')} (Wir-Gefühl ${Math.round(k.wir)}).`);
  if (istAussen(n)) out.push(`Außenseiter seit ${Math.floor(tageSeit(state, m.aussenSeit ?? state.t))} Tagen, ${aussenTon(n)} (Anschluss ${Math.round(100 - m.au)}).`);
  else if (!k) out.push('Noch in keinem Freundeskreis.');
  return out;
}

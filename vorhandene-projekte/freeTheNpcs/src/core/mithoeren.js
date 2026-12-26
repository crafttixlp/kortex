// Mithören (Etappe 13a): Jedes Gespräch hat eine Hörweite. Wer darin steht und zuhört, bekommt den Inhalt abgeschwächt mit: ein eigener Beleg
// (n.mem Episode 'mitgehoert' und Wissen 'gehört von', dazu state.stimmen.gehoert) und je nach Lage eine Folge: Gerücht (wird später weitererzählt),
// Missverständnis (falsch verstanden oder auf sich bezogen) oder Betroffenheit (selbst gemeint oder Freunde im Streit). Daraus kann ein Zettel werden (zettel.js).
// Alles über die bestehende Gesprächskette: der Haken hängt am Ende von talk() (stimmen.js). Zufall nur über festen Hash, nie über einen Strom.
import { emit } from './events.js';
import { addEpisode, learnFact } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { hear } from './learning.js';
import { PLACES } from './world.js';
import { stZustand, zufall01, stStat, stm, seit, tagVon, lebendig, schlaeft, clamp, MAX_GEHOERT } from './stimmen-basis.js';
import { vormerken } from './zettel.js';

export const HOER = 220, PAUSE_HOERER = 12 * 60, MAX_HOERER = 2, MAX_TAG = 2;
// Tonlage je Art: Lautstärke 0..1 (Hörweite = 220 * Lautstärke) und Vorzeichen; Geheimes wird geflüstert
const ARTEN = {
  streit: { laut: 0.8, ton: -1, verb: 'sich streiten' }, tratsch: { laut: 0.35, ton: 0, verb: 'tratschen' }, geheimnis: { laut: 0.12, ton: -1, verb: 'etwas Heikles flüstern' },
  klage: { laut: 0.4, ton: -1, verb: 'klagen' }, versoehnung: { laut: 0.3, ton: 1, verb: 'sich vertragen' }, lob: { laut: 0.3, ton: 1, verb: 'sich Nettigkeiten sagen' }, meinung: { laut: 0.45, ton: 0, verb: 'sich in die Wolle kriegen' },
};
export const ART_VERB = Object.fromEntries(Object.entries(ARTEN).map(([k, v]) => [k, v.verb]));

// Was im Gespräch Hörenswertes gesagt wurde: { art, ton, taeter, opfer, thema, fact, dim, sign, sprecher } oder null (Gruß und Plauderei bleiben unbemerkt)
export function inhaltVon(rec) {
  const ts = (rec.turns ?? []).filter((t) => !t.antwort);
  const w = (i) => ts.find((t) => t.intent === i);
  const sp = w('spott'), ge = w('geruecht'), kl = ts.find((t) => t.intent === 'klagen' && ['gefuehl', 'schuld', 'groll', 'krise'].includes(t.topic?.kind)), en = w('entschuldigung'), ko = w('kompliment'), ue = w('ueberzeugen');
  const mk = (art, t, extra = {}) => ({ art, ton: ARTEN[art].ton, taeter: t.speaker, opfer: t.listener, thema: null, sprecher: t.speaker, ...extra });
  if (sp) return mk('streit', sp);
  if (ge?.topic?.kind === 'geheimnis') return mk('geheimnis', ge);
  if (ge?.topic?.kind === 'person') return { ...mk('tratsch', ge, { thema: ge.topic.about, fact: ge.topic.fact ?? null, dim: ge.topic.dim ?? 'freundlich', sign: ge.topic.sign || Math.sign(ge.topic.feeling || 0) }), ton: Math.sign(ge.topic.feeling || 0) };
  if (rec.mood <= -10) return mk('streit', ts.find((t) => t.intent === 'klagen') ?? ts[0]);
  if (kl) return mk('klage', kl);
  if (en) return mk('versoehnung', en);
  if (ue) return mk('meinung', ue);
  if (ko && rec.mood >= 20) return mk('lob', ko);
  return null;
}
// Lautstärke eines Gesprächs 0..1 (draußen auf dem Marktplatz trägt der Schall weiter, in Häusern und Büros weniger)
export function lautVon(rec, inh) {
  const aussen = rec.place === 'social' || rec.place === 'relax', basis = inh ? ARTEN[inh.art].laut : 0.3;
  return clamp(basis + (aussen ? 0.1 : -0.1), 0.05, 1);
}
export const hoerweite = (laut) => HOER * laut;

const aff = (n, name) => peekRelation(n.rel, name).affection;
const wo = (a) => (a.action === 'social' ? 'am Marktplatz' : a.action === 'relax' ? 'im Park' : PLACES[a.action]?.label ? `bei ${PLACES[a.action].label}` : 'im Dorf');
const EPI = {
  streit: (A, B, o) => `Ich habe mitgehört, wie sich ${A} und ${B} ${o} gestritten haben.`, tratsch: (A, B, o, th) => `Ich habe mitgehört, wie ${A} und ${B} ${o} über ${th} getratscht haben.`,
  geheimnis: (A, B, o) => `Ich habe mitgehört, wie ${A} und ${B} ${o} etwas Heikles flüsterten.`, klage: (A, B, o) => `Ich habe mitgehört, wie ${A} sich bei ${B} ${o} beklagt hat.`,
  versoehnung: (A, B, o) => `Ich habe mitgehört, wie sich ${A} und ${B} ${o} wieder vertragen haben.`, lob: (A, B, o) => `Ich habe mitgehört, wie ${A} und ${B} ${o} nett zueinander waren.`,
  meinung: (A, B, o) => `Ich habe mitgehört, wie ${A} und ${B} ${o} gestritten haben, wer recht hat.`,
};

// Nach jedem Gespräch (stimmen.js): wer steht in Hörweite und hört zu? Gibt die Einträge zurück. gruppe: Namen, die selbst mitreden (hören nicht „mit“)
export function mithoeren(state, rec, a, b, gruppe = []) {
  const S = stZustand(state), inh = inhaltVon(rec); if (!S || !inh || rec.event == null) return [];
  const laut = lautVon(rec, inh), weite = hoerweite(laut);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, tag = tagVon(state), out = [];
  const kand = state.npcs.filter((c) => c !== a && c !== b && !gruppe.includes(c.name) && lebendig(c) && !schlaeft(c) && seit(state, c, 'hT') >= PAUSE_HOERER && (c.stm?.hTag === tag ? (c.stm.hN ?? 0) < MAX_TAG : true))
    .map((c) => ({ c, d: Math.hypot(c.x - mx, c.y - my) })).filter((x) => x.d <= weite).sort((p, q) => p.d - q.d || p.c.id - q.c.id);
  for (const { c, d } of kand) {
    if (out.length >= MAX_HOERER) break;
    const p = clamp(0.05 + (c.curious ? 0.08 : 0) + ((c.w?.social ?? 1) - 1) * 0.05 + (c.action === 'social' || c.action === 'relax' ? 0.03 : 0) + (inh.art === 'streit' ? 0.25 : 0) + (1 - d / weite) * 0.05, 0.02, 0.6);
    if (zufall01('hoert', c.name, rec.event) >= p) continue;
    out.push(hoert(state, rec, inh, a, b, c, d, weite));
  }
  return out;
}

function hoert(state, rec, inh, a, b, c, d, weite) {
  const S = state.stimmen, klar = Math.round(clamp(100 - 60 * d / weite + (inh.art === 'streit' ? 10 : 0), 35, 100)), A = inh.taeter, B = inh.opfer;
  const ort = wo(a), betrifft = inh.thema === c.name || (inh.art === 'streit' && (aff(c, A) >= 30 || aff(c, B) >= 30)), gemeint = inh.thema === c.name;
  const ev = emit(state, { type: 'mithoeren', actor: c.name, about: A, cause: rec.event, reason: `stand ${ort} in Hörweite und hat zugehört, als ${A} und ${B} ${ART_VERB[inh.art]}`, text: `${c.name} hört mit, wie ${A} und ${B} ${ART_VERB[inh.art]}` });
  const cs = stm(c); cs.hT = Math.round(state.t); const tag = tagVon(state); cs.hN = cs.hTag === tag ? (cs.hN ?? 0) + 1 : 1; cs.hTag = tag;
  const e = { id: ++S.hid, t: Math.round(state.t), hoerer: c.name, a: A, b: B, art: inh.art, ton: inh.ton, thema: inh.thema, ort, ev, rec: rec.event, klar, folge: 'nichts', erz: 0 };
  const text = EPI[inh.art](A, B, ort, inh.thema ?? '');
  addEpisode(c.mem, { t: state.t, place: c.action, who: [A, B], kind: 'mitgehoert', feeling: Math.round(inh.ton * 18 * klar / 100), importance: 4, source: A, certainty: Math.round(klar * 0.7), event: ev, text });
  const wirkt = (f, extra = {}) => { e.folge = f; stStat(state, `hoeren-${f}`); return extra; };
  if (gemeint) { // über den Zuhörer selbst geredet: Betroffenheit, nur abgeschwächt (er hat nur einen Teil gehört)
    const f = inh.ton < 0 ? 'aerger' : 'freude', st = Math.round(14 * klar / 100);
    wirkt('betroffen'); stir(c, f, st, { about: A, why: `hat mitgehört, wie ${A} über das eigene Verhalten geredet hat`, t: state.t });
    adjust(c.rel, A, { affection: inh.ton * 2 * klar / 100, trust: inh.ton * 1.2 * klar / 100 }, state.t);
    emit(state, { type: 'mithoeren-betroffen', actor: c.name, about: A, cause: ev, reason: `hat gehört, wie ${A} ${ort} über ${inh.ton < 0 ? 'das eigene Tun schlecht' : 'das eigene Tun freundlich'} geredet hat`, text: `${c.name} ist betroffen von dem, was ${A} gesagt hat` });
    vormerken(state, c, { art: 'beschwerde', an: A, cause: ev, ton: inh.ton });
  } else if (betrifft) { // Freunde im Streit: Sorge und Mitgefühl
    wirkt('sorge'); stir(c, 'trauer', Math.round(9 * klar / 100), { about: aff(c, A) >= aff(c, B) ? A : B, why: `hat mitgehört, wie ${A} und ${B} sich gestritten haben`, t: state.t });
    vormerken(state, c, { art: 'streit-zeuge', an: 'Du', cause: ev, a: A, b: B });
  } else if (zufall01('miss', c.name, rec.event) < clamp(0.08 + (100 - klar) / 100 * 0.35, 0.05, 0.4)) { // falsch verstanden
    const verw = inh.art === 'streit' && zufall01('miss-wie', c.name, rec.event) < 0.5;
    if (verw) { // die Rollen verwechselt: wer gestritten hat, wird dem Falschen angelastet
      wirkt('verwechselt'); learnFact(c.mem, { about: B, fact: `hat sich mit ${A} gestritten und wurde laut`, source: A, certainty: Math.round(klar * 0.45), t: state.t, dim: 'freundlich', sign: -1 });
      emit(state, { type: 'mithoeren-missverstanden', actor: c.name, about: B, cause: ev, reason: `hat nur Wortfetzen verstanden und den Streit zwischen ${A} und ${B} falsch zugeordnet`, text: `${c.name} hat den Streit von ${A} und ${B} falsch verstanden` });
    } else { // auf sich bezogen
      wirkt('bezogen'); stir(c, 'aerger', Math.round(9 * klar / 100), { about: A, why: `glaubt, dass ${A} über das eigene Tun geredet hat`, t: state.t }); adjust(c.rel, A, { affection: -1.8, trust: -1 }, state.t);
      emit(state, { type: 'mithoeren-missverstanden', actor: c.name, about: A, cause: ev, reason: `hat nur Wortfetzen verstanden und geglaubt, es gehe um das eigene Tun`, text: `${c.name} bezieht auf sich, was ${A} gesagt hat` });
      learnFact(c.mem, { about: A, fact: 'hat über mich geredet', source: A, certainty: 35, t: state.t, dim: 'freundlich', sign: -1 });
    }
  } else if (['streit', 'tratsch'].includes(inh.art) && zufall01('geruecht', c.name, rec.event) < 0.7) { // aus dem Gehörten wird ein Gerücht
    const um = inh.art === 'tratsch' ? inh.thema : A, sign = inh.art === 'tratsch' ? inh.sign || -1 : -1;
    wirkt('geruecht'); learnFact(c.mem, { about: um, fact: inh.art === 'tratsch' ? (inh.fact ?? `wurde als ${sign < 0 ? 'unfreundlich' : 'freundlich'} beschrieben`) : `hat sich mit ${B} gestritten`, source: inh.sprecher, certainty: Math.round(klar * 0.55), t: state.t, dim: inh.dim ?? 'freundlich', sign });
    if (inh.art === 'tratsch') hear(c, { from: inh.sprecher, about: um, sign, t: state.t });
  }
  S.gehoert.push(e); while (S.gehoert.length > MAX_GEHOERT) S.gehoert.shift();
  if (inh.art === 'streit' && e.folge !== 'sorge' && e.folge !== 'betroffen') vormerken(state, c, { art: 'streit-zeuge', an: 'Du', cause: ev, a: A, b: B });
  stStat(state, 'mithoeren');
  return e;
}

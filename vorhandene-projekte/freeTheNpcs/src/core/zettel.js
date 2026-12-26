// Briefe und Zettel (Etappe 13a): eine Nachricht ist ein Gesprächsbeitrag mit Verzögerung. Bewohner schreiben aus eigenem Antrieb, wenn der Empfänger nicht
// erreichbar ist (verreist, verstimmt, nicht in der Nähe) oder das Thema heikel ist. Auch an dich: der Zettel hängt am nächsten Morgen „an deiner Tür“.
// Ergänzt die Briefe von Menschlicher 3b (m3-werk.js: Trost, Versöhnung, Vermissen, Freude, Bewohner an Bewohner): hier nur die Fälle, die dort fehlen.
// Anlass vormerken (n.stm.anl, höchstens 3), nachts entscheiden (stimmenDaily), am Morgen zustellen (stimmenStep). Zufall nur über festen Hash.
import { emit, findEvent } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir, relieve } from './inner.js';
import { erwachsen } from './leben.js';
import { stZustand, zufall01, stStat, stm, seit, lebendig, abstand, clamp, kuerzer, DAY, MAX_POST } from './stimmen-basis.js';
import { zettelText } from './sprache/bau-stimmen.js';

export const PAUSE_ZETTEL = 3 * DAY, ANLASS_MAX = 3, ANLASS_ALTER = 2 * DAY, PAUSE_PAAR = 10 * DAY, ERREICHBAR = 150;
const FRUEH = 7 * 60, SPANNE = 3 * 60; // Zustellung am Morgen (7 bis 10 Uhr)

// Anlass vormerken (ohne Zufall): { art, an, cause, ... }; der Entschluss fällt nachts
export function vormerken(state, n, anl) {
  const s = stm(n), L = (s.anl ??= []);
  if (L.some((x) => x.art === anl.art && x.cause === anl.cause)) return false;
  L.push({ ...anl, t: Math.round(state.t) }); while (L.length > ANLASS_MAX) L.shift();
  return true;
}

const erreichbar = (state, n, an) => { // sieht und spricht der Schreiber den Empfänger gerade ohne Mühe?
  if (an === 'Du') return !state.du?.away && abstand(n, state.player) < ERREICHBAR;
  const o = state.npcs.find((x) => x.name === an);
  return !!o && !o.reise && abstand(n, o) < ERREICHBAR;
};

// Schreibt einen Zettel (Ereignis über emit, Erinnerung beim Schreiber, Eintrag in state.stimmen.post)
export function schreibe(state, w, an, art, d, cause, reason) {
  const S = state.stimmen, h = Math.round(zufall01('zettel-text', w.name, cause ?? 0, art) * 1e6);
  const text = zettelText(art, w.name, an, d, h); if (!text) return null;
  const ev = emit(state, { type: 'zettel', actor: w.name, about: an, cause: cause != null && findEvent(state, cause) ? cause : null, reason, text: `${w.name} schreibt ${an === 'Du' ? 'dir' : an} einen Zettel` });
  const tag0 = Math.floor(state.t / DAY), ab = (state.t > tag0 * DAY + FRUEH ? tag0 + 1 : tag0) * DAY + FRUEH + Math.floor(zufall01('zettel-ab', w.name, ev) * SPANNE);
  S.post.push({ id: ++S.zid, von: w.name, an, t: Math.round(state.t), ab, art, text: kuerzer(text, 200), ev, zu: false, gel: false, antw: null });
  while (S.post.length > MAX_POST) { const i = S.post.findIndex((p) => p.zu && (p.gel || p.an !== 'Du')); S.post.splice(i >= 0 ? i : 0, 1); }
  S.naechste = S.naechste == null ? ab : Math.min(S.naechste, ab);
  addEpisode(w.mem, { t: state.t, who: an === 'Du' ? ['Du'] : [an], kind: 'zettel', feeling: art === 'du-dank' ? 15 : -5, importance: 4, event: ev, text: `Ich habe ${an === 'Du' ? 'dir' : an} einen Zettel geschrieben.` });
  stm(w).zT = Math.round(state.t); stStat(state, 'zettel'); stStat(state, `zettel-${art}`);
  return ev;
}

// Einmal pro Nacht (stimmenDaily): vorgemerkte Anlässe und eigene Antriebe prüfen; höchstens ein Zettel je Bewohner und Nacht
export function zettelDaily(state) {
  const S = stZustand(state); if (!S) return;
  for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) {
    if (!lebendig(n) || !erwachsen(n) || n.gesund?.krank || seit(state, n, 'zT') < PAUSE_ZETTEL) continue;
    const s = stm(n); if (s.anl) { s.anl = s.anl.filter((x) => state.t - x.t <= ANLASS_ALTER); if (!s.anl.length) delete s.anl; }
    const a = (s.anl ?? []).find((x) => entscheide(state, n, x)) ?? eigener(state, n);
    if (!a) continue;
    if (s.anl) s.anl = s.anl.filter((x) => x !== a);
    schreibe(state, n, a.an, a.art, a.d ?? a, a.cause ?? null, a.reason ?? grund(state, n, a));
  }
}

const feind = (n, name) => peekRelation(n.rel, name).affection;
function grund(state, n, a) {
  if (a.art === 'streit-zeuge') return `hat mitbekommen, wie sich ${a.a} und ${a.b} gestritten haben, will sich aber nicht einmischen und schreibt dir lieber`;
  if (a.art === 'beschwerde') return `hat etwas auf dem Herzen, was ${a.an} nicht ins Gesicht gesagt werden soll, und schreibt es auf`;
  return 'will etwas mitteilen und schreibt es auf';
}
// Entscheidet über einen vorgemerkten Anlass (fester Hash; ohne Zufall aus einem Strom)
function entscheide(state, n, x) {
  const tr = peekRelation(n.rel, 'Du'), f = n.feelings ?? {};
  if (x.art === 'streit-zeuge') {
    if (erreichbar(state, n, 'Du')) return false; // wer dich sieht, sagt es dir selbst
    const p = 0.3 + Math.max(0, tr.affection) / 200 + (tr.trust - 30) / 300 + ((f.trauer ?? 0) + (f.aerger ?? 0) >= 10 ? 0.15 : 0) + (x.a && peekRelation(n.rel, x.a).affection >= 30 ? 0.1 : 0);
    x.d = { a: x.a, b: x.b, ort: 'am Marktplatz' };
    return zufall01('zettel-du', n.name, x.cause) < clamp(p, 0.05, 0.85);
  }
  if (x.art === 'beschwerde') {
    const o = state.npcs.find((q) => q.name === x.an); if (!o || !lebendig(o) || erreichbar(state, n, x.an) && feind(n, x.an) > -10) return false;
    return zufall01('zettel-besch', n.name, x.cause) < 0.35;
  }
  return false;
}
// Eigener Antrieb ohne vorgemerkten Anlass: Verabredung mit einem Freund, der verreist ist; Dank oder Beschwerde an dich
function eigener(state, n) {
  const tag = Math.floor(state.t / DAY), f = n.feelings ?? {}, c = n.feelCause ?? {};
  for (const o of [...state.npcs].sort((a, b) => a.id - b.id)) {
    if (o === n || !o.reise || peekRelation(n.rel, o.name).affection < 45 || state.t - (stm(n).pz?.[o.name] ?? -Infinity) < PAUSE_PAAR) continue;
    if (zufall01('zettel-treff', n.name, o.name, tag) >= 0.2) continue;
    (stm(n).pz ??= {})[o.name] = Math.round(state.t);
    return { art: 'verabredung', an: o.name, cause: null, reason: `will sich mit ${o.name} verabreden, aber ${o.name} ist im Nachbardorf, und hinterlässt einen Zettel an der Tür` };
  }
  if (!erreichbar(state, n, 'Du')) {
    if ((f.aerger ?? 0) >= 25 && c.aerger?.about === 'Du' && zufall01('zettel-dub', n.name, tag) < 0.5) return { art: 'du-beschwerde', an: 'Du', cause: null, reason: 'ist verstimmt wegen dir, will es aber nicht im Streit sagen und schreibt lieber' };
    if ((f.dankbarkeit ?? 0) >= 25 && c.dankbarkeit?.about === 'Du' && zufall01('zettel-dud', n.name, tag) < 0.5) return { art: 'du-dank', an: 'Du', cause: null, reason: 'ist dir dankbar und schreibt es auf, weil du gerade nicht in der Nähe bist' };
  }
  return null;
}

// Jede Spielminute (stimmenStep): was fällig ist, wird zugestellt
export function zettelStep(state) {
  const S = state.stimmen; if (!S || S.naechste == null || state.t < S.naechste) return;
  let rest = null;
  for (const p of [...S.post]) {
    if (p.zu) continue;
    if (p.ab > state.t) { rest = rest == null ? p.ab : Math.min(rest, p.ab); continue; }
    zustellen(state, p);
  }
  S.naechste = rest; S.post = S.post.filter((p) => !(p.zu && p.an !== 'Du')); // zugestellte Zettel an Bewohner liegen in deren Erinnerung
}
function zustellen(state, p) {
  p.zu = true; stStat(state, 'zugestellt');
  if (p.an === 'Du') {
    p.da = emit(state, { type: 'zettel-da', actor: p.von, about: 'Du', cause: p.ev, reason: 'hängt den Zettel in der Frühe an deine Tür', text: `Ein Zettel von ${p.von} hängt an deiner Tür` });
    return;
  }
  const o = state.npcs.find((x) => x.name === p.an), w = state.npcs.find((x) => x.name === p.von);
  if (!o) return;
  if (p.von === 'Du') return antwortWirkt(state, o, p);
  if (!w) return;
  const hart = p.art === 'beschwerde';
  addEpisode(o.mem, { t: state.t, who: [w.name], kind: 'zettel', feeling: hart ? -18 : 15, importance: 5, source: w.name, event: p.ev, text: `${w.name} hat mir einen Zettel hinterlassen: „${p.text}“` });
  if (hart) { stir(o, 'aerger', 7, { about: w.name, why: `hat einen Zettel von ${w.name} bekommen, der trifft`, t: state.t }); adjust(o.rel, w.name, { affection: -1.5, trust: -1, familiarity: 0.5 }, state.t); relieve(w, 'aerger', 0.2); }
  else { stir(o, 'freude', 6, { about: w.name, why: `hat einen Zettel von ${w.name} gefunden`, t: state.t }); adjust(o.rel, w.name, { affection: 1, familiarity: 1 }, state.t); }
  adjust(w.rel, o.name, { familiarity: 0.5 }, state.t); stStat(state, `zettel-wirkt-${p.art}`);
}
// Deine Antwort kommt beim Schreiber an (Wirkung nach der Art der Antwort)
function antwortWirkt(state, o, p) {
  const art = p.art.replace('antwort-', ''), W = { freundlich: { affection: 3, trust: 2 }, kuemmern: { affection: 2, trust: 4 }, abwimmeln: { affection: -3, trust: -2 } }[art]; if (!W) return;
  adjust(o.rel, 'Du', W, state.t);
  addEpisode(o.mem, { t: state.t, who: ['Du'], kind: 'zettel', feeling: art === 'abwimmeln' ? -12 : 14, importance: 5, event: p.ev, text: `Du hast auf meinen Zettel geantwortet: „${p.text}“` });
  if (art === 'abwimmeln') stir(o, 'aerger', 5, { about: 'Du', why: 'hat auf den Zettel eine Abfuhr bekommen', t: state.t });
  else { relieve(o, 'aerger', 0.2); if (art === 'kuemmern') stir(o, 'dankbarkeit', 8, { about: 'Du', why: 'hat zugesagt, sich zu kümmern', t: state.t }); else stir(o, 'freude', 5, { about: 'Du', why: 'hat eine freundliche Antwort bekommen', t: state.t }); }
  stStat(state, `antwort-${art}`);
}

// Nachbarschaftshilfe und Hilfe in der Not (14a). Wer eine Aufgabe (Tragen, Reparieren, Pflegen) nicht allein schafft, fragt zuerst Freunde, dann Nachbarn,
// einen nach dem anderen im Abstand von 30 Spielminuten. Jeder Gefragte entscheidet selbst (Zuneigung, offene Gefallen, Laune, Kraft, Arbeit). Abgelehnte Bitten
// bleiben in Erinnerung (Kränkung, Fragen wird seltener), erfüllte auch: Dankbarkeit, ein offener Gefallen (n.zus.gef[Helfer]), Ansehen für Hilfsbereite
// (Ruf großzügig, weitergetragen vom Dankbaren). Wer einen Gefallen schuldet, löst ihn von sich aus ein. Unerfüllte Bitten kommen ans Schwarze Brett (zus-brett.js).
// Hilfe in der Not: ist jemand ernsthaft krank oder knapp bei Kasse und der Zusammenhalt im Dorf stark genug, organisiert einer Unterstützung (Geld, Essen, Besuch);
// sonst bleibt der Notleidende allein, und das wird festgehalten.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { ehrgeiz } from './macht.js';
import { spreadRuf } from './village.js';
import { wealthWord } from './economy.js';
import { HOMES, hourOf } from './world.js';
import { zusZustand, zusStat, zufall01, clamp, aff, tagVon, npcByName, sortiert, zn, frei, zusammenhalt, MAX_BITTEN, DAY } from './zus-basis.js';
import { erwachsen } from './leben.js';

export const HILFE = {
  tragen: { was: 'beim Tragen von Brennholz', dazu: 'das Tragen' },
  reparieren: { was: 'beim Reparieren des Gartenzauns', dazu: 'das Reparieren' },
  pflegen: { was: 'bei der Pflege des Gartens', dazu: 'das Pflegen' },
};
export const BITTE_P = 0.0012, BITTE_PAUSE = 4 * DAY, NEIN_GEDAECHTNIS = 20 * DAY, MAX_KETTE = 4, SCHULD_MAX = 3, ZURUECK_P = 0.08, NOT_ZH = 0.52, NOT_PAUSE = 10 * DAY, NOT_ALLEIN_PAUSE = 15 * DAY;
const mitte = (n) => { const h = HOMES[n.home ?? 0]; return { x: h.x + h.w / 2, y: h.y + h.h / 2 }; };
const abstand = (a, b) => { const p = mitte(a), q = mitte(b); return Math.hypot(p.x - q.x, p.y - q.y); };
export const bitteById = (state, id) => (state.zus?.bitten ?? []).find((b) => b.id === id) ?? null;

// Wen eine Bitte erreicht: zuerst Freunde (Zuneigung ab 20), dann Nachbarn (die nächsten Häuser); wer kürzlich abgelehnt hat, wird nicht noch einmal gefragt
function kette(state, A) {
  const nein = zn(A).nein ?? {}, ok = (o) => o !== A && erwachsen(o) && !o.reise && state.t - (nein[o.name] ?? -Infinity) >= NEIN_GEDAECHTNIS;
  const freunde = sortiert(state).filter((o) => ok(o) && aff(A, o) >= 20).sort((a, b) => aff(A, b) - aff(A, a) || a.id - b.id).slice(0, 2).map((o) => ({ n: o.name, f: 'f' }));
  const nachbarn = sortiert(state).filter((o) => ok(o) && o.home !== A.home && !freunde.some((f) => f.n === o.name)).sort((a, b) => abstand(A, a) - abstand(A, b) || a.id - b.id).slice(0, 2).map((o) => ({ n: o.name, f: 'n' }));
  return [...freunde, ...nachbarn].slice(0, MAX_KETTE);
}
export function bitteArt(A, tag) {
  if (A.gesund?.krank) return 'pflegen';
  if ((A.age ?? 30) >= 60 || (A.needs?.energy ?? 100) < 40) return 'tragen';
  return ['tragen', 'reparieren', 'pflegen'][Math.floor(zufall01('zus-ba', A.name, tag) * 3)];
}
function bitteAnlass(A, art) {
  return A.gesund?.krank ? `ist krank (${A.gesund.krank.art}) und schafft ${HILFE[art].dazu} nicht allein` : (A.age ?? 30) >= 60 && art === 'tragen' ? 'ist nicht mehr so kräftig und schafft das Tragen nicht allein' : `schafft ${HILFE[art].dazu} nicht allein`;
}
// Neigung zu helfen (0..1) und, wenn nicht, der wahre Grund
export function hilfeWille(state, H, A, id) {
  const gef = zn(H).gef?.[A.name] ?? 0, nein = (zn(H).nein?.[A.name] ?? -Infinity), a = aff(H, A);
  let p = 0.18 + 0.45 * clamp((a + 10) / 70, 0, 1) + (gef > 0 ? 0.35 : 0) + (H.forgive > 1.2 || /gutmütig/.test(H.trait ?? '') ? 0.1 : 0) - (state.t - nein < NEIN_GEDAECHTNIS ? 0.2 : 0);
  let grund = null;
  if (H.action === 'sleep') { p -= 0.35; grund = 'schläft gerade'; } else if (H.action === 'work') { p -= 0.25; grund = 'ist bei der Arbeit'; }
  if ((H.needs?.energy ?? 100) < 30) { p -= 0.25; grund ??= 'ist zu müde'; }
  if ((H.mood ?? 0) < -20) { p -= 0.2; grund ??= 'ist gerade schlecht gelaunt'; }
  if (H.gesund?.krank) { p -= 0.3; grund ??= 'ist selbst krank'; }
  if (a < 5) grund ??= `kennt ${A.name} zu wenig`;
  const ja = zufall01('zus-hw', id, H.name) < p;
  return { ja, p, grund: grund ?? 'hat selbst zu tun', gef };
}

// Alle 30 Spielminuten: neue Bitten, die nächste Frage einer offenen Bitte
export function hilfeTakt(state) {
  const Z = state.zus, h = hourOf(state.t), tag = tagVon(state), halb = Math.floor(state.t / 30);
  for (const b of Z.bitten) if (b.status === 'offen' && state.t >= b.next) frage(state, Z, b);
  if (h < 9 || h >= 19 || Z.bitten.filter((b) => b.status === 'offen').length >= 2) return;
  for (const A of sortiert(state)) {
    if (!frei(A) || state.t - (zn(A).bitteT ?? -Infinity) < BITTE_PAUSE) continue;
    if (zufall01('zus-bitte', A.name, halb) >= BITTE_P * (A.gesund?.krank ? 3 : (A.age ?? 30) >= 60 ? 1.8 : 1)) continue;
    const k = kette(state, A); if (!k.length) continue;
    const art = bitteArt(A, tag);
    zn(A).bitteT = Math.round(state.t);
    Z.bitten.push({ id: ++Z.seq, von: A.name, art, t: Math.round(state.t), next: state.t, kette: k, i: 0, status: 'offen', ev: null, last: A.lastActionEvent ?? null, helfer: null, aushang: false, anlass: bitteAnlass(A, art) });
    while (Z.bitten.length > MAX_BITTEN) Z.bitten.shift();
    zusStat(state, 'bitten');
    return frage(state, Z, Z.bitten.at(-1));
  }
}
function frage(state, Z, b) {
  const A = npcByName(state, b.von), c = b.kette[b.i], H = c && npcByName(state, c.n);
  if (!A) { b.status = 'ohne'; return; }
  if (!H || H.reise) { b.i++; b.next = state.t + 30; if (b.i >= b.kette.length) ausgang(state, b); return; }
  const wo = c.f === 'f' ? `zuerst ${H.name} (Zuneigung ${Math.round(aff(A, H))})` : `als Nächstes ${H.name} aus der Nachbarschaft`;
  const ask = emit(state, { type: 'hilfe-bitte', actor: A.name, about: H.name, cause: b.last, reason: `${b.anlass} und fragt ${wo}`, text: `${A.name} bittet ${H.name} um Hilfe ${HILFE[b.art].was}` });
  b.ev ??= ask; b.last = ask;
  const w = hilfeWille(state, H, A, b.id * 10 + b.i);
  if (w.ja) return hilft(state, Z, b, A, H, c, w, ask);
  const id = emit(state, { type: 'hilfe-abgelehnt', actor: H.name, about: A.name, cause: ask, reason: `${w.grund}, deshalb kann ${H.name} ${A.name} nicht helfen`, text: `${H.name} sagt ${A.name} die Hilfe ${HILFE[b.art].was} ab` });
  (zn(A).nein ??= {})[H.name] = Math.round(state.t);
  stir(A, 'trauer', 4, { about: H.name, why: `${H.name} konnte nicht helfen`, t: state.t });
  adjust(A.rel, H.name, { affection: -1.2, trust: -0.5 }, state.t);
  addEpisode(A.mem, { t: state.t, who: [H.name], kind: 'hilfe-nein', feeling: -12, importance: 4, event: id, text: `${H.name} konnte mir nicht helfen: ${w.grund}.` });
  addEpisode(H.mem, { t: state.t, who: [A.name], kind: 'hilfe-nein', feeling: -3, importance: 3, event: id, text: `Ich konnte ${A.name} nicht helfen (${w.grund}).` });
  b.last = id; b.i++; b.next = state.t + 30; zusStat(state, 'hilfeAbgelehnt');
  if (b.i >= b.kette.length) ausgang(state, b);
}
function ausgang(state, b) {
  b.status = 'unerfuellt';
  const A = npcByName(state, b.von); if (A) stir(A, 'trauer', 6, { why: 'hat für die Aufgabe niemanden gefunden', t: state.t });
  zusStat(state, 'bitteUnerfuellt');
}
// Hilfe geleistet (auch aus dem Schwarzen Brett aufgerufen): H hilft A bei der Bitte b
export function hilft(state, Z, b, A, H, c, w, cause, ueber = null) {
  const gefallen = (zn(H).gef?.[A.name] ?? 0) > 0;
  const grund = ueber ? `hat ${A.name}s Gesuch am Schwarzen Brett gelesen und ist hilfsbereit` : gefallen ? `schuldet ${A.name} noch einen Gefallen und gleicht den Gefallen so aus` : c?.f === 'n' ? `wohnt in der Nähe von ${A.name} und hilft gern` : `mag ${A.name} (Zuneigung ${Math.round(aff(H, A))})`;
  const id = emit(state, { type: 'hilfe-geleistet', actor: H.name, about: A.name, cause, reason: `${grund}, deshalb hilft ${H.name} ${A.name} ${HILFE[b.art].was}`, text: `${H.name} hilft ${A.name} ${HILFE[b.art].was}` });
  if (gefallen) zn(H).gef[A.name]--; else (zn(A).gef ??= {})[H.name] = Math.min(SCHULD_MAX, (zn(A).gef?.[H.name] ?? 0) + 1); // wer hilft, hat einen Gefallen gut
  zn(H).hilft = (zn(H).hilft ?? 0) + 1;
  stir(A, 'dankbarkeit', 22, { about: H.name, why: `${H.name} hat mir ${HILFE[b.art].was} geholfen`, t: state.t }); stir(H, 'stolz', 8, { about: A.name, why: `hat ${A.name} geholfen`, t: state.t });
  adjust(A.rel, H.name, { affection: 3, trust: 2, familiarity: 2 }, state.t); adjust(H.rel, A.name, { affection: 1.2, familiarity: 1 }, state.t);
  addEpisode(A.mem, { t: state.t, who: [H.name], kind: 'hilfe', feeling: 30, importance: 5, event: id, dim: 'grosszuegig', text: `${H.name} hat mir ${HILFE[b.art].was} geholfen.` });
  addEpisode(H.mem, { t: state.t, who: [A.name], kind: 'hilfe', feeling: 15, importance: 4, event: id, text: `Ich habe ${A.name} ${HILFE[b.art].was} geholfen.` });
  b.status = 'erfuellt'; b.helfer = H.name; b.last = id; zusStat(state, 'hilfeGeleistet');
  const hoerer = sortiert(state).filter((x) => x !== A && x !== H && !x.reise).sort((x, y) => aff(A, y) - aff(A, x) || x.id - y.id).slice(0, 2);
  for (const L of hoerer) spreadRuf(state, { teller: A.name, listener: L.name, about: H.name, dim: 'grosszuegig', sign: 1 }, id); // Ansehen für Hilfsbereite
  return id;
}

// Einmal pro Nacht: offene Gefallen einlösen, Hilfe in der Not
export function hilfeDaily(state) {
  const Z = zusZustand(state); if (!Z) return;
  const tag = tagVon(state);
  Z.zh = Math.round(zusammenhalt(state) * 100) / 100;
  for (const A of sortiert(state)) { // wer einen Gefallen schuldet, löst ihn von sich aus ein
    for (const [name, k] of Object.entries(zn(A).gef ?? {})) {
      const H = npcByName(state, name);
      if (!H || k <= 0 || !erwachsen(A) || A.reise || H.reise || zufall01('zus-zurueck', A.name, name, tag) >= ZURUECK_P) continue;
      const art = bitteArt(H, tag);
      Z.seq++; const id = emit(state, { type: 'gefallen-eingeloest', actor: A.name, about: H.name, cause: A.lastActionEvent ?? null, reason: `schuldet ${H.name} noch einen Gefallen und packt ${HILFE[art].was} ungefragt mit an`, text: `${A.name} gleicht einen Gefallen bei ${H.name} aus` });
      zn(A).gef[name]--;
      stir(H, 'dankbarkeit', 14, { about: A.name, why: `${A.name} hat ohne Aufforderung geholfen`, t: state.t }); adjust(H.rel, A.name, { affection: 1.5, trust: 1 }, state.t); adjust(A.rel, H.name, { familiarity: 0.5 }, state.t);
      addEpisode(H.mem, { t: state.t, who: [A.name], kind: 'hilfe', feeling: 20, importance: 4, event: id, dim: 'grosszuegig', text: `${A.name} hat mir ${HILFE[art].was} geholfen, ohne dass ich fragen musste.` });
      zusStat(state, 'gefallenEingeloest');
    }
  }
  notDaily(state, Z, tag);
}
const krankSchwer = (n) => (n.gesund?.krank?.schwere ?? 0) >= 2;
const knapp = (state, n) => n.money < 10 && wealthWord(state, n) === 'knapp bei Kasse';
function notDaily(state, Z, tag) {
  for (const p of sortiert(state)) {
    if (!erwachsen(p) || p.reise || !(krankSchwer(p) || knapp(state, p))) continue;
    const c = zn(p); if (state.t - (c.notT ?? -Infinity) < NOT_PAUSE || state.t - (c.alleinT ?? -Infinity) < NOT_ALLEIN_PAUSE) continue;
    const krank = krankSchwer(p), was = krank ? `krank (${p.gesund.krank.art})` : 'knapp bei Kasse';
    const helfer = sortiert(state).filter((h) => h !== p && erwachsen(h) && !h.reise && !h.gesund?.krank && aff(h, p) >= 10 && (krank || h.money >= 25));
    if (Z.zh >= NOT_ZH && helfer.length >= 2) {
      const org = [...helfer].sort((a, b) => aff(b, p) + 10 * ehrgeiz(state, b) - aff(a, p) - 10 * ehrgeiz(state, a) || a.id - b.id)[0];
      const id = emit(state, { type: 'dorf-hilfe', actor: org.name, about: p.name, cause: krank ? (p.gesund.krank.ev ?? p.lastActionEvent ?? null) : p.lastActionEvent ?? null, reason: `sieht, dass ${p.name} ${was} ist, und im Dorf hält man zusammen (Zusammenhalt ${Math.round(Z.zh * 100)} Prozent)`, text: `${org.name} organisiert im Dorf Hilfe für ${p.name}` });
      c.notT = Math.round(state.t); let k = 0;
      for (const h of helfer) {
        if (h !== org && zufall01('zus-not', p.name, h.name, tag) >= 0.6) continue;
        k++;
        if (krank) { p.needs.hunger = clamp(p.needs.hunger + 15, 0, 100); p.needs.social = clamp(p.needs.social + 15, 0, 100); } else { const g = Math.min(4, Math.floor(h.money / 8)); h.money -= g; p.money += g; }
        adjust(p.rel, h.name, { affection: 1.5, trust: 1 }, state.t); adjust(h.rel, p.name, { affection: 0.8, familiarity: 1 }, state.t);
        addEpisode(h.mem, { t: state.t, who: [p.name], kind: 'hilfe', feeling: 12, importance: 4, event: id, text: `Ich habe mit angepackt, als ${p.name} ${was} war.` });
      }
      stir(p, 'dankbarkeit', 25, { about: org.name, why: `das Dorf hat mir geholfen, als ich ${was} war`, t: state.t });
      addEpisode(p.mem, { t: state.t, who: helfer.map((h) => h.name).slice(0, 3), kind: 'hilfe', feeling: 35, importance: 6, event: id, dim: 'grosszuegig', text: `Als ich ${was} war, hat das Dorf zusammengehalten und mir geholfen.` });
      zusStat(state, 'notHilfe'); zusStat(state, 'notHelfer', k);
    } else {
      c.alleinT = Math.round(state.t);
      emit(state, { type: 'not-allein', actor: p.name, cause: p.lastActionEvent ?? null, reason: `ist ${was}, aber ${helfer.length < 2 ? 'es gibt kaum jemanden, der sich kümmert' : 'der Zusammenhalt im Dorf reicht nicht'} (Zusammenhalt ${Math.round(Z.zh * 100)} Prozent)`, text: `${p.name} ist ${was} und bekommt keine Hilfe` });
      stir(p, 'einsamkeit', 8, { why: `${was} und niemand kümmert sich`, t: state.t }); zusStat(state, 'notAllein');
    }
  }
}
export const describeHilfe = (state, n) => {
  const out = [], c = n.zus ?? {};
  if (c.hilft >= 2) out.push(`Hilfsbereit: ${c.hilft}-mal geholfen`);
  for (const [k, v] of Object.entries(c.gef ?? {})) if (v > 0) out.push(`Schuldet ${k} einen Gefallen`);
  const b = (state.zus?.bitten ?? []).find((x) => x.von === n.name && x.status === 'offen'); if (b) out.push(`Bittet um Hilfe ${HILFE[b.art].was}`);
  return out;
};

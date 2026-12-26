// Körpergefühl wirkt auf Verhalten, jeweils mit Grund und moderat: Kälte und Nässe (frösteln, Wärme suchen), Schmerz (vorsichtiger, meidet,
// sucht Hilfe), Dunkelheit (mulmig je Wesen und allein), Sonne (tut gut), Lärm und Gedränge (Rückzug je Wesen), Hunger (gereizter Ton).
// "Suche": ein Bewohner in Muße (bummeln, entspannen, plaudern) geht gezielt irgendwohin (n.suche); wichtige Handlungen wie Essen, Schlafen
// und Arbeiten bleiben unberührt. Gefühle über inner.js (stir), Ereignisse höchstens einmal je Bewohner, Art und Tag.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { adjust, peekRelation } from './relations.js';
import { HOMES, hourOf, dist } from './world.js';
import { wetterArt } from './tagesform.js';
import { naheDinge, nutzer, plaetze } from './dinge-basis.js';
import { lebt, clamp, R2, DAY, zufall01, tagesDeckel, aengstlichkeit, ruheBedarf, zaehle } from './welt-basis.js';
import { leuteNah } from './koerper-basis.js';
import { ortIndex, ORTE } from './gehirn/erleben.js';
import { activePlan } from './plans.js';
import { waermtFuer } from './natur-feuer.js';

export const FLEX = ['wander', 'relax', 'social'];
const marke = (K, k) => ((K.m ??= {})[k] ? false : (K.m[k] = 1, true));
const loese = (K, k) => { if (K.m?.[k]) { delete K.m[k]; if (!Object.keys(K.m).length) delete K.m; } };
const wo = (n) => { const o = ortIndex(n); return o >= 0 ? ORTE[o] : 'draußen'; };
const frei = (state, d) => nutzer(state, d.id).length < plaetze(d);

export function setzeSuche(state, n, art, ziel, grund, ding = null) {
  if (n.suche || n.nutzt || n.warte || !FLEX.includes(n.action)) return false;
  if (activePlan(state, n)) return false; // wer zu einem Fest, einer Andacht oder einer Verabredung unterwegs ist, bleibt dabei (sonst fehlt er dort)
  n.suche = { art, x: Math.round(ziel.x), y: Math.round(ziel.y), bis: Math.round(state.t + 60), grund, ...(ding ? { ding } : {}) };
  n.target = { x: n.suche.x, y: n.suche.y }; n.arrived = false; zaehle(state, `suche-${art}`);
  return true;
}
// Jede Spielminute für Bewohner mit Suche: Ziel halten, bei Ankunft die Wirkung
export function haltSuche(state, n, beiAnkunft) {
  const s = n.suche; if (!s) return;
  if (state.t > s.bis || !FLEX.includes(n.action) || n.nutzt) { delete n.suche; return; }
  if (dist(n, s) < 30) {
    delete n.suche;
    if (n.action === 'wander') { n.action = 'relax'; n.lock = Math.max(n.lock, 20); } // bleiben, statt gleich weiterzubummeln
    n.target = { x: s.x, y: s.y };
    beiAnkunft?.(state, n, s);
    if (s.art === 'hilfe') hilfeAnkunft(state, n, s);
    return;
  }
  if (!n.target || Math.hypot(n.target.x - s.x, n.target.y - s.y) > 8) { n.target = { x: s.x, y: s.y }; n.arrived = false; }
}
function hilfeAnkunft(state, n, s) {
  const h = state.npcs.filter((o) => o !== n && lebt(o) && dist(o, n) < 45).sort((a, b) => dist(a, n) - dist(b, n))[0]; if (!h) return;
  const K = n.koerper;
  adjust(n.rel, h.name, { trust: 2, affection: 1 }, state.t); adjust(h.rel, n.name, { affection: 1.5 }, state.t);
  K.schmerz = R2(K.schmerz * 0.7); stir(n, 'dankbarkeit', 3, { about: h.name, why: `${h.name} hat bei Schmerzen geholfen`, t: state.t });
  if (tagesDeckel(state, n, 'hilfe')) emit(state, { type: 'koerper-hilfe', actor: n.name, about: h.name, reason: `hat Schmerzen (${K.schmerz}) und suchte Hilfe bei ${h.name}`, text: `${n.name} bittet ${h.name} um Hilfe, und es wird ein wenig besser` });
}
const freund = (state, n, r, min) => state.npcs.filter((o) => o !== n && lebt(o) && !(o.action === 'sleep' && o.arrived) && dist(o, n) <= r && peekRelation(n.rel, o.name).affection >= min).sort((a, b) => dist(a, n) - dist(b, n))[0];
const daheim = (n) => HOMES[n.home]?.door ?? null;

// Eine Rundenwirkung (alle 5 Spielminuten) nach den neuen Signalen z (aus koerper-basis ziele())
export function wirkung(state, n, z) {
  const K = n.koerper, nd = n.needs, t = state.t, h = hourOf(t), art = wetterArt(state), schlaf = n.action === 'sleep' && n.arrived;
  // Kälte und Nässe
  const kn = Math.max(K.kaelte, K.naesse * 0.8);
  if (kn >= 0.55 && !z.drin) {
    stir(n, 'aerger', 0.8 + 2 * (kn - 0.55), { why: `friert (Kälte ${K.kaelte}, Nässe ${K.naesse})`, t });
    if (Number.isFinite(n.mood)) n.mood = clamp(n.mood - 0.4 * (kn - 0.5), -100, 100);
    if (marke(K, 'k')) {
      if (zufall01('kaelte', n.name, Math.floor(t / DAY)) < 0.5 && tagesDeckel(state, n, 'kaelte')) emit(state, { type: 'koerper-kaelte', actor: n.name, reason: `${K.naesse > K.kaelte ? 'ist durchnässt' : 'ist durchgefroren'} (Kälte ${K.kaelte}, Nässe ${K.naesse}) und sucht Wärme`, text: `${n.name} fröstelt ${wo(n)}` });
      // Wärme suchen: an einer freien Wärmequelle in der Nähe; heim geht nur, wer allein ist (Gesellschaft hält, das Gespräch geht vor)
      if (!n.suche) { const w = naheDinge(state, n, 450, 'waermen').find((d) => frei(state, d) && waermtFuer(state, n, d)), hd = daheim(n); n.thought = 'Brr, mir ist kalt.'; if (w) setzeSuche(state, n, 'waerme', w, `ist durchgefroren (Kälte ${K.kaelte})`, w.id); else if (hd && !leuteNah(state, n, 70)) setzeSuche(state, n, 'waerme', hd, `ist durchgefroren (Kälte ${K.kaelte})`); }
    }
  } else if (kn < 0.35) loese(K, 'k');
  // Hunger macht gereizt
  if (nd.hunger < 20) stir(n, 'aerger', 0.7, { why: 'ist hungrig und gereizt', t });
  // Schmerz: vorsichtiger, meidet, sucht Hilfe
  if (K.schmerz >= 0.4) {
    stir(n, 'angst', 1.5 * K.schmerz, { why: `hat Schmerzen (${K.schmerz}) und ist vorsichtig`, t });
    if (K.schmerz >= 0.5 && K.schmerz > z.krank + 0.2 && marke(K, 's')) { // eine Verletzung, keine Krankheit: das Wo und Was merken
      const o = ortIndex(n), ziel = n.nutzt ? { art: 'ding', id: n.nutzt.id } : o >= 0 ? { art: 'ort', id: o } : { art: 'tat', id: n.action };
      const L = (K.meidet = (K.meidet ?? []).filter((m) => m.bis > t && !(m.art === ziel.art && m.id === ziel.id))); L.push({ ...ziel, bis: Math.round(t + 2 * DAY) }); while (L.length > 3) L.shift();
      if (tagesDeckel(state, n, 'schmerz')) emit(state, { type: 'koerper-schmerz', actor: n.name, reason: `hat sich wehgetan (Schmerz ${K.schmerz}) ${wo(n)} und will das erst einmal meiden`, text: `${n.name} zuckt zusammen und geht dem aus dem Weg` });
      addEpisode(n.mem, { t, kind: 'koerper', feeling: -45, text: `Das hat wehgetan ${wo(n)}.` });
    }
    if (K.schmerz >= 0.6 && !z.krank && marke(K, 'h')) { const f = freund(state, n, 400, 25); if (f) setzeSuche(state, n, 'hilfe', f, `hat Schmerzen (${K.schmerz})`); }
  } else if (K.schmerz < 0.2) { loese(K, 's'); loese(K, 'h'); }
  // Dunkelheit: mulmig, je nach Wesen und ob jemand dabei ist
  if (K.licht < 0.22 && !z.drin && !schlaf) {
    const s = aengstlichkeit(n) * (leuteNah(state, n, 120) ? 0.4 : 1.5);
    if (s >= 0.15) stir(n, 'angst', 2.2 * s, { why: `ist im Dunkeln mulmig zumute (Licht ${K.licht})`, t });
    if (s >= 0.7 && marke(K, 'd')) {
      if (zufall01('dunkel', n.name, Math.floor(t / DAY)) < 0.4 && tagesDeckel(state, n, 'dunkel')) emit(state, { type: 'koerper-dunkel', actor: n.name, reason: `ist allein im Dunkeln (Licht ${K.licht}) und ängstlich (Wesen ${R2(aengstlichkeit(n))})`, text: `${n.name} wird es im Dunkeln mulmig` });
      const f = freund(state, n, 250, 10), hd = daheim(n); if (f) setzeSuche(state, n, 'gesellschaft', f, 'ist im Dunkeln mulmig zumute'); else if (hd) setzeSuche(state, n, 'heim', hd, 'ist im Dunkeln mulmig zumute');
    }
  } else if (K.licht >= 0.3) loese(K, 'd');
  // Sonne tut gut
  if (!z.drin && art === 'sonnig' && h >= 6 && h < 12 && K.licht >= 0.85) stir(n, 'freude', 0.4, { why: 'genießt die Morgensonne', t });
  // Lärm und Gedränge: wer Ruhe braucht, zieht sich zurück
  const lg = Math.max(K.laerm, K.enge), r = ruheBedarf(n);
  if (lg >= 0.6 && r >= 0.5 && !schlaf) {
    stir(n, 'aerger', 1.2 * r * lg, { why: 'ist Lärm und Gedränge leid', t });
    if (n.action !== 'social' && marke(K, 'r')) { // wer Gesellschaft gewählt hat, geht nicht heim; dort wirkt nur der gedämpfte Nutzenwert (nutzen)
      const hd = daheim(n);
      if (hd && setzeSuche(state, n, 'ruhe', hd, 'es ist zu laut und eng') && tagesDeckel(state, n, 'rueckzug')) emit(state, { type: 'koerper-rueckzug', actor: n.name, reason: `braucht Ruhe (Wesen ${R2(r)}) und es ist zu laut und eng (Lärm ${K.laerm}, Enge ${K.enge})`, text: `${n.name} zieht sich zurück` });
    }
  } else if (lg < 0.4) loese(K, 'r');
  // Starkes Körpererlebnis wird eine Erinnerung (höchstens eine je 8 Stunden)
  if (t - (K.ep ?? -1e9) >= 480) {
    let e = null; const ort = wo(n);
    if (kn >= 0.8 && !z.drin) e = [-45, `Mir war eiskalt ${ort}.`]; else if (K.licht >= 0.9 && K.waerme >= 0.6 && !z.drin && h < 12) e = [40, `Die Morgensonne ${ort} hat so gutgetan.`];
    if (e) { K.ep = Math.round(t); addEpisode(n.mem, { t, kind: 'koerper', feeling: e[0], text: e[1] }); }
  }
}

// Nutzenwerte (actions.js score): moderate Verschiebungen mit Grund aus dem Körpergefühl
export function nutzen(state, n, s) {
  const K = n.koerper;
  // Nur echte Kälte dämpft das Draußensein: dass Regen nass macht und drinnen hält, rechnet schon das Wetter (tagesform.js aussenFaktor);
  // die Nässe noch einmal zu zählen, hielt an Regentagen doppelt drinnen (weniger Gespräche und Feste).
  const mal = (k, f) => { if (s[k] > 0) s[k] *= f; };
  if ((K.kaelte ?? 0) >= 0.55) { mal('relax', 0.6); mal('wander', 0.5); mal('social', 0.85); }
  if ((K.schmerz ?? 0) >= 0.5) { mal('work', 0.85); mal('wander', 0.6); mal('relax', 1.1); }
  for (const m of K.meidet ?? []) {
    if (m.bis < state.t) continue;
    if (m.art === 'tat' && s[m.id] > 0) s[m.id] = Math.max(0, s[m.id] - 0.12);
    if (m.art === 'ort') { const a = { 1: 'relax', 2: 'social' }[m.id]; if (a && s[a] > 0) s[a] = Math.max(0, s[a] - 0.15); }
  }
  if ((K.licht ?? 1) < 0.22) { const f = aengstlichkeit(n); mal('wander', 1 - 0.4 * f); mal('relax', 1 - 0.3 * f); }
  if (Math.max(K.laerm ?? 0, K.enge ?? 0) >= 0.6) mal('social', 1 - 0.3 * ruheBedarf(n));
}

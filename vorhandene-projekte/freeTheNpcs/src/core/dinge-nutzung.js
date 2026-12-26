// Dinge nutzen: Ein Bewohner in Muße (bummeln, entspannen, plaudern) bemerkt Dinge in der Nähe und nutzt eines, aus Bedürfnis, aus Neugier
// (neugierige Wesen eher), aus Vorliebe oder weil er einem anderen zugesehen hat. Jede Nutzung ist eine gewollte Handlung mit Grund (n.nutzt).
// Wirkung auf Bedürfnisse je Nutzungsart, moderat und ohne Geld. Erfahrung je Ding in n.dinge ({ n: wie oft, w: wie es ging -1..1, t }),
// höchstens 4 Dinge. Besetzt: warten, ausweichen oder (bei Gereizten) Streit. Jede Nutzung geht über meldeWelt an die Entdeckungs-Schicht.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { adjust } from './relations.js';
import { dist } from './world.js';
import { meldeWelt } from './entdecken/index.js';
import { wohlJetzt } from './entdecken/schicht.js';
import { naheDinge, findeDing, nutzer, plaetze } from './dinge-basis.js';
import { nimmtWahr } from './sinne.js';
import { waermtFuer } from './natur-feuer.js';
import { lebt, clamp, R2, DAY, TAKT, zufall01, tagesDeckel, zaehle } from './welt-basis.js';

export const FLEX = ['wander', 'relax'], MAX_ERF = 4, BEMERKT = 140; // MAX_ERF: Erfahrung mit höchstens 4 Dingen (Spielstandgröße)
export const WIRK = { sitzen: { fun: 3 }, spielen: { fun: 10 }, essen: { hunger: 6, fun: 2 }, trinken: { energy: 1, fun: 1 }, arbeiten: { fun: 1 }, anschauen: { fun: 4 }, musizieren: { fun: 8, social: 2 }, ruhen: { energy: 1, fun: 1 }, waermen: { fun: 2 }, nehmen: { fun: 2 } };
const KLASSE = { sitzen: 'ruhig', ruhen: 'ruhig', anschauen: 'ruhig', spielen: 'aktiv', musizieren: 'aktiv', arbeiten: 'aktiv', nehmen: 'aktiv', waermen: 'ruhig', essen: 'aktiv', trinken: 'ruhig' }; // wenige Schlüssel: das Offene Entdecken hält je Schlüssel einen Eintrag
const EIG = { sitzen: { weich: 0.4, nützlich: 0.5 }, spielen: { beweglich: 0.6, tragbar: 0.6 }, essen: { essbar: 1, nützlich: 0.6 }, trinken: { flüssig: 1, nützlich: 0.6 }, arbeiten: { hart: 0.6, nützlich: 0.8 }, anschauen: { selten: 0.3 }, musizieren: { laut: 0.7, nützlich: 0.4 }, ruhen: { weich: 0.8 }, waermen: { brennbar: 0.6, leuchtend: 0.6, gefährlich: 0.2, nützlich: 0.7 }, nehmen: { tragbar: 1 } };
export const VERB = { sitzen: 'sich hinzusetzen', spielen: 'damit zu spielen', essen: 'etwas zu essen', trinken: 'etwas zu trinken', arbeiten: 'daran zu arbeiten', anschauen: 'es anzuschauen', musizieren: 'Musik zu machen', ruhen: 'sich auszuruhen', waermen: 'sich zu wärmen', nehmen: 'es zu nehmen' };
const urg = (v) => 1 - clamp(v ?? 50, 0, 100) / 100;
export const erf = (n) => (n.dinge ??= {});
const belegt = (state, d) => state.npcs.filter((o) => lebt(o) && o.nutzt?.id === d.id).length;
const neugier = (n) => (n.curious ? 0.9 : 0.35) * ((n.age ?? 30) < 25 ? 1.2 : 1);

// Wie sehr ein Ding gerade lockt, und wozu (art)
function lust(state, n, d) {
  const nd = n.needs, K = n.koerper ?? {}, E = erf(n)[d.id];
  if ((K.meidet ?? []).some((m) => m.art === 'ding' && m.id === d.id && m.bis > state.t)) return null;
  if (n.warte?.aus > state.t && n.warte.id === d.id) return null;
  let v = 0, art = d.kann[0];
  for (const k of d.kann) {
    if (k === 'waermen' && !waermtFuer(state, n, d)) continue; // eine kalte Feuerstelle lockt nur, wer Holz zum Anzünden hat
    const b = { sitzen: urg(nd.energy) * 0.5, ruhen: urg(nd.energy) * 0.7, spielen: urg(nd.fun) * 0.6, anschauen: urg(nd.fun) * 0.4, musizieren: urg(nd.fun) * 0.5, essen: nd.hunger < 60 ? urg(nd.hunger) * 0.6 : 0, trinken: 0.1 + urg(nd.hunger) * 0.1, waermen: (K.kaelte ?? 0) * 1.1, nehmen: 0.1, arbeiten: 0 }[k] ?? 0;
    if (b > v) { v = b; art = k; }
  }
  if (!E) v += 0.45 * neugier(n); else v += clamp(E.w, -1, 1) * 0.4 * Math.min(1, E.n / 3);
  if (n.abschau?.id === d.id && state.t - n.abschau.t < 60) v += 0.35;
  if (d.besitzer && d.besitzer !== n.name) v -= 0.4;
  return { v: v - dist(n, d) / 400 * 0.2, art };
}
export const lieblingsding = (n) => {
  let best = null;
  for (const [id, e] of Object.entries(n.dinge ?? {})) if (e.n >= 3 && e.w >= 0.2 && (!best || e.w * Math.min(1, e.n / 4) > best.s)) best = { id, s: e.w * Math.min(1, e.n / 4), n: e.n, w: e.w };
  return best;
};

// Eine Nutzung beginnt: der Bewohner geht hin (oder ist schon da)
export function beginne(state, n, d, art, grund, ort = true) {
  if (!d || n.nutzt) return false;
  const slot = belegt(state, d);
  n.nutzt = { id: d.id, art, grund, t: Math.round(state.t), bis: Math.round(state.t + 10 + 15 * zufall01('dauer', state.t, n.name, d.id)), g: 0, ...(ort ? {} : { da: 1, ip: 1 }) };
  if (ort) { n.target = { x: d.x + (slot % 2 ? 14 : -14), y: d.y + 12 }; n.arrived = false; }
  delete n.warte; return true;
}
function ankunft(state, n, U, d) {
  U.da = 1; if (n.action === 'wander') { n.action = 'relax'; n.lock = Math.max(n.lock, 20); }
  const E = erf(n), neu = !E[d.id];
  if (neu) {
    if (Object.keys(E).length >= MAX_ERF) { const weg = Object.keys(E).sort((a, b) => E[a].n * (E[a].w + 1.2) - E[b].n * (E[b].w + 1.2) || (a < b ? -1 : 1))[0]; delete E[weg]; }
    E[d.id] = { n: 0, w: 0 };
    if (!U.ip) { emit(state, { type: 'dinge-probiert', actor: n.name, reason: U.grund, text: `${n.name} probiert ${d.name} aus` }); zaehle(state, 'probiert'); }
  }
}
function ende(state, n) {
  const U = n.nutzt, d = findeDing(state, U.id); delete n.nutzt;
  if (!d || !U.da) return;
  const folge = R2(clamp(U.ip ? 0.1 : U.g / 2.5 - (U.streit ? 0.4 : 0), -1, 1)), E = erf(n)[d.id] ?? (erf(n)[d.id] = { n: 0, w: 0 });
  E.n = Math.min(99, E.n + 1); E.w = R2(E.w + (folge - E.w) / Math.min(E.n, 6));
  meldeWelt(state, n, { schluessel: `ding:${KLASSE[U.art] ?? 'sonst'}`, art: 'ding', eig: { ...(EIG[U.art] ?? {}) }, tat: U.art, folge });
  if (!U.ip && (Math.abs(folge) >= 0.8 || (E.n === 1 && folge >= 0.25))) addEpisode(n.mem, { t: state.t, kind: 'ding', feeling: Math.round(folge * 60), text: `Ich habe ${d.name} genutzt (${U.art}), und das war ${folge > 0 ? 'schön' : 'unangenehm'}.` });
  if (folge > 0.6) stir(n, 'freude', folge * 4, { why: `hat ${d.name} genossen`, t: state.t });
  const l = lieblingsding(n);
  if (l?.id === d.id && !E.f && tagesDeckel(state, n, 'lieblingsding')) { E.f = 1; emit(state, { type: 'dinge-lieblingsding', actor: n.name, reason: `hat ${d.name} ${E.n}-mal genutzt und fand es im Mittel gut (${E.w})`, text: `${n.name} mag ${d.name} am liebsten` }); }
}
// Streit um ein begehrtes, besetztes Ding
function streit(state, n, rival, d) {
  const id = emit(state, { type: 'dinge-streit', actor: n.name, about: rival.name, reason: `wollte unbedingt ${d.name}, aber ${rival.name} war schon dort, und war gereizt (Ärger ${Math.round(n.feelings?.aerger ?? 0)})`, text: `${n.name} und ${rival.name} streiten um ${d.name}` });
  adjust(n.rel, rival.name, { affection: -3 }, state.t); adjust(rival.rel, n.name, { affection: -2.5 }, state.t);
  stir(n, 'aerger', 6, { about: rival.name, why: `Streit um ${d.name}`, t: state.t }); stir(rival, 'aerger', 4, { about: n.name, why: `Streit um ${d.name}`, t: state.t });
  addEpisode(n.mem, { t: state.t, who: [rival.name], kind: 'streit', feeling: -35, event: id, text: `Mit ${rival.name} gab es Streit um ${d.name}.` });
  addEpisode(rival.mem, { t: state.t, who: [n.name], kind: 'streit', feeling: -30, event: id, text: `${n.name} hat mit mir um ${d.name} gestritten.` });
  if (rival.nutzt) rival.nutzt.streit = 1; zaehle(state, 'streit');
}

// Jede Spielminute: laufende Nutzungen und Wartende halten (Ziel, Ankunft, Abbruch)
export function halte(state, n) {
  const U = n.nutzt, W = n.warte;
  if (W && !W.aus) {
    const d = findeDing(state, W.id);
    if (!d || !FLEX.includes(n.action)) delete n.warte; else if (!n.target || Math.hypot(n.target.x - d.x, n.target.y - d.y) > 40) { n.target = { x: d.x + 34, y: d.y + 12 }; n.arrived = false; }
  }
  if (!U) return;
  const d = findeDing(state, U.id), ok = U.ip ? (n.action === 'work' || n.action === 'eat') && n.arrived : FLEX.includes(n.action) || (U.art === 'waermen' && n.action === 'social');
  if (!d || !ok || (!U.da && state.t - U.t > 40)) { if (U.da) ende(state, n); else delete n.nutzt; return; }
  if (!U.da) { if (dist(n, { x: d.x, y: d.y }) < 30) ankunft(state, n, U, d); else if (!n.target || Math.hypot(n.target.x - d.x, n.target.y - d.y) > 40) { n.target = { x: d.x, y: d.y + 12 }; n.arrived = false; } }
  else if (!U.ip && n.target && Math.hypot(n.target.x - d.x, n.target.y - d.y) > 60) { n.target = { x: d.x, y: d.y + 12 }; n.arrived = false; } // zufälliges Weiterschlendern abfangen
}

// Alle 5 Spielminuten: Wirkung der laufenden Nutzung, Abschauen, Warten, neue Wahl
export function tick(state, n) {
  const U = n.nutzt, nd = n.needs;
  if (n.abschau && state.t - n.abschau.t >= 60) delete n.abschau;
  if (U?.da) {
    const d = findeDing(state, U.id);
    if (d && !U.ip) {
      const w = WIRK[U.art] ?? {};
      for (const k of Object.keys(w)) { if (U.art === 'essen' && k === 'hunger' && nd.hunger >= 70) continue; const v = (w[k] * TAKT) / 60; nd[k] = clamp(nd[k] + v, 0, 100); U.g += v; }
      if (U.art === 'waermen') U.g += (n.koerper?.kaelte ?? 0) * 2;
      abschauen(state, n, d, U);
    }
    if (!d || state.t >= U.bis) ende(state, n);
    return;
  }
  if (U) return;
  if (n.warte) { warten(state, n); return; }
  const work = n.action === 'work' && n.arrived, eat = n.action === 'eat' && n.arrived;
  if (work || eat) { // im Büro und in der Bäckerei: das Ding bei der Arbeit oder beim Essen merken (kein Gehen, keine Wirkung)
    const d = naheDinge(state, n, 60, work ? 'arbeiten' : 'essen')[0];
    if (d) { beginne(state, n, d, work ? 'arbeiten' : 'essen', 'ist dort bei der Arbeit', false); ankunft(state, n, n.nutzt, d); n.nutzt.bis = Math.round(state.t + 600); }
    return;
  }
  if (!(FLEX.includes(n.action) || n.action === 'social') || n.suche) return;
  let best = null;
  for (const d of naheDinge(state, n, BEMERKT)) {
    if (!nimmtWahr(state, n, d)) continue;
    const l = lust(state, n, d); if (l && (!best || l.v > best.v)) best = { ...l, d };
  }
  if (!best || best.v < 0.3 || (n.action === 'social' && best.art !== 'waermen')) return;
  const dringend = best.art === 'waermen' || best.v >= 0.8 || (n.abschau?.id === best.d.id && state.t - n.abschau.t < 60); // sonst nur selten: Dinge sollen den Tag nicht verdrängen
  if (zufall01('wahl', state.t, n.name, best.d.id) >= (dringend ? 0.35 : 0.04)) return;
  const E = erf(n)[best.d.id], d = best.d;
  const grund = n.abschau?.id === d.id ? `hat gesehen, wie ${n.abschau.von} ${d.name} mit Freude nutzt` : !E ? `ist neugierig auf ${d.name} und probiert es zum ersten Mal aus` : best.art === 'waermen' ? `friert (Kälte ${n.koerper?.kaelte})` : E.w >= 0.2 ? `mag ${d.name} und geht gern wieder hin` : `hat Lust auf ${d.name}`;
  if (belegt(state, d) >= plaetze(d)) { if (best.v >= 0.45) besetzt(state, n, d, grund); return; }
  beginne(state, n, d, best.art, grund);
}
function besetzt(state, n, d, grund) {
  const rival = nutzer(state, d.id)[0] ?? state.npcs.find((o) => o.nutzt?.id === d.id);
  const gereizt = (n.grudge ?? 1) > 1.3 || (n.feelings?.aerger ?? 0) >= 30;
  if (rival && gereizt && zufall01('streit', state.t, n.name, d.id) < 0.4 && tagesDeckel(state, n, 'dinge-streit')) { streit(state, n, rival, d); n.warte = { id: d.id, aus: Math.round(state.t + 60) }; return; }
  n.warte = { id: d.id, t: Math.round(state.t) }; n.thought = `Ich warte, bis ${d.name} frei ist.`;
  if (tagesDeckel(state, n, 'warten')) emit(state, { type: 'dinge-warten', actor: n.name, about: rival?.name ?? null, reason: `${grund}, aber ${d.name} ist besetzt (${rival?.name ?? 'jemand'}); wartet geduldig`, text: `${n.name} wartet auf ${d.name}` });
}
function warten(state, n) {
  const W = n.warte, d = findeDing(state, W.id); if (W.aus) { if (W.aus <= state.t) delete n.warte; return; }
  if (!d) { delete n.warte; return; }
  if (belegt(state, d) < plaetze(d)) { beginne(state, n, d, lust(state, n, d)?.art ?? d.kann[0], `hat gewartet, bis ${d.name} frei war`); return; }
  if (state.t - W.t >= 15) { // zu lange: ausweichen
    n.warte = { id: d.id, aus: Math.round(state.t + 60) };
    if (tagesDeckel(state, n, 'ausweichen')) emit(state, { type: 'dinge-warten', actor: n.name, reason: `wartete 15 Minuten auf ${d.name} und weicht lieber aus`, text: `${n.name} weicht aus, ${d.name} bleibt besetzt` });
  }
}
// Wer sieht, wie jemand ein Ding mit Freude nutzt, probiert es eher (n.abschau, eine Stunde lang)
function abschauen(state, n, d, U) {
  if (U.g < 2 || U.ab) return; U.ab = 1;
  for (const o of state.npcs) {
    if (o === n || !lebt(o) || o.abschau || o.nutzt || !FLEX.includes(o.action) || (erf(o)[d.id]?.n ?? 0) >= 2) continue;
    if (dist(o, n) > BEMERKT || !nimmtWahr(state, o, n)) continue;
    o.abschau = { id: d.id, von: n.name, t: Math.round(state.t) }; zaehle(state, 'abschauen');
  }
}
// Nutzenwerte: wer ein Lieblingsding hat, zieht es zu dessen Ort (klein)
export function nutzen(state, n, s) {
  const l = lieblingsding(n); if (!l) return;
  const d = findeDing(state, l.id); if (!d) return;
  const a = d.x >= 640 && d.y >= 340 ? 'relax' : d.x >= 350 && d.x < 590 && d.y >= 220 && d.y < 370 ? 'social' : null;
  // Der Zug geht zulasten des ziellosen Bummelns, nicht obendrauf: früher +0,04 auf Entspannen oder Plaudern für fast jeden (die meisten
  // haben bald ein Lieblingsding); das nahm Hobbys Zeit weg (weniger Können, Lehren, Verkäufe und Tausch) und verschob den Abend.
  if (a && s[a] > 0 && s.wander > 0) { const v = Math.min(0.04, s.wander / 2); s[a] += v; s.wander -= v; }
}

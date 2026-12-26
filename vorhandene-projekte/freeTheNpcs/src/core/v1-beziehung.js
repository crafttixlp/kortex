// Feinheiten von Beziehungen (14b), was zu relations.js (Zuneigung, Vertrauen, Vertrautheit, Stufen, Stufenwechsel), liebe.js (Liebe als Facette), paar.js,
// m3-groll.js (Groll und Verzeihen), m3-wandel.js (Freundschaft schläft ein), vorbild.js (Bewunderung) und gruppe.js (Partei im Streit zu dritt) noch fehlte:
// 1. Facetten: Respekt (achte ich sein Können?) und Dankbarkeit (schulde ich etwas?), bei Bedarf. Rivalität gehört zum Paket Zusammenleben.
// 2. Erster Eindruck: die erste Begegnung zählt doppelt und wirkt lange nach (Faustregeln und Gruppen färben sie).
// 3. Beziehungsgeschichte: Meilensteine (Kennenlernen, erster Streit, erste Hilfe, Versöhnung) je Paar.
// 4. Erwartungen: Freunde erwarten Zeit; wer sich lange nicht meldet, kränkt.
// 5. Bester Freund: höchstens einer; den Platz zu verlieren ist eine prägende Erinnerung.
// 6. Loyalitätskonflikte: streiten zwei Freunde, wählt der Bewohner Partei, vermittelt oder weicht aus.
// 7. Ungleiche Beziehungen: einseitige Zuneigung, Abhängigkeit, Bewunderung.
// 8. Freundschaftspflege: ein festes gemeinsames Ritual (Hobby am gleichen Wochentag) hält die Freundschaft; fällt es aus, wird nachgefragt.
// 9. Stufen der Versöhnung: grüßen, reden, vertrauen, jede Stufe mit eigenem Anlass.
// 10. Haltung zu Gruppen (Glaube, Freundeskreis) und Orten färbt den Blick auf deren Mitglieder.
// 11. Eifersucht unter Freunden: verbringt ein enger Freund viel Zeit mit jemand Neuem, kann sie entstehen (je nach Charakter).
// Zufall nur über festen Hash oder den eigenen Strom (nur beim Vermitteln). Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation, stageOf } from './relations.js';
import { stir } from './inner.js';
import { erwachsen } from './leben.js';
import { activity } from './hobbies.js';
import { dist } from './world.js';
import { rufOf } from './village.js';
import { kreisOf, gleicherKreis, istAussen } from './m3-kreis.js';
import { DAY, zufall01, vr, clamp, v1Stat, vn, decke, tagVon, sortiert, npcByName, paarKey } from './v1-basis.js';

const FREUND = ['freund', 'enger-freund'];
const ist = (x, o, stufen) => stufen.includes(stageOf(peekRelation(x.rel, o.name)));
const erw = (state) => sortiert(state).filter((n) => erwachsen(n) && !n.reise);
const aff = (x, o) => peekRelation(x.rel, o.name).affection;
const bestSkill = (o) => Math.max(0, ...Object.values(o.hobbies ?? {}).map((r) => r.skill ?? 0));
const WOCHE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const wochentag = (wt) => WOCHE[wt % 7];

// ---------- 10. Haltung zu Gruppen und Orten ----------
export function gruppenHaltung(state, x, o) {
  let d = 0;
  for (const b of state.glaube?.beliefs ?? []) {
    const cx = b.followers?.[x.name], co = b.followers?.[o.name];
    if (cx != null && co != null && cx >= 40 && co >= 40) d += 1.5;
    else if (cx != null && cx >= 60 && co == null) d -= 0.5;
  }
  if (gleicherKreis(state, x, o)) d += 1;
  else if (kreisOf(state, x) && istAussen(o)) d -= 0.5;
  return d;
}
// Wie ein Ort bei jemandem steht: Mittel der eigenen starken Erlebnisse dort (mindestens drei), sonst null
export function ortHaltung(n, ort) {
  const e = n.mem.episodes.filter((x) => x.place === ort && x.source === 'selbst' && x.kind !== 'tagesnotiz' && Math.abs(x.feeling) >= 10);
  if (e.length < 3) return null;
  const m = e.reduce((s, x) => s + x.feeling, 0) / e.length;
  return Math.abs(m) < 12 ? null : { wert: Math.round(m), n: e.length };
}

// ---------- 2. Erster Eindruck ----------
export function ersterEindruck(state, rec, a, b) {
  const key = paarKey(a.name, b.name), E = state.v1.erst;
  if (E[key] || peekRelation(a.rel, b.name).familiarity >= 25 || peekRelation(b.rel, a.name).familiarity >= 25) return;
  const m = clamp((rec.mood ?? 0) / 10, -3, 3), w = {};
  for (const [x, o] of [[a, b], [b, a]]) {
    const faust = (x.v1?.regeln ?? []).reduce((s, r) => s + (o.beruf?.art === r.art ? r.sign : 0), 0);
    const d = clamp(m + 0.5 * faust + gruppenHaltung(state, x, o), -4, 4); w[x.name] = Math.round(d * 10) / 10;
    adjust(x.rel, o.name, { affection: d, trust: d * 0.4 }, state.t); // die erste Begegnung zählt doppelt
  }
  E[key] = { t: Math.round(state.t), w, n: 0 }; v1Stat(state, 'erst');
  geschichteNeu(state, key, 'kennenlernen', rec.event ?? null);
  const starker = [a, b].find((x) => Math.abs(w[x.name]) >= 2);
  if (starker) { const o = starker === a ? b : a; emit(state, { type: 'erster-eindruck', actor: starker.name, about: o.name, cause: rec.event ?? null, reason: `hat bei der ersten Begegnung mit ${o.name} einen ${w[starker.name] > 0 ? 'guten' : 'schlechten'} Eindruck gewonnen (${w[starker.name] > 0 ? '+' : ''}${w[starker.name]}), der lange nachwirkt`, text: `${starker.name} hat von ${o.name} einen ${w[starker.name] > 0 ? 'guten' : 'schlechten'} ersten Eindruck` }); }
}
function nachwirken(state) {
  for (const [key, e] of Object.entries(state.v1.erst)) {
    if (state.t - e.t > 30 * DAY || e.n >= 30) { if (state.t - e.t > 60 * DAY) delete state.v1.erst[key]; continue; }
    const [x, y] = key.split('|'); e.n++;
    for (const [p, q] of [[x, y], [y, x]]) { const a = npcByName(state, p), w = e.w?.[p] ?? 0; if (a && npcByName(state, q) && Math.abs(w) >= 1) adjust(a.rel, q, { affection: Math.sign(w) * 0.1 }, state.t); }
  }
}

// ---------- 3. Beziehungsgeschichte ----------
const GESCHICHTE_ART = { kennenlernen: 'sich kennengelernt', streit: 'den ersten Streit gehabt', hilfe: 'die erste Hilfe erlebt', versoehnung: 'sich versöhnt' };
export const GESCHICHTE_TEXT = GESCHICHTE_ART;
function geschichteNeu(state, key, art, ev) {
  const G = state.v1.geschichte, L = (G[key] ??= []);
  if (L.some((m) => m.art === art)) return; L.push({ art, t: Math.round(state.t), ev }); decke(L, 4);
  const keys = Object.keys(G); if (keys.length > 80) delete G[keys.sort((p, q) => (G[p][0]?.t ?? 0) - (G[q][0]?.t ?? 0))[0]];
}
export const geschichteVon = (state, a, b) => state.v1?.geschichte?.[paarKey(a, b)] ?? [];
const STREIT = new Set(['wortstreit', 'erinnerung-streit', 'spott']), HELFEN = new Set(['hilfe', 'geschenk']), FRIEDEN = new Set(['verzeihen', 'klaerung']);
function ereignisScan(state) {
  const v = state.v1, von = v.scan2 ?? 0; let max = von;
  for (let i = state.events.length - 1; i >= 0; i--) {
    const e = state.events[i]; if (e.id <= von) break; if (e.id > max) max = e.id;
    if (!e.about || !npcByName(state, e.actor) || !npcByName(state, e.about)) continue;
    const key = paarKey(e.actor, e.about);
    if (STREIT.has(e.type)) geschichteNeu(state, key, 'streit', e.id);
    else if (HELFEN.has(e.type)) {
      geschichteNeu(state, key, 'hilfe', e.id);
      const x = npcByName(state, e.about), f = ((vn(x).fac ??= {})[e.actor] ??= { respekt: 0, dank: 0 }); f.dank = Math.min(60, f.dank + 15);
      const V = v.versoehnung[key]; if (V && V.stufe === 2) versoehnungStufe(state, key, V, e.id);
    } else if (FRIEDEN.has(e.type)) geschichteNeu(state, key, 'versoehnung', e.id);
  }
  v.scan2 = max;
}

// ---------- 1. Facetten ----------
export const DANK_MIN = 8, RESPEKT_MIN = 25;
function facettenDaily(state, n) {
  const F = (vn(n).fac ??= {});
  for (const o of state.npcs) {
    if (o === n || !erwachsen(o)) continue;
    const r = peekRelation(n.rel, o.name); if (r.familiarity < 20) { if (F[o.name]) F[o.name].respekt = 0; continue; }
    const f = (F[o.name] ??= { respekt: 0, dank: 0 });
    f.respekt = Math.round(clamp((bestSkill(o) - 25) * 1.3 + Math.max(0, rufOf(state, o.name, 'tuechtig')) * 0.4, 0, 100));
    f.dank = Math.round(f.dank * 0.97 * 10) / 10;
  }
  const L = Object.entries(F).filter(([, f]) => f.respekt >= RESPEKT_MIN || f.dank >= DANK_MIN).sort((a, b) => b[1].respekt + b[1].dank - a[1].respekt - a[1].dank).slice(0, 6);
  vn(n).fac = Object.fromEntries(L);
}
export const facettenVon = (n, name) => n.v1?.fac?.[name] ?? null;

// ---------- 4. Erwartungen ----------
export const KRAENK_TAGE = 12, KRAENK_PAUSE = 20 * DAY;
function erwartungDaily(state, n) {
  const c = vn(n), K = (c.gekraenkt ??= {});
  for (const o of state.npcs) {
    if (o === n || !erwachsen(o) || !ist(n, o, FREUND)) { if (o && K[o?.name] && !ist(n, o, FREUND)) delete K[o.name]; continue; }
    const r = peekRelation(n.rel, o.name), luecke = r.lastContact == null ? 0 : (state.t - r.lastContact) / DAY;
    if (luecke < KRAENK_TAGE) continue;
    const k = (K[o.name] ??= { t: -Infinity, n: 0 });
    if (k.n >= 8) continue;
    k.n++; adjust(n.rel, o.name, { affection: -0.8 }, state.t);
    if (state.t - k.t >= KRAENK_PAUSE) {
      k.t = Math.round(state.t);
      emit(state, { type: 'vernachlaessigt', actor: n.name, about: o.name, cause: n.lastActionEvent ?? null, reason: `hat ${o.name} seit ${Math.round(luecke)} Tagen nicht gesehen und fühlt sich vernachlässigt, obwohl die beiden befreundet sind`, text: `${n.name} ist gekränkt, weil sich ${o.name} nicht meldet` });
      v1Stat(state, 'gekraenkt');
    }
  }
  for (const k of Object.keys(K)) if (!npcByName(state, k)) delete K[k];
}

// ---------- 5. Bester Freund ----------
function besterDaily(state, n) {
  const c = vn(n), cur = c.bester ? npcByName(state, c.bester) : null;
  if (c.bester && (!cur || !ist(n, cur, ['enger-freund']))) {
    const alt = c.bester; c.bester = null; (c.verloren ??= []).push({ wer: alt, t: Math.round(state.t) }); decke(c.verloren, 3);
    const ev = emit(state, { type: 'bester-freund-verloren', actor: n.name, about: cur ? alt : null, cause: n.lastActionEvent ?? null, reason: `hat den Platz des besten Freundes (${alt}) verloren${cur ? '' : `, weil ${alt} nicht mehr im Dorf lebt`}`, text: `${n.name} hat keinen besten Freund mehr` });
    addEpisode(n.mem, { t: state.t, who: [alt], kind: 'bester-freund-verloren', feeling: -60, importance: 9, event: ev, text: `${alt} ist nicht mehr mein bester Freund.` });
    stir(n, 'trauer', 30, { about: alt, why: `der Platz des besten Freundes (${alt}) ist verloren`, t: state.t }); v1Stat(state, 'besterVerloren');
  }
  let best = null;
  for (const o of state.npcs) { if (o === n || !erwachsen(o) || !ist(n, o, ['enger-freund'])) continue; const r = peekRelation(n.rel, o.name), s = r.affection + r.trust; if (!best || s > best.s) best = { o, s }; }
  if (!best) return;
  if (!c.bester && state.t - (c.besterT ?? -Infinity) > 10 * DAY) {
    c.bester = best.o.name; c.besterT = Math.round(state.t);
    emit(state, { type: 'bester-freund', actor: n.name, about: best.o.name, cause: n.lastActionEvent ?? null, reason: `vertraut ${best.o.name} mehr als allen anderen (Zuneigung plus Vertrauen ${Math.round(best.s)}) und vertraut ${best.o.name} alles an`, text: `${best.o.name} ist jetzt der beste Freund von ${n.name}` });
    v1Stat(state, 'bester');
  } else if (c.bester && best.o.name !== c.bester) { const r = peekRelation(n.rel, c.bester); if (best.s > r.affection + r.trust + 10) c.bester = best.o.name; }
}

// ---------- 6. Loyalitätskonflikte ----------
export const LOYAL_PAUSE = 12 * DAY;
function loyalDaily(state) {
  for (const n of erw(state)) {
    const fr = erw(state).filter((o) => o !== n && ist(n, o, FREUND));
    for (let i = 0; i < fr.length; i++) for (let j = i + 1; j < fr.length; j++) {
      const f1 = fr[i], f2 = fr[j]; if (aff(f1, f2) >= -25 && aff(f2, f1) >= -25) continue;
      const key = [n.name, f1.name, f2.name].sort().join('|'), P = (state.v1.paare[key] ??= {});
      if (state.t - (P.loyT ?? -Infinity) < LOYAL_PAUSE) continue;
      P.loyT = Math.round(state.t);
      const verm = clamp(0.35 + ((n.forgive ?? 1) - 1) * 0.35 + (/gutmütig|gesellig/.test(n.trait ?? '') ? 0.2 : 0), 0, 1), partei = clamp(((n.grudge ?? 1) - 1) * 0.6 + (/grantig/.test(n.trait ?? '') ? 0.3 : 0) + 0.2, 0, 1), weich = 0.3 + ((n.w?.social ?? 1) < 0.7 ? 0.2 : 0);
      const wahl = [['vermitteln', verm], ['partei', partei], ['ausweichen', weich]].map(([k, v]) => [k, v + zufall01('v1-loyal', key, k) * 0.25]).sort((a, b) => b[1] - a[1])[0][0];
      const eng = aff(n, f1) >= aff(n, f2) ? [f1, f2] : [f2, f1];
      let was;
      if (wahl === 'vermitteln') {
        const gut = vr(state) < 0.3 + peekRelation(f1.rel, n.name).trust / 200;
        if (gut) { adjust(f1.rel, f2.name, { affection: 4, familiarity: 1 }, state.t); adjust(f2.rel, f1.name, { affection: 4, familiarity: 1 }, state.t); } else { adjust(f1.rel, n.name, { trust: -0.3 }, state.t); adjust(f2.rel, n.name, { trust: -0.3 }, state.t); }
        was = gut ? `vermittelt zwischen ${f1.name} und ${f2.name}, und die beiden nähern sich an` : `versucht zu vermitteln, aber ${f1.name} und ${f2.name} lassen sich nicht ein`;
      } else if (wahl === 'partei') {
        adjust(n.rel, eng[0].name, { affection: 1.5 }, state.t); adjust(eng[0].rel, n.name, { affection: 1.5 }, state.t);
        adjust(n.rel, eng[1].name, { affection: -2 }, state.t); adjust(eng[1].rel, n.name, { affection: -2, trust: -1 }, state.t);
        was = `ergreift Partei für ${eng[0].name} gegen ${eng[1].name}`;
      } else {
        adjust(n.rel, f1.name, { familiarity: -0.5 }, state.t); adjust(n.rel, f2.name, { familiarity: -0.5 }, state.t); stir(n, 'einsamkeit', 3, { why: 'will sich nicht zwischen zwei Freunden entscheiden', t: state.t });
        was = `geht ${f1.name} und ${f2.name} aus dem Weg, um sich nicht entscheiden zu müssen`;
      }
      emit(state, { type: 'loyalitaetskonflikt', actor: n.name, about: eng[0].name, cause: n.lastActionEvent ?? null, reason: `ist mit ${f1.name} und ${f2.name} befreundet, die jetzt im Streit liegen: ${was}`, text: `${n.name} steckt zwischen ${f1.name} und ${f2.name}` });
      v1Stat(state, `loyal-${wahl}`);
      return; // höchstens ein Konflikt je Nacht
    }
  }
}

// ---------- 7. Ungleiche Beziehungen ----------
function ungleichDaily(state, n) {
  const c = vn(n), U = (c.ungleich ??= {});
  for (const o of state.npcs) {
    if (o === n || !erwachsen(o)) continue;
    const r = peekRelation(n.rel, o.name), f = n.v1?.fac?.[o.name];
    const art = r.affection >= 50 && aff(o, n) <= 10 && r.familiarity >= 30 ? 'einseitig' : (n.money ?? 100) < 25 && (f?.dank ?? 0) >= 20 ? 'abhaengig' : state.wissen?.vorb?.some((v) => v.von === n.name && v.wen === o.name) ? 'bewunderung' : null;
    if (!art) { if (U[o.name]) delete U[o.name]; continue; }
    if (U[o.name]?.art === art) continue;
    U[o.name] = { art, t: Math.round(state.t) };
    if (state.t - (c.ungleichEv ?? -Infinity) < 30 * DAY || art === 'bewunderung') continue; // Bewunderung meldet vorbild.js selbst
    c.ungleichEv = Math.round(state.t);
    const grund = art === 'einseitig' ? `mag ${o.name} sehr (Zuneigung ${Math.round(r.affection)}), spürt aber wenig zurück (${Math.round(aff(o, n))})` : `ist auf ${o.name} angewiesen (wenig Geld, mehrfach geholfen bekommen)`;
    emit(state, { type: 'ungleiche-beziehung', actor: n.name, about: o.name, cause: n.lastActionEvent ?? null, reason: grund, text: art === 'einseitig' ? `${n.name} mag ${o.name} mehr, als zurückkommt` : `${n.name} ist von ${o.name} abhängig` });
    if (art === 'einseitig') stir(n, 'einsamkeit', 4, { about: o.name, why: `${o.name} erwidert die Zuneigung kaum`, t: state.t });
    v1Stat(state, `ungleich-${art}`);
  }
  for (const k of Object.keys(U)) if (!npcByName(state, k)) delete U[k];
}

// ---------- 11. Eifersucht unter Freunden ----------
export const EIFER_PAUSE = 8 * DAY;
function eiferDaily(state, n) {
  const c = vn(n); if (state.t - (c.eiferT ?? -Infinity) < EIFER_PAUSE) return;
  for (const f of state.npcs) {
    if (f === n || !erwachsen(f) || !ist(n, f, ['enger-freund'])) continue;
    for (const [cn, h] of Object.entries(f.liebe?.zeit ?? {})) {
      const o = npcByName(state, cn); if (!o || o === n || h < 4 || (n.liebe?.zeit?.[cn] ?? 0) >= 1 || peekRelation(n.rel, cn).familiarity >= 25) continue;
      if ((state.paare ?? []).some((p) => [p.a, p.b].includes(n.name) && [p.a, p.b].includes(f.name))) continue; // Paare regelt paar.js
      const p = clamp(0.12 + ((n.w?.social ?? 1) - 1) * 0.2 + (/eifersüchtig|grantig/.test(n.trait ?? '') ? 0.15 : 0), 0.03, 0.6);
      if (zufall01('v1-eifer', n.name, f.name, cn, tagVon(state) >> 2) >= p) continue;
      c.eiferT = Math.round(state.t);
      stir(n, 'eifersucht', 25, { about: cn, why: `${f.name} verbringt viel Zeit mit ${cn}`, t: state.t }); adjust(n.rel, cn, { affection: -1 }, state.t);
      emit(state, { type: 'freunde-eifersucht', actor: n.name, about: cn, cause: n.lastActionEvent ?? null, reason: `sieht, dass der enge Freund ${f.name} viel Zeit mit ${cn} verbringt (${Math.round(h * 10) / 10} Stunden diese Woche), und ${(n.w?.social ?? 1) >= 1.2 ? 'braucht Nähe' : 'ist empfindlich'}`, text: `${n.name} ist eifersüchtig, weil ${f.name} so viel mit ${cn} unternimmt` });
      v1Stat(state, 'eiferFreund'); return;
    }
  }
}

// ---------- 8. Freundschaftspflege (Ritual) ----------
export const RITUAL_AB = 3, RITUAL_MAX = 20, RITUAL_AUS = 3;
export function ritualTakt(state) {
  const tag = tagVon(state), wt = tag % 7, h = Math.floor((state.t / 60) % 24), R = state.v1.ritual, fertig = new Set();
  const dabei = state.npcs.filter((n) => n.action === 'hobby' && n.arrived && n.doing && erwachsen(n));
  for (const a of dabei) for (const b of dabei) {
    if (a.id >= b.id || a.doing !== b.doing || dist(a, b) > 70 || !ist(a, b, FREUND) || !ist(b, a, FREUND)) continue;
    const key = paarKey(a.name, b.name); if (fertig.has(key)) continue; fertig.add(key);
    const r = (R[key] ??= { id: a.doing, wt, h, n: 0, last: -1, fest: false, aus: 0 });
    if (r.last === tag) continue;
    if (r.id === a.doing && r.wt === wt) r.n++; else if (!r.fest) { r.id = a.doing; r.wt = wt; r.h = h; r.n = 1; } else { continue; }
    r.last = tag; r.aus = 0;
    if (r.fest) { adjust(a.rel, b.name, { affection: 0.3 }, state.t); adjust(b.rel, a.name, { affection: 0.3 }, state.t); }
    else if (r.n >= RITUAL_AB) { r.fest = true; emit(state, { type: 'ritual-fest', actor: a.name, about: b.name, cause: a.lastActionEvent ?? null, reason: `macht mit ${b.name} schon zum ${r.n}. Mal am ${wochentag(r.wt)} dasselbe (${activity(r.id)?.label ?? r.id}) und hat damit ein festes Ritual`, text: `${a.name} und ${b.name} haben ein festes Ritual: ${activity(r.id)?.label ?? r.id} am ${wochentag(r.wt)}` }); v1Stat(state, 'ritual'); }
  }
  const keys = Object.keys(R); if (keys.length > RITUAL_MAX) delete R[keys.find((k) => !R[k].fest) ?? keys[0]];
}
function ritualDaily(state) {
  const tag = tagVon(state), gestern = (tag - 1) % 7;
  for (const [key, r] of Object.entries(state.v1.ritual)) {
    const [x, y] = key.split('|').map((nm) => npcByName(state, nm));
    if (!x || !y) { delete state.v1.ritual[key]; continue; }
    if (!r.fest || r.wt !== gestern || r.last === tag - 1) continue; // gestern war der Tag, und es fand nicht statt
    r.aus++;
    const fragt = x.id < y.id ? x : y, anderer = fragt === x ? y : x;
    if (r.aus >= RITUAL_AUS) { r.fest = false; r.n = 0; adjust(fragt.rel, anderer.name, { affection: -1 }, state.t); continue; }
    (vn(fragt).nachfrage ??= {})[anderer.name] = { key, t: Math.round(state.t) };
    emit(state, { type: 'ritual-ausgefallen', actor: fragt.name, about: anderer.name, cause: null, reason: `hat am ${wochentag(r.wt)} wie sonst mit ${anderer.name} ${activity(r.id)?.label ?? r.id} erwartet, aber es ist ausgefallen (${r.aus}. Mal)`, text: `${fragt.name} vermisst das gemeinsame ${activity(r.id)?.label ?? r.id} mit ${anderer.name}` });
    v1Stat(state, 'ritualAus');
  }
}

// ---------- 9. Stufen der Versöhnung ----------
export const VERSOEHNUNG_TEXT = ['kein Gruß', 'grüßen wieder', 'reden wieder', 'vertrauen wieder'];
const SCHRITT = [null, { affection: 2 }, { affection: 3, trust: 1 }, { affection: 4, trust: 3 }];
export function versoehnungStufe(state, key, V, cause = null) {
  const [x, y] = key.split('|').map((nm) => npcByName(state, nm)); if (!x || !y) return;
  V.stufe++; V.t = Math.round(state.t);
  for (const [p, q] of [[x, y], [y, x]]) adjust(p.rel, q.name, SCHRITT[V.stufe], state.t);
  const geber = (x.forgive ?? 1) >= (y.forgive ?? 1) ? x : y, andere = geber === x ? y : x;
  emit(state, { type: 'versoehnung-stufe', actor: geber.name, about: andere.name, cause, reason: `macht den nächsten Schritt nach dem Streit mit ${andere.name}: ${VERSOEHNUNG_TEXT[V.stufe]} (Stufe ${V.stufe} von 3)`, text: `${geber.name} und ${andere.name}: ${VERSOEHNUNG_TEXT[V.stufe]}` });
  v1Stat(state, `versoehnung${V.stufe}`);
  if (V.stufe >= 3) { delete state.v1.versoehnung[key]; geschichteNeu(state, key, 'versoehnung', cause); }
}
export function versoehnungTakt(state) {
  const V = state.v1.versoehnung;
  for (const [key, v] of Object.entries(V)) {
    const [x, y] = key.split('|').map((nm) => npcByName(state, nm));
    if (x && y && v.stufe === 0 && x.action === y.action && x.arrived && y.arrived && dist(x, y) < 70) v.k = Math.min(10, (v.k ?? 0) + 1);
  }
}
function versoehnungDaily(state) {
  const V = state.v1.versoehnung, alle = erw(state);
  for (const [key, v] of Object.entries(V)) {
    const [x, y] = key.split('|').map((nm) => npcByName(state, nm));
    if (!x || !y || Math.min(aff(x, y), aff(y, x)) >= -10) { delete V[key]; continue; }
    if (v.stufe === 0 && (v.k ?? 0) >= 4 && state.t - v.t >= 3 * DAY) versoehnungStufe(state, key, v);
    else if (v.stufe === 2 && state.t - v.t >= 7 * DAY && v.reden) versoehnungStufe(state, key, v); // nach einer Woche und einem weiteren freundlichen Gespräch
  }
  for (const a of alle) for (const b of alle) {
    if (a.id >= b.id || Object.keys(V).length >= 10) continue;
    const key = paarKey(a.name, b.name);
    if (!V[key] && Math.min(aff(a, b), aff(b, a)) < -25) V[key] = { stufe: 0, t: Math.round(state.t), k: 0 };
  }
}
// Aus dem Gespräch zweier Bewohner: Stufe 1 -> 2 (reden), Stufe 2: weiteres freundliches Gespräch merken, Spott wirft zurück, Entschuldigung hebt auf Stufe 3
export function versoehnungGespraech(state, rec, a, b) {
  const key = paarKey(a.name, b.name), v = state.v1.versoehnung[key]; if (!v) return;
  const zeilen = (rec.turns ?? []).filter((t) => !t.antwort);
  if (zeilen.some((t) => t.intent === 'spott')) { if (v.stufe > 0) { v.stufe--; v.t = Math.round(state.t); v.reden = false; } return; }
  if (v.stufe === 1 && state.t - v.t >= DAY) versoehnungStufe(state, key, v, rec.event ?? null);
  else if (v.stufe === 2) { if (zeilen.some((t) => t.intent === 'entschuldigung')) versoehnungStufe(state, key, v, rec.event ?? null); else v.reden = true; }
}

export function beziehungDaily(state) {
  ereignisScan(state); nachwirken(state);
  for (const n of erw(state)) { facettenDaily(state, n); erwartungDaily(state, n); besterDaily(state, n); ungleichDaily(state, n); eiferDaily(state, n); }
  loyalDaily(state); ritualDaily(state); versoehnungDaily(state);
}
export const describeBeziehung = (state, n) => {
  const c = n.v1 ?? {}, out = [];
  if (c.bester) out.push(`Bester Freund: ${c.bester}`);
  for (const [nm, f] of Object.entries(c.fac ?? {})) { if (f.respekt >= RESPEKT_MIN) out.push(`Respekt vor ${nm}: ${f.respekt}`); if (f.dank >= DANK_MIN) out.push(`Dankbarkeit gegenüber ${nm}: ${Math.round(f.dank)}`); }
  for (const [nm, u] of Object.entries(c.ungleich ?? {})) out.push(`Ungleiche Beziehung zu ${nm}: ${u.art}`);
  for (const [k, e] of Object.entries(c.gekraenkt ?? {})) if (e.n) out.push(`Gekränkt: ${k} hat sich lange nicht gemeldet`);
  for (const [key, r] of Object.entries(state.v1?.ritual ?? {})) if (r.fest && key.split('|').includes(n.name)) out.push(`Festes Ritual mit ${key.split('|').find((x) => x !== n.name)}: ${activity(r.id)?.label ?? r.id} am ${wochentag(r.wt)}`);
  for (const [key, v] of Object.entries(state.v1?.versoehnung ?? {})) if (key.split('|').includes(n.name)) out.push(`Versöhnung mit ${key.split('|').find((x) => x !== n.name)}: Stufe ${v.stufe} (${VERSOEHNUNG_TEXT[v.stufe]})`);
  return out;
};

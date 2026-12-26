// Wie Erinnerung sich anfühlt (14b), was zu memory.js (Episoden), erinnern.js (Färbung beim Abdriften, Streit um die Fassung, Merkfähigkeit),
// talk.js (Weißt du noch), gewissen.js (Verdrängen von Schuld) und rueckblick.js noch fehlte:
// 1. Gedächtnistypen: nachtragend, vergesslich, detailverliebt, verklärend (aus Wesen und Merkfähigkeit, mit kleiner nächtlicher Wirkung auf die Stärke bzw. Färbung).
// 2. Kernerinnerungen: bis zu drei prägende Erlebnisse verblassen nie (ep.kern; memory.js schützt sie).
// 3. Auslöser: Ort, Gegenstand, Wetter und Jahrestag rufen eine Erinnerung wach (kleines Gefühl, frischt sie auf, wird Gesprächsstoff).
// 4. Gemeinsames Erinnern frischt die Erinnerung bei beiden auf.
// 5. Verdrängen: Sehr Schmerzhaftes meidet der Bewohner; erst ein enger Freund oder viel Zeit bringt es zur Sprache.
// 6. Falsche Erinnerungen: ein oft gehörtes Gerücht fühlt sich wie selbst erlebt an, die Sicherheit steigt mit jeder Wiederholung.
// 7. Erinnerung an sich selbst: eigene Taten werden gespeichert (Stolz oder Scham).
// Zufall nur über festen Hash. Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit } from './events.js';
import { addEpisode, learnFact, feelingAbout } from './memory.js';
import { adjust, peekRelation, stageOf } from './relations.js';
import { stir, relieve } from './inner.js';
import { fassungText } from './erinnern.js';
import { erwachsen } from './leben.js';
import { DAY, zufall01, clamp, v1Stat, vn, decke, tagVon, sortiert, npcByName, jahrTage } from './v1-basis.js';

const SKIP = ['tagesnotiz', 'traum', 'gespraech', 'gruss', 'erinnerung', 'mitgehoert'];
export const TYPEN = { nachtragend: 'nachtragend', vergesslich: 'vergesslich', detailverliebt: 'detailverliebt', verklaerend: 'verklärend' };
export const MAX_KERN = 3, AUSLOESER_PAUSE = 12 * 60, AUSLOESER_P = 0.012, EP_PAUSE = 3 * DAY, VERDR_TAGE = 12;
const hat = (n, w) => `${n.trait ?? ''}`.includes(w);

// ---------- 1. Gedächtnistypen ----------
export function gedaechtnisTyp(n) {
  const c = vn(n); if (c.gedtyp) return c.gedtyp;
  const g = n.gedaechtnis ?? 0.5;
  c.gedtyp = (n.grudge ?? 1) >= 1.3 || hat(n, 'nachtragend') ? 'nachtragend' : g < 0.35 ? 'vergesslich' : g > 0.7 || hat(n, 'fleißig') ? 'detailverliebt' : (n.forgive ?? 1) >= 1.5 || hat(n, 'gutmütig') || zufall01('v1-typ', n.name) < 0.5 ? 'verklaerend' : 'detailverliebt';
  return c.gedtyp;
}
function typWirkung(state, n) {
  const typ = gedaechtnisTyp(n);
  for (const ep of n.mem.episodes) {
    if (ep.kern || SKIP.includes(ep.kind) || state.t - ep.t < 2 * DAY) continue;
    if (typ === 'nachtragend' && ep.feeling <= -20) ep.strength = Math.min(100, ep.strength + 1.5);
    else if (typ === 'vergesslich') ep.strength = Math.max(0, ep.strength - 0.6);
    else if (typ === 'detailverliebt' && Math.abs(ep.feeling) >= 20) ep.strength = Math.min(100, ep.strength + 0.5);
    else if (typ === 'verklaerend' && state.t - ep.t > 5 * DAY && ep.feeling < 0 && ep.feeling > -70) ep.feeling = Math.min(0, ep.feeling + 1);
  }
}

// ---------- 2. Kernerinnerungen ----------
function kernDaily(state, n) {
  const c = vn(n); c.kern = (c.kern ?? []).filter((id) => n.mem.episodes.some((e) => e.id === id));
  if (c.kern.length >= MAX_KERN) return;
  let best = null;
  for (const ep of n.mem.episodes) {
    if (ep.kern || SKIP.includes(ep.kind) || ep.source !== 'selbst' || ep.importance < 7 || Math.abs(ep.feeling) < 50 || state.t - ep.t < 3 * DAY) continue;
    const w = Math.abs(ep.feeling) * ep.importance; if (!best || w > best.w) best = { ep, w };
  }
  if (!best) return;
  const ep = best.ep; ep.kern = true; c.kern.push(ep.id);
  c.pragt = c.kern.reduce((s, id) => s + Math.sign(n.mem.episodes.find((e) => e.id === id)?.feeling ?? 0), 0) >= 0 ? 'zuversichtlich' : 'vorsichtig';
  emit(state, { type: 'kernerinnerung', actor: n.name, cause: ep.event ?? null, reason: `kann dieses Erlebnis nicht vergessen (Gefühl ${Math.round(ep.feeling)}, Gewicht ${ep.importance}): „${String(ep.text).slice(0, 70)}“`, text: `${n.name} trägt eine prägende Erinnerung in sich` });
  v1Stat(state, 'kern');
}
export const kernVon = (n) => (n.v1?.kern ?? []).map((id) => n.mem.episodes.find((e) => e.id === id)).filter(Boolean);

// ---------- 3. Auslöser ----------
export const ORT_WORT = { relax: 'im Park', social: 'am Marktplatz', eat: 'in der Bäckerei', sleep: 'zu Hause', work: 'bei der Arbeit' };
const WETTER_WORT = { sonnig: 'Sonne', bewoelkt: 'Wolken', regen: 'Regen', sturm: 'Sturm', nebel: 'Nebel' };
// Das Wetter beim Entstehen merken (für spätere Auslöser): nur Erlebnisse der letzten Nacht
function wetterMerken(state, n) { for (const ep of n.mem.episodes) if (ep.v1w == null && state.t - ep.t < 1.5 * DAY) ep.v1w = state.wetter?.art ?? 'bewoelkt'; }
function ausloeserFinden(state, n) {
  const ort = n.action && ORT_WORT[n.action] ? n.action : null, wetter = state.wetter?.art ?? 'bewoelkt', jt = jahrTage(state), tag = tagVon(state);
  let best = null;
  for (const ep of n.mem.episodes) {
    if (SKIP.includes(ep.kind) || ep.source !== 'selbst' || Math.abs(ep.feeling) < 35 || state.t - ep.t < 3 * DAY || state.t - (ep.v1a ?? -Infinity) < EP_PAUSE) continue;
    const alter = Math.floor(ep.t / DAY);
    let art = null;
    if (tag - alter >= jt && (tag - alter) % jt === 0) art = 'jahrestag';
    else if (ort && ep.place === ort && ep.who.length) art = 'ort';
    else if (ep.v1w && ep.v1w === wetter && wetter !== 'bewoelkt' && ep.who.length && zufall01('v1-wetter', n.name, ep.id, tag) < 0.2) art = 'wetter';
    else if ((n.items ?? []).length && ep.who.some((w) => (n.items ?? []).some((i) => i.von === w))) art = 'gegenstand';
    if (!art) continue;
    const w = Math.abs(ep.feeling) * ep.importance + (art === 'jahrestag' ? 100 : 0); if (!best || w > best.w) best = { ep, art, w };
  }
  return best;
}
const WOHER = { jahrestag: 'Heute ist der Jahrestag', ort: 'Der Ort erinnert', wetter: 'Das Wetter erinnert', gegenstand: 'Ein Gegenstand erinnert' };
export function ausloeserTakt(state) {
  const halb = Math.floor(state.t / 30);
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || n.action === 'sleep' || !n.arrived || n.reise) continue;
    const c = vn(n);
    if (state.t - (c.ausl?.t ?? -Infinity) < AUSLOESER_PAUSE || zufall01('v1-ausl', n.name, halb) >= AUSLOESER_P) continue;
    const f = ausloeserFinden(state, n); if (!f) continue;
    const { ep, art } = f, ev = emit(state, { type: 'erinnerung-ausgeloest', actor: n.name, cause: ep.event ?? null, reason: `${WOHER[art]} an ${ep.who[0] ?? 'früher'} (Gefühl ${Math.round(ep.feeling)})${art === 'ort' ? `, ${ORT_WORT[ep.place] ?? 'hier'}` : art === 'wetter' ? `, ${WETTER_WORT[ep.v1w]}` : ''}`, text: `${n.name} muss an etwas von früher denken` });
    ep.v1a = Math.round(state.t); ep.strength = Math.min(100, ep.strength + 5); ep.lastRecalled = state.t;
    stir(n, ep.feeling > 0 ? 'freude' : 'trauer', 4, { about: ep.who[0] ?? null, why: 'wurde an früher erinnert', t: state.t });
    c.ausl = { ep: ep.id, art, t: Math.round(state.t), ev, gesagt: false };
    v1Stat(state, 'ausgeloest'); v1Stat(state, `ausl-${art}`);
  }
}
export const ausloeserFrisch = (state, n) => { const a = n.v1?.ausl; return a && !a.gesagt && state.t - a.t < DAY ? a : null; };
export const erinnerungText = (state, n, id) => { const ep = n.mem.episodes.find((e) => e.id === id); return ep ? fassungText(ep, state.t, false) : null; };

// ---------- 4. Gemeinsames Erinnern frischt auf ----------
export function erinnernAuffrischen(state, S, L, topic) {
  const e1 = S.mem.episodes.find((e) => e.text === topic.text && e.t === topic.t) ?? S.mem.episodes.find((e) => e.text === topic.text);
  const e2 = L.mem.episodes.find((e) => e.source === 'selbst' && !SKIP.includes(e.kind) && e.who.includes(S.name) && e1 && Math.abs(e.t - e1.t) <= 240);
  for (const e of [e1, e2]) if (e) { e.strength = Math.min(100, e.strength + 10); e.lastRecalled = state.t; }
  if (e1) v1Stat(state, e2 ? 'auffrischBeide' : 'auffrischEiner');
}

// ---------- 5. Verdrängen ----------
function verdraengenDaily(state, n) {
  const c = vn(n); c.verdr ??= [];
  for (const v of [...c.verdr]) if (!n.mem.episodes.some((e) => e.id === v.id)) c.verdr.splice(c.verdr.indexOf(v), 1);
  if (c.verdr.length >= 4) return;
  for (const ep of n.mem.episodes) {
    if (ep.verdraengt != null || SKIP.includes(ep.kind) || ep.source !== 'selbst' || ep.feeling > -55 || ep.importance < 6 || state.t - ep.t < DAY || ep.kind === 'verdraengt') continue;
    if (zufall01('v1-verdr', n.name, ep.id) >= 0.3) continue;
    ep.verdraengt = Math.round(state.t); c.verdr.push({ id: ep.id, t: ep.verdraengt, wer: ep.who[0] ?? null });
    relieve(n, 'trauer', 0.1); v1Stat(state, 'verdraengt');
    return; // höchstens eine je Nacht
  }
}
// Darf s dem Gegenüber l die verdrängte Erinnerung anvertrauen? enger Freund (oder bester Freund) oder viel Zeit
export function verdraengtFuer(state, S, L) {
  const c = S.v1; if (!c?.verdr?.length || !erwachsen(L)) return null;
  const nah = stageOf(peekRelation(S.rel, L.name)) === 'enger-freund' || c.bester === L.name;
  for (const v of c.verdr) { if (nah || state.t - v.t >= VERDR_TAGE * DAY) { const ep = S.mem.episodes.find((e) => e.id === v.id); if (ep) return { v, ep, nah }; } }
  return null;
}
export function verdraengtGesagt(state, S, L, id) {
  const c = vn(S), i = (c.verdr ?? []).findIndex((v) => v.id === id); if (i < 0) return;
  const [v] = c.verdr.splice(i, 1), ep = S.mem.episodes.find((e) => e.id === id);
  if (ep) { ep.verdraengt = null; ep.feeling = Math.round(ep.feeling * 0.8); }
  relieve(S, 'trauer', 0.3); relieve(S, 'aerger', 0.2);
  adjust(S.rel, L.name, { trust: 1.5, affection: 0.5 }, state.t); adjust(L.rel, S.name, { trust: 1.5, affection: 0.5 }, state.t);
  stir(L, 'dankbarkeit', 2, { about: S.name, why: `${S.name} hat mir etwas Schweres anvertraut`, t: state.t });
  v1Stat(state, 'schmerzGesagt'); void v;
}

// ---------- 6. Falsche Erinnerungen ----------
// Zählt, wie oft dasselbe Gerücht (about, Vorzeichen) frisch gehört wurde; ab drei Wiederholungen mit hoher Sicherheit fühlt es sich wie selbst erlebt an.
function falschDaily(state, n) {
  const c = vn(n), H = (c.hoerte ??= {}), F = (c.falsch ??= []);
  for (const h of n.hearsay ?? []) {
    const k = `${h.about}|${h.sign}`, e = (H[k] ??= { n: 0, t: -1 });
    if (h.t > e.t) { e.n++; e.t = h.t; }
  }
  for (const k of Object.keys(H)) { const [about] = k.split('|'); if (!npcByName(state, about) && about !== 'Du') delete H[k]; }
  for (const [k, e] of Object.entries(H)) {
    const [about, sign0] = k.split('|'), sign = Number(sign0);
    if (e.n < 3 || F.some((f) => f.about === about && f.sign === sign) || !sign) continue;
    // ob das Gerücht stimmt: mittlere Zuneigung der anderen zu about hat dasselbe Vorzeichen
    const ander = state.npcs.filter((o) => o !== n && o.name !== about && o.rel?.[about]).map((o) => o.rel[about].affection);
    const wahr = ander.length >= 3 ? Math.sign(ander.reduce((s, v) => s + v, 0) / ander.length) : 0;
    const eigen = n.mem.episodes.some((x) => x.source === 'selbst' && x.who.includes(about) && Math.sign(x.feeling) === -sign && Math.abs(x.feeling) >= 20);
    if (eigen) continue; // wer es selbst anders erlebt hat, fällt nicht darauf herein
    const sicher = Math.min(95, 45 + 12 * e.n), irrtum = wahr !== 0 && wahr !== sign;
    F.push({ about, sign, sicher, irrtum, t: Math.round(state.t), n: e.n }); decke(F, 4);
    learnFact(n.mem, { about, fact: sign > 0 ? 'ist nett' : 'ist unhöflich', source: 'selbst', certainty: sicher, t: state.t, dim: 'freundlich', sign });
    emit(state, { type: 'erinnerung-falsch', actor: n.name, about: about === 'Du' ? null : about, cause: n.lastActionEvent ?? null, reason: `hat das Gerücht über ${about === 'Du' ? 'den Neuen im Dorf' : about} ${e.n}-mal gehört, nun fühlt es sich wie selbst erlebt an (Sicherheit ${sicher})${irrtum ? ' obwohl es nicht stimmt' : ''}`, text: `${n.name} ist sich bei einem Gerücht ganz sicher` });
    v1Stat(state, irrtum ? 'falschIrrtum' : 'falschWahr');
    return;
  }
}

// ---------- 7. Erinnerung an sich selbst ----------
const TAT = { hilfe: (a) => [`Ich habe ${a} geholfen.`, 28, 'stolz'], geschenk: (a) => [`Ich habe ${a} etwas geschenkt.`, 25, 'stolz'], verrat: (a) => [`Ich habe ${a} verraten.`, -35, 'scham'], spott: (a) => [`Ich habe über ${a} gespottet.`, -25, 'scham'] };
export function eigeneTaten(state) {
  const v = state.v1, von = v.scan ?? 0; let max = von; const je = {};
  for (let i = state.events.length - 1; i >= 0; i--) {
    const e = state.events[i]; if (e.id <= von) break; if (e.id > max) max = e.id;
    const f = TAT[e.type]; if (!f || !e.about || e.actor === 'Du' || e.actor === 'Natur') continue;
    const n = npcByName(state, e.actor); if (!n || !erwachsen(n) || (je[n.name] ?? 0) >= 2) continue;
    je[n.name] = (je[n.name] ?? 0) + 1; selbstTat(state, n, e.type, e.about, e.id);
  }
  v.scan = max;
}
export function selbstTat(state, n, art, about, cause = null) {
  const [text, feeling, was] = TAT[art](about), c = vn(n), ep = addEpisode(n.mem, { t: state.t, who: [about], kind: 'eigene-tat', feeling, importance: 4, event: cause, text });
  c.taten ??= { stolz: 0, scham: 0 }; c.taten[was]++;
  c.letzteTat = { id: ep.id, art, was, about, text, t: Math.round(state.t) };
  if (was === 'stolz') stir(n, 'stolz', 6, { about, why: text, t: state.t });
  v1Stat(state, `tat-${was}`);
}
export const tatBlick = (n) => (n.v1?.letzteTat && n.v1.taten ? n.v1.letzteTat : null);

// ---------- Nachts ----------
export function erinnerungDaily(state) {
  for (const n of sortiert(state)) {
    if (!n.mem || n.reise) continue;
    wetterMerken(state, n); typWirkung(state, n);
    if (erwachsen(n)) { kernDaily(state, n); verdraengenDaily(state, n); falschDaily(state, n); }
  }
  eigeneTaten(state);
}
export const describeErinnerung = (n) => {
  const c = n.v1 ?? {}, out = [];
  if (c.gedtyp) out.push(`Gedächtnis: ${TYPEN[c.gedtyp]}`);
  for (const ep of kernVon(n)) out.push(`Prägende Erinnerung (verblasst nie): ${ep.text}`);
  if (c.verdr?.length) out.push(`Meidet ${c.verdr.length} schmerzhafte Erinnerung${c.verdr.length > 1 ? 'en' : ''}`);
  for (const f of c.falsch ?? []) out.push(`Fühlt sich bei einem Gerücht über ${f.about} sicher (${f.sicher} %)${f.irrtum ? ', obwohl es nicht stimmt' : ''}`);
  if (c.ausl) out.push(`Zuletzt wachgerufen (${WOHER[c.ausl.art]}): ${erinnerungTextSafe(n, c.ausl.ep)}`);
  return out;
};
const erinnerungTextSafe = (n, id) => n.mem.episodes.find((e) => e.id === id)?.text ?? 'verblasst';
void clamp; void feelingAbout; void tagVon;

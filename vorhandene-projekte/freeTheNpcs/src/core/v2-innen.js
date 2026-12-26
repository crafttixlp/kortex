// Vertiefung: Was in einem NPC vorgeht (14c). Schon da: Gefühle (inner.js), Ziele, Selbstbild (selbstbild.js), Zwiespalt, Tagesform, Langeweile (marotten.js), Vermissen (m3-zeit.js).
// Neu: Ängste (mit Hilfe eines Freundes zu überwinden), Heimweh der Zugezogenen, Vorurteile (Begegnungen bauen sie ab), Stress und Erholung, stille Sorgen (Freunde merken sie),
// Lebensträume, Werte (gemeinsame Werte verbinden) und Geschmack. Alles Zahlen aus echtem Zustand; Gefühle wirken über die bestehenden Wege (stir, feel).
// Einmal pro Nacht (v2-lauf.js), Zufall nur über festen Hash. Jedes Ereignis mit Akteur, Grund und Ursache, mit Sperrzeiten, damit nichts Gespräche oder Arbeit verdrängt.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir, relieve } from './inner.js';
import { feel } from './influence.js';
import { erwachsen, kinderVon, elternVon } from './leben.js';
import { debtsOf } from './economy.js';
import { v2Stat, zufall01, clamp, nv, npcByName, sortiert, tagVon, hat, DAY } from './v2-basis.js';

export const ANGST_ART = { wasser: 'vor dem Wasser', menge: 'vor Menschenmengen', armut: 'vor Armut', allein: 'vor dem Alleinsein' };
export const WERT_NAME = { ehrlichkeit: 'Ehrlichkeit', familie: 'Familie', freiheit: 'Freiheit', sicherheit: 'Sicherheit', ansehen: 'Ansehen' };
export const TRAUM_ART = { haus: 'ein eigenes Haus am Teich', laden: 'einen eigenen Laden', meister: 'Meisterschaft in einem Hobby', fest: 'ein großes Fest für alle', reise: 'eine weite Reise' };
export const SORGE_ART = { schulden: 'Schulden', einsamkeit: 'Einsamkeit', stress: 'zu viel auf einmal' };
export const GESCHMACK = { essen: ['Brot', 'Kuchen', 'Fisch', 'Gemüse', 'Brezeln'], musik: ['Flötenspiel', 'Gesang', 'Trommeln', 'Stille'], farbe: ['Blau', 'Grün', 'Gelb', 'Rot', 'Violett'], ort: ['der Park', 'der Marktplatz', 'die Bäckerei', 'der Teich'] };
// Gefühl heben, ohne eine schon vermerkte Ursache zu überschreiben (gehirn/gefuehl.js trägt dort gelernte Gründe ein)
const leise = (n, f, amount, o) => { if (n.feelCause?.[f]) n.feelings[f] = clamp((n.feelings[f] ?? 0) + amount, 0, 100); else stir(n, f, amount, o); };
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const frunde = (state, n, min = 40) => state.npcs.filter((o) => o !== n && erwachsen(o) && aff(n, o) >= min);
const tagAlt = (state, n, key, tage) => tagVon(state) - (nv(n)[key] ?? -999) < tage;
const wahl = (liste, ...h) => liste[Math.floor(zufall01(...h) * liste.length) % liste.length];

export function innenNacht(state) {
  const V = state.v2, tag = tagVon(state);
  for (const n of state.npcs) if (!V.bekannt.includes(n.name)) { V.bekannt.push(n.name); if (erwachsen(n) && !(n.eltern?.length)) V.neu[n.name] = tag; } // wer später dazukommt, ohne Eltern im Dorf, ist zugezogen
  for (const n of sortiert(state)) {
    if (n.reise || !erwachsen(n)) { if (!nv(n).geschmack) grundlagen(n); continue; }
    if (!nv(n).geschmack) grundlagen(n);
    stress(state, n); aengste(state, n); sorge(state, n); traum(state, n); wertVerletzt(state, n);
  }
  for (const z of Object.keys(V.neu)) { const n = npcByName(state, z); if (!n) { delete V.neu[z]; continue; } heimweh(state, n); vorurteile(state, n); }
  werteVerbinden(state);
}
// Werte, Ängste, Traum, Geschmack: aus Wesen und festem Hash (kein Strom nötig)
function grundlagen(n) {
  const c = nv(n), w = n.w ?? {}, wk = (k) => zufall01('v2-wert', n.name, k);
  const w5 = { ehrlichkeit: wk('e') + (hat(n, 'ehrlich') ? 0.4 : 0), familie: wk('f') + ((n.kinder?.length || n.eltern?.length) ? 0.3 : 0), freiheit: wk('fr') + ((w.social ?? 1) < 0.6 ? 0.4 : 0) + (n.curious ? 0.3 : 0), sicherheit: wk('s') + (n.money < 20 ? 0.2 : 0) + ((n.grudge ?? 1) > 1.2 ? 0.3 : 0), ansehen: wk('a') + ((n.grudge ?? 1) >= 1.3 ? 0.3 : 0) + ((w.social ?? 1) > 1.4 ? 0.2 : 0) };
  c.werte = Object.keys(w5).sort((a, b) => w5[b] - w5[a]).slice(0, 3);
  const arten = Object.keys(ANGST_ART), a1 = wahl(arten, 'v2-angst', n.name), a2 = zufall01('v2-angst2', n.name) < 0.4 ? wahl(arten.filter((x) => x !== a1), 'v2-angst3', n.name) : null;
  c.aengste = a2 ? [a1, a2] : [a1]; c.ueb = {};
  c.geschmack = Object.fromEntries(Object.entries(GESCHMACK).map(([k, l]) => [k, wahl(l, 'v2-geschmack', n.name, k)]));
  c.traumArt = (w.work ?? 1) >= 1.3 ? 'laden' : (w.social ?? 1) >= 1.4 ? 'fest' : n.curious ? 'reise' : hat(n, 'verspielt') ? 'meister' : wahl(Object.keys(TRAUM_ART), 'v2-traum', n.name);
  c.stress = 0;
}

// ---------- Ängste ----------
const ausgeloest = (state, n, a) => (a === 'armut' ? n.money < 8 : a === 'allein' ? (n.feelings?.einsamkeit ?? 0) >= 15 : a === 'menge' ? state.events.some((e) => (e.type === 'fest' || e.type === 'dorffest') && state.t - e.t < DAY) : n.hobby === 'angeln');
function aengste(state, n) {
  const c = nv(n);
  for (const a of c.aengste ?? []) {
    if (!ausgeloest(state, n, a)) continue;
    leise(n, 'angst', 8, { why: `die Angst ${ANGST_ART[a]} meldet sich`, t: state.t }); // ohne den gelernten Grund eines anderen Moduls zu überschreiben feel(n, -2, `Angst ${ANGST_ART[a]}`, state.t);
    const fr = frunde(state, n).sort((x, y) => aff(n, y) - aff(n, x))[0];
    if (fr && zufall01('v2-ueb', n.name, a, tagVon(state)) < 0.3) { // mit Hilfe eines Freundes überwinden
      c.ueb[a] = (c.ueb[a] || 0) + 1; adjust(n.rel, fr.name, { trust: 0.5, affection: 0.5 }, state.t);
      if (c.ueb[a] >= 3) {
        c.aengste = c.aengste.filter((x) => x !== a); delete c.ueb[a]; v2Stat(state, 'angstUeberwunden'); stir(n, 'stolz', 12, { about: fr.name, why: 'hat die Angst mit Hilfe überwunden', t: state.t });
        emit(state, { type: 'angst-ueberwunden', actor: n.name, about: fr.name, cause: c.angstEv ?? null, reason: `hat sich die Angst ${ANGST_ART[a]} mit ${fr.name} dreimal angesehen und die Angst überwunden`, text: `${n.name} hat die Angst ${ANGST_ART[a]} überwunden` });
        continue;
      }
    }
    if (!tagAlt(state, n, 'angstT', 10)) { c.angstT = tagVon(state); v2Stat(state, 'angstAusgeloest'); c.angstEv = emit(state, { type: 'angst', actor: n.name, reason: `hat Angst ${ANGST_ART[a]}, und gerade trifft es zu`, text: `${n.name} hat Angst ${ANGST_ART[a]}` }); }
  }
}

// ---------- Heimweh ----------
function heimweh(state, n) {
  const c = nv(n), d = tagVon(state) - state.v2.neu[n.name];
  if (d < 2 || d > 30 || c.heimVorbei) return;
  const fr = frunde(state, n, 25).length, heim = Math.round(clamp(30 - d + 0.5 * (n.feelings?.einsamkeit ?? 0) - 6 * fr, 0, 60)); c.heim = heim;
  if (heim >= 15) { stir(n, 'einsamkeit', 4, { why: 'denkt an früher und hat im Dorf noch wenige Freunde', t: state.t }); if (!tagAlt(state, n, 'heimT', 20)) { c.heimT = tagVon(state); c.heimEv = emit(state, { type: 'heimweh', actor: n.name, reason: `ist erst ${d} Tage im Dorf, hat dort noch kaum Freunde und denkt ans frühere Zuhause`, text: `${n.name} hat Heimweh nach dem alten Zuhause` }); v2Stat(state, 'heimweh'); } }
  else if ((fr >= 2 || d >= 30) && c.heimEv != null) { c.heimVorbei = true; v2Stat(state, 'heimwehVorbei'); emit(state, { type: 'heimweh-vorbei', actor: n.name, cause: c.heimEv, reason: fr >= 2 ? 'hat im Dorf Freunde gefunden und fühlt sich angekommen' : 'ist seit einem Monat im Dorf und eingewöhnt', text: `${n.name} ist in Kleinfeld angekommen` }); }
}

// ---------- Vorurteile ----------
function vorurteile(state, z) {
  for (const n of sortiert(state)) {
    if (n === z || !erwachsen(n) || n.reise || state.v2.neu[n.name] != null) continue;
    const c = nv(n), v = (c.vor ??= {}), fremd = n.attitudes?.fremde ?? 0, r = peekRelation(n.rel, z.name);
    if (v[z.name] == null) { if (fremd > -20) continue; v[z.name] = Math.round(clamp(-fremd * 0.9, 0, 90)); if (v[z.name] >= 25 && !tagAlt(state, n, 'vorT', 6)) { c.vorT = tagVon(state); v2Stat(state, 'vorurteil'); c.vorEv = emit(state, { type: 'vorurteil', actor: n.name, about: z.name, reason: `hält nicht viel von Zugezogenen und kennt ${z.name} noch nicht persönlich`, text: `${n.name} lehnt ${z.name} ab, ohne ${z.name} zu kennen` }); } continue; }
    if (v[z.name] <= 0) continue;
    if (r.affection >= 15 || r.familiarity >= 30) { // gute persönliche Begegnungen bauen das Vorurteil Schritt für Schritt ab
      const vor = v[z.name]; v[z.name] = Math.max(0, vor - 4);
      if (vor >= 25 && v[z.name] < 25 && c.vorEv != null) { v2Stat(state, 'vorurteilAbgebaut'); emit(state, { type: 'vorurteil-abgebaut', actor: n.name, about: z.name, cause: c.vorEv, reason: `hat ${z.name} über Wochen kennengelernt und merkt, dass das Vorurteil nicht stimmt`, text: `${n.name} denkt anders über ${z.name}` }); }
    } else if (v[z.name] >= 40) adjust(n.rel, z.name, { affection: -0.15 }, state.t);
  }
}

// ---------- Stress ----------
function stress(state, n) {
  const c = nv(n), schulden = debtsOf(state, n.name, 'to').length, streit = n.mem.episodes.filter((e) => state.t - e.t < 2 * DAY && e.feeling <= -10 && e.who?.length).length;
  const last = 3 * schulden + 2 * Math.min(3, streit) + (n.money < 8 ? 2 : 0) + ((n.feelings?.aerger ?? 0) >= 30 ? 2 : 0), ruhe = 2 + (n.hobby ? 2 : 0) + (frunde(state, n).length >= 2 ? 2 : 0) + ((n.feelings?.freude ?? 0) >= 20 ? 2 : 0);
  const vor = c.stress ?? 0; c.stress = Math.round(clamp(vor * 0.9 + last * 1.5 - ruhe * 0.4, 0, 100));
  if (c.stress >= 50) {
    feel(n, -2, 'steht unter Stress', state.t); stir(n, 'aerger', 4, { why: 'der Stress macht gereizt', t: state.t });
    if (!c.stressHoch && !tagAlt(state, n, 'stressT', 10)) { c.stressHoch = true; c.stressT = tagVon(state); v2Stat(state, 'stress'); c.stressEv = emit(state, { type: 'stress-hoch', actor: n.name, reason: `hat ${schulden ? 'Schulden, ' : ''}${streit ? 'Streit ' : ''}und wenig Ruhe in den letzten Tagen und ist gereizt`, text: `${n.name} steht unter Stress` }); }
  } else if (c.stressHoch && c.stress < 25) { c.stressHoch = false; relieve(n, 'aerger', 0.3); v2Stat(state, 'stressAbgebaut'); emit(state, { type: 'stress-abgebaut', actor: n.name, cause: c.stressEv ?? null, reason: 'hat wieder Ruhe gefunden, Freunde und Hobby haben geholfen', text: `${n.name} ist wieder ruhiger` }); }
}

// ---------- stille Sorgen ----------
function sorge(state, n) {
  const c = nv(n);
  const art = debtsOf(state, n.name, 'to').length && n.money < 20 ? 'schulden' : (n.feelings?.einsamkeit ?? 0) >= 15 && frunde(state, n).length < 3 ? 'einsamkeit' : (c.stress ?? 0) >= 50 ? 'stress' : null;
  if (!art) { c.sorge = null; return; }
  if (c.sorge?.art !== art) c.sorge = { art, seit: Math.round(state.t), bem: null };
  if (c.sorge.bem || state.t - c.sorge.seit < 2 * DAY) return;
  for (const f of sortiert(state)) { // aufmerksame Freunde merken es an Verhalten und Tonfall
    if (f === n || !erwachsen(f) || f.reise || aff(f, n) < 35 || !(f.curious || hat(f, 'gutmütig') || (f.w?.social ?? 1) >= 1.2) || zufall01('v2-sorge', f.name, n.name, tagVon(state)) >= 0.16) continue; // aufmerksame Freunde sind selten: 16 % je Tag
    c.sorge.bem = f.name; adjust(f.rel, n.name, { affection: 1, familiarity: 1 }, state.t); stir(n, 'dankbarkeit', 4, { about: f.name, why: `${f.name} hat gemerkt, dass etwas belastet`, t: state.t }); v2Stat(state, 'sorgeBemerkt');
    emit(state, { type: 'sorge-bemerkt', actor: f.name, about: n.name, reason: `kennt ${n.name} gut und hat am Verhalten gemerkt, dass ${n.name} etwas belastet (${SORGE_ART[art]}), auch wenn ${n.name} nichts sagt`, text: `${f.name} merkt, dass ${n.name} eine stille Sorge hat` });
    return;
  }
}

// ---------- Lebensträume ----------
const fortschritt = (state, n) => { const c = nv(n), max = Math.max(0, ...Object.values(n.hobbies ?? {}).map((h) => h.skill ?? 0)); return Math.round(clamp(c.traumArt === 'haus' ? n.money / 3 : c.traumArt === 'laden' ? (n.gewerbe ? 30 : 0) + n.money / 3.5 : c.traumArt === 'meister' ? (max - 20) * 1.25 : c.traumArt === 'fest' ? state.events.filter((e) => (e.type === 'fest' || e.type === 'dorffest') && e.actor === n.name).length * 25 : state.events.filter((e) => e.type === 'reise' && e.actor === n.name).length * 25, 0, 100)); };
function traum(state, n) {
  const c = nv(n), tag = tagVon(state);
  if (!c.traum) {
    if (tag - (c.traumEnde ?? -999) < 30 || zufall01('v2-traum-neu', n.name, tag) >= 0.04) return;
    c.traum = { art: c.traumArt, seit: Math.round(state.t), p: 0 }; v2Stat(state, 'traumGesetzt');
    c.traum.ev = emit(state, { type: 'lebenstraum', actor: n.name, reason: `wünscht sich seit längerem ${TRAUM_ART[c.traumArt]}, und das gibt den kleinen Zielen eine Richtung`, text: `${n.name} träumt von ${TRAUM_ART[c.traumArt]}` });
    return;
  }
  c.traum.p = fortschritt(state, n);
  if (c.traum.p >= 100 && state.t - c.traum.seit >= 60 * DAY) { v2Stat(state, 'traumErfuellt'); feel(n, 20, `hat sich einen Lebenstraum erfüllt`, state.t); stir(n, 'stolz', 40, { why: 'der große Wunsch ist wahr geworden', t: state.t }); emit(state, { type: 'lebenstraum-erfuellt', actor: n.name, cause: c.traum.ev ?? null, reason: `hat über Jahre auf ${TRAUM_ART[c.traum.art]} hingearbeitet, und jetzt ist es so weit`, text: `${n.name} hat sich den Traum von ${TRAUM_ART[c.traum.art]} erfüllt` }); c.traum = null; c.traumEnde = tag; c.traumArt = wahl(Object.keys(TRAUM_ART), 'v2-traum2', n.name, tag); }
}

// ---------- Werte ----------
function wertVerletzt(state, n) {
  const c = nv(n); if (!c.werte || tagAlt(state, n, 'wvT', 15)) return;
  const top = c.werte.slice(0, 2);
  let grund = null;
  if (top.includes('familie')) { const fam = [...kinderVon(state, n), ...elternVon(state, n)]; if (fam.length && fam.every((f) => state.t - (n.lastMet?.[f.name] ?? -Infinity) > 6 * DAY)) grund = `hat die Familie seit Tagen nicht gesehen, obwohl Familie am wichtigsten ist`; }
  if (!grund && top.includes('ehrlichkeit') && (n.lies ?? []).some((l) => state.t - l.t < DAY && !l.weisse)) grund = 'hat gelogen, obwohl Ehrlichkeit viel zählt';
  if (!grund) return;
  c.wvT = tagVon(state); feel(n, -4, 'hat gegen einen eigenen Wert gehandelt', state.t); stir(n, 'trauer', 6, { why: grund, t: state.t }); v2Stat(state, 'wertVerletzt');
  emit(state, { type: 'wert-verletzt', actor: n.name, reason: grund, text: `${n.name} hat gegen einen eigenen Wert gehandelt` });
}
function werteVerbinden(state) { // wer gleiche Werte hat, findet leichter zueinander
  const ns = sortiert(state).filter((n) => erwachsen(n) && nv(n).werte);
  let gemeldet = 0;
  for (const a of ns) for (const b of ns) {
    if (a.id >= b.id) continue;
    const gem = nv(a).werte.slice(0, 2).filter((w) => nv(b).werte.slice(0, 2).includes(w)); if (gem.length < 2 && !(nv(a).werte[0] === nv(b).werte[0])) continue;
    const r = peekRelation(a.rel, b.name); if (r.familiarity < 10 || r.familiarity >= 60) continue;
    adjust(a.rel, b.name, { familiarity: 0.2, affection: 0.1 }, state.t); adjust(b.rel, a.name, { familiarity: 0.2, affection: 0.1 }, state.t);
    const key = `${a.name}>${b.name}`; if (gemeldet || (nv(a).wg ??= {})[b.name] || zufall01('v2-wg', key) >= 0.5) continue;
    nv(a).wg[b.name] = 1; gemeldet++; v2Stat(state, 'werteGemeinsam');
    emit(state, { type: 'werte-gemeinsam', actor: a.name, about: b.name, reason: `merkt im Gespräch mit ${b.name}, dass beiden ${WERT_NAME[gem[0] ?? nv(a).werte[0]]} wichtig ist`, text: `${a.name} und ${b.name} teilen einen Wert` });
  }
}

export const describeInnen = (state, n) => {
  const c = n.v2; if (!c?.werte) return [];
  const out = [`Werte: ${c.werte.map((w) => WERT_NAME[w]).join(', ')}`, `Geschmack: ${c.geschmack.essen}, ${c.geschmack.musik}, ${c.geschmack.farbe}, ${c.geschmack.ort}`];
  if (c.aengste?.length) out.push(`Angst ${c.aengste.map((a) => ANGST_ART[a]).join(' und ')}`);
  if ((c.stress ?? 0) >= 40) out.push(`Stress ${c.stress}`);
  if (c.traum) out.push(`Lebenstraum: ${TRAUM_ART[c.traum.art]} (${c.traum.p} %)`);
  if (c.heim >= 15) out.push('Heimweh nach dem früheren Zuhause');
  const v = Object.entries(c.vor ?? {}).filter(([, x]) => x >= 25).map(([k]) => k); if (v.length) out.push(`Vorurteil gegen ${v.join(', ')}`);
  if (c.sorge) out.push(`Stille Sorge: ${SORGE_ART[c.sorge.art]}${c.sorge.bem ? ` (bemerkt von ${c.sorge.bem})` : ''}`);
  return out;
};

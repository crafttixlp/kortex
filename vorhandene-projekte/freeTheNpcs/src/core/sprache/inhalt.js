// Gesprächsinhalt: was jemand sagen kann, gezogen aus dem echten Zustand des Sprechers (Gefühle, Erinnerungen, Ziele, Arbeit,
// Hobbys, Familie, Tiere, Dorffrage, Gehörtes) und dem, was über das Gegenüber bekannt ist. Jeder Inhalt trägt einen Beleg (ref).
// Liest nur, verändert nichts.
import { activity, levelOf } from '../hobbies.js';
import { fassungText } from '../erinnern.js';
import { FRAGEN } from '../dorf-fragen.js';
import { gewichtet } from './zufall.js';
import { statementOf } from '../influence.js';
import { glatt } from './fakt.js';
import { gehirnStoff } from '../gehirn/sprache.js';
import { m2Fakten, gesamtPegel } from './inhalt-m2.js';
import { m3Fakten } from './inhalt-m3.js';
import { planSatz } from './fragen.js';

const DAY = 1440;
// Das Gehirn stellt dem Traum das wiederholte Erlebnis voran (gehirn/schlaf.js, traum.vor); nur hier im reichen Sprachkern
const traumMitGehirn = (sp, text) => { const v = sp.traum?.vor; return v && text && `${v} ${text}`.length <= 160 ? `${v} ${text}` : text; };
const ERZAEHLBAR = ['hilfe', 'pflege', 'fest', 'geschenk', 'treffen', 'hobby', 'befoerderung', 'stelle', 'gesund', 'krank', 'ziel', 'handel', 'dorffest', 'kultur', 'rat', 'entschuldigung', 'spott', 'zusage', 'absage', 'kasse', 'ritual', 'kuendigung', 'lob', 'tausch'];
const DOMINANT = 25;
export const dominant = (n, nur = null) => {
  let best = null;
  for (const [f, v] of Object.entries(n.feelings ?? {})) if (v >= DOMINANT && (!nur || nur.includes(f)) && (!best || v > best.wert)) best = { f, wert: v, ...(n.feelCause?.[f] ?? {}) };
  return best;
};
export const POS = ['freude', 'stolz', 'dankbarkeit'], NEG = ['aerger', 'trauer', 'einsamkeit', 'angst', 'eifersucht'];

// ---------- Fakten aus dem Sprecher ----------
const fGefuehl = (n, g) => ({ art: 'gefuehl', f: g.f, wert: g.wert, about: g.about ?? null, why: glatt(g.why ?? null), ref: { typ: 'gefuehl', npc: n.name, f: g.f } });
const MADE = { angeln: ['Fisch'], gaertnern: ['Blumen', 'Gemüse'], backen: ['Kuchen'], zeichnen: ['Zeichnung'] };
const fHobby = (n, id) => {
  const h = n.hobbies?.[id]; if (!h) return null;
  const werk = [...(n.items ?? [])].reverse().find((it) => it.made && it.from === n.name && (MADE[id] ?? []).includes(it.name));
  return { art: 'hobby', wer: n.name, id, label: activity(id)?.label ?? id, skill: h.skill, stufe: levelOf(h.skill).i, liking: h.liking, tries: h.tries, last: h.last ?? null, werk: werk ? { name: werk.name, t: werk.t } : null, ref: { typ: 'hobby', npc: n.name, id } };
};
const fBeruf = (n) => n.beruf && { art: 'beruf', wer: n.name, titel: n.beruf.name, ortArt: n.beruf.ort, arbeitgeber: n.beruf.arbeitgeber, zufrieden: n.beruf.zufrieden ?? 50, eigenes: !!n.beruf.eigenes, ref: { typ: 'beruf', npc: n.name } };
const fGesund = (n) => {
  const g = n.gesund; if (!g) return null;
  const zustand = g.krank ? 'krank' : g.erschoepft >= 35 ? 'erschoepft' : g.wert < 50 ? 'angeschlagen' : 'gesund';
  return { art: 'gesund', wer: n.name, zustand, krankheit: g.krank?.art ?? null, ref: { typ: 'gesund', npc: n.name } };
};
const fEpisode = (state, n, e) => ({ art: 'episode', id: e.id, kind: e.kind, text: glatt(e.fassung ? fassungText(e, state.t, false) : e.text), roh: e.text, t: e.t, who: e.who, feeling: e.feeling, ref: { typ: 'episode', npc: n.name, id: e.id } });
const fZiel = (n) => n.goal && { art: 'ziel', wer: n.name, kind: n.goal.kind, target: n.goal.target, ref: { typ: 'ziel', npc: n.name } };
const fTier = (state, n) => { const t = (state.tiere ?? []).find((x) => x.halter === n.name); return t && { art: 'tier', name: t.name, tierart: t.art, hunger: t.hunger, beachtung: t.beachtung, wer: n.name, ref: { typ: 'tier', id: t.id } }; };
const fFamilie = (state, n) => {
  const p = (state.paare ?? []).find((x) => x.a === n.name || x.b === n.name), partner = p ? (p.a === n.name ? p.b : p.a) : null;
  const kind = (n.kinder ?? []).find((k) => state.npcs.some((x) => x.name === k));
  const name = partner ?? kind; if (!name) return null;
  return { art: 'familie', rolle: partner ? 'partner' : 'kind', name, ref: { typ: 'familie', npc: n.name, name } };
};
const fFrage = (state, n) => {
  const f = state.dorf?.frage; if (!f || !FRAGEN[f.key]) return null;
  const st = n.dorf?.id === f.id ? n.dorf.st : null;
  return { art: 'dorffrage', id: f.id, key: f.key, label: FRAGEN[f.key].label, frage: FRAGEN[f.key].frage, stance: st, ref: { typ: 'dorffrage', id: f.id } };
};
// Meinung über einen dritten Bewohner (aus der eigenen Beziehung) und das eigene Vorhaben in der Ich-Form
const fMeinung = (sp, name) => { const r = sp.rel?.[name]; return r && { art: 'meinung', about: name, aff: r.affection, trust: r.trust, wer: sp.name, ref: { typ: 'beziehung', npc: sp.name, other: name } }; };
const dritte = (state, sp, li) => state.npcs.filter((o) => o !== sp && o.name !== li.name && (sp.rel?.[o.name]?.familiarity ?? 0) >= 10);
const fVorhaben = (state, sp) => { const text = sp.plan ? planSatz(state, sp) : null; return text && { art: 'vorhaben', text, wer: sp.name, ref: { typ: 'vorhaben', npc: sp.name } }; };
const fOrt = (n, where) => ({ art: 'ort', where, action: n.action, ref: { typ: 'ort', npc: n.name } });
const fSelbst = (n) => { const s = [...(n.selbst?.saetze ?? [])].sort((a, b) => b.staerke - a.staerke)[0]; return s && { art: 'selbst', key: s.key, text: s.text, ref: { typ: 'selbst', npc: n.name, key: s.key } }; };
const fLektion = (n) => { const l = [...(n.lessons ?? [])].sort((a, b) => b.weight - a.weight)[0]; return l && l.weight > 0.1 && { art: 'lektion', kind: l.kind, text: l.text, ref: { typ: 'lektion', npc: n.name, id: l.id } }; };
const fWetter = (state) => (state.wetter?.art ? { art: 'wetter', wetter: state.wetter.art, ref: { typ: 'wetter' } } : null);
const fStimmung = (n) => ({ art: 'stimmung', wer: n.name, mood: n.mood ?? 0, ref: { typ: 'stimmung', npc: n.name } });
const fRausch = (n) => (gesamtPegel(n) > 0.3 || n.rausch?.kater?.da ? { art: 'rausch', pegel: gesamtPegel(n), kater: !!n.rausch?.kater?.da && gesamtPegel(n) <= 0.3, ref: { typ: 'rausch', npc: n.name } } : null);
// Tagesform mit Gründen (nur an deutlich guten oder schlechten Tagen)
const fForm = (n) => (n.form && Math.abs(n.form.wert ?? 0) >= 0.3 ? { art: 'form', wert: n.form.wert, gruende: n.form.gruende ?? [], wer: n.name, ref: { typ: 'form', npc: n.name } } : null);
// Ein frisches, erzählenswertes Erlebnis (höchstens vier Tage alt), möglichst nicht über das Gegenüber allein
function fNeuigkeit(state, n, li, ohne) {
  let best = null;
  for (const e of n.mem.episodes) {
    if (!ERZAEHLBAR.includes(e.kind) || state.t - e.t > 4 * DAY || ohne.has(`ep:${e.id}`)) continue;
    const w = e.importance * (e.strength / 100) + (e.who.includes(li.name) ? -1 : 0) + Math.abs(e.feeling) / 40;
    if (!best || w > best.w) best = { e, w };
  }
  return best ? fEpisode(state, n, best.e) : null;
}
// Was das Gegenüber früher zum Sprecher gesagt hat (strukturiert gemerkt), älter als dieses Gespräch
function fGehoert(state, n, li, ohne) {
  const liste = state.sprache?.gehoert?.[n.name] ?? [];
  const g = [...liste].reverse().find((x) => x.von === li.name && state.t - x.t > 60 && state.t - x.t < 5 * DAY && x.dass && !ohne.has(`gehoert:${x.nr}`));
  return g && { art: 'gehoert', von: g.von, nr: g.nr, dass: g.dass, thema: g.thema, t: g.t, ref: { typ: 'gehoert', npc: n.name, nr: g.nr } };
}

// Kandidaten für eine Plauderei (eigene Sachen erzählen): [{ thema, fakt, w }]
export function erzaehlStoff(state, sp, li, ctx = {}) {
  const ohne = ctx.ohne ?? new Set(), out = [], add = (thema, fakt, w) => { if (fakt) out.push({ thema, fakt, w }); };
  const g = dominant(sp, POS);
  if (g) add(`gefuehl:${g.f}`, fGefuehl(sp, g), 1.6);
  if (sp.hobby) add(`hobby:${sp.hobby}`, fHobby(sp, sp.hobby), 1);
  if (sp.beruf) add('beruf', fBeruf(sp), sp.action === 'work' ? 1.2 : 0.5);
  add('neuigkeit', fNeuigkeit(state, sp, li, ohne), 1.3);
  add('tier', fTier(state, sp), 0.9);
  add('familie', fFamilie(state, sp), 0.6);
  const fr = fFrage(state, sp); if (fr && fr.stance != null) add('dorffrage', fr, 0.7);
  if (ctx.where) add('ort', fOrt(sp, ctx.where), ctx.ortThema ? 2.2 : 0.5);
  add('wetter', fWetter(state), 1);
  add('ziel', fZiel(sp), 0.9);
  add('vorhaben', fVorhaben(state, sp), 1.3);
  for (const o of dritte(state, sp, li)) { const a = Math.abs(sp.rel[o.name].affection); if (a >= 8) add(`meinung:${o.name}`, fMeinung(sp, o.name), 0.4 + Math.min(1, a / 30)); } // über andere reden
  add('selbst', fSelbst(sp), 0.25);
  add('gehoert', fGehoert(state, sp, li, ohne), 1.1);
  const gs = fGesund(sp); if (gs && gs.zustand !== 'gesund') add('gesund', gs, 0.8);
  for (const k of gehirnStoff(state, sp, li)) out.push(k); // was das lernende Gehirn beschäftigt (gehirn/sprache.js)
  const fo = fForm(sp); if (fo?.wert >= 0.35) add('form', fo, 0.8);
  return out;
}
// Kandidaten zum Klagen
export function klageStoff(state, sp, li) {
  const out = [], add = (thema, fakt, w) => { if (fakt) out.push({ thema, fakt, w }); };
  const g = dominant(sp, NEG); if (g) add(`gefuehl:${g.f}`, fGefuehl(sp, g), 1.6);
  const gs = fGesund(sp); if (gs && gs.zustand !== 'gesund') add('gesund', gs, 1.5);
  const b = fBeruf(sp); if (b && b.zufrieden < 40) add('beruf', b, 1);
  if ((sp.money ?? 50) < 15) add('geld', { art: 'geld', wenig: true, ref: { typ: 'beduerfnis', npc: sp.name, need: 'hunger' } }, 0.8);
  const l = fLektion(sp); if (l && /^Ich sollte/.test(l.text)) add('lektion', l, 0.7);
  const w = fWetter(state); if (w && /regen|sturm|gewitter|kalt|nebel|schnee/i.test(w.wetter)) add('wetter', w, 1);
  const r = fRausch(sp); if (r) add('rausch', r, 0.6);
  const fo = fForm(sp); if (fo?.wert <= -0.3) add('form', fo, 1.2);
  add('stimmung', fStimmung(sp), 0.3);
  return out;
}
// Kandidaten für eine Frage an das Gegenüber
export function frageStoff(state, sp, li, ctx = {}) {
  const out = [], add = (thema, fakt, w) => { if (fakt) out.push({ thema, fakt, w }); };
  if (li.name === 'Du') { add('befinden', fStimmung(sp), 1); return out; }
  const r = sp.rel?.[li.name]?.familiarity ?? 0;
  if (li.hobby) add(`hobby:${li.hobby}`, fHobby(li, li.hobby), 1);
  if (li.beruf) add('beruf', fBeruf(li), r >= 25 ? 0.25 : 0.7); // wer sich kennt, fragt nicht jeden Tag nach der Arbeit
  const gs = fGesund(li); if (gs && gs.zustand !== 'gesund') add('gesund', gs, 2);
  add('tier', fTier(state, li), 0.8);
  if (r >= 30) add('ziel', fZiel(li), 0.9);
  const fr = fFrage(state, sp); if (fr) add('dorffrage', fr, 0.6);
  add('befinden', fStimmung(li), 0.8);
  if (ctx.where) add('ort', fOrt(li, ctx.where), r >= 20 ? 0.05 : 0.4);
  for (const o of dritte(state, sp, li)) add(`meinung:${o.name}`, { ...fMeinung(sp, o.name), frage: true }, 0.35); // „Wie findest du eigentlich Otto?“
  add('familie', fFamilie(state, li), 0.4);
  return out;
}
// Lob: Können, gute Taten des Gegenübers, die der Sprecher selbst erlebt hat
export function lobStoff(state, sp, li) {
  const out = [], add = (thema, fakt, w) => { if (fakt) out.push({ thema, fakt, w }); };
  if (li.name !== 'Du') {
    for (const [id, h] of Object.entries(li.hobbies ?? {})) if (h.skill >= 25) add(`hobby:${id}`, fHobby(li, id), 0.6 + h.skill / 100);
    if (li.beruf?.stufe > 0) add('beruf', fBeruf(li), 0.6);
  }
  const ep = sp.mem.episodes.filter((e) => e.who.includes(li.name) && e.text.startsWith(li.name) && e.feeling > 5 && ['hilfe', 'pflege', 'geschenk', 'fest', 'treffen', 'zusage', 'entschuldigung', 'tausch', 'rat', 'lob', 'hobby', 'kultur'].includes(e.kind)).sort((a, b) => b.t - a.t)[0];
  if (ep) add('tat', fEpisode(state, sp, ep), 1.4);
  add('beziehung', { art: 'beziehung', other: li.name, ref: { typ: 'beziehung', npc: sp.name, other: li.name } }, 0.5);
  return out;
}
// Spott: Schwächen, die man sehen kann
export function spottStoff(state, sp, li) {
  const out = [], add = (thema, fakt, w) => { if (fakt) out.push({ thema, fakt, w }); };
  if (li.name !== 'Du') {
    for (const [id, h] of Object.entries(li.hobbies ?? {})) if (h.skill < 25 && h.tries >= 3) add(`hobby:${id}`, fHobby(li, id), 1);
    const z = li.goalsDone?.at(-1); if (z && z.outcome !== 'erreicht' && state.t - z.t < 6 * DAY) add('ziel', { art: 'zielDone', text: z.text, outcome: z.outcome, wer: li.name, ref: { typ: 'zielDone', npc: li.name, t: z.t } }, 1.3);
    const b = fBeruf(li); if (b && !b.eigenes && li.beruf.stufe === 0) add('beruf', b, 0.5);
    const gs = fGesund(li); if (gs && gs.zustand === 'erschoepft') add('gesund', gs, 0.7);
  }
  add('person', { art: 'person', name: li.name, ref: { typ: 'person', name: li.name } }, 0.4);
  return out;
}
// Wofür man sich entschuldigt
export function reueStoff(state, sp, li) {
  const out = [], add = (thema, fakt, w) => { if (fakt) out.push({ thema, fakt, w }); };
  if (sp.geh?.mockAt?.[li.name] != null) add('spott', { art: 'spott', other: li.name, t: sp.geh.mockAt[li.name], ref: { typ: 'spott', npc: sp.name, other: li.name } }, 1.5);
  if (sp.recht?.owes?.some((o) => o.to === li.name)) add('schuldig', { art: 'schuldig', other: li.name, ref: { typ: 'schuldig', npc: sp.name, other: li.name } }, 1.4);
  const ep = sp.mem.episodes.filter((e) => e.who.includes(li.name) && e.feeling < 0 && !['tagesnotiz', 'gespraech'].includes(e.kind)).sort((a, b) => b.t - a.t)[0];
  if (ep) add('streit', fEpisode(state, sp, ep), 1);
  add('beziehung', { art: 'beziehung', other: li.name, ref: { typ: 'beziehung', npc: sp.name, other: li.name } }, 0.3);
  return out;
}

// Wählt einen Kandidaten; Themen, die das Paar kürzlich hatte, werden gemieden, das laufende Thema bevorzugt
export function waehle(samen, liste, { vorher = null, kuerzlich = [], imGespraech = [], gew = null } = {}) {
  if (!liste.length) return null;
  const w = liste.map((k) => {
    let x = k.w * (gew ? gew(k) : 1); // gelernte Vorlieben und der Arbeitsraum des Gehirns
    if (vorher && k.thema === vorher) x *= 2.5;
    else if (imGespraech.includes(k.thema)) x *= 0.08;
    if (kuerzlich.includes(k.thema) && k.thema !== vorher) x *= 0.2;
    return [k, x];
  });
  return gewichtet(samen, w, 'inhalt');
}

// Fakten zu einem Thema, das die bestehende Wahl vorgibt (topic aus talk.js und den talk-*.js)
export function topicFakten(state, sp, li, topic) {
  const k = topic?.kind, out = [];
  if (k === 'person') {
    const w = sp.mem.knowledge.find((x) => x.about === topic.about && x.fact === topic.fact);
    if (w) out.push({ art: 'wissen', about: w.about, fact: w.fact, source: w.source, ref: { typ: 'wissen', npc: sp.name, id: w.id } });
    const e = sp.mem.episodes.filter((x) => x.who.includes(topic.about) && x.kind !== 'tagesnotiz').sort((a, b) => Math.abs(b.feeling) * b.importance - Math.abs(a.feeling) * a.importance)[0];
    if (e) out.push(fEpisode(state, sp, e));
    out.push({ art: 'person', name: topic.about, feeling: topic.feeling ?? 0, dim: topic.dim, sign: topic.sign, ref: { typ: 'person', name: topic.about } });
  } else if (k === 'erinnerung') {
    const e = sp.mem.episodes.find((x) => x.t === topic.t && (x.text === topic.text || x.wahr === topic.text)) ?? null;
    if (e) out.push(fEpisode(state, sp, e));
    if (topic.about) out.push({ art: 'person', name: topic.about, tot: true, ref: { typ: 'person', name: topic.about } });
  } else if (k === 'fassung') {
    const e = sp.mem.episodes.find((x) => x.id === topic.ep);
    if (e) out.push({ ...fEpisode(state, sp, e), text: glatt(topic.text) });
  } else if (k === 'gefuehl') out.push(fGefuehl(sp, { f: topic.feeling, wert: sp.feelings?.[topic.feeling] ?? 30, about: topic.about, why: sp.feelCause?.[topic.feeling]?.why ?? null }));
  else if (k === 'beduerfnis') out.push({ art: 'beduerfnis', need: topic.need, wert: sp.needs[topic.need], ref: { typ: 'beduerfnis', npc: sp.name, need: topic.need } });
  else if (k === 'schuld') { const d = (state.debts ?? []).find((x) => x.from === sp.name && x.to === li.name); out.push({ art: 'schuld', amount: topic.amount, an: li.name, ref: d ? { typ: 'schuld', id: d.id } : { typ: 'beziehung', npc: sp.name, other: li.name } }); }
  else if (k === 'hobby') out.push(fHobby(sp, topic.id) ?? { art: 'hobby', wer: sp.name, id: topic.id, label: activity(topic.id)?.label ?? topic.id, skill: 0, stufe: 0, ref: { typ: 'person', name: sp.name } });
  else if (k === 'haltung') out.push({ art: 'haltung', id: topic.id, side: topic.side, text: statementOf(topic.id, topic.side), ref: { typ: 'haltung', npc: sp.name, id: topic.id } });
  else if (k === 'traum' && sp.traum) out.push({ art: 'traum', text: traumMitGehirn(sp, topic.text), about: topic.about, ref: { typ: 'traum', npc: sp.name, t: sp.traum.t } });
  else if (k === 'abend') {
    // Abendgedanke zerlegt: bestätigt (so), widersprochen oder ruhig, dazu der Satz des Selbstbilds
    const m = /„([^“]+)“/.exec(topic.text ?? ''), so = /^Heute war ich so/.test(topic.text ?? '') ? true : /^Heute war ich anders/.test(topic.text ?? '') ? false : null;
    out.push({ art: 'abend', text: topic.text, so, satz: m?.[1] ?? null, t: sp.abend?.t ?? null, ref: { typ: 'abend', npc: sp.name } });
  }
  else if (k === 'dilemma') out.push({ art: 'zwiespalt', g: topic.g, v: topic.v, ergebnis: topic.ergebnis, ref: { typ: 'zwiespalt', npc: sp.name } });
  else if (k === 'kultur') out.push({ art: 'kultur', id: topic.id, kultur: topic.art, text: topic.text, autor: (state.kultur?.items ?? []).find((x) => x.id === topic.id)?.author ?? null, ref: { typ: 'kultur', id: topic.id } });
  else if (k === 'dorffrage') out.push({ ...(fFrage(state, sp) ?? { art: 'dorffrage', id: topic.id, key: topic.key, ref: { typ: 'dorffrage', id: topic.id } }), side: topic.side });
  else if (k === 'regel') out.push({ art: 'regel', id: topic.id, kindOf: topic.kindOf, aufhebung: topic.aufhebung, ref: { typ: 'regel', id: topic.id } });
  else if (k === 'geheimnis') {
    // der Inhalt des Geheimnisses: eigenes (anvertrauen) oder gehörtes (verraten)
    const g = topic.op === 'verrat' ? (sp.knownSecrets ?? []).find((x) => x.id === topic.id && x.owner === topic.owner) : (sp.secrets ?? []).find((x) => x.id === topic.id);
    out.push({ art: 'geheimnis', op: topic.op, owner: topic.owner, about: topic.about ?? null, fact: g?.fact ?? null, kind: g?.kind ?? null, ref: { typ: 'geheimnis', owner: topic.owner, id: topic.id, npc: sp.name } });
  }
  else if (k === 'nachfrage') out.push({ art: 'nachfrage', sub: topic.sub, about: topic.about, ref: topic.sub === 'meinung' ? { typ: 'person', name: topic.about } : { typ: 'beziehung', npc: sp.name, other: li.name } });
  else if (k === 'wahl') out.push({ art: 'wahl', promise: topic.promise ?? null, ref: { typ: 'wahl' } });
  else if (k === 'glaube') out.push({ art: 'glaube', id: topic.id, against: !!topic.against, ref: { typ: 'glaube', id: topic.id } });
  else if (k === 'ort') out.push(fOrt(sp, topic.where));
  else out.push(...(m2Fakten(state, sp, li, topic) ?? m3Fakten(state, sp, li, topic) ?? []));
  return out.filter(Boolean);
}
export { fHobby, fBeruf, fGesund, fGefuehl, fStimmung, fZiel, fFamilie, fFrage, fTier, fOrt, fLektion, fEpisode };

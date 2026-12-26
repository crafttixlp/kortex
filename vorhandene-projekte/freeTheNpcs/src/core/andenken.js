// Dinge mit Bedeutung (13b): ein Andenken merkt sich, von wem es stammt und zu welchem Anlass (Geschenk, Erbstück, Andenken an eine Reise).
// Es entsteht nur aus echten Ereignissen (ein Geschenk, das ankam; eine Reise mit Mitbringsel; ein Tod mit Erben), wird vom Besitzer aufgehoben
// (state.fein.andenken, höchstens 24, höchstens 2 je Besitzer), ruft die Erinnerung wach und hält sie frisch (die Erinnerung an den Anlass wird gestärkt),
// und der Besitzer redet darüber (fein-talk.js). Ein Erbstück geht beim Tod bewusst an die nächste Person (Partner, Kinder, engster Freund).
// Verkauf in Geldnot und Wegwerfen nach einem Streit sind Handlungen des Besitzers; wer das Geschenk gemacht hat und es erfährt, ist gekränkt
// (ein weggeworfenes Geschenk ist eine Kränkung). Geld wird nur zwischen Bewohnern verschoben (die Summe im Dorf bleibt gleich).
// Zufall nur über festen Hash. Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { feinZustand, feinStat, zufall01, sortiert, npcByName, DAY, clamp, tagVon } from './fein-basis.js';

export const MAX_ANDENKEN = 24, MAX_JE_BESITZER = 2, GESCHENK_P = 0.3, REISE_P = 0.6, ERINNERN_P = 0.03, ERINNERN_PAUSE = 15 * DAY, VERKAUF_P = 0.1, WEG_P = 0.15, KRAENK_HOERT = 0.6;
// Namen der Gegenstände: Geschenke bringen Kleinigkeiten zum Aufheben, Reisen ein Mitbringsel, Erbstücke etwas von Wert
export const KLEIN = ['Kärtchen', 'Band', 'Papierstern', 'Anhänger'];
export const HALTBAR = { Zeichnung: 'Zeichnung', Blumen: 'Blumen, getrocknet' };
export const MITBRINGSEL = ['Steinchen', 'Tonbecher', 'Holzlöffel', 'Postkarte'];
export const ERBSTUECKE = ['Taschenuhr', 'Wolldecke', 'Teekanne', 'Holzkästchen', 'Schal'];
export const ANLASS = { geschenk: 'als Geschenk', erbstueck: 'als Erbstück', andenken: 'als Andenken an eine Reise' };
export const FEIND_AB = -25;
// Artikel je Gegenstand: Nominativ, Akkusativ, Dativ
export const DEF = {
  Kärtchen: ['das Kärtchen', 'das Kärtchen', 'dem Kärtchen'], Band: ['das Band', 'das Band', 'dem Band'], Papierstern: ['der Papierstern', 'den Papierstern', 'dem Papierstern'], Anhänger: ['der Anhänger', 'den Anhänger', 'dem Anhänger'],
  Zeichnung: ['die Zeichnung', 'die Zeichnung', 'der Zeichnung'], 'Blumen, getrocknet': ['die getrockneten Blumen', 'die getrockneten Blumen', 'den getrockneten Blumen'],
  Steinchen: ['das Steinchen', 'das Steinchen', 'dem Steinchen'], Tonbecher: ['der Tonbecher', 'den Tonbecher', 'dem Tonbecher'], Holzlöffel: ['der Holzlöffel', 'den Holzlöffel', 'dem Holzlöffel'], Postkarte: ['die Postkarte', 'die Postkarte', 'der Postkarte'],
  Taschenuhr: ['die Taschenuhr', 'die Taschenuhr', 'der Taschenuhr'], Wolldecke: ['die Wolldecke', 'die Wolldecke', 'der Wolldecke'], Teekanne: ['die Teekanne', 'die Teekanne', 'der Teekanne'], Holzkästchen: ['das Holzkästchen', 'das Holzkästchen', 'dem Holzkästchen'], Schal: ['der Schal', 'den Schal', 'dem Schal'],
};
export const N = (w) => DEF[w]?.[0] ?? w, A = (w) => DEF[w]?.[1] ?? w, Dt = (w) => DEF[w]?.[2] ?? w;

export const andenkenVon = (state, name) => (state.fein?.andenken ?? []).filter((a) => a.besitzer === name);
export const andenkenById = (state, id) => state.fein?.andenken.find((a) => a.id === id) ?? null;
const tot = (state, name) => !state.npcs.some((n) => n.name === name);

// Neues Andenken eintragen (mit Deckel); gibt es zurück oder null
function lege(state, { was, von, anlass, besitzer, ev, bindung, grund, about = von }) {
  const F = state.fein;
  if (andenkenVon(state, besitzer.name).length >= MAX_JE_BESITZER) return null;
  const a = { id: ++F.aseq, was, von, anlass, besitzer: besitzer.name, t: Math.round(state.t), ev: null, ur: ev, bindung: Math.round(bindung), n: 0, last: null, erinnert: null };
  a.ev = emit(state, { type: 'andenken-neu', actor: besitzer.name, about, cause: ev ?? null, reason: grund, text: `${besitzer.name} hebt ${A(a.was)} von ${von} auf (${ANLASS[anlass]})` });
  F.andenken.push(a);
  while (F.andenken.length > MAX_ANDENKEN) F.andenken.splice(Math.max(0, F.andenken.findIndex((x) => !x.n)), 1); // zuerst Unbesprochene, sonst die ältesten
  addEpisode(besitzer.mem, { t: state.t, who: von && !tot(state, von) ? [von] : [], kind: 'andenken', feeling: 20, importance: 5, event: a.ev, text: `Ich habe ${A(a.was)} von ${von} ${ANLASS[anlass]} und bewahre das auf.` });
  feinStat(state, anlass === 'erbstueck' ? 'erbstueck' : anlass === 'geschenk' ? 'andenkenGeschenk' : 'andenkenReise');
  return a;
}

// Einmal pro Nacht, nach den anderen Nachtteilen
export function andenkenDaily(state) {
  const F = feinZustand(state); if (!F) return;
  neueAnlaesse(state, F);
  neueTode(state, F);
  for (const a of [...F.andenken]) pflege(state, F, a);
}

// Neue Geschenke und Reisen seit gestern: wer etwas Schönes bekommen hat und den Geber mag, hebt etwas davon auf
function neueAnlaesse(state, F) {
  const ab = F.ac ?? 0; let bis = ab;
  for (const e of state.events) {
    if (e.id <= ab) continue;
    bis = Math.max(bis, e.id);
    if (e.type === 'geschenk' && e.about && e.actor !== e.about) geschenk(state, e);
    else if (e.type === 'reise-zurueck') reise(state, e);
  }
  F.ac = bis;
}
function geschenk(state, e) {
  const R = npcByName(state, e.about), G = npcByName(state, e.actor); if (!R || !G) return;
  const aff = peekRelation(R.rel, G.name).affection;
  if (aff < 25 || zufall01('andenken-g', e.id, R.name) >= GESCHENK_P) return;
  const item = (R.items ?? []).find((i) => i.from === G.name && HALTBAR[i.name]);
  const was = item ? HALTBAR[item.name] : KLEIN[Math.floor(zufall01('andenken-n', e.id) * KLEIN.length)];
  lege(state, { was, von: G.name, anlass: 'geschenk', besitzer: R, ev: e.id, bindung: 30 + aff / 2, grund: `mag ${G.name} (Zuneigung ${Math.round(aff)}) und hebt das Geschenk als Andenken auf` });
}
function reise(state, e) {
  const n = npcByName(state, e.actor); if (!n) return;
  const it = [...(n.items ?? [])].reverse().find((i) => i.from && i.from !== n.name && !i.made && state.t - i.t < 3 * DAY);
  if (!it || zufall01('andenken-r', e.id) >= REISE_P) return;
  lege(state, { was: MITBRINGSEL[Math.floor(zufall01('andenken-m', e.id) * MITBRINGSEL.length)], von: it.from, anlass: 'andenken', besitzer: n, ev: e.id, bindung: 45, grund: `war im Nachbardorf bei ${it.from} und hebt ein Mitbringsel als Andenken auf` });
}

// Tod: das Erbstück geht bewusst weiter (Partner, Kinder, engster Freund unter den Lebenden)
function neueTode(state, F) {
  const tote = state.verstorbene ?? [];
  while (F.ae < tote.length) {
    const rec = tote[F.ae++], erbe = erbeFuer(state, rec); if (!erbe) continue;
    let a = F.andenken.find((x) => x.besitzer === rec.name);
    const aff = Math.round(peekRelation(erbe.rel, rec.name).affection || rec.rels?.[erbe.name]?.affection || 0);
    if (a) {
      if (andenkenVon(state, erbe.name).length >= MAX_JE_BESITZER) { F.andenken.splice(F.andenken.indexOf(a), 1); continue; }
      const was = a.was, von = a.von; a.vorher = a.vorher ?? von; a.von = rec.name; a.anlass = 'erbstueck'; a.besitzer = erbe.name; a.bindung = Math.max(a.bindung, 70); a.t = Math.round(state.t); a.last = null;
      a.ev = emit(state, { type: 'erbstueck', actor: rec.name, about: erbe.name, cause: rec.eventId ?? null, reason: `hing an ${Dt(was)} von ${von} und wollte, dass ${erbe.name} es bekommt (Nähe ${near(rec, erbe)})`, text: `${rec.name} vermacht ${erbe.name} ${A(was)} als Erbstück` });
      nimmAn(state, erbe, rec, a);
    } else {
      const was = ERBSTUECKE[Math.floor(zufall01('erbstueck', rec.name) * ERBSTUECKE.length)];
      const neu = lege(state, { was, von: rec.name, anlass: 'erbstueck', besitzer: erbe, ev: rec.eventId ?? null, bindung: 70, about: rec.name, grund: `hat ${A(was)} dem Erben ${erbe.name} bewusst zugedacht (Nähe ${near(rec, erbe)}, Zuneigung ${aff})` });
      if (neu) { neu.ev = emit(state, { type: 'erbstueck', actor: rec.name, about: erbe.name, cause: rec.eventId ?? null, reason: `wollte, dass ${erbe.name} ${A(was)} behält, und hat das zu Lebzeiten bestimmt (Nähe ${near(rec, erbe)})`, text: `${rec.name} vermacht ${erbe.name} ${A(was)} als Erbstück` }); nimmAn(state, erbe, rec, neu); }
    }
  }
}
const near = (rec, erbe) => Math.round(rec.rels?.[erbe.name]?.affection ?? 0);
function erbeFuer(state, rec) {
  const lebt = (name) => npcByName(state, name);
  if (rec.partner && lebt(rec.partner)) return lebt(rec.partner);
  const kind = (rec.kinder ?? []).map(lebt).find(Boolean); if (kind) return kind;
  const nah = Object.entries(rec.rels ?? {}).filter(([nm]) => lebt(nm)).sort((x, y) => (y[1].affection + (y[1].love ?? 0)) - (x[1].affection + (x[1].love ?? 0)) || (x[0] < y[0] ? -1 : 1))[0];
  return nah ? lebt(nah[0]) : null;
}
function nimmAn(state, erbe, rec, a) {
  stir(erbe, 'dankbarkeit', 10, { about: rec.name, why: `hat ${A(a.was)} von ${rec.name} geerbt`, t: state.t }); stir(erbe, 'trauer', 6, { about: rec.name, why: `${N(a.was)} erinnert an ${rec.name}`, t: state.t }); feel(erbe, 2, `hat ${A(a.was)} von ${rec.name} geerbt`, state.t);
  addEpisode(erbe.mem, { t: state.t, who: [], kind: 'andenken', feeling: 25, importance: 7, event: a.ev, text: `Ich habe ${A(a.was)} von ${rec.name} geerbt und halte das in Ehren.` });
  feinStat(state, 'erbstueckWeiter');
}

// Pflege eines Andenkens: Bindung, Erinnern, Verkauf in Not, Wegwerfen nach Streit
function pflege(state, F, a) {
  const o = npcByName(state, a.besitzer); if (!o) { F.andenken.splice(F.andenken.indexOf(a), 1); return; }
  const lebtVon = !tot(state, a.von) && npcByName(state, a.von), aff = lebtVon ? peekRelation(o.rel, a.von).affection : null, tag = tagVon(state);
  a.bindung = clamp(a.bindung + (lebtVon ? (aff >= 40 ? 0.3 : aff < 0 ? -0.8 : -0.1) : 0.1), 0, 95);
  if (lebtVon && aff <= FEIND_AB && a.bindung < 45 && zufall01('andenken-weg', a.id, tag) < WEG_P) return wegwerfen(state, F, a, o, lebtVon, aff);
  if (o.money < 8 && a.bindung < 55 && a.anlass !== 'erbstueck' && zufall01('andenken-verkauf', a.id, tag) < VERKAUF_P && verkaufen(state, F, a, o)) return;
  if ((a.erinnert == null || state.t - a.erinnert >= ERINNERN_PAUSE) && zufall01('andenken-denk', a.id, tag) < ERINNERN_P) erinnern(state, a, o);
}
function erinnern(state, a, o) {
  a.erinnert = Math.round(state.t);
  const tot_ = tot(state, a.von), id = emit(state, { type: 'andenken-erinnert', actor: o.name, about: tot_ ? null : a.von, cause: a.ev, reason: `sieht ${A(a.was)} von ${a.von} ${ANLASS[a.anlass]} und denkt ${tot_ ? 'an die gemeinsame Zeit' : 'gern an den Anlass zurück'}`, text: `${o.name} sieht ${A(a.was)} von ${a.von} und denkt an ${a.von}` });
  if (tot_) stir(o, 'trauer', 5, { about: a.von, why: `${N(a.was)} erinnert an ${a.von}`, t: state.t }); else stir(o, 'freude', 5, { about: a.von, why: `${N(a.was)} erinnert an ${a.von}`, t: state.t });
  feel(o, 1, `denkt an ${a.von}`, state.t);
  const ep = o.mem.episodes.find((e) => e.event === a.ur || e.event === a.ev); if (ep) ep.strength = Math.max(ep.strength ?? 0, 70); // hält die Erinnerung frisch
  void id; feinStat(state, 'andenkenErinnert');
}
function verkaufen(state, F, a, o) {
  const k = sortiert(state).filter((x) => x !== o && x.name !== a.von && andenkenVon(state, x.name).length < MAX_JE_BESITZER && x.money >= 25 && peekRelation(o.rel, x.name).affection >= -10).sort((x, y) => y.money - x.money || x.id - y.id)[0];
  if (!k) return false;
  const preis = Math.min(5 + Math.round(a.bindung / 20), Math.floor(k.money - 15)); if (preis < 3) return false;
  o.money += preis; k.money -= preis; a.besitzer = k.name; a.verk = (a.verk ?? 0) + 1; a.bindung = 25;
  const id = emit(state, { type: 'andenken-verkauft', actor: o.name, about: k.name, cause: a.ev, reason: `hat nur ${Math.round(o.money - preis)} € und verkauft ${A(a.was)} von ${a.von} für ${preis} € an ${k.name}`, text: `${o.name} verkauft ${A(a.was)} von ${a.von} an ${k.name} für ${preis} €` });
  stir(o, 'trauer', 4 + a.bindung / 10, { about: a.von, why: `musste ${A(a.was)} von ${a.von} verkaufen`, t: state.t });
  addEpisode(o.mem, { t: state.t, who: [k.name], kind: 'andenken', feeling: -20, importance: 5, event: id, text: `Ich musste ${A(a.was)} von ${a.von} verkaufen, weil das Geld fehlte.` });
  kraenkung(state, a, o, id, 'verkauft');
  feinStat(state, 'andenkenVerkauft');
  return true;
}
function wegwerfen(state, F, a, o, geber, aff) {
  F.andenken.splice(F.andenken.indexOf(a), 1);
  const id = emit(state, { type: 'andenken-weggeworfen', actor: o.name, about: geber.name, cause: a.ev, reason: `ist mit ${geber.name} zerstritten (Zuneigung ${Math.round(aff)}) und will ${A(a.was)} nicht mehr aufheben`, text: `${o.name} wirft ${A(a.was)} von ${geber.name} weg` });
  addEpisode(o.mem, { t: state.t, who: [geber.name], kind: 'andenken', feeling: -10, importance: 4, event: id, text: `Ich habe ${A(a.was)} von ${geber.name} weggeworfen.` });
  kraenkung(state, a, o, id, 'weggeworfen');
  feinStat(state, 'andenkenWeg');
}
// Der Geber erfährt es (wenn er den Besitzer gut genug kennt): gekränkt, je nach Art mehr oder weniger
function kraenkung(state, a, o, cause, art) {
  const g = npcByName(state, a.von);
  if (!g || g === o || a.anlass === 'erbstueck' || peekRelation(g.rel, o.name).familiarity < 20 || zufall01('andenken-hoert', a.id, art) >= KRAENK_HOERT) return;
  const w = art === 'weggeworfen' ? 1 : 0.5;
  const id = emit(state, { type: 'andenken-gekraenkt', actor: g.name, about: o.name, cause, reason: `hat erfahren, dass ${o.name} ${A(a.was)} ${art === 'weggeworfen' ? 'weggeworfen' : 'verkauft'} hat, das als Geschenk gedacht war`, text: `${g.name} ist gekränkt: ${o.name} hat ${A(a.was)} ${art === 'weggeworfen' ? 'weggeworfen' : 'verkauft'}` });
  adjust(g.rel, o.name, { affection: -6 * w, trust: -3 * w }, state.t);
  stir(g, 'trauer', 14 * w, { about: o.name, why: `${o.name} hat ${A(a.was)} ${art === 'weggeworfen' ? 'weggeworfen' : 'verkauft'}`, t: state.t }); stir(g, 'aerger', 10 * w, { about: o.name, why: `${o.name} hat das Geschenk nicht geschätzt`, t: state.t });
  addEpisode(g.mem, { t: state.t, who: [o.name], kind: 'kraenkung', feeling: -35 * w, importance: 6, event: id, text: `${o.name} hat ${A(a.was)} von mir ${art === 'weggeworfen' ? 'weggeworfen' : 'verkauft'}.` });
  feinStat(state, 'andenkenGekraenkt');
}

export const describeAndenken = (state, n) => andenkenVon(state, n.name).map((a) => `Andenken: ${a.was} von ${a.von} (${ANLASS[a.anlass]}, Bindung ${a.bindung}${a.n ? `, ${a.n}x erwähnt` : ''})`);

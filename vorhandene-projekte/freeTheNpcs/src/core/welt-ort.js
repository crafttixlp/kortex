// Selbst lebende Welt: Namen. Ein Bauwerk, das Bewohner gemeinsam gebaut haben, bekommt einen Namen, der festhält, wer es gebaut hat („Ottos Steg“): einer der Erbauer
// schlägt ihn vor, die Mitbauer übernehmen ihn, im Dorf verbreitet er sich im Gespräch. Welcher Name gebräuchlich ist, entscheidet, wie viele ihn benutzen.
// Einmal pro Nacht, Zufall nur über festen Hash. Das Ding selbst behält seinen Namen (state.dinge bleibt unverändert); der Dorfname steht in state.welt.namen.
import { emit } from './events.js';
import { gen } from './influence.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { findeDing } from './dinge-basis.js';
import { wStat, h, npcByName, decke, lebendig, STELL } from './welt-grund.js';

const O = STELL.ort;
const KURZ = { bank: 'Bank', brunnendach: 'Brunnendach', ofen: 'Ofen', steg: 'Steg', spielgeraet: 'Spielgerät', schuppen: 'Schuppen' };

export function ortNacht(state) {
  const W = state.welt; if (W.namen.length >= O.max) return;
  for (const d of state.dinge ?? []) {
    if (!d.bau || d.zustand || !d.erbauer?.length || !KURZ[d.art] || W.namen.some((x) => x.ding === d.id) || (W.nameGeprueft ??= []).includes(d.id)) continue;
    W.nameGeprueft.push(d.id); decke(W.nameGeprueft, 12);
    const u = npcByName(state, d.erbauer[0]);
    if (!u || !lebendig(u) || h(state, 'ort-pro', d.id) >= O.pro) continue; // niemand will dem Bauwerk einen Namen geben: es bleibt, was es ist
    const name = `${gen(u.name)} ${KURZ[d.art]}`, bauEv = [...state.events].reverse().find((e) => e.type === 'bau-fertig' && e.text.startsWith(d.name))?.id ?? null;
    const id = emit(state, { type: 'ort-benannt', actor: u.name, cause: bauEv, reason: `hat ${d.name} mitgebaut und wollte, dass der Name festhält, wer es gebaut hat`, text: `${u.name} nennt ${d.name} jetzt „${name}“` });
    const eintrag = { ding: d.id, alt: d.name, name, von: u.name, tag: Math.floor(state.t / 1440), ev: id, kennt: [u.name] };
    for (const nm of d.erbauer.slice(1)) { const m = npcByName(state, nm); if (m && lebendig(m) && h(state, 'ort-mit', d.id, nm) < O.mitbauer) eintrag.kennt.push(nm); }
    stir(u, 'stolz', 12, { why: `${name} trägt jetzt den eigenen Namen`, t: state.t });
    addEpisode(u.mem, { t: state.t, who: d.erbauer.filter((x) => x !== u.name), kind: 'name', feeling: 15, importance: 5, event: id, text: `${d.name} heißt bei uns jetzt „${name}“.` });
    W.namen.push(eintrag); wStat(state, 'ortBenannt'); wStat(state, 'ortGekannt', eintrag.kennt.length); break; // höchstens ein Name je Nacht
  }
}
// n lernt den Namen (im Gespräch): wer ihn öfter hört, benutzt ihn
export function nameLernen(state, eintrag, n, ursache = null) {
  if (eintrag.kennt.includes(n.name)) return false;
  eintrag.kennt.push(n.name); decke(eintrag.kennt, 40); wStat(state, 'ortUebernommen'); void ursache; return true;
}
export const ortEintrag = (state, id) => (state.welt?.namen ?? []).find((x) => x.ding === id) ?? null;
// Gebräuchlich ist der neue Name, sobald mehr als ein Drittel der Lebenden ihn benutzt (sonst gilt der alte)
export function ortName(state, id) {
  const e = ortEintrag(state, id), d = findeDing(state, id); if (!e || !d) return d?.name ?? null;
  return e.kennt.length * 3 > state.npcs.filter(lebendig).length ? e.name : e.alt;
}
export const ortNamen = (state) => (state.welt?.namen ?? []).map((e) => ({ ding: e.ding, name: ortName(state, e.ding), vorschlag: e.name, urspruenglich: e.alt, urheber: e.von, ev: e.ev, kennen: e.kennt.length }));
export const describeOrtNamen = (state, n) => (state.welt?.namen ?? []).filter((e) => e.von === n.name).slice(-2).map((e) => `Hat ${e.alt} den Namen „${e.name}“ gegeben (${e.kennt.length} benutzen ihn)`);

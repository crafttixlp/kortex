// Wissen und Werke (Etappe 12b), Bilanz über den breiten Satz (24 Startzahlen, 120 Tage): es wird gereist, geschrieben, geschaffen, bewundert;
// jedes neue Ereignis hat Akteur, Grund und (wo es eine gibt) Ursache; niemand bleibt im Nachbardorf hängen; die Wirkung ist klein genug, die Tage nicht zu verdrängen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { BREIT, jeLauf, run, DAY } from './helpers.js';

const MEINE = /^(reise|nachbar-haltung|buch-|kunstwerk|werk-lob|werk-spott|schule-|unterricht|vorbild-bewundert|vorbild-naehe|vorbild-enttaeuscht)/;
// je Dorf nach 120 Tagen: Zähler aus state.wissen.st, Listen, Ereignisse mit Ursache
const proben = new Map();
const lauf = () => {
  if (!proben.has(120)) proben.set(120, jeLauf(BREIT, 120, (s, seed) => {
    const W = s.wissen, st = W.st, ev = s.events.filter((e) => MEINE.test(e.type)), typ = (t) => ev.filter((e) => e.type === t).length;
    return { seed, st, reisen: st.reisen ?? 0, rueck: st.rueckkehr ?? 0, buecher: st.buecher ?? 0, gelesen: st.gelesen ?? 0, werke: st.werke ?? 0, lob: st.lob ?? 0, spott: st.spott ?? 0, bewundert: st.bewundert ?? 0, enttaeuscht: st.enttaeuscht ?? 0,
      schulen: st.schulen ?? 0, unterricht: st.unterricht ?? 0, haltung: (st.rivalitaet ?? 0) + (st.verbundenheit ?? 0), art: W.haltung.art, fort: s.npcs.filter((n) => n.reise).length, ereignisse: ev.length, alle: s.events.length, npcs: s.npcs.length,
      ohneGrund: ev.filter((e) => !e.actor || !e.reason).length, abgeleitet: ev.filter((e) => /^(reise-zurueck|buch-gelesen|werk-|unterricht|schule-ende|vorbild-enttaeuscht|nachbar-haltung)/.test(e.type)), nachbarn: W.ort.bew.length };
  }));
  return proben.get(120);
};
// Ereignisse hängen nur kurz im auf 2000 gedeckelten Protokoll: Ursachen werden daher nach 40 Tagen geprüft
const frueh = () => jeLauf(BREIT, 40, (s) => ({ abgeleitet: s.events.filter((e) => /^(reise-zurueck|buch-gelesen|werk-|unterricht|schule-ende|vorbild-enttaeuscht|nachbar-haltung)/.test(e.type)) }));
const mittel = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
const anteil = (l, f) => l.filter(f).length / l.length;

test('Im Mittel wird gereist: Reisende kommen zurück, mit Handel oder Besuch, und fast jedes Dorf hat Reisen (24 Startzahlen, 120 Tage)', () => {
  const L = lauf();
  console.log('Reisen je Dorf:', L.map((x) => x.reisen).join(' '), '| Mittel', mittel(L, (x) => x.reisen).toFixed(1), '| Anteil Dörfer mit Reisen', anteil(L, (x) => x.reisen > 0).toFixed(2));
  assert.ok(mittel(L, (x) => x.reisen) >= 4, 'im Mittel mindestens 4 Reisen je Dorf');
  assert.ok(anteil(L, (x) => x.reisen > 0) >= 0.85, 'fast jedes Dorf');
  for (const x of L) { assert.ok(x.reisen - x.rueck <= 2, `Startzahl ${x.seed}: zurück ${x.rueck} von ${x.reisen}`); assert.ok(x.fort <= Math.max(1, Math.floor(x.npcs / 4)), 'nie mehr als ein Viertel zugleich fort'); assert.ok(x.nachbarn >= 6 && x.nachbarn <= 8); }
});

test('Mindestens ein Buch oder Werk in den meisten Dörfern; Bücher werden gelesen, Werke beurteilt', () => {
  const L = lauf();
  console.log('Bücher:', L.map((x) => x.buecher).join(' '), '| gelesen:', L.map((x) => x.gelesen).join(' '), '\nWerke:', L.map((x) => x.werke).join(' '), '| Lob', L.map((x) => x.lob).join(' '), '| Spott', L.map((x) => x.spott).join(' '));
  console.log(`Mittel je Dorf: Bücher ${mittel(L, (x) => x.buecher).toFixed(1)}, gelesen ${mittel(L, (x) => x.gelesen).toFixed(1)}, Werke ${mittel(L, (x) => x.werke).toFixed(1)}, Lob ${mittel(L, (x) => x.lob).toFixed(1)}, Spott ${mittel(L, (x) => x.spott).toFixed(1)}, Schulen ${mittel(L, (x) => x.schulen).toFixed(1)}, Unterricht ${mittel(L, (x) => x.unterricht).toFixed(1)}`);
  assert.ok(anteil(L, (x) => x.buecher + x.werke > 0) >= 0.9, 'Buch oder Werk fast überall');
  assert.ok(anteil(L, (x) => x.buecher > 0) >= 0.7 && anteil(L, (x) => x.werke > 0) >= 0.5);
  assert.ok(mittel(L, (x) => x.gelesen) >= 3, 'Bücher werden gelesen');
  assert.ok(mittel(L, (x) => x.lob + x.spott) >= 3, 'Werke werden beurteilt');
  assert.ok(anteil(L, (x) => x.schulen > 0) >= 0.5 && mittel(L, (x) => x.unterricht) >= 5, 'Unterricht findet statt');
});

test('Vorbilder entstehen, und ihr Fall enttäuscht; die Dorfhaltung zum Nachbardorf entsteht in manchen Dörfern', () => {
  const L = lauf();
  console.log('Vorbilder:', L.map((x) => x.bewundert).join(' '), '| enttäuscht:', L.map((x) => x.enttaeuscht).join(' '), '| Haltungsereignisse:', L.map((x) => x.haltung).join(' '));
  assert.ok(anteil(L, (x) => x.bewundert > 0) >= 0.8, 'Vorbilder in fast jedem Dorf');
  assert.ok(mittel(L, (x) => x.bewundert) >= 2);
  assert.ok(L.some((x) => x.haltung > 0), 'in mindestens einem Dorf wächst eine Haltung zum Nachbardorf');
});

test('Jedes neue Ereignis hat Akteur und Grund, abgeleitete haben eine Ursache; das Protokoll bleibt bei höchstens 2000', () => {
  const L = lauf();
  for (const x of L) { assert.equal(x.ohneGrund, 0, `Startzahl ${x.seed}`); assert.ok(x.alle <= 2000); }
  const abg = frueh().flatMap((x) => x.abgeleitet), mit = abg.filter((e) => e.cause != null).length / abg.length;
  console.log(`abgeleitete Ereignisse: ${abg.length}, davon mit Ursache ${(mit * 100).toFixed(1)} %; Ereignisse je Dorf im Mittel ${mittel(L, (x) => x.ereignisse).toFixed(0)}`);
  assert.ok(mit >= 0.95, `Ursache bei ${(mit * 100).toFixed(1)} %`);
  for (const e of abg.filter((x) => x.cause != null)) assert.ok(Number.isInteger(e.cause));
});

test('Wirkung auf die Bilanz: die Bedürfnisse leiden nicht (Hunger und Erschöpfung höchstens 1,4-mal so oft wie mit Schalter aus, 6 Startzahlen, 120 Tage)', () => {
  let an = 0, aus = 0, ae = 0, ue = 0;
  for (const sd of [1, 2, 3, 4, 5, 6]) {
    const s = run(sd, 120); an += s.needStats.hunger; ae += s.needStats.energy;
    const o = createState(sd); o.settings.wissen = 'aus'; advance(o, 120 * DAY); aus += o.needStats.hunger; ue += o.needStats.energy;
  }
  console.log(`Hungerphasen an ${an}, aus ${aus}; Erschöpfungsphasen an ${ae}, aus ${ue}`);
  assert.ok(an <= aus * 1.4 + 3, `Hunger an ${an}, aus ${aus}`); assert.ok(ae <= ue * 1.4 + 3, `Erschöpfung an ${ae}, aus ${ue}`);
});

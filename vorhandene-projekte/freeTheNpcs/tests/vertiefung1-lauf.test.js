// Vertiefungen 14b, Läufe: Gesprächsführung, Erinnerung, Lernwege, Beziehungen, Meisterschaft, Dorfwissen; jedes neue Ereignis hat Akteur und Grund,
// keine geschlechtlichen Pronomen, Listen gedeckelt, Hilfen beim Sprechen nur lesend. Messwerte stehen in der Ausgabe (24 Startzahlen, 120 Tage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { causeChain } from '../src/core/events.js';
import { satzvorschlaege, gespraechsprotokoll, merkzeichen, PROTOKOLL_MAX } from '../src/core/v1-hilfen.js';
import { MAX_KERN } from '../src/core/v1-erinnerung.js';
import { VH_MAX } from '../src/core/v1-meister.js';
import { DORF_MAX } from '../src/core/v1-dorf.js';
import { hilfenNachricht } from '../src/bruecke/hilfen-nachrichten.js';
import { BREIT, jeLauf, sum, mittelSE } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const NEU = /^(gespraech-enttaeuscht|selbstgespraech|erinnerung-ausgeloest|kernerinnerung|erinnerung-falsch|vorsatz.*|faustregel.*|lehre-gehoert|selbsterkenntnis|lernphase|rueckmeldung|erster-eindruck|vernachlaessigt|ritual-fest|ritual-ausgefallen|versoehnung-stufe|freunde-eifersucht|ungleiche-beziehung|loyalitaetskonflikt|bester-freund.*|durststrecke-aufgegeben|ausruestung-.*|kombination|durchbruch|vorhaben-gegruendet|gemeinschaft-gescheitert|vorhaben-vollendet|erfindung-entdeckt|legende-entstanden)$/;
const anteil = (r, f) => r.filter(f).length;
const stat = (r) => { const t = {}, d = {}; for (const x of r) for (const [k, v] of Object.entries(x)) { t[k] = (t[k] || 0) + v; if (v > 0) d[k] = (d[k] || 0) + 1; } return { t, d }; };

test('Jedes neue Ereignis hat Akteur und Grund, die Ursache führt zu einem echten Ereignis, und es kommt ohne Pronomen aus', () => {
  let n = 0, mitUrsache = 0;
  const arten = {};
  jeLauf(BREIT, 120, (s) => {
    for (const e of s.events.filter((x) => NEU.test(x.type))) {
      n++; arten[e.type] = (arten[e.type] || 0) + 1;
      assert.ok(e.actor && e.reason && e.text, e.type);
      assert.ok(!PRON.test(e.text) && !PRON.test(e.reason), `${e.type}: ${e.text} / ${e.reason}`);
      if (e.cause != null) { mitUrsache++; assert.ok(causeChain(s, e.id).length >= 1); }
    }
    assert.ok(s.events.length <= 2000);
  });
  console.log(`neue Ereignisse (24 Dörfer, 120 Tage, im Protokoll behalten): ${n}, davon mit Ursache ${mitUrsache}; ${JSON.stringify(arten)}`);
  assert.ok(n >= 60, `nur ${n} neue Ereignisse`); // das Protokoll behält 2000 Ereignisse, die seltenen werden zuerst beschnitten
});

test('Zustand bleibt gedeckelt: Kernerinnerungen, Protokoll, Listen', () => {
  jeLauf(BREIT, 120, (s) => {
    assert.ok(s.v1 && s.v1.protokoll.length <= PROTOKOLL_MAX && s.v1.vorhaben.length <= VH_MAX && s.v1.dorf.ereignisse.length <= DORF_MAX);
    for (const n of s.npcs) {
      assert.ok((n.v1?.kern ?? []).length <= MAX_KERN, n.name);
      for (const ep of n.mem.episodes) if (ep.kern) assert.ok(ep.strength >= 0);
      assert.ok(JSON.stringify(n.v1 ?? {}).length < 20000, `${n.name}: v1 zu groß`);
    }
  });
});

test('Gesprächsführung, Erinnerung und Lernen: Messwerte je Dorf', () => {
  const r = jeLauf(BREIT, 120, (s) => ({ ...s.v1.st }));
  const { t, d } = stat(r);
  console.log(`Gesprächszähler (Summe über 24 Dörfer / Dörfer mit Treffer): ${Object.keys(t).sort().map((k) => `${k} ${t[k]}/${d[k]}`).join(', ')}`);
  console.log(`Gespräche je Dorf: ${mittelSE(r.map((x) => x.gespraeche ?? 0)).m.toFixed(0)}; Gedankenblasen je Dorf ${mittelSE(r.map((x) => x.gedanke ?? 0)).m.toFixed(0)}`);
  assert.ok(anteil(r, (x) => (x.gespraeche ?? 0) > 0) >= 22);
  assert.ok(anteil(r, (x) => (x.zielOk ?? 0) + (x.zielFehl ?? 0) > 0) >= 22, 'Gesprächsziele werden geprüft');
  assert.ok(anteil(r, (x) => (x.unterbrochen ?? 0) > 0) >= 15, 'Unterbrechungen kommen vor');
  assert.ok(anteil(r, (x) => (x.kern ?? 0) > 0) >= 12, 'Kernerinnerungen entstehen');
  assert.ok(anteil(r, (x) => (x.ausgeloest ?? 0) > 0) >= 12, 'Auslöser wirken');
  assert.ok(anteil(r, (x) => (x.vorsatz ?? 0) > 0) >= 8, 'Vorsätze entstehen');
});

test('Beziehungen, Meisterschaft und Dorfwissen: Messwerte je Dorf', () => {
  const r = jeLauf(BREIT, 120, (s) => ({ ...s.v1.st, legenden: s.v1.dorf.legenden, vorhaben: s.v1.vorhaben.length }));
  console.log(`Stufen Könner ${sum(r.map((x) => x['stufe-koenner'] ?? 0))}, Meister ${sum(r.map((x) => x['stufe-meister'] ?? 0))}, Durchbrüche ${sum(r.map((x) => x.durchbruch ?? 0))}, Durststrecken ${sum(r.map((x) => x.durststrecke ?? 0))}, Legenden ${sum(r.map((x) => x.legenden ?? 0))}, beste Freunde ${sum(r.map((x) => x.bester ?? 0))}`);
  assert.ok(anteil(r, (x) => (x['stufe-koenner'] ?? 0) > 0) >= 15, 'Könner entstehen');
  assert.ok(anteil(r, (x) => (x.erst ?? 0) > 0) >= 20, 'erste Eindrücke');
  assert.ok(anteil(r, (x) => (x.ausrGekauft ?? 0) > 0) >= 12, 'Ausrüstung wird gekauft');
  assert.ok(anteil(r, (x) => (x.legende ?? 0) + (x.dorfGeschichte ?? 0) > 0) >= 12, 'Dorfgeschichten entstehen');
});

test('Gesprächsthemen der Vertiefungen kommen in den Gesprächen vor, mit Beleg und ohne Pronomen', () => {
  let n = 0; const subs = {};
  jeLauf(BREIT, 120, (s) => {
    for (const rec of s.talks) for (const t of rec.turns ?? []) if (t.topic?.kind === 'v1') {
      n++; subs[t.topic.sub] = (subs[t.topic.sub] || 0) + 1;
      assert.ok(t.reason && t.text, t.topic.sub); assert.ok(!PRON.test(t.reason), `${t.topic.sub}: ${t.reason}`);
    }
  });
  console.log(`Gespräche mit Themen der Vertiefungen (nur die letzten 40 je Dorf): ${n} ${JSON.stringify(subs)}`);
  assert.ok(n >= 10);
});

test('Hilfen beim Sprechen lesen nur: Vorschläge, Protokoll und Merkzeichen ändern den Zustand nicht', () => {
  jeLauf([1, 2, 3, 4], 100, (s) => {
    const vor = JSON.stringify(s), welt = { state: s };
    for (const n of s.npcs) {
      const v = satzvorschlaege(s, n);
      assert.ok(v.length === 3 && new Set(v.map((x) => x.absicht)).size === 3, n.name);
      for (const x of v) assert.ok(x.text && x.grund && x.absicht !== 'spott' && !PRON.test(x.text));
      assert.deepEqual(satzvorschlaege(s, n), v, 'gleich bei gleichem Zustand');
      merkzeichen(s, n);
    }
    gespraechsprotokoll(s); gespraechsprotokoll(s, { name: s.npcs[0].name, limit: 3 });
    assert.equal(hilfenNachricht(welt, { typ: 'hilfen', art: 'vorschlaege', wer: 1 }).saetze.length, 3);
    assert.equal(hilfenNachricht(welt, { typ: 'hilfen', art: 'protokoll', limit: 5 }).typ, 'hilfen');
    assert.equal(hilfenNachricht(welt, { typ: 'hilfen', art: 'merkzeichen', wer: s.npcs[0].name }).typ, 'hilfen');
    assert.equal(hilfenNachricht(welt, { typ: 'hilfen', art: 'protokoll', limit: 99 }).typ, 'fehler');
    assert.equal(hilfenNachricht(welt, { typ: 'hilfen', art: 'unbekannt' }).typ, 'fehler');
    assert.equal(hilfenNachricht(welt, { typ: 'hilfen', art: 'vorschlaege', wer: 9999 }).typ, 'fehler');
    assert.equal(hilfenNachricht(welt, { typ: 'hilfen', art: 'vorschlaege', wer: 1, fremd: 1 }).typ, 'fehler');
    assert.equal(JSON.stringify(s), vor);
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { fakeProvider } from '../src/llm/providers.js';
import { ERF_ARTEN, ERF_ORTE } from '../src/core/erfindung-form.js';
import { erfindeMitModell, lageText, leseErfindung, erfindenBudget, ERFINDEN_SYSTEM } from '../src/llm/erfinden.js';

const gut = { art: 'handwerk', name: 'Floßbau', verb: 'baut Flöße am Teich', ort: 'relax', solo: true, wirkung: { fun: 18, social: 2, energy: -4, hunger: -2 }, ware: null, grund: 'Am Teich fehlt ein Boot.' };
const mk = (...antworten) => {
  const calls = []; let i = 0;
  const provider = fakeProvider(async (req) => { calls.push(req); const a = antworten[Math.min(i++, antworten.length - 1)]; if (a instanceof Error) throw a; return { text: typeof a === 'string' ? a : JSON.stringify(a), inputTokens: 10, outputTokens: 5 }; });
  return { calls, provider };
};
const rec = () => { const l = []; return { l, aufnehmen: (s, n, erf, o) => { l.push({ erf, o }); return { ok: true, erf }; } }; };
const lage = () => { const state = createState(3); return { state, npc: state.npcs[0] }; };

test('gültige Antwort wird angenommen, aufnehmen einmal gerufen', async () => {
  const { state, npc } = lage(), { provider, calls } = mk(gut), { l, aufnehmen } = rec();
  const r = await erfindeMitModell({ state, npc, provider, aufnehmen });
  assert.equal(r.ok, true); assert.equal(r.versuche, 1); assert.equal(r.inputTokens, 10);
  assert.equal(calls.length, 1); assert.equal(l.length, 1);
  assert.deepEqual(l[0].o, { quelle: 'modell' }); assert.equal(l[0].erf.name, 'Floßbau'); assert.equal(l[0].erf.ware, null);
});

test('JSON in Code-Zäunen und mit Vor-/Nachtext wird gelesen', async () => {
  assert.equal(leseErfindung('```json\n' + JSON.stringify(gut) + '\n```').name, 'Floßbau');
  assert.equal(leseErfindung('Hier: ' + JSON.stringify({ ...gut, grund: 'a } b' }) + ' Viel Spaß {x').grund, 'a } b');
  assert.equal(leseErfindung('kein json'), null); assert.equal(leseErfindung(undefined), null);
  const { state, npc } = lage(), { l, aufnehmen } = rec();
  const r = await erfindeMitModell({ state, npc, provider: mk('Gern!\n```json\n' + JSON.stringify(gut) + '\n```\nFertig.').provider, aufnehmen });
  assert.equal(r.ok, true); assert.equal(l.length, 1);
});

for (const [titel, schlecht, fehler] of [
  ['falscher Ort', { ...gut, ort: 'mond' }, 'ort'],
  ['Pronomen im Verb', { ...gut, verb: 'baut ihr Floß' }, 'verb'],
  ['vergebener Name', { ...gut, name: 'Angeln' }, 'name vergeben'],
  ['Wirkung ohne Nutzen', { ...gut, wirkung: { fun: -2 } }, 'wirkung ohne Nutzen'],
]) {
  test(`ungültig (${titel}): ein zweiter Versuch nennt den Fehler`, async () => {
    const { state, npc } = lage(), { provider, calls } = mk(schlecht, gut), { l, aufnehmen } = rec();
    const r = await erfindeMitModell({ state, npc, provider, aufnehmen });
    assert.equal(r.ok, true); assert.equal(r.versuche, 2); assert.equal(calls.length, 2);
    assert.ok(calls[1].prompt.includes(fehler), calls[1].prompt); assert.equal(l.length, 1);
  });
}

test('zu starke Wirkung wird gestaucht, nicht abgelehnt', async () => {
  const { state, npc } = lage(), { l, aufnehmen } = rec();
  const r = await erfindeMitModell({ state, npc, provider: mk({ ...gut, wirkung: { fun: 99, social: 99, energy: 5, hunger: 9 } }).provider, aufnehmen });
  assert.equal(r.ok, true);
  const w = l[0].erf.wirkung; assert.ok(w.fun <= 26 && w.social <= 14);
  assert.ok(Object.values(w).filter((v) => v > 0).reduce((a, b) => a + b, 0) <= 34);
});

test('vergebener Name aus state.erfindungen', async () => {
  const { state, npc } = lage(); state.erfindungen = [{ name: 'floßbau' }];
  const { provider, calls } = mk(gut, { ...gut, name: 'Teichfloß' });
  const r = await erfindeMitModell({ state, npc, provider, aufnehmen: rec().aufnehmen });
  assert.equal(r.erf.name, 'Teichfloß'); assert.ok(calls[0].prompt.includes('floßbau'));
});

test('zweimal ungültig oder unlesbar', async () => {
  const { state, npc } = lage(), { l, aufnehmen } = rec();
  const r = await erfindeMitModell({ state, npc, provider: mk({ ...gut, ort: 'x' }).provider, aufnehmen });
  assert.equal(r.ok, false); assert.equal(r.grund, 'ungueltig'); assert.deepEqual(r.fehler, ['ort']); assert.equal(l.length, 0);
  const u = await erfindeMitModell({ state, npc, provider: mk('Mir fällt nichts ein').provider, aufnehmen });
  assert.equal(u.grund, 'unlesbar');
});

test('Anbieter wirft, fehlt, oder ist zu langsam', async () => {
  const { state, npc } = lage();
  assert.equal((await erfindeMitModell({ state, npc, provider: mk(new Error('kaputt')).provider, aufnehmen: rec().aufnehmen })).ok, false);
  assert.equal((await erfindeMitModell({ state, npc, aufnehmen: rec().aufnehmen })).grund, 'kein-anbieter');
  const lahm = fakeProvider(() => new Promise(() => {}));
  assert.equal((await erfindeMitModell({ state, npc, provider: lahm, aufnehmen: rec().aufnehmen, timeout: 20 })).grund, 'zeit');
});

test('abgelehnt vom Kern; state bleibt unverändert', async () => {
  const { state, npc } = lage(), vorher = JSON.stringify(state);
  const r = await erfindeMitModell({ state, npc, provider: mk(gut).provider, aufnehmen: () => ({ ok: false, fehler: ['voll'] }) });
  assert.deepEqual([r.ok, r.grund, r.fehler], [false, 'abgelehnt', ['voll']]);
  assert.equal(JSON.stringify(state), vorher);
});

test('lageText: fast leerer Bewohner, echter Bewohner, keine Pronomen', () => {
  assert.match(lageText({}, { name: 'Mara' }), /Mara/);
  const { state, npc } = lage(); state.erfindungen = [{ name: 'Floßbau' }];
  const t = lageText(state, npc);
  assert.ok(t.length <= 600 && t.includes(npc.name) && t.includes('Floßbau'));
  assert.doesNotMatch(t, /(^|\W)(er|sie|ihn|ihm|ihr|sein)(\W|$)/i);
});

test('Systemtext nennt alle Arten, Orte und Grenzen', () => {
  for (const x of [...ERF_ARTEN, ...ERF_ORTE, 'wirkung', 'Beispiel', 'Marktplatz']) assert.ok(ERFINDEN_SYSTEM.includes(x), x);
});

test('Budget: höchstens proTag je Tag', () => {
  const b = erfindenBudget({ proTag: 2 });
  assert.ok(b.darf(1)); b.zaehle(1); b.zaehle(1); assert.equal(b.darf(1), false);
  assert.ok(b.darf(2)); b.zaehle(2); assert.deepEqual(b.stand(), { tag: 2, genutzt: 1, proTag: 2 });
  assert.equal(erfindenBudget().darf(5), true);
});

test('Zusammenspiel: Idee des Modells kommt über nimmErfindung ins Dorf und wird ausgeübt', async () => {
  const { nimmErfindung, erfindungBericht } = await import('../src/core/erfinden.js');
  const { advance } = await import('../src/core/sim.js');
  const state = createState(3); state.settings.erfinden = 'an'; advance(state, 60);
  const npc = state.npcs[0];
  const idee = { art: 'handwerk', name: 'Floßbau', verb: 'baut Flöße am Teich', ort: 'relax', solo: true, wirkung: { fun: 18, social: 2, energy: -4, hunger: -2 }, ware: { name: 'Kleines Floß', preis: 8 }, grund: 'Am Teich fehlt ein Boot.' };
  const r = await erfindeMitModell({ state, npc, provider: fakeProvider(() => JSON.stringify(idee)), aufnehmen: nimmErfindung });
  assert.equal(r.ok, true);
  const e = state.erfindungen.find((x) => x.name === 'Floßbau');
  assert.equal(e.quelle, 'modell'); assert.equal(e.erfinder, npc.name);
  assert.ok(state.events.some((ev) => ev.type === 'erfindung' && ev.actor === npc.name));
  advance(state, 30 * 1440);
  assert.ok(e.uebungen > 0, `Floßbau wurde ${e.uebungen} Mal ausgeübt`);
  assert.ok(erfindungBericht(state));
});

test('Verbrauchte Tokens gehen auch bei Fehlschlag, Ablehnung und Zeitüberschreitung nicht verloren', async () => {
  const { state, npc } = lage();
  const u = await erfindeMitModell({ state, npc, provider: mk('Mir fällt nichts ein').provider, aufnehmen: rec().aufnehmen });
  assert.equal(u.ok, false); assert.equal(u.inputTokens, 20); assert.equal(u.outputTokens, 10);
  const g = await erfindeMitModell({ state, npc, provider: mk({ ...gut, ort: 'x' }).provider, aufnehmen: rec().aufnehmen });
  assert.equal(g.inputTokens, 20);
  const a = await erfindeMitModell({ state, npc, provider: mk(gut).provider, aufnehmen: () => ({ ok: false, fehler: ['voll'] }) });
  assert.equal(a.inputTokens, 10); assert.equal(a.outputTokens, 5);
  let i = 0;
  const erstOkDannLahm = fakeProvider(async () => (i++ === 0 ? { text: 'nichts', inputTokens: 7, outputTokens: 3 } : new Promise(() => {})));
  const z = await erfindeMitModell({ state, npc, provider: erstOkDannLahm, aufnehmen: rec().aufnehmen, timeout: 20 });
  assert.equal(z.grund, 'zeit'); assert.equal(z.inputTokens, 7); assert.equal(z.outputTokens, 3);
});

test('Ist der Bewohner während der Anfrage gestorben, wird die Idee verworfen', async () => {
  const { state, npc } = lage(), { l, aufnehmen } = rec();
  const provider = fakeProvider(async () => { state.npcs.splice(state.npcs.indexOf(npc), 1); return { text: JSON.stringify(gut), inputTokens: 10, outputTokens: 5 }; });
  const r = await erfindeMitModell({ state, npc, provider, aufnehmen });
  assert.equal(r.ok, false); assert.equal(r.grund, 'weg'); assert.equal(l.length, 0); assert.equal(r.inputTokens, 10);
});

test('Prompt und Ware: die Ware wird nur beschrieben, nicht gehandelt', () => {
  assert.match(ERFINDEN_SYSTEM, /nicht gehandelt/);
});

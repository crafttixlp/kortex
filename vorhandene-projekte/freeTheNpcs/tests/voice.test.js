import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoice, bewahrtRegeln } from '../src/llm/voice.js';
import { fakeProvider } from '../src/llm/providers.js';
import { understand } from '../src/core/understand.js';
import { PLAYER_INTENTS } from '../src/core/sim.js';

const line = (o = {}) => ({ speaker: 'Mara', speakerTrait: 'freundlich', listener: 'Otto', intent: 'gruss', intentLabel: 'Gruß', text: 'Hallo Otto!', mood: 3, important: false, ...o });
const mk = (answer, opts = {}) => {
  const calls = [];
  const provider = fakeProvider(async (req) => { calls.push(req); if (answer instanceof Error) throw answer; return { text: typeof answer === 'function' ? answer(req) : answer, inputTokens: 10, outputTokens: 5 }; });
  return { calls, voice: createVoice({ provider, ...opts }) };
};

test('ohne ruft den Anbieter nie auf', async () => {
  const { calls, voice } = mk('Moin!', { level: 'ohne' });
  assert.equal(await voice.reword(line({ important: true })), 'Hallo Otto!');
  assert.equal(calls.length, 0);
});

test('ohne Anbieter bleibt der Text', async () => {
  assert.equal(await createVoice({ level: 'voll' }).reword(line()), 'Hallo Otto!');
});

test('sparsam ruft nur bei wichtigen Zeilen auf', async () => {
  const { calls, voice } = mk('Guten Tag, Otto!', { level: 'sparsam' });
  assert.equal(await voice.reword(line()), 'Hallo Otto!');
  assert.equal(await voice.reword(line({ important: true })), 'Guten Tag, Otto!');
  assert.equal(calls.length, 1);
});

test('voll formuliert jede Zeile um und schickt Sprecher und Satz mit', async () => {
  const { calls, voice } = mk('Servus Otto!', { level: 'voll' });
  assert.equal(await voice.reword(line()), 'Servus Otto!');
  assert.match(calls[0].prompt, /Mara/);
  assert.match(calls[0].prompt, /Hallo Otto!/);
  assert.ok(calls[0].system.includes('15 Wörter'));
});

test('Zwischenspeicher: gleiche Zeile nur einmal beim Anbieter', async () => {
  const { calls, voice } = mk('Servus Otto!', { level: 'voll' });
  await voice.reword(line()); await voice.reword(line());
  assert.equal(calls.length, 1);
  assert.equal(voice.stats().cached, 1);
});

test('Anbieterfehler: Rückfall auf den Text, failed zählt', async () => {
  const { voice } = mk(new Error('kaputt'), { level: 'voll' });
  assert.equal(await voice.reword(line()), 'Hallo Otto!');
  assert.equal(voice.stats().failed, 1);
});

test('zu lange oder leere Antwort wird verworfen', async () => {
  for (const bad of ['x'.repeat(161), '   ', '']) {
    const { voice } = mk(bad, { level: 'voll' });
    assert.equal(await voice.reword(line()), 'Hallo Otto!');
  }
});

test('mehrzeilige Antwort: erste Zeile; Anführungszeichen entfallen', async () => {
  const { voice } = mk('„Na, Otto!“\nZweite Zeile', { level: 'voll' });
  assert.equal(await voice.reword(line()), 'Na, Otto!');
});

test('maxCalls wird eingehalten', async () => {
  const { calls, voice } = mk((r) => r.prompt.length + '!', { level: 'voll', maxCalls: 2 });
  for (let i = 0; i < 5; i++) await voice.reword(line({ text: `Satz ${i}` }));
  assert.equal(calls.length, 2);
});

test('Stufe lässt sich wechseln', async () => {
  const { calls, voice } = mk('Hi!', { level: 'ohne' });
  voice.setLevel('voll'); assert.equal(voice.level, 'voll');
  await voice.reword(line()); assert.equal(calls.length, 1);
  voice.setLevel('quatsch'); assert.equal(voice.level, 'voll');
});

test('classify: gültige Modellantwort gewinnt, Müll fällt auf Regeln zurück', async () => {
  const ok = mk('Kompliment.', { level: 'voll' });
  assert.deepEqual(await ok.voice.classify('Hallo!', PLAYER_INTENTS), { intent: 'kompliment', source: 'modell' });
  const bad = mk('keine Ahnung', { level: 'voll' });
  assert.deepEqual(await bad.voice.classify('Hallo!', PLAYER_INTENTS), { intent: 'gruss', source: 'regeln' });
  const off = mk('spott', { level: 'ohne' });
  assert.equal((await off.voice.classify('Hallo!', PLAYER_INTENTS)).source, 'regeln');
  assert.equal(off.calls.length, 0);
});

test('stats addieren Aufrufe und Tokens', async () => {
  const { voice } = mk('Okay!', { level: 'voll' });
  await voice.reword(line({ text: 'a' })); await voice.classify('b', PLAYER_INTENTS);
  assert.deepEqual(voice.stats(), { calls: 2, cached: 0, failed: 0, inputTokens: 20, outputTokens: 10 });
});

test('understand: je eine Absicht und der Standard', () => {
  const cases = { 'Hallo zusammen': 'gruss', 'Tut mir leid!': 'entschuldigung', 'Wie geht es dir?': 'frage', 'Das ist super': 'kompliment', 'Du bist doof': 'spott' };
  for (const [t, i] of Object.entries(cases)) assert.deepEqual(understand(t), { intent: i, sure: true }, t);
  assert.deepEqual(understand('Es regnet bald'), { intent: 'plaudern', sure: false });
});

// ---------- OpenRouter ----------
import { openRouterProvider, freeModels, OPENROUTER_URL } from '../src/llm/providers.js';
const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test('OpenRouter: nur kostenlose Modelle erscheinen in der Liste', async () => {
  const list = await freeModels(async (url) => { assert.equal(url, `${OPENROUTER_URL}/models`); return reply(200, { data: [{ id: 'a/teuer', name: 'Teuer' }, { id: 'b/gratis:free', name: 'Gratis B' }, { id: 'a/gratis:free', name: 'Gratis A' }] }); });
  assert.deepEqual(list.map((m) => m.id), ['a/gratis:free', 'b/gratis:free']);
});

test('OpenRouter: Anfrage trägt Schlüssel, Modell und Text; die Antwort wird gelesen', async () => {
  const seen = [];
  const p = openRouterProvider({ key: 'geheim', model: 'a/gratis:free', fetchFn: async (url, o) => { seen.push({ url, o }); return reply(200, { choices: [{ message: { content: 'Moin Otto!' } }], usage: { prompt_tokens: 12, completion_tokens: 4 } }); } });
  const r = await p.complete({ system: 'S', prompt: 'P', maxTokens: 999 });
  assert.deepEqual(r, { text: 'Moin Otto!', inputTokens: 12, outputTokens: 4 });
  const body = JSON.parse(seen[0].o.body);
  assert.equal(seen[0].url, `${OPENROUTER_URL}/chat/completions`); assert.equal(seen[0].o.headers.authorization, 'Bearer geheim');
  assert.equal(body.model, 'a/gratis:free'); assert.equal(body.max_tokens, 200);
  assert.deepEqual(body.messages, [{ role: 'system', content: 'S' }, { role: 'user', content: 'P' }]);
});

test('OpenRouter: bei erreichtem Limit bleibt der Satzbaustein und es folgt eine Pause ohne weitere Anfragen', async () => {
  let t = 0, n = 0;
  const provider = openRouterProvider({ key: 'k', model: 'm:free', now: () => t, fetchFn: async () => { n++; return n === 1 ? reply(429, {}) : reply(200, { choices: [{ message: { content: 'Guten Tag, Otto!' } }] }); } });
  const voice = createVoice({ provider, level: 'voll' });
  assert.equal(await voice.reword(line()), 'Hallo Otto!');
  assert.equal(await voice.reword(line({ text: 'Na, Otto?' })), 'Na, Otto?'); assert.equal(n, 1, 'in der Pause wird nicht angefragt');
  t = 61000;
  assert.equal(await voice.reword(line()), 'Guten Tag, Otto!'); assert.equal(n, 2);
});

test('Umformulierung ohne Namen oder mit neuem Pronomen wird verworfen, das Original bleibt', async () => {
  assert.equal(await mk('Servus zusammen!', { level: 'voll' }).voice.reword(line()), 'Hallo Otto!', 'Name Otto fehlt');
  assert.equal(await mk('Hallo Otto, ich mag seinen Hut!', { level: 'voll' }).voice.reword(line()), 'Hallo Otto!', 'neues Pronomen');
  assert.equal(await mk('Hallo Otto, wie geht es ihnen?', { level: 'voll' }).voice.reword(line()), 'Hallo Otto!', 'gebeugte Form');
  assert.equal(await mk('Servus Otto!', { level: 'voll' }).voice.reword(line()), 'Servus Otto!', 'sauber: angenommen');
  assert.equal(await mk('Hallo Otto, sie ist nett!', { level: 'voll' }).voice.reword(line({ text: 'Hallo Otto, sie ist nett!' })), 'Hallo Otto, sie ist nett!');
  assert.ok(bewahrtRegeln('Er kommt, Otto.', 'Otto, er kommt.', ['Otto']), 'Pronomen, das schon im Original stand, ist kein neues');
  assert.ok(!bewahrtRegeln('Hallo.', 'Hallo, Sie!', []), 'neues Pronomen, auch groß');
  const { calls } = mk('x', { level: 'voll' }); void calls;
});

test('Der Umformulier-Auftrag verbietet Pronomen und Aussagen über Bewusstsein', async () => {
  const { calls, voice } = mk('Servus Otto!', { level: 'voll' });
  await voice.reword(line());
  assert.match(calls[0].system, /Pronomen/); assert.match(calls[0].system, /Bewusstsein/);
});

test('Zwischenspeicher ist gedeckelt (500, älteste zuerst)', async () => {
  const { calls, voice } = mk((req) => `Servus Otto! ${req.prompt.length}`, { level: 'voll' });
  for (let i = 0; i < 502; i++) await voice.reword(line({ text: `Hallo Otto ${i}!` }));
  assert.equal(calls.length, 502);
  await voice.reword(line({ text: 'Hallo Otto 501!' })); assert.equal(calls.length, 502, 'jüngste noch im Speicher');
  await voice.reword(line({ text: 'Hallo Otto 0!' })); assert.equal(calls.length, 503, 'älteste verdrängt');
});

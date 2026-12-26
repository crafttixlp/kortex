// Minecraft-Ansicht: Umrechnung, Chat und Leitung (ohne Minecraft-Server, Bots sind Attrappen).
import test from 'node:test';
import assert from 'node:assert/strict';
import { baueKarte, kernZuMc, mcZuKern } from '../minecraft/lib/karte.js';
import { deuteChat, botName, chatZeile, erzeugeBremse } from '../minecraft/lib/chat.js';
import { erzeugeLeitung } from '../minecraft/lib/leitung.js';
import { erzeugeWelt, hallo, schnappschuss, anwenden, takt } from '../src/bruecke/protokoll.js';

const HALLO = hallo(erzeugeWelt({ seed: 3 }).state);

test('Karte: linear, verankert und zurück', () => {
  const k = baueKarte(HALLO, { bloeckeProEinheit: 0.1, ursprung: { x: -48, z: -30 }, orte: { baeckerei: { x: 500, z: 200 } } });
  assert.deepEqual(kernZuMc(k, 480, 300), { x: 0, z: 0 });
  assert.deepEqual(kernZuMc(k, 135, 85), { x: 500, z: 200 }); // Mitte der Bäckerei
  assert.deepEqual(kernZuMc(k, 145, 85), { x: 501, z: 200 });
  for (const [x, y] of [[480, 300], [135, 85], [140, 120], [900, 590]]) {
    const m = kernZuMc(k, x, y), z = mcZuKern(k, m.x, m.z);
    assert.ok(Math.abs(z.x - x) < 0.1 && Math.abs(z.y - y) < 0.1, `${x},${y} → ${JSON.stringify(z)}`);
  }
  assert.deepEqual(mcZuKern(k, -9999, 9999), { x: 0, y: 600 }); // auf die Karte begrenzt
  assert.throws(() => baueKarte(HALLO, { orte: { park: { x: 'a', z: 1 } } }));
  assert.throws(() => baueKarte(HALLO, { bloeckeProEinheit: 0 }));
});

test('Chat: Absicht, Befehle, Namen, Zeilen, Bremse', () => {
  assert.deepEqual(deuteChat('Hallo Mara'), { absicht: 'gruss', text: 'Hallo Mara' });
  assert.equal(deuteChat('Wie geht es dir?').absicht, 'frage');
  assert.equal(deuteChat('Tut mir leid wegen gestern').absicht, 'entschuldigung');
  assert.equal(deuteChat('Das Brot ist toll').absicht, 'kompliment');
  assert.equal(deuteChat('Heute ist Markt').absicht, 'plaudern');
  assert.deepEqual(deuteChat('!spott Du Schnarchnase'), { absicht: 'spott', text: 'Du Schnarchnase' });
  assert.deepEqual(deuteChat('!tempo 4'), { befehl: 'tempo', wert: 4 });
  for (const t of ['!tempo', '!tempo   ', '!tempo abc', '!tempo 4x']) assert.deepEqual(deuteChat(t), { befehl: 'tempo', wert: null }, t); // früher Number('') = 0 = Pause
  assert.deepEqual(deuteChat('!tempo 0'), { befehl: 'tempo', wert: 0 });
  assert.equal(deuteChat('   '), null);
  const v = new Set();
  assert.equal(botName('Jörg', v), 'Joerg');
  assert.equal(botName('Bo', v), 'Bo_');
  assert.equal(botName('Jörg', v), 'Joerg2');
  assert.equal(botName('Maximilian-Alexander', v).length, 16);
  assert.equal(chatZeile('/op ich §4rot'), 'op ich rot');
  assert.equal(chatZeile('x'.repeat(400)).length, 250);
  const b = erzeugeBremse(1000);
  assert.equal(b(1, 0), true); assert.equal(b(1, 500), false); assert.equal(b(2, 500), true); assert.equal(b(1, 1000), true);
});

// Attrappen-Bot: merkt sich, was die Leitung von ihm will.
function attrappe(name, welt) {
  const b = { name, ziele: [], gesagt: [], gefluestert: [], schleicht: false, weg: false, pos: { x: 0, z: 0 }, spieler: {}, chat: null, ende: null };
  Object.assign(b, {
    gehe: (x, z) => { b.ziele.push({ x, z }); b.pos = { x, z }; },
    sage: (t) => b.gesagt.push(t), fluester: (an, t) => b.gefluestert.push([an, t]),
    schleichen: (an) => { b.schleicht = an; }, position: () => b.pos, spielerPos: (n) => welt.spieler[n] ?? null,
    teleportiere: (x, z) => { b.pos = { x, z }; }, onChat: (cb) => { b.chat = cb; }, onEnde: (cb) => { b.ende = cb; }, beenden: () => { b.weg = true; },
  });
  return b;
}

async function aufbau(einstellungen = {}) {
  const welt = erzeugeWelt({ seed: 3 });
  const mc = { spieler: {} }, bots = new Map(), an = [];
  let uhr = 0;
  const l = erzeugeLeitung({
    senden: (m) => { an.push(m); const a = anwenden(welt, m); if (a) l.empfange(a); },
    erzeugeBot: async (name) => { const b = attrappe(name, mc); bots.set(name, b); return b; },
    einstellungen: { anmeldeAbstandMs: 0, ...einstellungen }, jetzt: () => uhr,
  });
  l.empfange(hallo(welt.state)); l.empfange({ typ: 'rolle', steuert: true });
  l.empfange(schnappschuss(welt.state));
  for (let i = 0; i < 20; i++) { l.takt(); await null; }
  l.empfange(schnappschuss(welt.state));
  return { welt, mc, bots, an, l, weiter: (ms) => { uhr += ms; } };
}

test('Leitung: ein Bot je Bewohner, läuft zum Ziel des Kerns', async () => {
  const { welt, bots, l } = await aufbau();
  assert.equal(bots.size, welt.state.npcs.length);
  for (const n of welt.state.npcs) {
    const f = l.figuren.get(n.id), z = kernZuMc(l.karte, (n.target?.x ?? n.x), (n.target?.y ?? n.y));
    assert.ok(f.bot.ziele.length >= 1);
    assert.ok(Math.hypot(f.bot.ziele.at(-1).x - z.x, f.bot.ziele.at(-1).z - z.z) <= 1.5);
  }
});

test('Leitung: Spieler-Chat geht als sagen an den Kern, die Antwort spricht der Bot', async () => {
  const { welt, mc, bots, an, l } = await aufbau({ spieler: 'Le' });
  const n = welt.state.npcs[0], f = l.figuren.get(n.id);
  mc.spieler.Le = kernZuMc(l.karte, n.x + 5, n.y);
  for (let i = 0; i < 30; i++) { l.takt(); takt(welt, 0.05); }
  l.empfange(schnappschuss(welt.state));
  const ohr = [...bots.values()].find((b) => b.chat);
  ohr.chat('Le', 'Hallo, wie gehts?');
  const sagen = an.find((m) => m.typ === 'sagen');
  assert.equal(sagen.absicht, 'gruss');
  const naechster = l.figuren.get(schnappschuss(welt.state).spieler.naechster);
  assert.ok(naechster, 'Spieler steht beim Bewohner');
  assert.equal(naechster.bot.gesagt.length >= 1, true, 'Antwort im Chat');
  assert.ok(f);
  ohr.chat(naechster.botName, 'Ich bin ein Bot'); // Bots werden nicht als Spieler gedeutet
  assert.equal(an.filter((m) => m.typ === 'sagen').length, 1);
  ohr.chat('Fremder', 'Hallo'); // nur der eingestellte Spieler zählt
  assert.equal(an.filter((m) => m.typ === 'sagen').length, 1);
});

test('Leitung: Fehler und Befehle gehen als Flüstern an den Spieler', async () => {
  const { welt, mc, bots, an, l } = await aufbau();
  mc.spieler.Gast = { x: 9999, z: 9999 }; // weit draußen in der Ecke, niemand in Reichweite
  const ohr = [...bots.values()].find((b) => b.chat);
  ohr.chat('Gast', '!hilfe'); // erster Schreiber wird "Du"
  assert.equal(l.spieler, 'Gast');
  for (let i = 0; i < 120; i++) { l.takt(); takt(welt, 0.05); }
  welt.state.npcs.forEach((n) => { n.x = 100; n.y = 100; }); // Bewohner sicher weg von der Ecke
  ohr.chat('Gast', 'Hallo?');
  assert.match(ohr.gefluestert.at(-1)[1], /Niemand|weit/);
  const vorTempo = an.length;
  ohr.chat('Gast', '!tempo');
  assert.equal(an.length, vorTempo, '!tempo ohne Zahl sendet nichts (sonst Pause)'); assert.match(ohr.gefluestert.at(-1)[1], /Tempo braucht eine Zahl/);
  ohr.chat('Gast', '!tempo 12');
  assert.equal(an.at(-1).typ, 'tempo');
  ohr.chat('Gast', '!quatsch');
  assert.match(ohr.gefluestert.at(-1)[1], /Unbekannt/);
});

test('Leitung: Sprechblasen nur in der Nähe und gebremst; Schlafende schleichen; Weggezogene gehen', async () => {
  const { welt, mc, l, weiter } = await aufbau({ spieler: 'Le' });
  const n = welt.state.npcs[0], f = l.figuren.get(n.id);
  const s = schnappschuss(welt.state); const b0 = s.bewohner.find((b) => b.id === n.id);
  mc.spieler.Le = { x: f.bot.pos.x + 500, z: f.bot.pos.z };
  l.empfange({ ...s, bewohner: s.bewohner.map((b) => (b === b0 ? { ...b, bubble: 'Fern.' } : b)) });
  assert.ok(!f.bot.gesagt.includes('Fern.'));
  mc.spieler.Le = { ...f.bot.pos };
  l.empfange({ ...s, bewohner: s.bewohner.map((b) => (b === b0 ? { ...b, bubble: 'Eins.', schlaeft: true } : b)) });
  l.empfange({ ...s, bewohner: s.bewohner.map((b) => (b === b0 ? { ...b, bubble: 'Zwei.', schlaeft: true } : b)) });
  assert.deepEqual(f.bot.gesagt.filter((t) => t !== 'Fern.'), ['Eins.']);
  assert.equal(f.bot.schleicht, true);
  weiter(5000);
  l.empfange({ ...s, bewohner: s.bewohner.map((b) => (b === b0 ? { ...b, bubble: 'Drei.' } : b)) });
  assert.equal(f.bot.gesagt.at(-1), 'Drei.');
  l.empfange({ ...s, bewohner: s.bewohner.filter((b) => b !== b0) });
  assert.equal(f.bot.weg, true);
  assert.equal(l.figuren.has(n.id), false);
});

test('Leitung: schaut Minecraft nur zu, schickt es keine Bewegungen', async () => {
  const { welt, mc, an, l } = await aufbau({ spieler: 'Le' });
  l.empfange({ typ: 'rolle', steuert: false });
  const vorher = an.length;
  mc.spieler.Le = kernZuMc(l.karte, welt.state.npcs[0].x, welt.state.npcs[0].y);
  l.takt();
  assert.equal(an.length, vorher);
});

test('Leitung: nach dem Beenden kommen keine neuen Bots mehr', async () => {
  const { welt, bots, l } = await aufbau();
  const vorher = bots.size;
  l.beenden();
  assert.ok([...bots.values()].every((b) => b.weg));
  l.empfange(schnappschuss(welt.state)); l.takt(); await null;
  assert.equal(bots.size, vorher);
});

test('kernAntwort: unterscheidet falschen Schlüssel (401), Sperre (429), erreichbar (101) und nicht erreichbar (0)', async () => {
  const { startWsServer } = await import('../src/bruecke/ws.js');
  const { kernAntwort } = await import('../minecraft/lib/leitung.js');
  const TOKEN = 'ein-langer-testschluessel-123';
  const s = await startWsServer({ port: 0, token: TOKEN, onVerbindung: () => {} });
  try {
    const adr = `ws://127.0.0.1:${s.port}`;
    assert.equal(await kernAntwort(adr, TOKEN), 101);
    assert.equal(await kernAntwort(adr, null), 401);
    for (let i = 0; i < 12; i++) await kernAntwort(adr, 'falsch');
    assert.equal(await kernAntwort(adr, TOKEN), 429);
  } finally { await s.close(); }
  assert.equal(await kernAntwort('ws://127.0.0.1:9', null, 500), 0);
});

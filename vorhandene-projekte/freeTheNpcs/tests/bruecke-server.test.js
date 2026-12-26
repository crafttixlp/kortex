// Server-Betrieb der Brücke: Schlüssel, Sperre, automatisches Speichern, Sicherheitskopie, Grundtempo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { startWsServer, schluesselAus } from '../src/bruecke/ws.js';
import { startDienst } from '../src/bruecke/dienst.js';
import { serialize, deserialize } from '../src/core/save.js';
import { neueWelt } from '../src/bruecke/protokoll.js';

const TOKEN = 'ein-langer-testschluessel-123';
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const ordner = () => mkdtempSync(join(tmpdir(), 'kleinfeld-'));
// Nackter Handshake; gibt den HTTP-Status zurück (101 = verbunden).
const handshake = (port, { pfad = '/', kopf = {} } = {}) => new Promise((ok, no) => {
  const req = request({ port, host: '127.0.0.1', path: pfad, headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': randomBytes(16).toString('base64'), ...kopf } });
  req.on('upgrade', (res, socket) => { socket.destroy(); ok(101); });
  req.on('response', (res) => { res.resume(); ok(res.statusCode); });
  req.on('error', (e) => (e.code === 'ECONNRESET' || e.code === 'HPE_INVALID_CONSTANT' ? ok(0) : no(e)));
  req.end();
});
// handshake liest Antworten ohne Body über 'response'; ws.js schreibt rohe Statuszeilen, das reicht dafür.
const offen = (ws) => new Promise((ok, no) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', () => no(new Error('ws-Fehler')), { once: true }); });

test('ohne Schlüssel startet die Brücke nur lokal; zu kurze Schlüssel gehen nicht', async () => {
  assert.throws(() => startWsServer({ port: 0, host: '0.0.0.0' }), /Schlüssel/);
  assert.throws(() => startWsServer({ port: 0, token: 'kurz' }), /16 Zeichen/);
  await assert.rejects(startDienst({ port: 0, host: '0.0.0.0', uhrAn: false }), /Schlüssel/);
});

test('Schlüssel aus Adresse oder Kopfzeile', () => {
  assert.equal(schluesselAus({ url: '/?token=abc', headers: {} }), 'abc');
  assert.equal(schluesselAus({ url: '/', headers: { authorization: 'Bearer xyz' } }), 'xyz');
  assert.equal(schluesselAus({ url: '/', headers: {} }), null);
});

test('mit Schlüssel: falsch oder fehlend wird abgewiesen, richtig kommt durch (auch von fremder Herkunft)', async () => {
  const s = await startWsServer({ port: 0, token: TOKEN, onVerbindung: () => {} });
  try {
    assert.equal(await handshake(s.port), 401);
    assert.equal(await handshake(s.port, { pfad: '/?token=falsch-falsch-falsch' }), 401);
    assert.equal(await handshake(s.port, { pfad: `/?token=${TOKEN}` }), 101);
    assert.equal(await handshake(s.port, { kopf: { authorization: `Bearer ${TOKEN}`, origin: 'https://irgendwo.example' } }), 101);
    const ws = new WebSocket(`ws://127.0.0.1:${s.port}/?token=${encodeURIComponent(TOKEN)}`);
    await offen(ws); ws.close();
  } finally { await s.close(); }
});

test('nach 10 falschen Schlüsseln wird die Adresse gesperrt, andere Adressen (hinter Umleiter) nicht', async () => {
  const s = await startWsServer({ port: 0, token: TOKEN, onVerbindung: () => {} });
  try {
    const boese = { 'x-forwarded-for': '203.0.113.9' };
    for (let i = 0; i < 10; i++) assert.equal(await handshake(s.port, { pfad: '/?token=xxxxxxxxxxxxxxxxxx', kopf: boese }), 401);
    assert.equal(await handshake(s.port, { pfad: `/?token=${TOKEN}`, kopf: boese }), 429);
    assert.equal(await handshake(s.port, { pfad: `/?token=${TOKEN}`, kopf: { 'x-forwarded-for': '198.51.100.1' } }), 101);
  } finally { await s.close(); }
});

test('zu viele Verbindungen: 503', async () => {
  const s = await startWsServer({ port: 0, maxVerbindungen: 1, onVerbindung: () => {} });
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${s.port}`); await offen(ws);
    assert.equal(await handshake(s.port), 503);
    ws.close();
  } finally { await s.close(); }
});

test('automatisches Speichern schreibt regelmäßig, die vorige Fassung bleibt als .bak', async () => {
  const datei = join(ordner(), 'stand.json');
  const d = await startDienst({ port: 0, datei, uhrAn: false, autoSpeichernMinuten: 0.001 });
  try {
    await warte(200);
    assert.ok(existsSync(datei), 'Spielstand fehlt');
    for (let i = 0; i < 20; i++) d.einSchritt();
    await warte(150);
    assert.ok(existsSync(`${datei}.bak`), 'Sicherheitskopie fehlt');
    assert.ok(deserialize(readFileSync(datei, 'utf8')).t > deserialize(readFileSync(`${datei}.bak`, 'utf8')).t - 1);
  } finally { await d.stop({ speichern: false }); }
});

test('kaputter Spielstand: die Sicherheitskopie wird geladen', async () => {
  const datei = join(ordner(), 'stand.json');
  const s = neueWelt(3); s.t += 777;
  writeFileSync(`${datei}.bak`, serialize(s));
  writeFileSync(datei, '{"halb');
  const zeilen = [];
  const d = await startDienst({ port: 0, datei, uhrAn: false, log: (t) => zeilen.push(t) });
  try {
    assert.equal(d.welt.state.t, s.t);
    assert.ok(zeilen.some((z) => z.startsWith('Sicherheitskopie geladen')));
  } finally { await d.stop({ speichern: false }); }
});

test('Grundtempo: gilt beim Start und wieder, wenn der letzte Client geht; "neu" sichert oder ist gesperrt', async () => {
  const datei = join(ordner(), 'stand.json');
  const grund = 1 / 480;
  const d = await startDienst({ port: 0, datei, uhrAn: false, startTempo: grund, token: TOKEN });
  try {
    assert.equal(d.welt.tempo, grund);
    const ws = new WebSocket(`ws://127.0.0.1:${d.port}/?token=${TOKEN}`);
    const antworten = []; ws.addEventListener('message', (e) => antworten.push(JSON.parse(e.data)));
    await offen(ws);
    ws.send(JSON.stringify({ typ: 'tempo', tempo: 12 }));
    ws.send(JSON.stringify({ typ: 'neu', startzahl: 4 }));
    await warte(300);
    assert.equal(d.welt.tempo, 12);
    assert.ok(existsSync(`${datei}.vor-neu`), 'altes Dorf nicht gesichert');
    ws.close(); await warte(150);
    assert.equal(d.clients, 0);
    assert.equal(d.welt.tempo, grund);
    // Echtzeit: 20 Schritte = 1 echte Sekunde = 1/60 Spielminute
    const t0 = d.welt.state.t; for (let i = 0; i < 20; i++) d.einSchritt();
    assert.ok(Math.abs(d.welt.state.t - t0 - 1 / 60) < 1e-6);
  } finally { await d.stop({ speichern: false }); }
  const d2 = await startDienst({ port: 0, uhrAn: false, erlaubeNeu: false });
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${d2.port}`);
    const antworten = []; ws.addEventListener('message', (e) => antworten.push(JSON.parse(e.data)));
    await offen(ws); ws.send(JSON.stringify({ typ: 'neu', startzahl: 4 })); await warte(200);
    assert.ok(antworten.some((a) => a.typ === 'fehler' && /neues Dorf/.test(a.grund)));
    ws.close();
  } finally { await d2.stop({ speichern: false }); }
});

// ---------- tools/serve.js (Webserver der Web-Ansicht) ----------
test('Webserver: Ansicht läuft, Fremdes und Geheimes nicht, kaputte Adresse beendet ihn nicht, /api/llm prüft Herkunft', async () => {
  const { spawn } = await import('node:child_process');
  const port = 20000 + Math.floor(Math.random() * 20000);
  const kind = spawn(process.execPath, ['tools/serve.js'], { env: { ...process.env, PORT: String(port), ANTHROPIC_API_KEY: '' }, stdio: 'ignore' });
  let tot = false; kind.on('exit', () => { tot = true; });
  const roh = (pfad, { methode = 'GET', kopf = {}, body } = {}) => new Promise((ok, no) => {
    const req = request({ port, host: '127.0.0.1', path: pfad, method: methode, headers: kopf });
    req.on('response', (res) => { res.resume(); res.on('end', () => ok(res.statusCode)); });
    req.on('error', no); req.end(body);
  });
  try {
    for (let i = 0; i < 50; i++) { try { await roh('/'); break; } catch { await warte(100); } }
    assert.equal(await roh('/'), 200);
    assert.equal(await roh('/index.html'), 200);
    assert.equal(await roh('/src/view2d/main.js'), 200);
    assert.equal(await roh('/src/core/sim.js'), 200);
    assert.equal(await roh('/%'), 400); // vorher: unbehandelter Fehler beendete den Server
    for (const p of ['/.git/config', '/.env', '/minecraft/einstellungen.json', '/spielstand.json', '/src/spielstand.json', '/node_modules/', '/deploy/kleinfeld.env.beispiel', '/src/..%2f.git/config', '/package.json']) assert.equal(await roh(p), 404, p);
    assert.equal(tot, false);
    const json = { 'content-type': 'application/json', host: `localhost:${port}` };
    assert.equal(await roh('/api/llm', { kopf: { host: `localhost:${port}` } }), 200);
    assert.equal(await roh('/api/llm', { kopf: { host: 'boese.example' } }), 403); // DNS-Rebinding
    assert.equal(await roh('/api/llm', { kopf: { host: `localhost:${port}`, origin: 'http://boese.example' } }), 403);
    assert.equal(await roh('/api/llm', { methode: 'POST', kopf: { ...json, origin: 'http://boese.example' }, body: '{"prompt":"x"}' }), 403);
    assert.equal(await roh('/api/llm', { methode: 'POST', kopf: { host: `localhost:${port}`, 'content-type': 'text/plain' }, body: '{"prompt":"x"}' }), 415);
    assert.equal(await roh('/api/llm', { methode: 'POST', kopf: { ...json, origin: `http://localhost:${port}` }, body: '{"prompt":"x"}' }), 503); // gleiche Herkunft, aber kein Schlüssel
  } finally { kind.kill(); }
});

test('der Platzhalter-Schlüssel aus der Beispieldatei wird abgelehnt', async () => {
  const beispiel = readFileSync(new URL('../deploy/kleinfeld.env.beispiel', import.meta.url), 'utf8');
  const platzhalter = beispiel.match(/^BRUECKE_TOKEN=(.+)$/m)[1];
  assert.ok(platzhalter.length >= 16, 'besteht die Längenprüfung, darum die eigene Prüfung');
  assert.throws(() => startWsServer({ port: 0, host: '0.0.0.0', token: platzhalter }), /Platzhalter/);
  assert.throws(() => startWsServer({ port: 0, token: platzhalter.toLowerCase() }), /Platzhalter/);
  assert.match(beispiel, /Platzhalter/);
});

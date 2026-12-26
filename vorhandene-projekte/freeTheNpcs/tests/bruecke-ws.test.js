import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { randomBytes, createHash } from 'node:crypto';
import { startWsServer } from '../src/bruecke/ws.js';
import { startDienst } from '../src/bruecke/dienst.js';

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const nachricht = (ws) => new Promise((ok, no) => { ws.addEventListener('message', (e) => ok(e.data), { once: true }); ws.addEventListener('error', () => no(new Error('ws-Fehler')), { once: true }); });
const offen = (ws) => new Promise((ok, no) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', () => no(new Error('ws-Fehler')), { once: true }); });
const geschlossen = (ws) => new Promise((ok) => ws.addEventListener('close', (e) => ok(e), { once: true }));

// Echo-Server: schickt jede Nachricht zurück.
async function echoServer(opt = {}) {
  return startWsServer({ port: 0, ...opt, onVerbindung: (c) => c.on('nachricht', (t) => c.send(t)) });
}

test('Handshake, Hin- und Rückweg, Umlaute', async () => {
  const s = await echoServer();
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${s.port}`);
    await offen(ws);
    const p = nachricht(ws); ws.send('{"typ":"test","text":"Grüße aus Kleinfeld ☀"}');
    assert.equal(await p, '{"typ":"test","text":"Grüße aus Kleinfeld ☀"}');
    ws.close();
  } finally { await s.close(); }
});

test('große Nachricht über 64 KB geht hin und zurück', async () => {
  const s = await echoServer();
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${s.port}`);
    await offen(ws);
    const gross = 'ä'.repeat(100_000) + 'x'.repeat(100_000);
    const p = nachricht(ws); ws.send(gross);
    assert.equal(await p, gross);
    ws.close();
  } finally { await s.close(); }
});

test('Nachricht über dem Limit trennt die Verbindung mit 1009', async () => {
  const s = await echoServer({ maxBytes: 1000 });
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${s.port}`);
    await offen(ws);
    const zu = geschlossen(ws); ws.send('x'.repeat(5000));
    assert.equal((await zu).code, 1009);
  } finally { await s.close(); }
});

test('Close: Client schließt, Server räumt auf', async () => {
  const s = await echoServer();
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${s.port}`);
    await offen(ws);
    assert.equal(s.verbindungen.size, 1);
    const zu = geschlossen(ws); ws.close(1000, 'tschüss');
    assert.equal((await zu).code, 1000);
    await warte(50);
    assert.equal(s.verbindungen.size, 0);
  } finally { await s.close(); }
});

test('von Hand gebauter Client: maskierte Frames, Fragmente, Ping/Pong, 16- und 64-Bit-Längen', async () => {
  const s = await echoServer();
  const sock = connect(s.port, '127.0.0.1');
  try {
    await new Promise((r) => sock.once('connect', r));
    const key = randomBytes(16).toString('base64');
    sock.write(`GET / HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    let buf = Buffer.alloc(0);
    sock.on('data', (d) => { buf = Buffer.concat([buf, d]); });
    const bis = async (f) => { for (let i = 0; i < 100 && !f(); i++) await warte(20); assert.ok(f(), 'Antwort kam nicht'); };
    await bis(() => buf.includes('\r\n\r\n'));
    const kopf = buf.subarray(0, buf.indexOf('\r\n\r\n')).toString();
    assert.match(kopf, /101 Switching Protocols/);
    assert.ok(kopf.includes(createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')));
    buf = buf.subarray(buf.indexOf('\r\n\r\n') + 4);

    const bau = (op, nutz, fin = true) => {
      const maske = randomBytes(4), n = nutz.length;
      const kopf = n < 126 ? Buffer.from([(fin ? 0x80 : 0) | op, 0x80 | n]) : n < 65536 ? Buffer.from([(fin ? 0x80 : 0) | op, 0x80 | 126, n >> 8, n & 255]) : (() => { const k = Buffer.alloc(10); k[0] = (fin ? 0x80 : 0) | op; k[1] = 0x80 | 127; k.writeBigUInt64BE(BigInt(n), 2); return k; })();
      return Buffer.concat([kopf, maske, Buffer.from(nutz.map((b, i) => b ^ maske[i & 3]))]);
    };
    const lies = async () => { // ein unmaskierter Server-Frame
      await bis(() => buf.length >= 2);
      let len = buf[0 + 1] & 127, pos = 2;
      if (len === 126) { await bis(() => buf.length >= 4); len = buf.readUInt16BE(2); pos = 4; }
      else if (len === 127) { await bis(() => buf.length >= 10); len = Number(buf.readBigUInt64BE(2)); pos = 10; }
      await bis(() => buf.length >= pos + len);
      const r = { op: buf[0] & 15, fin: !!(buf[0] & 128), nutz: buf.subarray(pos, pos + len) };
      buf = buf.subarray(pos + len); return r;
    };

    sock.write(bau(1, Buffer.from('hallo')));
    assert.equal((await lies()).nutz.toString(), 'hallo');
    sock.write(bau(1, Buffer.from('ein '), false)); // fragmentiert, dazwischen ein Ping
    sock.write(bau(9, Buffer.from('p')));
    sock.write(bau(0, Buffer.from('zwei '), false));
    sock.write(bau(0, Buffer.from('drei'), true));
    const pong = await lies(); assert.equal(pong.op, 10); assert.equal(pong.nutz.toString(), 'p');
    assert.equal((await lies()).nutz.toString(), 'ein zwei drei');
    const mittel = Buffer.from('m'.repeat(300)); sock.write(bau(1, mittel));
    assert.equal((await lies()).nutz.length, 300);
    const gross = Buffer.from('g'.repeat(70_000)); sock.write(bau(1, gross));
    assert.equal((await lies()).nutz.length, 70_000);
    sock.write(bau(8, Buffer.from([0x03, 0xe8])));
    const zu = await lies(); assert.equal(zu.op, 8); assert.equal(zu.nutz.readUInt16BE(0), 1000);
  } finally { sock.destroy(); await s.close(); }
});

test('unmaskierter Client-Frame führt zur Trennung mit 1002', async () => {
  const s = await echoServer();
  const sock = connect(s.port, '127.0.0.1');
  try {
    await new Promise((r) => sock.once('connect', r));
    sock.write(`GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    let buf = Buffer.alloc(0); sock.on('data', (d) => { buf = Buffer.concat([buf, d]); });
    await warte(100);
    buf = Buffer.alloc(0);
    sock.write(Buffer.from([0x81, 0x02, 0x68, 0x69])); // unmaskierter Text "hi"
    await warte(150);
    assert.equal(buf[0], 0x88); assert.equal(buf.readUInt16BE(2), 1002);
  } finally { sock.destroy(); await s.close(); }
});

test('fremde Herkunft (Origin) wird abgewiesen, normales HTTP bekommt 426', async () => {
  const s = await echoServer();
  try {
    const r = await fetch(`http://127.0.0.1:${s.port}/`);
    assert.equal(r.status, 426);
    const sock = connect(s.port, '127.0.0.1');
    await new Promise((r2) => sock.once('connect', r2));
    let buf = ''; sock.on('data', (d) => { buf += d; });
    sock.write(`GET / HTTP/1.1\r\nHost: x\r\nOrigin: http://boese.example\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    await warte(150);
    assert.match(buf, /400 Bad Request/); sock.destroy();
  } finally { await s.close(); }
});

test('Dienst: hallo und stand kommen an, nur der erste Client steuert', async () => {
  const d = await startDienst({ port: 0, seed: 2 });
  try {
    const a = new WebSocket(`ws://127.0.0.1:${d.port}`), got = [];
    a.addEventListener('message', (e) => got.push(JSON.parse(e.data)));
    await offen(a); await warte(400);
    assert.deepEqual(got.slice(0, 2).map((m) => m.typ), ['hallo', 'rolle']);
    assert.equal(got[1].steuert, true);
    assert.ok(got.filter((m) => m.typ === 'stand').length >= 2);
    const b = new WebSocket(`ws://127.0.0.1:${d.port}`);
    const antw = []; b.addEventListener('message', (e) => antw.push(JSON.parse(e.data)));
    await offen(b); await warte(100);
    b.send(JSON.stringify({ typ: 'tempo', tempo: 4 })); b.send('kein json'); await warte(150);
    assert.equal(antw.filter((m) => m.typ === 'fehler').length, 2);
    assert.equal(d.welt.tempo, 1);
    a.send(JSON.stringify({ typ: 'tempo', tempo: 4 })); await warte(150);
    assert.equal(d.welt.tempo, 4);
    a.close(); b.close(); await warte(50);
  } finally { await d.stop({ speichern: false }); }
});

test('abgelehnter Handshake (401) plus Verbindungs-Reset lässt den Server am Leben', async () => {
  const s = await startWsServer({ port: 0, token: 'ein-langer-geheimer-schluessel', onVerbindung: () => {} });
  try {
    for (let i = 0; i < 3; i++) {
      const sock = connect(s.port, '127.0.0.1');
      sock.on('error', () => {});
      await new Promise((r) => sock.once('connect', r));
      let buf = ''; sock.on('data', (d) => { buf += d; });
      sock.write(`GET /?token=falsch HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
      if (i === 0) { sock.resetAndDestroy(); await warte(150); continue; } // Reset noch bevor die Ablehnung ankommt
      await warte(100);
      assert.match(buf, /401 Unauthorized/);
      sock.resetAndDestroy();
      await warte(100);
    }
    const r = await fetch(`http://127.0.0.1:${s.port}/`); // lebt noch
    assert.equal(r.status, 426);
  } finally { await s.close(); }
});

test('endlos viele leere Fortsetzungsframes werden gedeckelt: Trennung mit 1008', async () => {
  const s = await echoServer();
  const sock = connect(s.port, '127.0.0.1');
  try {
    await new Promise((r) => sock.once('connect', r));
    sock.write(`GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    let buf = Buffer.alloc(0); sock.on('data', (d) => { buf = Buffer.concat([buf, d]); });
    await warte(100);
    buf = Buffer.alloc(0);
    const leer = (op) => Buffer.from([op, 0x80, 1, 2, 3, 4]); // fin=0, Länge 0, maskiert
    const teile = [leer(0x01)]; for (let i = 0; i < 1100; i++) teile.push(leer(0x00));
    sock.write(Buffer.concat(teile));
    await warte(200);
    assert.equal(buf[0], 0x88); assert.equal(buf.readUInt16BE(2), 1008);
  } finally { sock.destroy(); await s.close(); }
});

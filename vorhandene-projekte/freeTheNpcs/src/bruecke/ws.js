// Minimaler WebSocket-Server nach RFC 6455, nur mit node:http und node:crypto.
// Bindet standardmäßig nur an 127.0.0.1: von außerhalb dieses Rechners kommt niemand heran.
// Für den Server-Betrieb: host (z. B. '0.0.0.0') plus Schlüssel (token). Ohne Schlüssel startet er nur auf diesem Rechner.
import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { EventEmitter } from 'node:events';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
export const MAX_EINGEHEND = 1024 * 1024; // 1 MB pro Nachricht
const MAX_AUSGANG_PUFFER = 4 * 1024 * 1024; // wer so weit hinterherhinkt, bekommt Zwischenstände nicht mehr
const MAX_AUSGANG_HART = 16 * 1024 * 1024; // wer noch weiter hinterherhinkt (liest nicht), wird getrennt, auch bei "wichtigen" Nachrichten
const MAX_TEILE = 1024; // Frames je Nachricht (leere Fortsetzungen zählen Bytes nicht, aber Speicher)
const decoder = new TextDecoder('utf-8', { fatal: true });
export const MIN_SCHLUESSEL = 16; // so lang muss ein Schlüssel mindestens sein
export const PLATZHALTER_SCHLUESSEL = 'HIER-DEN-SCHLUESSEL-EINTRAGEN'; // Wert aus deploy/kleinfeld.env.beispiel: besteht die Länge, ist aber öffentlich bekannt
export const istPlatzhalter = (t) => String(t).trim().toUpperCase() === PLATZHALTER_SCHLUESSEL;
const SPERRE_NACH = 10, SPERRE_MS = 10 * 60 * 1000; // 10 falsche Schlüssel von einer Adresse: 10 Minuten gesperrt

export const istLokal = (host) => ['127.0.0.1', 'localhost', '::1'].includes(host);
const sha = (t) => createHash('sha256').update(String(t)).digest();
const gleich = (a, b) => timingSafeEqual(sha(a), sha(b)); // Vergleich ohne Zeitverrat

// Schlüssel aus der Anfrage: ?token=… in der Adresse oder Kopfzeile "Authorization: Bearer …".
export function schluesselAus(req) {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && /^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, '').trim();
  try { return new URL(req.url ?? '/', 'http://x').searchParams.get('token'); } catch { return null; }
}

// Baut einen Frame (Server → Client, nie maskiert).
export function frame(opcode, payload = Buffer.alloc(0)) {
  const len = payload.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | opcode, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | opcode; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | opcode; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, payload]);
}

// Eine Verbindung. Ereignisse: 'nachricht' (Text), 'close'.
class Verbindung extends EventEmitter {
  constructor(socket, maxBytes) {
    super();
    this.socket = socket; this.maxBytes = maxBytes;
    this.puffer = Buffer.alloc(0); this.teile = []; this.teileBytes = 0; this.teileOp = 0;
    this.offen = true; this.schliessenGesendet = false;
    socket.on('data', (d) => this.#daten(d));
    socket.on('error', () => this.#ende());
    socket.on('close', () => this.#ende());
  }
  // Textnachricht senden. Gibt false zurück, wenn nichts gesendet wurde (geschlossen oder Empfänger zu langsam).
  send(text, { wichtig = true } = {}) {
    if (!this.offen || this.schliessenGesendet) return false;
    if (!wichtig && this.socket.writableLength > MAX_AUSGANG_PUFFER) return false;
    if (this.socket.writableLength > MAX_AUSGANG_HART) { this.#ende(); return false; } // liest nicht mehr: nicht weiter anhäufen
    this.socket.write(frame(1, Buffer.from(text, 'utf8')));
    return true;
  }
  close(code = 1000, grund = '') {
    if (!this.offen || this.schliessenGesendet) return;
    this.schliessenGesendet = true;
    const g = Buffer.from(grund, 'utf8').subarray(0, 120);
    const p = Buffer.alloc(2 + g.length); p.writeUInt16BE(code, 0); g.copy(p, 2);
    this.socket.end(frame(8, p));
    setTimeout(() => this.socket.destroy(), 1000).unref();
  }
  #ende() {
    if (!this.offen) return;
    this.offen = false;
    this.socket.destroy();
    this.emit('close');
  }
  #fehler(code, grund) { this.close(code, grund); this.puffer = Buffer.alloc(0); }
  #daten(d) {
    if (!this.offen || this.schliessenGesendet) return;
    this.puffer = this.puffer.length ? Buffer.concat([this.puffer, d]) : d;
    while (this.offen && !this.schliessenGesendet && this.#einFrame()) { /* weiter, solange vollständige Frames da sind */ }
  }
  // Liest höchstens einen vollständigen Frame; true, wenn einer verarbeitet wurde.
  #einFrame() {
    const b = this.puffer;
    if (b.length < 2) return false;
    const fin = (b[0] & 0x80) !== 0, rsv = b[0] & 0x70, op = b[0] & 0x0f, maskiert = (b[1] & 0x80) !== 0;
    let len = b[1] & 0x7f, pos = 2;
    if (rsv) { this.#fehler(1002, 'RSV-Bits nicht erlaubt'); return false; }
    if (!maskiert) { this.#fehler(1002, 'Client-Frames müssen maskiert sein'); return false; }
    if (len === 126) { if (b.length < 4) return false; len = b.readUInt16BE(2); pos = 4; }
    else if (len === 127) {
      if (b.length < 10) return false;
      const big = b.readBigUInt64BE(2);
      if (big > BigInt(this.maxBytes)) { this.#fehler(1009, 'Nachricht zu groß'); return false; }
      len = Number(big); pos = 10;
    }
    if (len > this.maxBytes) { this.#fehler(1009, 'Nachricht zu groß'); return false; }
    if (op >= 8 && (!fin || len > 125)) { this.#fehler(1002, 'ungültiger Steuerframe'); return false; }
    if (b.length < pos + 4 + len) return false;
    const maske = b.subarray(pos, pos + 4), nutz = Buffer.alloc(len);
    for (let i = 0; i < len; i++) nutz[i] = b[pos + 4 + i] ^ maske[i & 3];
    this.puffer = b.subarray(pos + 4 + len);
    this.#frame(fin, op, nutz);
    return true;
  }
  #frame(fin, op, nutz) {
    if (op === 8) { // Close: Echo und Ende
      const code = nutz.length >= 2 ? nutz.readUInt16BE(0) : 1005;
      this.close(code === 1005 ? 1000 : code);
      return;
    }
    if (op === 9) { if (this.offen) this.socket.write(frame(10, nutz)); return; } // Ping → Pong
    if (op === 10) return; // Pong: nichts zu tun
    if (op === 1 || op === 2) {
      if (this.teileOp) { this.#fehler(1002, 'neue Nachricht mitten in einer fragmentierten'); return; }
      this.teileOp = op;
    } else if (op === 0) {
      if (!this.teileOp) { this.#fehler(1002, 'Fortsetzung ohne Anfang'); return; }
    } else { this.#fehler(1002, 'unbekannter Opcode'); return; }
    this.teileBytes += nutz.length;
    if (this.teileBytes > this.maxBytes) { this.#fehler(1009, 'Nachricht zu groß'); return; }
    if (this.teile.length >= MAX_TEILE) { this.#fehler(1008, 'zu viele Teile in einer Nachricht'); return; }
    this.teile.push(nutz);
    if (!fin) return;
    const op0 = this.teileOp, ganz = Buffer.concat(this.teile);
    this.teile = []; this.teileBytes = 0; this.teileOp = 0;
    if (op0 === 2) { this.#fehler(1003, 'nur Textnachrichten'); return; }
    let text;
    try { text = decoder.decode(ganz); } catch { this.#fehler(1007, 'kein gültiges UTF-8'); return; }
    this.emit('nachricht', text);
  }
}

// Startet den Server. Gibt { port, verbindungen, close() } zurück; neue Verbindungen kommen über onVerbindung.
export function startWsServer({ port = 8765, host = '127.0.0.1', token = null, maxVerbindungen = 32, onVerbindung, maxBytes = MAX_EINGEHEND } = {}) {
  if (token != null && String(token).length < MIN_SCHLUESSEL) throw new Error(`Der Schlüssel muss mindestens ${MIN_SCHLUESSEL} Zeichen lang sein.`);
  if (token != null && istPlatzhalter(token)) throw new Error('Der Schlüssel ist noch der Platzhalter aus der Beispieldatei. Eigenen Schlüssel erzeugen: openssl rand -hex 24');
  if (!istLokal(host) && !token) throw new Error('Ohne Schlüssel (BRUECKE_TOKEN) lauscht die Brücke nur auf 127.0.0.1.');
  const verbindungen = new Set();
  const fehlversuche = new Map(); // Adresse → { n, bis }
  const ablehnen = (socket, status) => socket.end(`HTTP/1.1 ${status}\r\nconnection: close\r\n\r\n`);
  const server = createServer((req, res) => { res.writeHead(426, { 'content-type': 'text/plain; charset=utf-8', upgrade: 'websocket' }).end('Hier spricht nur WebSocket.\n'); });
  server.on('upgrade', (req, socket) => {
    socket.on('error', () => socket.destroy()); // abgelehnter Handshake + Reset darf nichts werfen (Verbindung setzt später eigene Listener)
    const key = req.headers['sec-websocket-key'];
    const origin = req.headers.origin;
    // Hinter einem Umleiter auf demselben Rechner (Caddy, nginx) zählt die echte Adresse aus X-Forwarded-For.
    const direkt = req.socket.remoteAddress ?? '?';
    const weiter = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim();
    const adresse = weiter && /^(::ffff:)?127\.|^::1$/.test(direkt) ? weiter : direkt;
    if (token) {
      const f = fehlversuche.get(adresse);
      if (f && f.bis > Date.now()) { ablehnen(socket, '429 Too Many Requests'); return; }
      const s = schluesselAus(req);
      if (!s || !gleich(s, token)) {
        const n = (f && f.bis > Date.now() - SPERRE_MS ? f.n : 0) + 1;
        fehlversuche.set(adresse, { n, bis: n >= SPERRE_NACH ? Date.now() + SPERRE_MS : Date.now() });
        if (fehlversuche.size > 10000) fehlversuche.clear();
        ablehnen(socket, '401 Unauthorized'); return;
      }
      fehlversuche.delete(adresse);
    }
    if (verbindungen.size >= maxVerbindungen) { ablehnen(socket, '503 Service Unavailable'); return; }
    let herkunftOk = true;
    if (origin && !token) { try { const h = new URL(origin).hostname; herkunftOk = h === 'localhost' || h === '127.0.0.1' || h === '[::1]'; } catch { herkunftOk = false; } }
    if (req.headers.upgrade?.toLowerCase() !== 'websocket' || !key || req.headers['sec-websocket-version'] !== '13' || !herkunftOk) {
      socket.end('HTTP/1.1 400 Bad Request\r\nconnection: close\r\n\r\n'); return;
    }
    const accept = createHash('sha1').update(key + GUID).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\nsec-websocket-accept: ${accept}\r\n\r\n`);
    socket.setNoDelay(true);
    socket.setKeepAlive(true, 30_000); // tote Verbindungen übers Internet bemerken
    const v = new Verbindung(socket, maxBytes);
    verbindungen.add(v);
    v.on('close', () => verbindungen.delete(v));
    onVerbindung?.(v);
  });
  return new Promise((ok, fehler) => {
    server.once('error', fehler);
    server.listen(port, host, () => ok({
      port: server.address().port, verbindungen,
      close: () => new Promise((fertig) => {
        for (const v of verbindungen) v.socket.destroy();
        server.close(() => fertig()); server.closeAllConnections?.();
      }),
    }));
  });
}

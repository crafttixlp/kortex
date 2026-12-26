// Kleiner Webserver zum Ausprobieren: `npm start`, dann http://localhost:8080 öffnen.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
const port = Number(process.env.PORT) || 8080;

const json = (res, code, obj) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(obj));
const MAX_BODY = 8 * 1024;

// Der Schlüssel bleibt hier auf dem Server; der Browser schickt nur Text an /api/llm.
async function readBody(req) {
  let size = 0; const parts = [];
  for await (const c of req) { size += c.length; if (size > MAX_BODY) return null; parts.push(c); }
  return Buffer.concat(parts).toString('utf8');
}
// Nur Anfragen von dieser Seite selbst: Host ist localhost (gegen DNS-Rebinding), Origin fehlt oder gehört zum selben Host (gegen fremde Webseiten).
function herkunftOk(req) {
  try {
    const host = new URL(`http://${req.headers.host ?? ''}`);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host.hostname)) return false;
    const o = req.headers.origin;
    return o === undefined || new URL(o).host === host.host;
  } catch { return false; }
}
async function llm(req, res) {
  if (!herkunftOk(req)) return json(res, 403, { error: 'Herkunft nicht erlaubt' });
  if (req.method === 'GET') return json(res, 200, { available: Boolean(process.env.ANTHROPIC_API_KEY) });
  if (req.method !== 'POST') return json(res, 405, { error: 'Methode nicht erlaubt' });
  if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) return json(res, 415, { error: 'Content-Type muss application/json sein' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json(res, 503, { error: 'kein Schlüssel' });
  const raw = await readBody(req);
  if (raw === null) return json(res, 413, { error: 'Anfrage zu groß' });
  let q;
  try { q = JSON.parse(raw); } catch { return json(res, 400, { error: 'ungültiges JSON' }); }
  if (typeof q.prompt !== 'string' || !q.prompt || (q.system != null && typeof q.system !== 'string')) return json(res, 400, { error: 'prompt fehlt' });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.LLM_MODEL || 'claude-haiku-5-5', max_tokens: Math.min(Number(q.maxTokens) || 60, 200), system: q.system || undefined, messages: [{ role: 'user', content: q.prompt }] }),
    });
    if (!r.ok) return json(res, 502, { error: `Sprachmodell antwortet mit ${r.status}` });
    const j = await r.json();
    json(res, 200, { text: j.content?.find((b) => b.type === 'text')?.text ?? '', inputTokens: j.usage?.input_tokens ?? 0, outputTokens: j.usage?.output_tokens ?? 0 });
  } catch {
    json(res, 502, { error: 'Sprachmodell nicht erreichbar' });
  }
}

// Ausgeliefert wird nur die Web-Ansicht: index.html, src/ und prototype/. Alles andere (.git, .env, node_modules, deploy/,
// minecraft/einstellungen.json, Spielstände …) gibt es hier nicht; Punkt-Dateien und Spielstände auch nicht in erlaubten Ordnern.
const erlaubt = (path) => {
  const teile = path.split('/').filter(Boolean);
  if (path === '/' || path === '/index.html') return true;
  if (!['src', 'prototype'].includes(teile[0])) return false;
  return !teile.some((t) => t.startsWith('.') || t === 'node_modules' || /^spielstand/i.test(t));
};

createServer(async (req, res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end('Ungültige Adresse'); return; }
  if (path.includes('\0')) { res.writeHead(400).end('Ungültige Adresse'); return; }
  if (path === '/api/llm') return llm(req, res);
  if (!erlaubt(path)) { res.writeHead(404).end('Nicht gefunden'); return; }
  const file = normalize(join(root, path === '/' ? 'index.html' : path));
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Nicht gefunden');
  }
}).listen(port, "127.0.0.1", () => console.log(`Kleinfeld läuft auf http://localhost:${port}`));

// Startet den Simulationskern und den WebSocket-Server für die Ansichten (Minecraft): `npm run bruecke`.
// Optionen als Argumente oder Umgebungsvariablen:
//   --port 8765 (BRUECKE_PORT)   --startzahl 1 (STARTZAHL)   --datei spielstand.json (SPIELSTAND)
//   --host 127.0.0.1 (BRUECKE_HOST)   --autospeichern 5 (AUTOSPEICHERN, Minuten, 0 = aus)
//   --tempo 1 (BRUECKE_TEMPO, Zahl oder "echtzeit")   --ohne-neu (BRUECKE_OHNE_NEU=1)
//   Entdecken (Kern: src/core/entdecken/): BRUECKE_ENTDECKEN=an, Hände der Ansicht: BRUECKE_HAENDE=ansicht, Eigensinn abschalten: BRUECKE_EIGENSINN=aus
//   Schlüssel nur als Umgebungsvariable BRUECKE_TOKEN (Pflicht, sobald host nicht 127.0.0.1 ist).
// Server-Betrieb: docs/SERVER.md.
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { startDienst } from '../src/bruecke/dienst.js';
import { istLokal, istPlatzhalter, MIN_SCHLUESSEL } from '../src/bruecke/ws.js';
import { MINUTEN_PRO_SEKUNDE } from '../src/bruecke/protokoll.js';

const args = process.argv.slice(2);
const opt = (name, env, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : process.env[env] ?? fallback;
};
const fehler = (t) => { console.error(t); process.exit(1); };
if (args.includes('--hilfe') || args.includes('--help')) {
  console.log('Aufruf: npm run bruecke -- [--port 8765] [--startzahl 1] [--datei spielstand.json] [--host 0.0.0.0] [--autospeichern 5] [--tempo 1|echtzeit] [--ohne-neu]');
  console.log('Schlüssel für den Server-Betrieb: Umgebungsvariable BRUECKE_TOKEN (mindestens 16 Zeichen). Anleitung: docs/SERVER.md');
  process.exit(0);
}
const port = Number(opt('port', 'BRUECKE_PORT', 8765));
const seed = Number(opt('startzahl', 'STARTZAHL', 1));
const datei = resolve(opt('datei', 'SPIELSTAND', 'spielstand.json'));
const host = String(opt('host', 'BRUECKE_HOST', '127.0.0.1'));
const token = process.env.BRUECKE_TOKEN || null;
const autoSpeichernMinuten = Number(opt('autospeichern', 'AUTOSPEICHERN', 5));
const tempoText = String(opt('tempo', 'BRUECKE_TEMPO', '1'));
const startTempo = tempoText === 'echtzeit' ? 1 / (60 * MINUTEN_PRO_SEKUNDE) : Number(tempoText);
const entdecken = process.env.BRUECKE_ENTDECKEN || null;
const haende = process.env.BRUECKE_HAENDE || null;
const eigensinn = process.env.BRUECKE_EIGENSINN || 'an'; // Im Spiel haben die Bewohner Eigensinn (Standard an); BRUECKE_EIGENSINN=aus schaltet ihn ab (docs/GEHIRN.md)
const erlaubeNeu = !(args.includes('--ohne-neu') || process.env.BRUECKE_OHNE_NEU === '1');
if (!Number.isInteger(port) || port < 0 || port > 65535) fehler('Der Port muss eine Zahl von 0 bis 65535 sein.');
if (!Number.isInteger(seed) || seed < 0) fehler('Die Startzahl muss eine ganze Zahl sein.');
if (!Number.isFinite(autoSpeichernMinuten) || autoSpeichernMinuten < 0) fehler('autospeichern muss eine Zahl von Minuten sein (0 = aus).');
if (!Number.isFinite(startTempo) || startTempo < 0 || startTempo > 60) fehler('tempo muss eine Zahl von 0 bis 60 sein oder "echtzeit".');
if (entdecken && entdecken !== 'an' && entdecken !== 'aus') fehler('BRUECKE_ENTDECKEN muss "an" oder "aus" sein.');
if (eigensinn && eigensinn !== 'an' && eigensinn !== 'aus') fehler('BRUECKE_EIGENSINN muss "an" oder "aus" sein.');
if (haende && haende !== 'ansicht' && haende !== 'kern') fehler('BRUECKE_HAENDE muss "ansicht" oder "kern" sein.');
if (token && token.length < MIN_SCHLUESSEL) fehler(`BRUECKE_TOKEN ist zu kurz: mindestens ${MIN_SCHLUESSEL} Zeichen.`);
if (token && istPlatzhalter(token)) fehler('BRUECKE_TOKEN ist noch der Platzhalter aus der Beispieldatei. Eigenen Schlüssel erzeugen: openssl rand -hex 24');
if (!istLokal(host) && !token) fehler(`Für --host ${host} braucht es einen Schlüssel: BRUECKE_TOKEN setzen (siehe docs/SERVER.md).`);

const zeit = () => new Date().toLocaleString('de-DE');
const log = (t) => console.log(`[${zeit()}] ${t}`);
let dienst;
try {
  dienst = await startDienst({ port, host, token, seed, datei, log, autoSpeichernMinuten, startTempo, erlaubeNeu, entdecken, haende, eigensinn });
} catch (e) {
  fehler(e.code === 'EADDRINUSE' ? `Port ${port} ist schon belegt. Läuft die Brücke vielleicht schon? Sonst: npm run bruecke -- --port 8766` : `Start fehlgeschlagen: ${e.message}`);
}
const zeigHost = istLokal(host) ? '127.0.0.1' : host;
console.log(`Kern läuft auf ws://${zeigHost}:${dienst.port}${token ? ' (mit Schlüssel)' : ''}`);
console.log(`Spielstand-Datei: ${datei}${autoSpeichernMinuten > 0 ? `, automatisch alle ${autoSpeichernMinuten} Minuten gesichert` : ''}`);
if (istLokal(host)) console.log('Jetzt eine Ansicht verbinden (z. B. Minecraft: Ordner minecraft, npm start). Beenden mit Strg+C.');

let beendet = false;
const beenden = async () => {
  if (beendet) return; beendet = true;
  log('Beende und speichere ...');
  await dienst.stop();
  process.exit(0);
};
process.on('SIGINT', beenden);
process.on('SIGTERM', beenden);
// Absturz: den Stand NICHT speichern (er könnte halb verändert sein), nur eine Notiz daneben schreiben und
// mit Fehlercode enden. systemd oder Docker starten neu und laden die letzte automatische Sicherung.
const absturz = (e) => {
  console.error(`[${zeit()}] Absturz: ${e?.stack ?? e}`);
  try { writeFileSync(`${datei}.absturz.txt`, `${new Date().toISOString()}\n${e?.stack ?? e}\n`); } catch { /* egal */ }
  process.exit(1);
};
process.on('uncaughtException', absturz);
process.on('unhandledRejection', absturz);

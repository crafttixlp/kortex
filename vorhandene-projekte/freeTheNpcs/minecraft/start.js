// Startet die Minecraft-Ansicht: verbindet sich mit dem Kern (npm run bruecke) und schickt je Bewohner einen Bot
// auf einen Minecraft-Server. Aufruf im Ordner minecraft: npm start  (Anleitung: docs/MINECRAFT.md)
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { erzeugeLeitung, kernAntwort } from './lib/leitung.js';

const hier = dirname(fileURLToPath(import.meta.url));
const datei = resolve(process.argv[2] ?? (existsSync(resolve(hier, 'einstellungen.json')) ? resolve(hier, 'einstellungen.json') : resolve(hier, 'einstellungen.beispiel.json')));
let einstellungen;
try { einstellungen = JSON.parse(readFileSync(datei, 'utf8')); }
catch (e) { console.error(`Einstellungen nicht lesbar (${datei}): ${e.message}`); process.exit(1); }
const server = { host: '127.0.0.1', port: 25565, version: false, ...einstellungen.server };
const kern = { adresse: 'ws://127.0.0.1:8765', ...einstellungen.kern };
const schluessel = process.env.BRUECKE_TOKEN || kern.schluessel || null;

let botFabrik;
try { ({ botFabrik } = await import('./lib/mineflayer-bot.js')); }
catch { console.error('Mineflayer fehlt. Im Ordner "minecraft" einmal "npm install" ausführen.'); process.exit(1); }

const log = (t) => console.log(`[${new Date().toLocaleTimeString('de-DE')}] ${t}`);
log(`Einstellungen: ${datei}`);
log(`Minecraft-Server: ${server.host}:${server.port}`);

let ws = null, leitung = null;
const senden = (obj) => { if (ws?.readyState === 1) ws.send(JSON.stringify(obj)); };
const fabrik = botFabrik(server, log);

function verbinde() {
  const url = new URL(kern.adresse);
  if (schluessel) url.searchParams.set('token', schluessel);
  ws = new WebSocket(url);
  ws.addEventListener('open', () => {
    log(`Mit dem Kern verbunden (${kern.adresse}).`);
    leitung = erzeugeLeitung({ senden, erzeugeBot: fabrik, einstellungen, log });
  });
  ws.addEventListener('message', (ev) => { try { leitung?.empfange(JSON.parse(ev.data)); } catch (e) { log(`Nachricht vom Kern nicht verstanden: ${e.message}`); } });
  ws.addEventListener('close', () => {
    if (leitung) { log('Verbindung zum Kern verloren. Bots gehen vom Server, neuer Versuch in 3 Sekunden.'); leitung.beenden(); leitung = null; }
    else {
      // Nie verbunden: warum? Ein falscher Schlüssel darf nicht im 3-Sekunden-Takt probiert werden (zehn Fehlversuche sperren die Adresse 10 Minuten).
      kernAntwort(kern.adresse, schluessel).then((status) => {
        if (status === 401) { console.error(`Schlüssel falsch oder fehlt (${kern.adresse}). BRUECKE_TOKEN oder kern.schluessel in ${datei} prüfen; kein neuer Versuch.`); process.exit(1); }
        if (status === 429) { log('Kern hat diese Adresse gesperrt (zu viele falsche Schlüssel). Neuer Versuch in 10 Minuten.'); return setTimeout(verbinde, 10 * 60 * 1000); }
        log(`Kern nicht erreichbar (${kern.adresse}). Läuft "npm run bruecke"? Neuer Versuch in 3 Sekunden.`);
        setTimeout(verbinde, 3000);
      });
      return;
    }
    setTimeout(verbinde, 3000);
  });
  ws.addEventListener('error', () => {});
}
verbinde();
setInterval(() => leitung?.takt(), 200);

const ende = () => { log('Beende, Bots gehen vom Server.'); leitung?.beenden(); leitung = null; setTimeout(() => process.exit(0), 500); };
process.on('SIGINT', ende);
process.on('SIGTERM', ende);

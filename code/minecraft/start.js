'use strict'
// node start.js   (Einstellungen über Umgebungsvariablen, siehe LIESMICH.md)
const { starte } = require('./src/koerper')

const host = process.env.MC_HOST || 'localhost'
const eigen = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
if (!eigen && process.env.EIGENER_SERVER !== 'ja') {
  console.error(`"${host}" ist nicht lokal. Nur eigene Server: dann EIGENER_SERVER=ja setzen.`)
  process.exit(1)
}
const o = {
  host,
  port: Number(process.env.MC_PORT || 25565),
  name: process.env.MC_NAME || 'Kortex',
  version: process.env.MC_VERSION || '1.21.1',
  gehirnPort: Number(process.env.GEHIRN_PORT || 4711),
  spielerAngreifen: process.env.SPIELER_ANGREIFEN !== 'nein', // auf Wunsch frei; SPIELER_ANGREIFEN=nein sperrt
  liveOrdner: require('path').join(__dirname, '..', 'daten', 'live'),
  eigenschaften: process.env.EIGENSCHAFTEN === 'ja', // setzt start.py bei UEBERTRAGEN
  wegwerfen: process.env.WEGWERFEN === 'ja', // bei fast vollem Inventar Entbehrliches wegwerfen; setzt start.py bei BALLAST
  werkzeugMelden: process.env.WERKZEUG_MELDEN === 'ja', // "braucht" nennt auch das Werkzeug für sichtbare Blöcke; setzt start.py bei WERKZEUG
  personen: process.env.PERSONEN === 'ja', // Namen, Spielchat hören und Geben
  besitz: process.env.BESITZ === 'ja', // meldet, wer welche Kiste benutzt, nur zusammen mit PERSONEN=ja
  spielchat: process.env.SPIELCHAT === 'ja', // im Spielchat schreiben, nur zusammen mit PERSONEN=ja
  // Zusätzliche Griffe, einzeln: EXTRA=wegwerfen,truhe_einzeln,nutzen,handeln,leiter,tueren (siehe src/haende.js)
  extra: (process.env.EXTRA || '').split(',').map((s) => s.trim()).filter(Boolean),
  // Blockänderungen und Schritte der Wesen fürs Weltmodell mitschreiben (siehe src/mitschreiben.js)
  mitschreiben: process.env.MITSCHREIBEN === 'ja' ? require('path').join(__dirname, '..', 'daten', `mitschreiben-${process.env.MC_NAME || 'Kortex'}.jsonl`) : null,
  stopp: process.env.STOPP === 'ja', // "stopp" im Spielchat hält ihn kurz an, nur zusammen mit PERSONEN=ja
  aufmerksamkeit: process.env.AUFMERKSAMKEIT === 'ja',
  fehlerDatei: require('path').join(__dirname, '..', 'daten', `lesefehler-${process.env.MC_NAME || 'Kortex'}.bin`)
}
const k = starte(o)
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { try { k.stopp() } finally { setTimeout(() => process.exit(0), 500) } })
}
console.log(`Körper: Minecraft ${o.host}:${o.port}, Gehirn verbindet sich mit 127.0.0.1:${o.gehirnPort}`)

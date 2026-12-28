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
  personen: process.env.PERSONEN === 'ja', // Namen, Spielchat und Geben
  aufmerksamkeit: process.env.AUFMERKSAMKEIT === 'ja',
  fehlerDatei: require('path').join(__dirname, '..', 'daten', `lesefehler-${process.env.MC_NAME || 'Kortex'}.bin`)
}
const k = starte(o)
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { try { k.stopp() } finally { setTimeout(() => process.exit(0), 500) } })
}
console.log(`Körper: Minecraft ${o.host}:${o.port}, Gehirn verbindet sich mit 127.0.0.1:${o.gehirnPort}`)

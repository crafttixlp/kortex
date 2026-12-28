'use strict'
// minecraft-data 3.120.0: bei 1.21.1 fehlt im Besatzmaterial (armor trim) das Feld itemModelIndex (Float).
// Ohne das bricht das Lesen von Gegenständen mit PartialReadError ab. Feldfolge wie bei ViaVersion (ArmorTrimMaterial).
// Muss vor createBot laufen.
// Rezeptliste und Erfolge braucht Mineflayer nicht. Es sind die großen Pakete mit Gegenständen, an denen das
// Lesen auf Paper 1.21.1 scheitert (PartialReadError): deshalb werden sie gar nicht erst zerlegt.
const UNGELESEN = ['packet_declare_recipes', 'packet_advancements']

function repariere (version) {
  if (version !== '1.21.1') return
  const spiel = require('minecraft-data')(version).protocol.play.toClient.types
  for (const name of UNGELESEN) if (spiel[name]) spiel[name] = ['container', [{ name: 'daten', type: 'restBuffer' }]]
  // Trank-Daten: "customName" gibt es erst ab 1.21.2 (Lesefehler bei geworfenen Tränken).
  const trank = require('minecraft-data')(version).protocol.types.SlotComponent?.[1]?.find((f) => f.name === 'data')?.type[1].fields.potion_contents
  if (trank) trank[1] = trank[1].filter((f) => f.name !== 'customName')
  const typ = require('minecraft-data')(version).protocol.types.ArmorTrimMaterial
  const felder = typ?.[1]
  if (!felder || felder.some((f) => f.name === 'itemModelIndex')) return
  felder.splice(felder.findIndex((f) => f.name === 'ingredientId') + 1, 0, { name: 'itemModelIndex', type: 'f32' })
}

// Scheitert doch noch ein Paket, landet es in einer Datei, damit man den Fehler nachstellen kann.
function mitschneiden (client, datei) {
  const haengeAn = () => {
    const d = client.deserializer
    if (!d || d.mitschnitt) return
    d.mitschnitt = true
    const lies = d.parsePacketBuffer.bind(d)
    d.parsePacketBuffer = (buffer) => {
      try { return lies(buffer) } catch (e) {
        require('fs').writeFileSync(datei, buffer)
        console.log(`Lesefehler: Paket ${buffer[0]}, ${buffer.length} Bytes, gespeichert in ${datei}`)
        throw e
      }
    }
  }
  haengeAn()
  client.on('state', haengeAn)
}

module.exports = { repariere, mitschneiden }

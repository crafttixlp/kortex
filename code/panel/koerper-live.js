'use strict'
// Für code/minecraft/src/live.js: gibt dem Live-Panel den Stand alle 2 Sekunden. Fehler bleiben ohne Folgen.
const fs = require('fs')
const path = require('path')

module.exports = function live (ordner, name) {
  const datei = path.join(ordner, name + '.json')
  fs.mkdir(ordner, { recursive: true }, () => {})
  let zuletzt = 0
  let schreibt = false
  return (wahrnehmung) => {
    if (schreibt || Date.now() - zuletzt < 2000) return
    zuletzt = Date.now()
    schreibt = true
    const { geht, ...w } = wahrnehmung
    fs.writeFile(datei + '.neu', JSON.stringify(w), (f) => {
      if (f) { schreibt = false; return }
      fs.rename(datei + '.neu', datei, () => { schreibt = false })
    })
  }
}

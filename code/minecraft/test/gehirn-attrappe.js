'use strict'
// Kleines Ersatz-Gehirn für Tests: verbindet sich, schickt Aktionen, wartet auf Ergebnisse.
const net = require('net')

function gehirn (port) {
  const s = net.connect(port, '127.0.0.1')
  const nachrichten = []
  const wartende = new Map()
  let rest = ''; let nr = 0
  s.setEncoding('utf8')
  s.on('data', (d) => {
    const zeilen = (rest + d).split('\n'); rest = zeilen.pop()
    for (const z of zeilen) {
      const m = JSON.parse(z)
      nachrichten.push(m)
      if (m.typ === 'wahrnehmung') g.w = m
      if (m.typ === 'ergebnis') { wartende.get(m.id)?.(m); wartende.delete(m.id) }
    }
  })
  const sende = (m) => s.write(JSON.stringify(m) + '\n')
  const g = {
    w: null,
    nachrichten,
    sende,
    starte (faehigkeit, argumente = {}) {
      const id = ++nr
      const fertig = new Promise((resolve) => wartende.set(id, resolve))
      sende({ typ: 'aktion', id, faehigkeit, argumente })
      return { id, fertig }
    },
    tu (f, a) { return g.starte(f, a).fertig },
    abbruch (id) { sende({ typ: 'abbruch', id }) },
    ende () { s.destroy() }
  }
  return g
}

module.exports = { gehirn }

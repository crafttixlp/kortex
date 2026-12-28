'use strict'
// Eigenschaften für die Wahrnehmung: was man einem Ding ansieht oder anmerkt, nicht, was es bewirkt.
// Das Gehirn lernt selbst, welche davon zählen (kortex/uebertragen.py).
function eigenschaften (reg, namen, feinde = new Set()) {
  const o = {}
  for (const n of namen) {
    const b = reg.blocksByName[n]
    const e = reg.entitiesByName[n]
    if (b) {
      // "incorrect_for_..." ist eine Werkzeugregel des Spiels, kein Aussehen: Solche Blöcke sind alle aus Stein oder Metall.
      const stoff = /^incorrect_for/.test(b.material) ? 'mineable/pickaxe' : b.material
      o[n] = { stoff, haerte: b.hardness ?? null, durchsichtig: !!b.transparent, licht: b.emitLight ?? 0, fest: b.boundingBox === 'block' }
    } else if (e) {
      o[n] = { breite: e.width, hoehe: e.height, feind: feinde.has(n) }
    }
  }
  return o
}

module.exports = { eigenschaften }

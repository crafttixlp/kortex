'use strict'
process.exitCode = 1 // bleibt ein Versprechen ewig offen, ist das ein Fehler
// Mineflayers echtes Inventar und Herstellen gegen einen nachgebauten Server (Klicks, stateId, volle Antwort bei veralteter stateId).
const { EventEmitter } = require('events')
const registry = require('prismarine-registry')('1.21.1')
const Item = require('prismarine-item')(registry)
const id = registry.itemsByName
function baue ({ latenz = 20, stoerung = 0.3, zufall = Math.random } = {}) {
  const bot = new EventEmitter(); bot.setMaxListeners(0)
  const c = bot._client = new EventEmitter(); c.setMaxListeners(0)
  Object.assign(bot, { registry, supportFeature: registry.supportFeature, version: '1.21.1', entity: { id: 1 }, game: { gameMode: 'survival' }, food: 20 })
  const S = { slots: Array(46).fill(null), carried: null, state: 0, hergestellt: 0, fern: null }
  const rem = { slots: Array(46).fill('null'), carried: 'null' }
  const n = (i) => i ? Item.toNotch(new Item(i.t, i.n)) : Item.toNotch(null)
  const k = (i) => JSON.stringify(i)
  let zeit = 0
  const spaeter = (f) => { const t = Math.max(Date.now() + latenz, zeit); zeit = t; setTimeout(f, t - Date.now()) }
  const sende = (name, p) => spaeter(() => c.emit(name, p))
  const slotpaket = (i) => { S.state++; rem.slots[i] = k(S.slots[i]); sende('set_slot', { windowId: 0, stateId: S.state, slot: i, item: n(S.slots[i]) }) }
  const voll = () => { S.state++; S.slots.forEach((x, i) => { rem.slots[i] = k(x) }); rem.carried = k(S.carried); sende('window_items', { windowId: 0, stateId: S.state, items: S.slots.map(n), carriedItem: n(S.carried) }) }
  const abgleich = () => S.slots.forEach((x, i) => { if (k(x) !== rem.slots[i]) slotpaket(i) })
  const rezept = () => {
    const g = S.slots.slice(1, 5).filter(Boolean)
    if (g.length === 1 && g[0].t === id.oak_log.id) return { t: id.oak_planks.id, n: 4 }
    if (g.length === 2 && g.every((x) => x.t === id.oak_planks.id) && ((S.slots[1] && S.slots[3]) || (S.slots[2] && S.slots[4]))) return { t: id.stick.id, n: 4 }
    if (g.length === 4 && g.every((x) => x.t === id.oak_planks.id)) return { t: id.crafting_table.id, n: 1 }
    return null
  }
  const gitter = () => { S.slots[0] = rezept(); slotpaket(0) }
  const lege = (i, m) => { // m Stück von der Hand nach i
    const s = S.slots[i]
    if (s && s.t !== S.carried.t) { S.slots[i] = S.carried; S.carried = s; return }
    const w = Math.min(m, 64 - (s?.n ?? 0)); S.slots[i] = { t: S.carried.t, n: (s?.n ?? 0) + w }; S.carried = S.carried.n - w ? { t: S.carried.t, n: S.carried.n - w } : null
  }
  const zurueck = (x) => { if (!x) return; const i = S.slots.findIndex((s, j) => j > 8 && j < 45 && s?.t === x.t && s.n + x.n <= 64); const j = i > 0 ? i : S.slots.findIndex((s, q) => q > 8 && q < 45 && !s); S.slots[j] = { t: x.t, n: (S.slots[j]?.n ?? 0) + x.n } }
  const klick = (p) => {
    const veraltet = p.stateId !== S.state
    if (p.mode === 0 && p.slot >= 0) {
      const i = p.slot
      if (i === 0) {
        const r = S.slots[0]
        if (r && (!S.carried || (S.carried.t === r.t && S.carried.n + r.n <= 64))) {
          S.carried = { t: r.t, n: (S.carried?.n ?? 0) + r.n }; S.hergestellt++
          for (let q = 1; q < 5; q++) if (S.slots[q]) S.slots[q] = S.slots[q].n > 1 ? { t: S.slots[q].t, n: S.slots[q].n - 1 } : null
          gitter()
        }
      } else {
        if (S.carried) lege(i, p.mouseButton ? 1 : S.carried.n)
        else if (S.slots[i]) { const s = S.slots[i]; const w = p.mouseButton ? Math.ceil(s.n / 2) : s.n; S.carried = { t: s.t, n: w }; S.slots[i] = s.n - w ? { t: s.t, n: s.n - w } : null }
        if (i < 5) gitter()
      }
    }
    for (const x of p.changedSlots) rem.slots[x.location] = JSON.stringify((() => { const it = Item.fromNotch(x.item); return it ? { t: it.type, n: it.count } : null })())
    if (veraltet) voll(); else abgleich()
  }
  c.write = (name, p) => {
    if (process.env.V) console.log('>', name, p.slot, p.mouseButton, p.stateId)
    spaeter2(() => {
      if (name === 'window_click') klick(p)
      if (name === 'close_window') { zurueck(S.carried); S.carried = null; for (let q = 1; q < 5; q++) { zurueck(S.slots[q]); S.slots[q] = null } S.slots[0] = null; abgleich() }
    })
  }
  let zeit2 = 0
  const spaeter2 = (f) => { const t = Math.max(Date.now() + latenz, zeit2); zeit2 = t; setTimeout(f, t - Date.now()) }
  require('mineflayer/lib/plugins/inventory')(bot, { hideErrors: true })
  bot.quickBarSlot = 0
  require('mineflayer/lib/plugins/craft')(bot)
  const gib = (name, m) => { zurueck({ t: id[name].id, n: m }); abgleich() }
  // Aufgehobenes oder Haltbarkeit: der Server ändert zwischendurch von sich aus einen Platz
  const uhr = setInterval(() => { if (zufall() < stoerung) { S.slots[40] = { t: id.dirt.id, n: 1 + ((S.slots[40]?.n ?? 0) % 60) }; abgleich() } }, 50)
  const zaehl = (name) => [...S.slots.slice(9), S.carried].reduce((s, x) => s + (x?.t === id[name].id ? x.n : 0), 0)
  return { bot, S, gib, zaehl, ende: () => clearInterval(uhr) }
}
async function main () {
  const { FAEHIGKEITEN } = require('../src/faehigkeiten')
  const signal = new AbortController().signal
  const assert = require('assert')
  await Promise.all(Array.from({ length: 20 }, async () => {
    const w = baue({ stoerung: 0.5 }); w.gib('oak_log', 3)
    await new Promise((resolve) => setTimeout(resolve, 200))
    for (const [n, g] of ['oak_planks', 'stick', 'oak_planks', 'crafting_table'].entries()) {
      await FAEHIGKEITEN.herstellen[0]({ bot: w.bot, opt: { pruefpause: 300 } }, { gegenstand: g }, signal)
      assert.strictEqual(w.S.hergestellt, n + 1, g)
    }
    assert.deepStrictEqual(['oak_log', 'oak_planks', 'stick', 'crafting_table'].map(w.zaehl), [1, 2, 4, 1])
    w.ende()
  }))
  console.log('herstellen: alles bestanden')
  process.exit(0)
}
main().catch((e) => { console.error(e); process.exit(1) })

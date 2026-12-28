'use strict'
// Gegenprobe: das echte Körper-Modul mit Mineflayers eigener Fallphysik gegen einen kleinen Server-Nachbau,
// der nur Pakete sieht (Blickstrahl, Fallstrecke, Wasser, Boot). Unabhängig von fallwelt.py geschrieben.
// node gegenprobe.js <node_modules> <reflexe.json> <stürze> <saat>
const path = require('path')
const { createRequire } = require('module')
const req = createRequire(path.resolve(process.argv[2]) + '/x.js')
const { Vec3 } = req('vec3')
const EventEmitter = require('events')
const registry = req('prismarine-registry')('1.21.1')
const Block = req('prismarine-block')(registry)
const { Physics, PlayerState } = req('prismarine-physics')
const Module = require('module')
const vec3Pfad = req.resolve('vec3')
const alt = Module._resolveFilename
Module._resolveFilename = function (n, ...a) { return n === 'vec3' ? vec3Pfad : alt.call(this, n, ...a) }
const { reflexe, lade } = require('../src/reflexe')
const wissen = lade(process.argv[3])
let saat = Number(process.argv[5] || 175000)
const zufall = () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 2 ** 32 }
const von = (a, b) => a + (b - a) * zufall()
const notch = (y, p) => ({ x: Math.PI - y, y: -p })

function block (name, props) {
  const b = registry.blocksByName[name]
  if (!props) return b.defaultState
  for (let s = b.minStateId; s <= b.maxStateId; s++) { const p = Block.fromStateId(s, 0).getProperties(); if (Object.entries(props).every(([k, v]) => String(p[k]) === String(v))) return s }
  throw new Error(name)
}
const GRUND = { stein: block('stone'), stufe: block('oak_slab', { type: 'bottom', waterlogged: false }), truhe: block('chest', { waterlogged: false }), seelensand: block('soul_sand'), laub: block('oak_leaves', { waterlogged: false, persistent: true, distance: 7 }) }

function sturz (grund, hoehe, ping, dinge, schalten = true) {
  const luft = block('air'); const wasserId = block('water')
  const machWelt = () => new Map()
  const lies = (w, p) => {
    p = p.floored()
    const s = w.get(`${p}`) ?? (p.y < 0 ? GRUND.stein : p.y === 0 ? GRUND[grund] : luft)
    const b = Block.fromStateId(s, 0); b.position = p; return b
  }
  const server = machWelt(); const client = machWelt()
  const oben = Math.max(...lies(server, new Vec3(0, 0, 0)).shapes.map((s) => s[4]))
  const start = new Vec3(von(0.31, 0.69), oben + hoehe, von(0.31, 0.69))
  // Server
  const S = { pos: start.clone(), fall: 0, schaden: 0, auf: null, boot: null, hand: dinge[0], slots: [...dinge] }
  const spaeter = []; let t = 0
  const d = () => 1 + Math.floor((ping + von(0, 50)) / 50)
  const antwort = (f) => spaeter.push([t + d(), f])
  function strahl (x, quelle) {
    const auge = S.pos.offset(0, 1.62, 0); const yaw = Math.PI - x.x; const pitch = -x.y
    const r = new Vec3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
    for (let s = 0; s <= 4.5; s += 0.005) {
      const p = auge.plus(r.scaled(s)); const b = lies(server, p)
      if (quelle && b.name === 'water') return { p, b }
      if (b.name === 'water') continue
      const o = p.minus(b.position)
      if (b.shapes.some((q) => o.x >= q[0] && o.x <= q[3] && o.y >= q[1] && o.y <= q[4] && o.z >= q[2] && o.z <= q[5])) return { p, b }
    }
    return null
  }
  const setze = (p, s) => { server.set(`${p}`, s); antwort(() => client.set(`${p}`, s)) }
  function nimmPaket (n, m) {
    if (S.auf) return
    if (n === 'use_item') {
      const w = S.slots[S.wahl]
      if (w === 'water_bucket' || w === 'bucket') {
        const h = strahl(m.rotation, w === 'bucket')
        if (!h) return
        if (w === 'bucket') {
          if (h.b.name === 'water') setze(h.b.position, luft)
          else if (h.b.getProperties().waterlogged) { setze(h.b.position, GRUND[grund]) } else return
          S.slots[S.wahl] = 'water_bucket'
        } else {
          if ('waterlogged' in h.b.getProperties()) setze(h.b.position, block(h.b.name, { ...h.b.getProperties(), waterlogged: true })); else setze(h.b.position.offset(0, 1, 0), wasserId)
          S.slots[S.wahl] = 'bucket'
        }
      } else if (w === 'oak_boat') {
        const h = strahl(m.rotation); if (!h) return
        S.boot = { id: 77, name: 'boat', position: h.p.clone() }; S.slots[S.wahl] = null
        antwort(() => { bot.entities[77] = S.boot })
      } else return
      const neu = S.slots[S.wahl]; antwort(() => { bot.inventory.slots[36 + S.wahl] = neu ? { name: neu } : null })
    } else if (n === 'use_entity' && S.boot?.id === m.target) { S.auf = S.boot; antwort(() => { bot.vehicle = S.boot }) } else if (n === 'position') {
      S.fall += Math.max(0, S.pos.y - m.y); S.pos = new Vec3(m.x, m.y, m.z)
      for (const y of [0, 0.4, 1, 1.8]) {
        const b = lies(server, S.pos.offset(0, y, 0))
        if ((b.name === 'water' || b.getProperties().waterlogged) && S.pos.y < b.position.y + 8 / 9) S.fall = 0
      }
      if (m.onGround) { S.schaden += Math.max(0, Math.ceil(S.fall - 3)); S.fall = 0 }
      if (S.schaden) antwort(() => { bot.health = Math.max(0, 20 - S.schaden) })
    }
  }
  // Client
  const bot = new EventEmitter()
  Object.assign(bot, {
    version: '1.21.1', registry, health: 20, game: { dimension: 'overworld' }, player: { ping }, vehicle: null, entities: {},
    inventory: { slots: Array(46).fill(null) }, jumpTicks: 0, jumpQueued: false, fireworkRocketDuration: 0,
    entity: { position: start.clone(), velocity: new Vec3(0, 0, 0), onGround: false, isInWater: false, yaw: 0, pitch: 0, attributes: {}, effects: {} },
    blockAt: (p) => lies(client, p), clearControlStates () {},
    look (y, p) { bot.entity.yaw = y; bot.entity.pitch = p },
    setQuickBarSlot (i) { bot.wahl = i; bot._client.write('held_item_slot', { slotId: i }) },
    activateItem () { if (bot.heldItem) bot._client.write('use_item', { rotation: notch(bot.entity.yaw, bot.entity.pitch) }) },
    _client: { write (n, m) { if (n === 'held_item_slot') S.wahl = m.slotId; else nimmPaket(n, m) } }
  })
  Object.defineProperty(bot, 'heldItem', { get: () => bot.inventory.slots[36 + bot.wahl] })
  bot.wahl = S.wahl = 0
  dinge.forEach((n, i) => { bot.inventory.slots[36 + i] = { name: n } })
  const physik = Physics(registry, { getBlock: (p) => lies(client, p) })
  let bericht = null
  const r = reflexe(bot, wissen, (art, x) => { if (art === 'beginn') bericht = x })
  if (r.aus) throw new Error('aus')
  if (!schalten) r.stopp()
  const tasten = { forward: false, back: false, left: false, right: false, jump: false, sprint: false, sneak: false }
  for (; t < 400 && !S.auf && bot.health > 0; t++) {
    for (const s of spaeter.filter((s) => s[0] <= t)) { s[1](); spaeter.splice(spaeter.indexOf(s), 1) }
    physik.simulatePlayer(new PlayerState(bot, tasten), { getBlock: (p) => lies(client, p) }).apply(bot)
    bot.emit('physicsTick')
    if (r.aus) throw new Error('Reflexe haben sich abgeschaltet')
    const p = bot.entity.position
    nimmPaket('position', { x: p.x, y: p.y, z: p.z, onGround: bot.entity.onGround })
    if (bot.entity.onGround && t > 5) { bot.stand = (bot.stand ?? 0) + 1; if (bot.stand > 30) break }
  }
  return { heil: S.schaden === 0 && (S.auf || bot.entity.onGround || bot.entity.isInWater), voll: S.slots[0] === 'water_bucket', art: bericht?.art }
}
const n = Number(process.argv[4] || 200)
for (const [name, dinge, gruende, h, ping] of [
  ['eimer niedrig', ['water_bucket'], ['stein', 'stufe', 'truhe', 'seelensand'], [5, 24], [0, 60]],
  ['eimer hoch', ['water_bucket'], ['stein', 'stufe', 'truhe', 'seelensand'], [24, 70], [0, 150]],
  ['boot niedrig', ['oak_boat'], ['stein', 'stufe', 'laub'], [4, 12], [0, 20]],
  ['beides, Laub', ['water_bucket', 'oak_boat'], ['laub'], [4, 12], [0, 20]]]) {
  const e = Array.from({ length: n }, () => sturz(gruende[Math.floor(zufall() * gruende.length)], von(...h), von(...ping), dinge))
  console.log(name.padEnd(16), 'heil', (100 * e.filter((x) => x.heil).length / n).toFixed(1), 'Eimer wieder voll', (100 * e.filter((x) => x.voll).length / n).toFixed(1), 'nahm Boot', e.filter((x) => x.art === 'boot').length)
}
const o = Array.from({ length: 20 }, () => sturz('stein', von(6, 24), 20, ['water_bucket'], false))
console.log('ohne Reflexe      heil', 100 * o.filter((x) => x.heil).length / 20)

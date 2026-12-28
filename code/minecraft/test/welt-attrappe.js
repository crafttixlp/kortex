'use strict'
// Attrappen-Welt mit echten Chunks und mineflayers findBlocks: für Sichtprüfung und Zeitmessung.
const { EventEmitter } = require('events')
const { Vec3 } = require('vec3')
const registry = require('prismarine-registry')('1.21.1')
const Chunk = require('prismarine-chunk')(registry)
const World = require('prismarine-world')(registry)

// fuelle(x, y, z) -> Blockname
function welt (fuelle, { radius = 3, von = 0, bis = 96, fuss = new Vec3(0, 64, 0) } = {}) {
  const bot = new EventEmitter()
  Object.assign(bot, { registry, _client: new EventEmitter(), game: { minY: -64, height: 384 }, entity: { position: fuss.offset(0.5, 0, 0.5), eyeHeight: 1.62, height: 1.8 }, supportFeature: registry.supportFeature })
  require('mineflayer/lib/plugins/blocks')(bot, { version: '1.21.1', hideErrors: true })
  bot.world = new World(null).sync
  for (let cx = -radius; cx < radius; cx++) {
    for (let cz = -radius; cz < radius; cz++) {
      const c = new Chunk({ minY: -64, worldHeight: 384 })
      for (let x = 0; x < 16; x++) {
        for (let z = 0; z < 16; z++) {
          for (let y = von; y < bis; y++) {
            const name = fuelle(cx * 16 + x, y, cz * 16 + z)
            if (name !== 'air') c.setBlockStateId(new Vec3(x, y, z), registry.blocksByName[name].defaultState)
          }
        }
      }
      bot.world.setColumn(cx, cz, c)
    }
  }
  return bot
}

module.exports = { welt }

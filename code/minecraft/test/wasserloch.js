'use strict'
// Ende zu Ende gegen flying-squid: unten in einem 1x1-Wasserloch (Server, 30.12.). "hinaus" holt ihn heraus.
const { warte, bis, neueSicht, waechter, server, bereit, ende } = require('./hilfe')
const { starte } = require('../src/koerper')
const { gehirn } = require('./gehirn-attrappe')
const { Vec3 } = require('vec3')

async function main () {
  const mc = require('prismarine-registry')('1.21.1')
  waechter(200)
  const { serv } = await server({ port: 25598, stein: 12 })
  const k = starte({ port: 25598, gehirnPort: 25698 })
  const g = gehirn(25698)
  await bereit(k, g)
  const { bot } = k
  const fuss = bot.entity.position.floored()
  const loch = fuss.offset(2, -2, 0) // Wasser hier, darüber Luft im Loch, darüber offen
  const setze = (p, n) => serv.setBlock(serv.overworld, p, mc.blocksByName[n].defaultState)
  await setze(loch, 'water')
  await setze(loch.offset(0, 1, 0), 'air')
  await bis(() => bot.blockAt(loch).name === 'water' && bot.blockAt(loch.offset(0, 1, 0)).name === 'air')
  // Der Nachbau setzt ihn manchmal nachträglich an den Start zurück: wiederholen, bis er unten bleibt.
  const unten = () => bot.entity.position.floored().x === loch.x && bot.entity.position.y < loch.y + 1
  for (let i = 0; i < 6 && !unten(); i++) {
    await serv.players[0].teleport(loch.offset(0.5, 0, 0.5))
    await bis(unten, 5000)
    await warte(3000)
  }
  if (!unten()) throw new Error(`nicht im Loch: ${bot.entity.position}`)
  await neueSicht(g)
  await neueSicht(g)
  let fehler = 0
  const melde = (name, gut, info) => { if (!gut) fehler++; console.log(`${gut ? 'OK    ' : 'FEHLER'} ${name}`, info ? JSON.stringify(info) : '') }
  melde('im Loch wird hinaus angeboten', g.w.geht.hinaus?.length !== 0, { geht: g.w.geht.hinaus, pos: bot.entity.position })
  const e = await g.tu('hinaus')
  melde('hinaus gelingt', e.ok, { grund: e.grund, pos: bot.entity.position })
  melde('steht über dem Wasser', bot.entity.position.y >= loch.y + 0.95, bot.entity.position)
  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  await ende(fehler ? 1 : 0, { koerper: [k], gehirne: [g], serv })
}
main()

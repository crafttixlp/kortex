const reg=require('minecraft-data')('1.21.1');const {eigenschaften}=require('../koerper/eigenschaften.js')
const bl=reg.blocksArray.filter(b=>b.diggable&&b.hardness>=0&&!/air$|water|lava/.test(b.name))
const T=['wooden_pickaxe','stone_pickaxe','iron_pickaxe'].map(n=>reg.itemsByName[n].id)
const FE=['zombie','spider','enderman','blaze','ender_dragon']
const names={log:'oak_log',dirt:'dirt',gravel:'gravel',wheat:'wheat',stone:'stone',coal_ore:'coal_ore',iron_ore:'iron_ore',diamond_ore:'diamond_ore',obsidian:'obsidian',netherrack:'netherrack',nether_portal:'nether_portal',end_portal_frame:'end_portal_frame'}
const w=eigenschaften(reg,[...Object.values(names),'cow','villager','iron_golem',...FE],new Set(FE))
w.log=w.oak_log;delete w.oak_log
console.log(JSON.stringify({bloecke:Object.fromEntries(bl.map(b=>[b.name,{eigen:eigenschaften(reg,[b.name])[b.name],hand:!b.harvestTools,holz:!b.harvestTools||!!b.harvestTools[T[0]],eisen:!b.harvestTools||!!b.harvestTools[T[2]]}])),uebungswelt:w}))

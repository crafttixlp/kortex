// Dinge in Minecraft: Welche Blöcke und Gegenstände sind für die Bewohner "Dinge", mit denen man etwas tun kann?
// Rein und ohne Server testbar: dingVonBlock, dingVonItem, dingId, erzeugeDingMeldung. gefundeneDinge(bot) liest einen Mineflayer-Bot.
// Nutzungsarten wie im Kern (src/core/dinge-basis.js): sitzen, spielen, essen, trinken, arbeiten, anschauen, musizieren, ruhen, waermen, nehmen.
// Der Kern entscheidet, wer wann was nutzt; Minecraft meldet nur, was da ist, und geht zum Ding, wenn der Kern eine Nutzung meldet.

const BLUMEN = /^(dandelion|poppy|blue_orchid|allium|azure_bluet|(red|orange|white|pink)_tulip|oxeye_daisy|cornflower|lily_of_the_valley|torchflower|rose_bush|peony|lilac|sunflower|pitcher_plant|azalea|flowering_azalea|cherry_leaves|wither_rose)$/;
// [Muster, { art, name, kann }]: die erste passende Regel gilt
const REGELN = [
  [/^(campfire|soul_campfire)$/, { art: 'lagerfeuer', name: 'Lagerfeuer', kann: ['waermen', 'anschauen'] }],
  [/^(furnace|blast_furnace|smoker)$/, { art: 'ofen', name: 'Ofen', kann: ['arbeiten', 'waermen'] }],
  [/^(crafting_table|smithing_table|loom|cartography_table|fletching_table|stonecutter|grindstone|anvil|chipped_anvil|damaged_anvil|brewing_stand|enchanting_table)$/, { art: 'werkbank', name: 'Werkbank', kann: ['arbeiten'] }],
  [/(^|_)bed$/, { art: 'bett', name: 'Bett', kann: ['ruhen'] }],
  [/^(note_block|jukebox)$/, { art: 'notenblock', name: 'Notenblock', kann: ['musizieren', 'anschauen'] }],
  [/^(cake|candle_cake|[a-z_]+_candle_cake)$/, { art: 'kuchen', name: 'Kuchen', kann: ['essen'] }],
  [/^(cauldron|water_cauldron)$/, { art: 'kessel', name: 'Kessel', kann: ['trinken'] }],
  [/^(water)$/, { art: 'wasserstelle', name: 'Wasserstelle', kann: ['trinken', 'anschauen'] }],
  [/_stairs$/, { art: 'stuhl', name: 'Stuhl', kann: ['sitzen'] }], // Treppen taugen als Sitz
  [/(^|_)(bench)$/, { art: 'bank', name: 'Bank', kann: ['sitzen', 'ruhen'] }],
  [BLUMEN, { art: 'blume', name: 'Blume', kann: ['anschauen'] }],
  [/^(painting|item_frame|glow_item_frame|bookshelf|chiseled_bookshelf|lectern|flower_pot)$/, { art: 'schmuck', name: 'Schmuck', kann: ['anschauen'] }],
  [/^(chest|barrel|trapped_chest|ender_chest)$/, { art: 'truhe', name: 'Truhe', kann: ['nehmen'] }],
  [/^(bell)$/, { art: 'glocke', name: 'Glocke', kann: ['anschauen', 'musizieren'] }],
];
// Block (Mineflayer-Name) → { art, name, kann } oder null
export function dingVonBlock(name) {
  const n = String(name ?? '').toLowerCase();
  for (const [re, d] of REGELN) if (re.test(n)) return { art: d.art, name: d.name, kann: [...d.kann] };
  return null;
}
// Gegenstand am Boden oder in einem Rahmen → Ding (oder null)
export function dingVonItem(name) {
  const n = String(name ?? '').toLowerCase();
  if (/^(apple|bread|cooked_[a-z_]+|baked_potato|pumpkin_pie|cookie|melon_slice|carrot|golden_carrot|sweet_berries|honey_bottle|cake)$/.test(n)) return { art: 'proviant', name: 'Proviant', kann: ['essen', 'nehmen'] };
  if (/^(snowball|slime_ball|egg|heart_of_the_sea|ender_pearl|magma_cream)$/.test(n)) return { art: 'ball', name: 'Ball', kann: ['spielen', 'nehmen'] };
  if (/^(music_disc_[a-z0-9_]+|goat_horn|bell)$/.test(n)) return { art: 'klang', name: 'Klang', kann: ['musizieren', 'nehmen'] };
  if (/^(book|writable_book|written_book|map|filled_map|painting|flower_pot|poppy|dandelion)$/.test(n)) return { art: 'schmuck', name: 'Schmuck', kann: ['anschauen', 'nehmen'] };
  return null;
}
// Eine id, die der Kern annimmt (höchstens 24 Zeichen aus A–Z a–z 0–9 _ . : , -): Block-Position in Basis 36
export const dingId = (p) => `m${Math.floor(p.x).toString(36)},${Math.floor(p.y).toString(36)},${Math.floor(p.z).toString(36)}`;

// Drossel und Abgleich je Bot: meldet nur neue Dinge (und wieder nach wiederMs), höchstens maxJe je Durchlauf.
// gefunden: [{ id, art, name, kann, x, y }] in Kern-Koordinaten. Gibt die Nachrichten { typ: 'ding', aktion: 'anlegen', ... } zurück.
export function erzeugeDingMeldung({ abstandMs = 4000, maxJe = 3, wiederMs = 300000 } = {}) {
  const je = new Map(); const bekannt = new Map(); // je Bot: letzter Lauf; id → Zeit der letzten Meldung (gemeinsam: dasselbe Ding melden nicht zwölf Bots)
  return {
    faellig(botId, jetzt) { const z = je.get(botId); return z == null || jetzt - z >= abstandMs; },
    auswahl(botId, gefunden, jetzt) {
      if (!this.faellig(botId, jetzt)) return [];
      je.set(botId, jetzt);
      const neu = gefunden.filter((d) => !bekannt.has(d.id) || jetzt - bekannt.get(d.id) >= wiederMs).slice(0, maxJe);
      for (const d of neu) bekannt.set(d.id, jetzt);
      if (bekannt.size > 600) for (const k of [...bekannt.keys()].slice(0, 150)) bekannt.delete(k);
      return neu.map((d) => ({ typ: 'ding', aktion: 'anlegen', id: d.id, art: d.art, name: d.name, x: d.x, y: d.y, kann: d.kann }));
    },
    entfernt(id) { bekannt.delete(id); return { typ: 'ding', aktion: 'entfernen', id }; },
    kenntId: (id) => bekannt.has(id),
  };
}

const LUFT = new Set(['air', 'cave_air', 'void_air']);
let IDS = null; // Namen → Block-Ids der Dinge, einmal je Registry
// Liest, welche Dinge ein Bot in der Nähe sieht: [{ id, art, name, kann, pos: { x, y, z } }]
export function gefundeneDinge(bot, { radius = 10, count = 8 } = {}) {
  const reg = bot?.registry, p = bot?.entity?.position; if (!reg?.blocksArray || !p || !bot.findBlocks) return [];
  if (!IDS || IDS.reg !== reg) IDS = { reg, ids: reg.blocksArray.filter((b) => !LUFT.has(b.name) && dingVonBlock(b.name)).map((b) => b.id) };
  const out = [];
  for (const pos of bot.findBlocks({ matching: IDS.ids, maxDistance: radius, count }) ?? []) {
    const b = bot.blockAt(pos); const d = b && dingVonBlock(b.name); if (!d) continue;
    if (d.art === 'wasserstelle' && b.metadata !== 0) continue; // nur Quellblöcke
    out.push({ id: dingId(pos), ...d, pos: { x: pos.x + 0.5, y: pos.y, z: pos.z + 0.5 } });
  }
  return out;
}

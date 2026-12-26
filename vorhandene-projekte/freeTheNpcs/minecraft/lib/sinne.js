// Sinne: was ein Bewohner in Minecraft wahrnimmt (Blöcke im Umkreis, Tiere und Monster, den Gegenstand in der Hand) und welche
// rohen Eigenschaften 0..1 die Dinge haben. Der Kern bildet daraus selbst Sorten und Wörter (src/core/entdecken/b-welt.js).
// eigenschaften() und erzeugeSinne() sind rein und ohne Server testbar; wahrnehmen(bot) liest einen Mineflayer-Bot.
// Datenquelle: bot.registry (minecraft-data, kommt mit Mineflayer); fehlt sie, gelten die Felder am Block oder Entity.

const clamp = (v) => Math.min(1, Math.max(0, v));
const r2 = (v) => Math.round(clamp(v) * 100) / 100;
const hat = (name, re) => re.test(name);

const BRENNBAR = /(^|_)(log|wood|planks|wool|leaves|coal|hay_block|bookshelf|carpet|fence|fence_gate|stick|paper|book|stem|hyphae|bamboo|scaffolding|tnt|charcoal|blaze_rod|lectern|composter|barrel|ladder|banner|beehive|bee_nest|dried_kelp_block|vine|sapling|string)($|_)|^(oak|spruce|birch|jungle|acacia|dark_oak|mangrove|cherry)_/;
const NICHT_BRENNBAR = /^(crimson|warped)_|nether_brick/;
const WACHSEND = /^(wheat|carrots|potatoes|beetroots|sugar_cane|bamboo|bamboo_sapling|cactus|kelp|kelp_plant|melon_stem|pumpkin_stem|sweet_berry_bush|cocoa|nether_wart|cave_vines|cave_vines_plant|torchflower_crop|pitcher_crop)$|_sapling$|_propagule$/;
const PFLANZE = /(^|_)(grass|fern|flower|leaves|tulip|dandelion|poppy|orchid|allium|bluet|daisy|cornflower|lily|rose|peony|lilac|sunflower|vine|moss|mushroom|azalea|seagrass|dripleaf)($|_)/;
const SELTEN = [[/ancient_debris|netherite|diamond|emerald|totem|elytra|nether_star|dragon|beacon|enchanted_golden_apple|heart_of_the_sea/, 1], [/gold|lapis|amethyst|echo_shard|trident/, 0.6], [/iron_ore|deepslate_iron|redstone_ore|obsidian|quartz/, 0.45], [/copper_ore|coal_ore/, 0.25]];
const ERZ = /_ore$|ancient_debris/;
const WERKZEUG = /(_pickaxe|_axe|_shovel|_hoe|_sword|^shears|^flint_and_steel|bucket$|^fishing_rod|^bow$|^crossbow|^shield|^compass|^clock|^spyglass|^brush|^lead$|^name_tag|^saddle)$|_pickaxe$|_axe$|_shovel$|_hoe$|_sword$/;
const ARBEITSBLOCK = /^(crafting_table|furnace|blast_furnace|smoker|chest|barrel|anvil|enchanting_table|brewing_stand|smithing_table|stonecutter|loom|grindstone|cartography_table|fletching_table|composter|bed|.*_bed|torch|lantern|ladder|campfire)$/;
const FLUESSIG = /^(water|lava|bubble_column|powder_snow)$/;
const FALLEND = /^(sand|red_sand|gravel|.*concrete_powder|anvil|pointed_dripstone|snow)$/;
const GEFAHR_BLOCK = [[/^(lava|fire|soul_fire)$/, 1], [/^(tnt|magma_block|wither_rose)$/, 0.7], [/^(cactus|campfire|soul_campfire|powder_snow|pointed_dripstone)$/, 0.4], [/^sweet_berry_bush$/, 0.2]];
const NEUTRAL = /^(wolf|bee|iron_golem|enderman|piglin|zombified_piglin|polar_bear|llama|trader_llama|dolphin|goat|panda|spider|cave_spider|fox)$/;
const LAUT = /^(ghast|ravager|warden|ender_dragon|wither|creeper|goat|parrot|note_block|bell|jukebox|villager)$/;
const KALT = /ice|snow|stray|polar_bear|frozen/;
const HEISS = /lava|fire|magma|blaze|campfire|strider/;
const GIFTIG = /^(spider_eye|pufferfish|rotten_flesh|poisonous_potato|suspicious_stew|cave_spider|witch|bogged)$/;
const ZERBRECHLICH = /glass|^ice$|pane|lantern|flower_pot|^egg$|turtle_egg|sniffer_egg|amethyst_cluster|_bud$/;
const LEUCHT_NAME = /torch|lantern|glowstone|sea_lantern|shroomlight|froglight|jack_o_lantern|glow|end_rod|beacon|lava|fire|magma|blaze/;

// art: 'block' | 'gegenstand' | 'tier' | 'monster'. daten: { name, hardness?, emitLight?, material?, diggable?, foodPoints?, stackSize?, neutral? }.
// Ergebnis: { eigenschaft: 0..1 } nur mit Werten über 0 (Namen wie im Kern: hart, essbar, flüssig, ..., dazu kalt, heiß, giftig, zerbrechlich).
export function eigenschaften(art, daten = {}) {
  const name = String(daten.name ?? '').toLowerCase();
  const e = {};
  const setze = (k, v) => { if (v > 0) e[k] = Math.max(e[k] ?? 0, r2(v)); };
  const lebewesen = art === 'tier' || art === 'monster';
  if (art === 'block') {
    const fl = hat(name, FLUESSIG);
    const h = Number.isFinite(daten.hardness) ? daten.hardness : null;
    if (fl) { setze('flüssig', 1); setze('beweglich', 0.5); }
    else if (h == null || h < 0) setze('hart', 1); // unzerstörbar (Grundgestein) oder unbekannt
    else { setze('hart', h / 5); setze('weich', 1 - h / 1); if (h >= 3) setze('schwer', 0.6); }
    if (!fl && h != null && h >= 0 && daten.diggable !== false) setze('tragbar', 0.6);
    if (hat(name, FALLEND)) setze('beweglich', 0.4);
    for (const [re, v] of GEFAHR_BLOCK) if (hat(name, re)) setze('gefährlich', v);
    if (hat(name, WACHSEND)) { setze('wachsend', 1); setze('lebendig', 0.5); }
    else if (hat(name, PFLANZE)) setze('lebendig', 0.35);
    if (hat(name, ERZ)) setze('nützlich', 0.5);
    if (hat(name, ARBEITSBLOCK)) setze('nützlich', 0.8);
    if (/(^|_)(log|planks)$/.test(name)) setze('nützlich', 0.4);
    if (/^(cake|sweet_berry_bush|cave_vines|cave_vines_plant|melon|pumpkin)$/.test(name)) setze('essbar', 0.5);
  } else if (art === 'gegenstand') {
    setze('tragbar', 1);
    if (Number.isFinite(daten.foodPoints)) setze('essbar', 0.3 + daten.foodPoints / 10);
    if (hat(name, WERKZEUG)) setze('nützlich', 1);
    if (Number.isFinite(daten.hardness) && daten.hardness > 0) setze('hart', daten.hardness / 5);
    if (/seeds$|_sapling$|^(wheat_seeds|carrot|potato|beetroot_seeds|melon_seeds|pumpkin_seeds|cocoa_beans|sweet_berries|bone_meal)$/.test(name)) setze('wachsend', 0.6);
    if (/^(water_bucket|lava_bucket|milk_bucket|potion|honey_bottle)$/.test(name)) setze('flüssig', 0.6);
    if (/^(lava_bucket|tnt|fire_charge|flint_and_steel)$/.test(name)) setze('gefährlich', 0.5);
  } else if (lebewesen) {
    setze('lebendig', 1); setze('beweglich', 1);
    const neutral = daten.neutral ?? hat(name, NEUTRAL);
    if (art === 'monster') setze('gefährlich', neutral ? 0.6 : 1);
    else if (neutral) { setze('gefährlich', 0.4); setze('zahm', 0.4); }
    else setze('zahm', 1);
    setze('laut', hat(name, LAUT) ? 0.8 : art === 'monster' ? 0.4 : 0.3);
    if (/^(cow|sheep|pig|chicken|rabbit|cod|salmon|goat|mooshroom)$/.test(name)) setze('nützlich', 0.5);
    if (/^(horse|donkey|mule|camel|llama|strider)$/.test(name)) setze('nützlich', 0.6);
  }
  const licht = Number.isFinite(daten.emitLight) ? daten.emitLight / 15 : hat(name, LEUCHT_NAME) ? 0.7 : 0;
  setze('leuchtend', licht);
  if (!NICHT_BRENNBAR.test(name) && hat(name, BRENNBAR)) setze('brennbar', /coal|charcoal|blaze_rod|tnt/.test(name) ? 1 : 0.8);
  for (const [re, v] of SELTEN) if (hat(name, re)) { setze('selten', v); break; }
  if (hat(name, LAUT) && art === 'block') setze('laut', 0.8);
  if (hat(name, KALT)) setze('kalt', 0.8);
  if (hat(name, HEISS)) setze('heiß', 0.9);
  if (hat(name, GIFTIG)) setze('giftig', 0.8);
  if (hat(name, ZERBRECHLICH)) setze('zerbrechlich', 0.6);
  return e;
}

// Art eines Mineflayer-Entity: 'tier' | 'monster' | null (Spieler, Geschosse, Gegenstände am Boden u. a. zählen nicht).
export function artVonEntity(ent) {
  if (!ent || ent.type === 'player' || ent.username) return null;
  const kind = String(ent.kind ?? '').toLowerCase(), typ = String(ent.type ?? '').toLowerCase();
  if (typ === 'hostile' || kind.includes('hostile')) return 'monster';
  if (['animal', 'passive', 'water_creature', 'ambient', 'mob'].includes(typ) || kind.includes('passive') || kind.includes('mobs')) return 'tier';
  return null;
}

const LUFT = new Set(['air', 'cave_air', 'void_air']);
// Liest, was ein Bot gerade wahrnimmt: [{ schluessel, art, eig }]. radius: Blöcke im Würfel um die Füße, weit: Tiere und Monster.
export function wahrnehmen(bot, { radius = 4, weit = 12 } = {}) {
  const p = bot?.entity?.position; if (!p) return [];
  const reg = bot.registry ?? {}, aus = new Map();
  const merke = (schluessel, art, daten) => { if (schluessel && !aus.has(schluessel)) aus.set(schluessel, { schluessel, art, eig: eigenschaften(art, daten) }); };
  const fuss = p.floored ? p.floored() : p;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++) {
    const b = bot.blockAt?.(fuss.offset(dx, dy, dz)); if (!b || LUFT.has(b.name)) continue;
    if (aus.has(b.name)) continue;
    const d = reg.blocksByName?.[b.name] ?? {};
    merke(b.name, 'block', { name: b.name, hardness: b.hardness ?? d.hardness, emitLight: b.emitLight ?? d.emitLight, material: b.material ?? d.material, diggable: b.diggable ?? d.diggable });
  }
  for (const ent of Object.values(bot.entities ?? {})) {
    if (ent === bot.entity || !ent?.position || !ent.name) continue;
    const art = artVonEntity(ent); if (!art) continue;
    if (ent.position.distanceTo?.(p) > weit) continue;
    merke(ent.name, art, { name: ent.name });
  }
  const hand = bot.heldItem;
  if (hand?.name) merke(hand.name, 'gegenstand', { name: hand.name, foodPoints: reg.foodsByName?.[hand.name]?.foodPoints, hardness: reg.blocksByName?.[hand.name]?.hardness });
  return [...aus.values()];
}

// Drossel: je Bot höchstens maxJe Meldungen alle abstandMs; neue Schlüssel zuerst, dann die am längsten nicht gemeldeten,
// derselbe Schlüssel frühestens nach wiederMs wieder. Gibt die Auswahl zurück (leer, wenn es noch nicht Zeit ist).
export function erzeugeSinne({ abstandMs = 3000, maxJe = 3, wiederMs = 120000 } = {}) {
  const je = new Map(); // botId → { zuletzt, gemeldet: Map(schluessel → Zeit) }
  return {
    faellig(botId, jetzt) { const s = je.get(botId); return !s || jetzt - s.zuletzt >= abstandMs; },
    auswahl(botId, liste, jetzt) {
      const s = je.get(botId) ?? { zuletzt: -Infinity, gemeldet: new Map() };
      if (jetzt - s.zuletzt < abstandMs) return [];
      s.zuletzt = jetzt; je.set(botId, s);
      const neu = liste.filter((w) => !s.gemeldet.has(w.schluessel));
      const alt = liste.filter((w) => s.gemeldet.has(w.schluessel) && jetzt - s.gemeldet.get(w.schluessel) >= wiederMs).sort((a, b) => s.gemeldet.get(a.schluessel) - s.gemeldet.get(b.schluessel));
      const wahl = [...neu, ...alt].slice(0, maxJe);
      for (const w of wahl) s.gemeldet.set(w.schluessel, jetzt);
      if (s.gemeldet.size > 400) for (const k of [...s.gemeldet.keys()].slice(0, 100)) s.gemeldet.delete(k);
      return wahl;
    },
    vergiss(botId) { je.delete(botId); },
  };
}

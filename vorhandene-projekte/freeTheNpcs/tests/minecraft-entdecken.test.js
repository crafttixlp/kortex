// Minecraft-Ansicht, Entdecken: Eigenschaften, Drossel, Zuschauen, Hände (Attrappen-Bot ohne Server) und die Leitung mit dem Kern.
import test from 'node:test';
import assert from 'node:assert/strict';
import { eigenschaften, artVonEntity, erzeugeSinne, wahrnehmen } from '../minecraft/lib/sinne.js';
import { deuteBlockwechsel, schritteAusBloecken, erzeugeZuschauer, zeigeZiel, blickRichtung, naechsteFigur, bauName, MLG } from '../minecraft/lib/zuschauen.js';
import { fuehreAus, versatz, hash, abstandZumBoden, setzen, nehmen } from '../minecraft/lib/haende.js';
import { deuteChat } from '../minecraft/lib/chat.js';
import { erzeugeLeitung } from '../minecraft/lib/leitung.js';
import { erzeugeWelt, hallo, schnappschuss, anwenden } from '../src/bruecke/protokoll.js';

test('eigenschaften: Blöcke, Gegenstände, Tiere, Monster', () => {
  const holz = eigenschaften('block', { name: 'oak_log', hardness: 2 });
  assert.ok(holz.brennbar >= 0.8 && holz.hart > 0.3 && holz.tragbar > 0 && holz.nützlich > 0);
  const wasser = eigenschaften('block', { name: 'water', hardness: 100 });
  assert.equal(wasser['flüssig'], 1); assert.ok(!wasser.hart);
  const lava = eigenschaften('block', { name: 'lava', emitLight: 15 });
  assert.equal(lava['gefährlich'], 1); assert.equal(lava.leuchtend, 1); assert.ok(lava['heiß'] > 0);
  const dia = eigenschaften('block', { name: 'diamond_ore', hardness: 3 });
  assert.equal(dia.selten, 1); assert.ok(dia.hart >= 0.6 && dia.nützlich > 0);
  assert.equal(eigenschaften('block', { name: 'bedrock', hardness: -1 }).hart, 1);
  assert.equal(eigenschaften('block', { name: 'wheat', hardness: 0 }).wachsend, 1);
  assert.ok(eigenschaften('block', { name: 'glowstone', hardness: 0.3, emitLight: 15 }).leuchtend === 1);
  const brot = eigenschaften('gegenstand', { name: 'bread', foodPoints: 5 });
  assert.ok(brot.essbar >= 0.8 && brot.tragbar === 1);
  assert.equal(eigenschaften('gegenstand', { name: 'iron_pickaxe' })['nützlich'], 1);
  assert.ok(eigenschaften('gegenstand', { name: 'spider_eye', foodPoints: 2 }).giftig > 0);
  const kuh = eigenschaften('tier', { name: 'cow' });
  assert.equal(kuh.lebendig, 1); assert.equal(kuh.zahm, 1); assert.ok(!kuh['gefährlich']);
  const zombie = eigenschaften('monster', { name: 'zombie' });
  assert.equal(zombie['gefährlich'], 1); assert.equal(zombie.beweglich, 1); assert.ok(!zombie.zahm);
  const wolf = eigenschaften('tier', { name: 'wolf' });
  assert.ok(wolf['gefährlich'] > 0 && wolf.zahm < 1);
  for (const e of [holz, wasser, lava, dia, brot, kuh, zombie]) for (const v of Object.values(e)) assert.ok(v > 0 && v <= 1);
  // Höchstens 4 Zusatz-Eigenschaften über die Grundliste des Kerns hinaus (der Kern nimmt im ganzen Dorf 12 weitere an)
  const extra = new Set();
  for (const n of ['ice', 'lava', 'spider_eye', 'glass', 'oak_log', 'zombie']) for (const k of Object.keys(eigenschaften('block', { name: n }))) extra.add(k);
  const KERN = ['hart', 'weich', 'schwer', 'essbar', 'brennbar', 'leuchtend', 'flüssig', 'lebendig', 'gefährlich', 'zahm', 'selten', 'nützlich', 'wachsend', 'laut', 'beweglich', 'tragbar'];
  assert.ok([...extra].filter((k) => !KERN.includes(k)).length <= 4);
  assert.equal(artVonEntity({ type: 'player', username: 'Le' }), null);
  assert.equal(artVonEntity({ type: 'hostile', name: 'zombie' }), 'monster');
  assert.equal(artVonEntity({ type: 'mob', kind: 'Hostile mobs', name: 'creeper' }), 'monster');
  assert.equal(artVonEntity({ type: 'animal', name: 'cow' }), 'tier');
  assert.equal(artVonEntity({ type: 'object', name: 'item' }), null);
});

test('Sinne: Drossel, neue Schlüssel zuerst, Wiederholung erst später', () => {
  const s = erzeugeSinne({ abstandMs: 3000, maxJe: 2, wiederMs: 10000 });
  const L = ['stone', 'dirt', 'cow', 'oak_log'].map((k) => ({ schluessel: k, art: 'block', eig: {} }));
  assert.deepEqual(s.auswahl(1, L, 0).map((w) => w.schluessel), ['stone', 'dirt']);
  assert.deepEqual(s.auswahl(1, L, 1000), []); // zu früh
  assert.deepEqual(s.auswahl(1, L, 3000).map((w) => w.schluessel), ['cow', 'oak_log']);
  assert.deepEqual(s.auswahl(1, L, 6000), []); // alles gemeldet, noch nicht wieder fällig
  assert.deepEqual(s.auswahl(1, [...L, { schluessel: 'sand' }], 10000).map((w) => w.schluessel), ['sand', 'stone']);
  assert.deepEqual(s.auswahl(2, L, 10000).map((w) => w.schluessel), ['stone', 'dirt']); // je Bot eigen
});

// ---------- Attrappen-Welt: Boden auf y 0, ein Turm bei x 0, z 0 bis y 19 ----------
class V {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; }
  offset(a, b, c) { return new V(this.x + a, this.y + b, this.z + c); }
  floored() { return new V(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)); }
  distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); }
  clone() { return new V(this.x, this.y, this.z); }
}
function attrappeBot({ turm = 20, inventar = ['water_bucket'], x = 0.5, z = 0.5 } = {}) {
  const extra = new Map(); // "x,y,z" → Name
  const name = (bx, by, bz) => extra.get(`${bx},${by},${bz}`) ?? (by === 0 || (bx === 0 && bz === 0 && by < turm) ? 'stone' : 'air');
  const block = (p) => { const q = new V(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)); const n = name(q.x, q.y, q.z); return { name: n, position: q, boundingBox: n === 'stone' || n === 'oak_planks' ? 'block' : 'empty', hardness: 1.5 }; };
  const bot = {
    username: 'Mara', health: 20, entity: { position: new V(x, turm, z), velocity: new V(0, 0, 0) }, heldItem: null, ctl: {}, blick: null, gesetzt: [], abgebaut: [],
    inventory: { items: () => bot.inv.map((n) => ({ name: n })) }, inv: [...inventar],
    equip: async (g) => { bot.heldItem = { name: g.name }; },
    setControlState: (k, v) => { bot.ctl[k] = v; },
    lookAt: async (p) => { bot.blick = p; },
    blockAt: block,
    findBlock: ({ matching }) => { for (const [k, n] of extra) { const [a, b, c] = k.split(',').map(Number); const bl = block(new V(a, b, c)); if (matching(bl) && bl.position.distanceTo(bot.entity.position) <= 5) return bl; } return null; },
    activateItem: () => {
      const h = bot.heldItem?.name; if (!bot.blick) return;
      const ziel = new V(Math.floor(bot.blick.x), Math.floor(bot.blick.y - 0.01), Math.floor(bot.blick.z));
      if (h === 'water_bucket' && block(ziel).boundingBox === 'block') { extra.set(`${ziel.x},${ziel.y + 1},${ziel.z}`, 'water'); bot.heldItem = { name: 'bucket' }; bot.inv = bot.inv.map((n) => (n === 'water_bucket' ? 'bucket' : n)); }
      else if (h === 'bucket') { const w = new V(Math.floor(bot.blick.x), Math.floor(bot.blick.y), Math.floor(bot.blick.z)); if (name(w.x, w.y, w.z) === 'water') { extra.delete(`${w.x},${w.y},${w.z}`); bot.heldItem = { name: 'water_bucket' }; bot.inv = bot.inv.map((n) => (n === 'bucket' ? 'water_bucket' : n)); } }
    },
    placeBlock: async (ref, face) => { const p = ref.position.offset(face.x, face.y, face.z); extra.set(`${p.x},${p.y},${p.z}`, bot.heldItem.name); bot.gesetzt.push([p.x, p.y, p.z, bot.heldItem.name]); },
    dig: async (b) => { extra.set(`${b.position.x},${b.position.y},${b.position.z}`, 'air'); bot.abgebaut.push([b.position.x, b.position.y, b.position.z]); },
    entities: {},
  };
  let hoch = null;
  const boden = (p) => { for (let y = Math.floor(p.y); y >= 0; y--) if (block(new V(p.x, y, p.z)).boundingBox === 'block') return y + 1; return 0; };
  bot.tick = () => {
    const p = bot.entity.position, v = bot.entity.velocity, unten = boden(p);
    hoch ??= p.y;
    const steht = p.y <= unten + 1e-6 && v.y <= 0;
    if (bot.ctl.jump && steht) v.y = 0.42;
    if (bot.ctl.forward) p.x += 0.2;
    const b2 = boden(p); // Boden unter der neuen Spalte, gemessen von der alten Höhe aus
    if (!steht || v.y > 0) { v.y -= 0.08; p.y += v.y; hoch = Math.max(hoch, p.y); }
    if (p.y <= b2) {
      const fall = hoch - b2, nass = name(Math.floor(p.x), b2, Math.floor(p.z)) === 'water';
      if (fall > 3 && !nass) bot.health -= Math.round(fall - 3);
      p.y = b2; v.y = 0; hoch = b2;
    }
  };
  bot.warte = async (ms) => { for (let t = 0; t < ms; t += 50) bot.tick(); };
  return bot;
}

test('Hände: Abstand zum Boden, nehmen, setzen und abbauen', async () => {
  const bot = attrappeBot({ turm: 5, inventar: ['oak_planks'], x: 3.5, z: 0.5 });
  bot.entity.position.y = 1; // steht auf dem Boden neben dem Turm
  assert.equal(abstandZumBoden(bot).abstand, 0);
  assert.equal(await nehmen(bot, 'diamond'), 'fehlt');
  assert.equal(await setzen(bot, 'oak_planks', new V(4, 1, 0)), true);
  assert.deepEqual(bot.gesetzt, [[4, 1, 0, 'oak_planks']]);
  const r = await fuehreAus(bot, [{ tat: 'setzen', ziel: 'oak_planks', ort: [2, 0, 0] }, { tat: 'abbauen', ort: [1, 0, 0] }], { warte: bot.warte });
  assert.equal(r.erfolg, true, JSON.stringify(r)); assert.equal(r.gelungen, 2);
  assert.deepEqual(bot.gesetzt.at(-1), [5, 1, 0, 'oak_planks']); assert.deepEqual(bot.abgebaut, [[4, 1, 0]]);
});

test('Ausführer: unbekannte Tat zählt als nicht gelungen, fehlende Dinge machen den Versuch unmöglich', async () => {
  const bot = attrappeBot({ turm: 1, inventar: [] }); bot.entity.position.y = 1;
  const r = await fuehreAus(bot, [{ tat: 'zaubern' }, { tat: 'springen' }], { warte: bot.warte });
  assert.equal(r.erfolg, false); assert.deepEqual(r.schritte, [false, true]); assert.equal(r.moeglich, true);
  const r2 = await fuehreAus(bot, [{ tat: 'nehmen', ziel: 'water_bucket' }], { warte: bot.warte });
  assert.equal(r2.moeglich, false); assert.equal(r2.erfolg, false);
});

test('Streuung ist fest (ohne Zufall) und bleibt in den Grenzen', () => {
  assert.equal(hash('abc'), hash('abc')); assert.notEqual(hash('abc'), hash('abd'));
  const werte = Array.from({ length: 200 }, (_, i) => versatz(300, `Mara|2|${i}`));
  assert.ok(werte.every((v) => Number.isInteger(v) && v >= -300 && v <= 300));
  assert.ok(new Set(werte).size > 50);
  assert.deepEqual(werte, Array.from({ length: 200 }, (_, i) => versatz(300, `Mara|2|${i}`)));
  assert.equal(versatz(0, 'x'), 0);
});

test('Wasser-Sprung: pünktlich gelingt er ohne Schaden, zu spät verletzt er, ohne Höhe ist er nicht möglich', async () => {
  const gut = attrappeBot();
  const r = await fuehreAus(gut, MLG.schritte, { warte: gut.warte, streuung: 0 });
  assert.equal(r.moeglich, true); assert.equal(gut.health, 20, 'kein Fallschaden');
  assert.equal(r.erfolg, true, JSON.stringify(r)); assert.equal(r.abweichung, 0);
  assert.equal(gut.heldItem.name, 'water_bucket', 'Wasser wieder aufgehoben');
  // ein Versuch, dessen Versatz deutlich zu spät liegt
  const nr = Array.from({ length: 500 }, (_, i) => i).find((i) => versatz(400, `Mara|2|${i}`) > 300);
  const spaet = attrappeBot();
  const r2 = await fuehreAus(spaet, MLG.schritte, { warte: spaet.warte, streuung: 400, versuch: nr });
  assert.ok(spaet.health < 20); assert.equal(r2.erfolg, false); assert.ok(r2.abweichung > 300);
  const flach = attrappeBot({ turm: 1 }); flach.entity.position.y = 1;
  const r3 = await fuehreAus(flach, MLG.schritte, { warte: flach.warte });
  assert.equal(r3.moeglich, false); assert.equal(flach.health, 20);
});

test('wahrnehmen: Blöcke, Tiere ohne Spieler, Gegenstand in der Hand', () => {
  const bot = attrappeBot({ turm: 3, x: 2.5 }); bot.entity.position.y = 1;
  bot.entities = { 1: { type: 'animal', name: 'cow', position: new V(4, 1, 0) }, 2: { type: 'player', username: 'Le', name: 'player', position: new V(3, 1, 0) }, 3: { type: 'hostile', name: 'zombie', position: new V(50, 1, 0) } };
  bot.heldItem = { name: 'bread' }; bot.registry = { foodsByName: { bread: { foodPoints: 5 } } };
  const w = wahrnehmen(bot);
  const k = w.map((x) => x.schluessel);
  assert.ok(k.includes('stone') && k.includes('cow') && k.includes('bread'));
  assert.ok(!k.includes('player') && !k.includes('zombie')); // Spieler zählen nicht, das Monster ist zu weit
  assert.ok(w.find((x) => x.schluessel === 'bread').eig.essbar > 0.5);
});

test('Zuschauen: Blockwechsel, Schritte, Ruhe und !zeig … !fertig', () => {
  assert.equal(deuteBlockwechsel('air', 'oak_planks'), 'setzen');
  assert.equal(deuteBlockwechsel('stone', 'air'), 'abbauen');
  assert.equal(deuteBlockwechsel('air', 'water'), null); assert.equal(deuteBlockwechsel('stone', 'dirt'), null);
  const ev = [
    { tat: 'setzen', ziel: 'cobblestone', pos: { x: 10, y: 64, z: 5 }, t: 1000 },
    { tat: 'setzen', ziel: 'cobblestone', pos: { x: 11, y: 64, z: 5 }, t: 1600 },
    { tat: 'setzen', ziel: 'dirt', pos: { x: 12, y: 64, z: 5 }, t: 2000 },
    { tat: 'abbauen', ziel: 'dirt', pos: { x: 12, y: 64, z: 5 }, t: 2300 }, // vertan
    { tat: 'setzen', ziel: 'oak_planks', pos: { x: 11, y: 65, z: 5 }, t: 3000 },
  ];
  assert.deepEqual(schritteAusBloecken(ev), [
    { tat: 'setzen', ziel: 'cobblestone', ort: [0, 0, 0] },
    { tat: 'setzen', ziel: 'cobblestone', ort: [1, 0, 0], nach: 600 },
    { tat: 'setzen', ziel: 'oak_planks', ort: [1, 1, 0], nach: 1400 },
  ]);
  assert.equal(bauName(schritteAusBloecken(ev)), 'Bau aus cobblestone');
  const z = erzeugeZuschauer({ ruheMs: 4000 });
  for (const e of ev) z.block(e);
  assert.equal(z.takt(5000), null); // noch keine 4 s Ruhe
  const r = z.takt(7000);
  assert.equal(r.name, 'Bau aus cobblestone'); assert.equal(r.schritte.length, 3); assert.deepEqual(r.ort, { x: 10, y: 64, z: 5 });
  assert.equal(z.takt(20000), null);
  z.block(ev[0]); assert.equal(z.takt(9000), null, 'ein einzelner Block ist kein Vormachen'); assert.equal(z.sammelt, false);
  z.beginne('Treppe', 10000); z.block({ ...ev[0], t: 10500 });
  assert.equal(z.takt(20000), null, 'mit !zeig wartet es auf !fertig');
  const r2 = z.fertig();
  assert.equal(r2.name, 'Treppe'); assert.equal(r2.schritte.length, 1);
  assert.equal(z.fertig(), null);
});

test('Zeigen: Hand vor Blick, Blickrichtung, nächste Figur, Chat-Befehle', () => {
  assert.equal(zeigeZiel({ gehalten: { name: 'bread', foodPoints: 5 }, angeschaut: { name: 'stone' } }).schluessel, 'bread');
  const b = zeigeZiel({ angeschaut: { name: 'stone', hardness: 1.5 } });
  assert.equal(b.art, 'block'); assert.ok(b.eig.hart > 0);
  assert.equal(zeigeZiel({}), null); assert.equal(zeigeZiel({ gehalten: { name: 'air' } }), null);
  const d = blickRichtung(0, 0); assert.ok(Math.abs(d.z + 1) < 1e-9 && Math.abs(d.x) < 1e-9);
  assert.ok(Math.abs(blickRichtung(0, -Math.PI / 2).y + 1) < 1e-9);
  const F = [{ id: 1, pos: { x: 0, z: 0 } }, { id: 2, pos: { x: 5, z: 0 } }];
  assert.equal(naechsteFigur(F, { x: 4, z: 0 }).id, 2); assert.equal(naechsteFigur(F, { x: 100, z: 0 }), null);
  assert.deepEqual(deuteChat('!das Glitzerstein'), { befehl: 'das', wert: 'Glitzerstein' });
  assert.deepEqual(deuteChat('!zeig Treppe bauen'), { befehl: 'zeig', wert: 'Treppe bauen' });
  assert.deepEqual(deuteChat('!mlg'), { befehl: 'mlg', wert: '' });
  assert.deepEqual(deuteChat('!fertig'), { befehl: 'fertig', wert: '' });
});

// ---------- Leitung mit Kern: Wahrnehmungen gehen als welt, !mlg als vormachen, ueben als versuch ----------
function leitungsBot(name, mc) {
  const b = { name, pos: { x: 0, z: 0 }, gefluestert: [], chat: null, block: null, ausgefuehrt: [], wahr: [{ schluessel: 'oak_log', art: 'block', eig: { brennbar: 0.8, hart: 0.4 } }, { schluessel: 'cow', art: 'tier', eig: { lebendig: 1, zahm: 1 } }] };
  Object.assign(b, {
    gehe: (x, z) => { b.pos = { x, z }; }, sage: () => {}, fluester: (an, t) => b.gefluestert.push(t), schleichen: () => {}, position: () => b.pos,
    spielerPos: (n) => mc.spieler[n] ?? null, teleportiere: () => {}, onChat: (cb) => { b.chat = cb; }, onEnde: () => {}, beenden: () => {},
    onBlock: (cb) => { b.block = cb; }, wahrnehmung: () => b.wahr,
    fuehreAus: async (schritte, opt) => { b.ausgefuehrt.push({ schritte, opt }); return { erfolg: true, abweichung: 40, moeglich: true, gelungen: schritte.length }; },
    spielerZeigt: () => ({ gehalten: { name: 'bread', foodPoints: 5 }, angeschaut: null }),
  });
  return b;
}
async function aufbau(einstellungen = {}) {
  const welt = erzeugeWelt({ seed: 3 });
  const mc = { spieler: {} }, bots = new Map(), an = [], antworten = [];
  let uhr = 0;
  const l = erzeugeLeitung({
    senden: (m) => { an.push(m); const a = anwenden(welt, m); if (a) { antworten.push(a); l.empfange(a); } },
    erzeugeBot: async (name) => { const b = leitungsBot(name, mc); bots.set(name, b); return b; },
    einstellungen: { anmeldeAbstandMs: 0, spieler: 'Le', ...einstellungen }, jetzt: () => uhr,
  });
  l.empfange(hallo(welt.state)); l.empfange({ typ: 'rolle', steuert: true });
  l.empfange(schnappschuss(welt.state));
  for (let i = 0; i < 20; i++) { l.takt(); await null; }
  l.empfange(schnappschuss(welt.state));
  return { welt, mc, bots, an, antworten, l, weiter: (ms) => { uhr += ms; } };
}

test('Leitung: ohne Entdecken im Kern meldet Minecraft nichts', async () => {
  const { an, l, weiter } = await aufbau();
  weiter(5000); l.takt();
  assert.ok(!an.some((m) => ['welt', 'einstellung', 'vormachen'].includes(m.typ)));
});

test('Leitung: Wahrnehmungen, !das, !mlg und Üben gehen an den Kern', async () => {
  const { welt, mc, bots, an, antworten, l, weiter } = await aufbau({ entdecken: true, haende: true });
  assert.ok(an.some((m) => m.typ === 'einstellung' && m.entdecken === 'an'));
  assert.equal(welt.state.settings.haende, 'ansicht');
  l.empfange(schnappschuss(welt.state));
  weiter(3000); l.takt();
  const welt1 = an.filter((m) => m.typ === 'welt');
  assert.equal(welt1.length, 2 * welt.state.npcs.length);
  assert.ok(antworten.every((a) => a.typ !== 'fehler'), JSON.stringify(antworten.find((a) => a.typ === 'fehler')));
  const n = welt.state.npcs[0], f = l.figuren.get(n.id);
  assert.equal(n.entd.welt.oak_log.n, 1);
  // Spieler steht bei Bot 0 (alle anderen weit weg)
  for (const g of l.figuren.values()) g.bot.pos = g === f ? { x: 0, z: 0 } : { x: 500, z: 500 };
  mc.spieler.Le = { x: 1, z: 1 };
  const ohr = [...bots.values()].find((b) => b.chat);
  ohr.chat('Le', '!das Brot');
  const z = antworten.find((a) => a.typ === 'gezeigt');
  assert.equal(z.id, n.id); assert.equal(z.name, 'Brot');
  ohr.chat('Le', '!mlg');
  const v = antworten.find((a) => a.typ === 'vorgemacht');
  assert.equal(v.id, n.id); assert.equal(v.ablauf.name, 'Wasser-Sprung'); assert.equal(v.ablauf.schritte, 4);
  // Üben: nur in ruhigen Momenten
  n.action = 'hobby';
  l.empfange(schnappschuss(welt.state));
  weiter(3000); l.takt(); await null; await null;
  assert.equal(f.bot.ausgefuehrt.length, 1);
  assert.ok(f.bot.ausgefuehrt[0].opt.streuung > 0);
  const versuch = an.find((m) => m.typ === 'versuch');
  assert.equal(versuch.wer, n.id); assert.equal(versuch.erfolg, false, 'erst ein Teil der Schritte bekannt (vollstaendig false): kein Erfolg, auch wenn der Bot nichts abbekam'); assert.equal(versuch.abweichung, 40);
  assert.equal(antworten.find((a) => a.typ === 'versucht').versuche, 1);
  assert.ok(an.some((m) => m.typ === 'welt' && m.tat === 'nehmen' && m.schluessel === 'water_bucket'));
  weiter(3000); l.empfange(schnappschuss(welt.state)); l.takt(); await null;
  assert.equal(f.bot.ausgefuehrt.length, 1, 'höchstens alle 60 s');
  // Vorbauen: Spieler setzt zwei Blöcke nahe dem Bot, nach 4 s Ruhe geht es als vormachen
  const vorher = an.filter((m) => m.typ === 'vormachen').length;
  for (const g of l.figuren.values()) g.bot.pos = g === f ? { x: 0, z: 0 } : { x: 500, z: 500 }; // der Stand hat die Bots weiterlaufen lassen
  ohr.block({ alt: 'air', neu: 'cobblestone', pos: { x: 2, y: 64, z: 1 } }); weiter(500);
  ohr.block({ alt: 'air', neu: 'cobblestone', pos: { x: 3, y: 64, z: 1 } });
  l.takt(); assert.equal(an.filter((m) => m.typ === 'vormachen').length, vorher);
  weiter(4500); l.takt();
  const bau = an.filter((m) => m.typ === 'vormachen').at(-1);
  assert.equal(bau.wer, n.id); assert.deepEqual(bau.schritte.map((s) => s.ort), [[0, 0, 0], [1, 0, 0]]);
});

test('Leitung: Üben meldet erfolg nur, wenn der Bewohner alle Schritte kennt (ueben.vollstaendig)', async () => {
  for (const vollstaendig of [false, true]) {
    const { welt, an, l, weiter } = await aufbau({ entdecken: true, haende: true });
    const s = schnappschuss(welt.state), b = s.bewohner[0];
    b.action = 'hobby'; b.ueben = { id: 'k1', name: 'Hupfen', schritte: [{ tat: 'springen' }], vollstaendig, streuung: 0, koennen: 0 };
    l.empfange(s); weiter(3000); l.takt(); await null; await null;
    const v = an.find((m) => m.typ === 'versuch');
    assert.equal(v.erfolg, vollstaendig, `vollstaendig ${vollstaendig}`);
    assert.equal(an.find((m) => m.typ === 'welt' && m.tat === 'springen') ?? null, null); // springen ist keine Dingtat: keine Folge
  }
});

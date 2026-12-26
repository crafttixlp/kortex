// Minecraft: Bauen nach Auftrag des Kerns (Konzept docs/KONZEPT-MINECRAFT-HANDELN.md, stand.bewohner[].auftrag mit art 'bauen').
// Bot ist eine Attrappe (kein Server); geprüft werden der Plan (unten zuerst, höchstens 64), die Grenzen, die Pause, fehlendes Material,
// die Schalter, der Abgleich in auftraege.js und das Feld `auftrag` im Stand der Brücke.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fehlendeBloecke, erzeugeSetzer, bauenErlaubt, umgebungErlaubt, ausdehnung, pruefePlan } from '../minecraft/lib/taten/setzen.js';
import { erzeugeAuftraege, vergleiche, getanVon, ZEITLIMIT_MS } from '../minecraft/lib/auftraege.js';
import { bauwerkBloecke } from '../minecraft/lib/bauwerk.js';
import { baueKarte, kernZuMc } from '../minecraft/lib/karte.js';
import { erzeugeLeitung } from '../minecraft/lib/leitung.js';
import { createState, advance } from '../src/core/sim.js';
import { erzeugeWelt, hallo, schnappschuss, PROTOKOLL_VERSION } from '../src/bruecke/protokoll.js';
import { bauAuftraege, MAX_BAU_AUFTRAEGE } from '../src/bruecke/welt-nachrichten.js';
import { BAUWERKE } from '../src/core/bau-werk-katalog.js';
import { DAY } from './helpers.js';

class V {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; }
  offset(a, b, c) { return new V(this.x + a, this.y + b, this.z + c); }
  floored() { return new V(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z)); }
  distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); }
}
const KARTE = baueKarte({}, { bloeckeProEinheit: 0.1, ursprung: { x: 0, z: 0 } }); // Kern (500, 300) = Minecraft (50, 30)
// Attrappen-Bot: Boden aus Stein bis y 0, sonst Luft; `fremd` sind schon vorhandene Blöcke.
function attrappe({ inventar = ['oak_stairs', 'oak_slab', 'oak_planks', 'oak_fence', 'bricks', 'furnace', 'brick_wall', 'oak_log', 'chain', 'barrel', 'chest', 'spruce_planks', 'spruce_slab'], pos = [49.5, 1, 32.5], fremd = {} } = {}) {
  const welt = new Map(Object.entries(fremd)), inv = [...inventar];
  const name = (x, y, z) => welt.get(`${x},${y},${z}`) ?? (y <= 0 ? 'stone' : 'air');
  const bot = {
    username: 'Mara', entity: { position: new V(...pos) }, heldItem: null, gesetzt: [], abgebaut: [], welt,
    inventory: { items: () => inv.map((n) => ({ name: n })) },
    equip: async (g) => { bot.heldItem = { name: g.name }; }, lookAt: async () => {}, setControlState() {},
    blockAt: (p) => { const q = p.floored(), n = name(q.x, q.y, q.z); return { name: n, position: q, boundingBox: n === 'air' ? 'empty' : 'block' }; },
    placeBlock: async (ref, f) => { const p = ref.position.offset(f.x, f.y, f.z); welt.set(`${p.x},${p.y},${p.z}`, bot.heldItem.name); bot.gesetzt.push([p.x, p.y, p.z, bot.heldItem.name]); },
    dig: async (b) => { bot.abgebaut.push([b.position.x, b.position.y, b.position.z]); },
  };
  return bot;
}
const BANK = { bauwerk: 'bank', fortschritt: 1, x: 500, y: 300 };
// Auftrag `bauen` wie ihn die Brücke schickt (Kern-Koordinaten 500/300 = Minecraft 50/30)
const planVon = (key, fortschritt = 1, info) => bauwerkBloecke(key, fortschritt, info).slice(0, 64).map((b) => ({ dx: b.dx, dy: b.dy, dz: b.dz, block: b.block }));
const auftrag = (o = {}) => ({ id: 'bau-bank-100-1', art: 'bauen', ziel: 'bank', ort: { x: 500, y: 300 }, plan: planVon('bank'), bis: 100, grund: 'hilft beim Bau: Neue Bank', ...o });
// Setzer mit Scheinuhr: warten spult die Uhr vor
function setzerMitUhr(extra = {}) {
  const u = { t: 0, log: [], warte: [] };
  const warte = async (ms) => { u.warte.push(ms); u.t += ms; };
  return { u, setzer: erzeugeSetzer({ jetzt: () => u.t, log: (m) => u.log.push(m), warte, env: {}, ...extra }) };
}

test('Fehlende Blöcke: von unten nach oben, bei gleicher Höhe nah zuerst; schon Stehendes zählt nicht', () => {
  const ursprung = { x: 0, y: 1, z: 0 }, steht = (p) => (p.y <= 0 ? 'stone' : 'air');
  const nah0 = fehlendeBloecke({ plan: planVon('brunnendach'), ursprung, steht, bot: { x: 2.5, z: 2.5 } });
  assert.deepEqual(nah0.fehlt[0].pos, { x: 2, y: 1, z: 2 }, 'unterste Reihe, nächste Säule zuerst');
  for (let i = 1; i < nah0.fehlt.length; i++) assert.ok(nah0.fehlt[i].dy >= nah0.fehlt[i - 1].dy);
  assert.equal(nah0.fehlt.length, bauwerkBloecke('brunnendach').length);
  const teil = fehlendeBloecke({ plan: planVon('bank'), ursprung, steht: (p) => (p.x === 0 && p.y === 1 && p.z === 0 ? 'oak_stairs' : steht(p)) });
  assert.equal(teil.stehtSchon, 1); assert.deepEqual(teil.fehlt.map((f) => f.block), ['oak_slab', 'oak_stairs']);
  const halb = fehlendeBloecke({ plan: planVon('bank', 0.34), ursprung, steht }); assert.equal(halb.fehlt.length, 1, 'nur der Anfang der Liste');
  assert.equal(fehlendeBloecke({ plan: [], ursprung, steht }).gesamt, 0);
});

test('Plan prüfen: höchstens 64 Einträge, unten zuerst, nichts Gefährliches, keine krummen Werte', () => {
  const eins = { dx: 0, dy: 0, dz: 0, block: 'oak_planks' };
  assert.equal(pruefePlan(Array.from({ length: 65 }, (_, i) => ({ ...eins, dx: i }))), null, '65 sind zu viel');
  assert.equal(pruefePlan(Array.from({ length: 64 }, (_, i) => ({ ...eins, dx: i }))).length, 64);
  for (const schlecht of [[], null, 'x', [{ ...eins, block: 'tnt' }], [{ ...eins, block: 'lava' }], [{ ...eins, block: 'fire' }], [{ ...eins, dx: 1.5 }], [{ ...eins, block: 'Oak Planks' }], [{ ...eins, dy: NaN }], [null]]) assert.equal(pruefePlan(schlecht), null, JSON.stringify(schlecht));
  assert.deepEqual(pruefePlan([{ ...eins, dy: 2, dx: 5 }, { ...eins, dy: 0, dx: 7 }, { ...eins, dy: 1, dx: 6 }]).map((b) => b.dy), [0, 1, 2]);
  assert.equal(ausdehnung(planVon('bank')).dx, 3);
});

test('Setzer baut Block für Block mit Pause (ein Block alle 4 s); am Ende ist die Bank fertig', async () => {
  const { u, setzer } = setzerMitUhr(), bot = attrappe();
  const r = await setzer.fuehre(bot, auftrag(), KARTE);
  assert.deepEqual([r.ausgang, r.menge, r.gruende], ['erfolg', 3, []]);
  assert.deepEqual(r.verbraucht, [{ name: 'oak_stairs', anzahl: 2 }, { name: 'oak_slab', anzahl: 1 }]);
  assert.deepEqual(bot.gesetzt.map((g) => g.join()), ['50,1,30,oak_stairs', '51,1,30,oak_slab', '52,1,30,oak_stairs']);
  assert.deepEqual(u.warte, [4000, 4000], 'vor dem ersten Block keine Pause, danach 4 s');
  assert.deepEqual(bot.abgebaut, []);
  // zweiter Auftrag kurz danach: Bank steht schon, nichts zu tun
  const r2 = await setzer.fuehre(bot, auftrag({ id: 'bau-bank-100-2' }), KARTE); assert.deepEqual([r2.ausgang, r2.menge], ['erfolg', 0]);
  // ein neuer Auftrag eines Bots, der eben gesetzt hat, wartet ebenfalls die Pause ab
  const bot2 = attrappe({ pos: [52.5, 1, 31.5] }), t0 = u.t; await setzer.fuehre(bot2, auftrag({ ort: { x: 600, y: 300 } }), KARTE); assert.ok(u.t >= t0);
});

test('Fortschritt: bei 0.34 steht nur der erste Block, danach nichts mehr zu tun', async () => {
  const { setzer } = setzerMitUhr(), bot = attrappe();
  const r = await setzer.fuehre(bot, auftrag({ plan: planVon('bank', 0.34) }), KARTE);
  assert.deepEqual([r.ausgang, r.menge, bot.gesetzt.length], ['erfolg', 1, 1]);
});

test('Nie außerhalb des Plans und nie Fremdes anfassen: besetzte Plätze bleiben, nichts wird abgebaut', async () => {
  const { setzer } = setzerMitUhr(), bot = attrappe({ fremd: { '51,1,30': 'cobblestone' } });
  const erlaubt = new Set(bauwerkBloecke('bank').map((b) => `${50 + b.dx},${1 + b.dy},${30 + b.dz}`));
  const r = await setzer.fuehre(bot, auftrag(), KARTE);
  assert.deepEqual([r.ausgang, r.gruende], ['teil', ['belegt']], 'gesetzt, was ging; der Rest ist belegt');
  assert.ok(bot.gesetzt.length === 2 && bot.gesetzt.every((g) => erlaubt.has(g.slice(0, 3).join())), JSON.stringify(bot.gesetzt));
  assert.equal(bot.welt.get('51,1,30'), 'cobblestone'); assert.deepEqual(bot.abgebaut, []);
  // nur belegt, nichts gesetzt: Fehlschlag
  const b2 = attrappe({ fremd: { '50,1,30': 'dirt', '51,1,30': 'dirt', '52,1,30': 'dirt' } });
  assert.deepEqual(Object.values(await setzer.fuehre(b2, auftrag({ id: 'x' }), KARTE)).slice(0, 2), ['fehlschlag', 0]);
  // große Bauwerke: alles, was je gesetzt wird, liegt im Plan
  const b3 = attrappe({ pos: [52.5, 1, 31.5] }), liste = new Set(planVon('brunnendach').map((b) => `${50 + b.dx},${1 + b.dy},${30 + b.dz}`));
  const voll = auftrag({ ziel: 'brunnendach', plan: planVon('brunnendach') });
  const r3 = await setzerMitUhr().setzer.fuehre(b3, voll, KARTE);
  assert.ok(b3.gesetzt.length > 0 && b3.gesetzt.every((g) => liste.has(g.slice(0, 3).join()))); assert.equal(r3.ausgang, 'erfolg');
  assert.ok(b3.gesetzt.every((g, i, a) => i === 0 || g[1] >= a[i - 1][1]), 'unten zuerst');
});

test('Zu weit weg, zu groß, kaputter Plan oder kein Ort: kein Bauen, begründet', async () => {
  const { setzer } = setzerMitUhr(), fern = attrappe({ pos: [300.5, 1, 300.5] });
  assert.deepEqual([(await setzer.fuehre(fern, auftrag(), KARTE)).gruende, fern.gesetzt.length], [['zu_weit'], 0]);
  const gross = [{ dx: 0, dy: 0, dz: 0, block: 'oak_planks' }, { dx: 30, dy: 0, dz: 0, block: 'oak_planks' }];
  assert.deepEqual((await setzer.fuehre(attrappe(), auftrag({ plan: gross }), KARTE)).gruende, ['zu_gross']);
  assert.deepEqual((await setzer.fuehre(attrappe(), auftrag({ plan: [] }), KARTE)).gruende, ['plan_falsch']);
  assert.deepEqual((await setzer.fuehre(attrappe(), auftrag({ plan: [{ dx: 0, dy: 0, dz: 0, block: 'tnt' }] }), KARTE)).gruende, ['plan_falsch']);
  assert.deepEqual((await setzer.fuehre(attrappe(), auftrag({ ort: null }), KARTE)).gruende, ['kein_ziel']);
  assert.deepEqual((await setzer.fuehre(attrappe(), auftrag(), null)).gruende, ['kein_ziel']);
});

test('Fehlendes Material: nicht bauen, Grund material_fehlt, einmal loggen; mit Material klappt es später', async () => {
  const { u, setzer } = setzerMitUhr(), bot = attrappe({ inventar: ['oak_slab'] });
  const r = await setzer.fuehre(bot, auftrag(), KARTE);
  assert.deepEqual([r.ausgang, r.menge, r.gruende], ['fehlschlag', 0, ['material_fehlt']]); assert.equal(bot.gesetzt.length, 0);
  assert.equal(u.log.length, 1); assert.match(u.log[0], /Material fehlt.*oak_stairs/);
  u.t += 1000; await setzer.fuehre(bot, auftrag(), KARTE); assert.equal(u.log.length, 1, 'nicht dasselbe immer wieder loggen');
  u.t += 40_000; bot.inventory.items = () => [{ name: 'oak_stairs' }, { name: 'oak_slab' }];
  assert.equal((await setzer.fuehre(bot, auftrag(), KARTE)).ausgang, 'erfolg');
  // schon etwas gesetzt, dann fehlt das Material: Teilerfolg
  const b2 = attrappe({ inventar: ['oak_stairs'] }), r2 = await setzerMitUhr().setzer.fuehre(b2, auftrag(), KARTE);
  assert.deepEqual([r2.ausgang, r2.menge, r2.gruende], ['teil', 1, ['material_fehlt']]);
});

test('Abbruch mitten im Auftrag: es wird nichts mehr gesetzt, Ausgang abgebrochen', async () => {
  const { setzer } = setzerMitUhr(), bot = attrappe(); let n = 0;
  const r = await setzer.fuehre(bot, auftrag(), KARTE, { abbruch: () => bot.gesetzt.length >= 1 && ++n > 0 });
  assert.deepEqual([r.ausgang, r.menge, bot.gesetzt.length], ['abgebrochen', 1, 1]);
});

test('Schalter: BRUECKE_BAUEN=aus verhindert das Bauen, haende muss an sein', async () => {
  assert.equal(umgebungErlaubt({}), true); assert.equal(umgebungErlaubt({ BRUECKE_BAUEN: 'an' }), true); assert.equal(umgebungErlaubt({ BRUECKE_BAUEN: 'aus' }), false); assert.equal(umgebungErlaubt({ BRUECKE_BAUEN: 'AUS' }), false);
  assert.equal(bauenErlaubt({ haende: true }, {}), true); assert.equal(bauenErlaubt({ haende: false }, {}), false); assert.equal(bauenErlaubt({}, {}), false); assert.equal(bauenErlaubt({ haende: true }, { BRUECKE_BAUEN: 'aus' }), false);
  const bot = attrappe(), { setzer } = setzerMitUhr({ env: { BRUECKE_BAUEN: 'aus' } });
  const r = await setzer.fuehre(bot, auftrag(), KARTE); assert.equal(r.ausgang, 'unmoeglich'); assert.equal(bot.gesetzt.length, 0);
});

// ---------- auftraege.js ----------
// Schein-Figur mit Bot, dessen fuehreAuftrag erst auf Zuruf fertig wird
function scheinFigur(id = 1) {
  const f = { id, name: `F${id}`, beschaeftigt: false, ziel: 'x' }, aufrufe = [], abgebrochen = [];
  let los = null;
  f.bot = {
    fuehreAuftrag: (a, o) => new Promise((ok) => { aufrufe.push([a, o]); los = ok; }),
    abbrechen: () => { abgebrochen.push(1); },
  };
  return { f, aufrufe, abgebrochen, fertig: (r) => los(r) };
}
const lass = async () => { for (let i = 0; i < 5; i++) await null; };

test('Aufträge: neu, gleich, weg; ein Auftrag je Bot; Ergebnis wird angelegt', async () => {
  const u = { t: 0 }, ergebnisse = [], A = erzeugeAuftraege({ jetzt: () => u.t, melde: (g) => ergebnisse.push(g) });
  const { f, aufrufe, abgebrochen, fertig } = scheinFigur(7), a = auftrag();
  assert.equal(A.abgleich(f, undefined), 'nichts');
  assert.equal(A.abgleich(f, a, { karte: KARTE }), 'neu'); assert.equal(aufrufe.length, 1); assert.equal(aufrufe[0][1].karte, KARTE); assert.equal(f.beschaeftigt, true);
  assert.equal(A.abgleich(f, { ...a, bis: 200 }), 'gleich', 'selbe id: weiterlaufen'); assert.equal(aufrufe.length, 1);
  // ein anderer Auftrag, solange einer läuft: der alte wird abgebrochen, der neue startet erst danach (ein Auftrag je Bot)
  assert.equal(A.abgleich(f, auftrag({ id: 'bau-bank-100-2' })), 'wartet'); assert.equal(abgebrochen.length, 1); assert.equal(aufrufe.length, 1);
  assert.equal(A.abgleich(f, auftrag({ id: 'bau-bank-100-2' })), 'wartet'); assert.equal(abgebrochen.length, 1, 'nur einmal abbrechen');
  fertig({ ausgang: 'abgebrochen', menge: 1, verbraucht: [], gruende: [] }); await lass();
  assert.equal(f.beschaeftigt, false); assert.equal(ergebnisse.length, 1);
  assert.deepEqual([ergebnisse[0].typ, ergebnisse[0].id, ergebnisse[0].wer, ergebnisse[0].ausgang, ergebnisse[0].gruende], ['getan', 'bau-bank-100-1', 7, 'abgebrochen', ['ersetzt']]);
  assert.equal(A.abgleich(f, auftrag({ id: 'bau-bank-100-2' })), 'neu'); assert.equal(aufrufe.length, 2);
  // Auftrag verschwindet aus dem Stand: abbrechen
  assert.equal(A.abgleich(f, undefined), 'weg'); assert.equal(abgebrochen.length, 2);
  fertig({ ausgang: 'abgebrochen', menge: 0, verbraucht: [], gruende: [] }); await lass();
  assert.deepEqual(ergebnisse[1].gruende, ['weg']); assert.equal(A.anzahl(), 0);
  assert.equal(A.abgleich(f, undefined), 'nichts');
});

test('Aufträge: erledigt bleibt erledigt, nicht Geglücktes wird nach einer Pause noch einmal versucht', async () => {
  const u = { t: 0 }, ergebnisse = [], A = erzeugeAuftraege({ jetzt: () => u.t, melde: (g) => ergebnisse.push(g) });
  const { f, aufrufe, fertig } = scheinFigur(), a = auftrag();
  A.abgleich(f, a); fertig({ ausgang: 'erfolg', menge: 3, verbraucht: [{ name: 'oak_slab', anzahl: 1 }], gruende: [] }); await lass();
  assert.equal(ergebnisse[0].ausgang, 'erfolg'); assert.equal(ergebnisse[0].menge, 3);
  u.t += 10 * 60_000; assert.equal(A.abgleich(f, a), 'fertig', 'gleiche id nach Erfolg: nicht noch einmal'); assert.equal(aufrufe.length, 1);
  assert.equal(A.abgleich(f, undefined), 'nichts'); assert.equal(A.abgleich(f, a), 'neu', 'verschwunden und wieder da: neuer Auftrag'); fertig({ ausgang: 'fehlschlag', gruende: ['material_fehlt'] }); await lass();
  assert.equal(A.abgleich(f, a), 'fertig'); u.t += 31_000; assert.equal(A.abgleich(f, a), 'neu', 'nach 30 s wieder'); assert.equal(aufrufe.length, 3);
  fertig({ ausgang: 'erfolg' }); await lass();
});

test('Aufträge: Zeitlimit von 3 echten Minuten bricht ab (Grund zeit); stürzt der Bot ab, kommt ein Fehlschlag', async () => {
  const u = { t: 0 }, ergebnisse = [], A = erzeugeAuftraege({ jetzt: () => u.t, melde: (g) => ergebnisse.push(g) });
  const { f, abgebrochen, fertig } = scheinFigur(); A.abgleich(f, auftrag());
  u.t = ZEITLIMIT_MS - 1; assert.equal(A.abgleich(f, auftrag()), 'gleich');
  u.t = ZEITLIMIT_MS + 1; assert.equal(A.abgleich(f, auftrag()), 'zeit'); assert.equal(abgebrochen.length, 1);
  assert.equal(A.abgleich(f, auftrag()), 'gleich', 'wartet auf das Ende des Bots, bricht nicht doppelt ab'); assert.equal(abgebrochen.length, 1);
  fertig({ ausgang: 'teil', menge: 2, gruende: [] }); await lass();
  assert.deepEqual([ergebnisse[0].ausgang, ergebnisse[0].gruende, ergebnisse[0].menge, ergebnisse[0].dauer], ['abgebrochen', ['zeit'], 2, ZEITLIMIT_MS + 1]);
  const g = { id: 2, name: 'G', beschaeftigt: false, bot: { fuehreAuftrag: () => { throw new Error('kaputt'); }, abbrechen() {} } };
  A.abgleich(g, auftrag({ id: 'y' })); await lass(); assert.equal(g.beschaeftigt, false); assert.deepEqual([ergebnisse[1].ausgang, ergebnisse[1].gruende], ['fehlschlag', ['fehler']]);
});

test('Aufträge: andere Arten sind unmöglich (noch_nicht), der Bot wird nicht gefragt; besetzte Bots und mehr als 4 gleichzeitig warten', async () => {
  const ergebnisse = [], A = erzeugeAuftraege({ melde: (g) => ergebnisse.push(g) });
  const s = scheinFigur();
  for (const art of ['abbauen', 'ernten', 'craften', 'ausprobieren', 'wehren', 'unbekannt']) assert.equal(A.abgleich(s.f, { id: `a-${art}`, art, ziel: 'holz' }), 'unmoeglich');
  assert.equal(s.aufrufe.length, 0); assert.equal(ergebnisse.length, 6);
  assert.ok(ergebnisse.every((g) => g.ausgang === 'unmoeglich' && g.gruende.join() === 'noch_nicht' && g.menge === 0));
  assert.equal(A.abgleich(s.f, { id: 'a-unbekannt', art: 'unbekannt' }), 'fertig', 'nur einmal melden');
  assert.equal(A.abgleich(s.f, { art: 'bauen' }), 'nichts', 'ohne id ist es kein Auftrag'); assert.equal(A.abgleich(s.f, 'x'), 'nichts');
  const uebt = scheinFigur(2); uebt.f.beschaeftigt = true; assert.equal(A.abgleich(uebt.f, auftrag()), 'besetzt'); assert.equal(uebt.aufrufe.length, 0);
  const fs = [1, 2, 3, 4, 5].map((i) => scheinFigur(10 + i)); const was = fs.map((x) => A.abgleich(x.f, auftrag({ id: `b${x.f.id}` })));
  assert.deepEqual(was, ['neu', 'neu', 'neu', 'neu', 'besetzt']); assert.equal(A.anzahl(), 4);
  assert.deepEqual([vergleiche(null, null), vergleiche(null, auftrag()), vergleiche({ id: 'bau-bank-100-1' }, auftrag()), vergleiche({ id: 'q' }, auftrag()), vergleiche({ id: 'q' }, null)], ['nichts', 'neu', 'gleich', 'wechsel', 'weg']);
  const g = getanVon(auftrag(), { ausgang: 'Quatsch', menge: 'viel', verbraucht: [{ name: 'a', anzahl: 1 }, null], gruende: ['x', 'x', 5] }, { wer: 3 });
  assert.deepEqual([g.ausgang, g.menge, g.verbraucht, g.gruende, g.wer], ['fehlschlag', 0, [{ name: 'a', anzahl: 1 }], ['x'], 3]);
});

// ---------- Leitung ----------
async function leitungMit(einstellungen, env) {
  const welt = erzeugeWelt({ seed: 3 }), aufrufe = [], bots = new Map();
  let uhr = 0; const alt = process.env.BRUECKE_BAUEN; if (env === undefined) delete process.env.BRUECKE_BAUEN; else process.env.BRUECKE_BAUEN = env;
  const l = erzeugeLeitung({
    senden: () => {}, einstellungen: { anmeldeAbstandMs: 0, ...einstellungen }, jetzt: () => uhr,
    erzeugeBot: async (name) => { const b = { name, gehe() {}, sage() {}, fluester() {}, schleichen() {}, position: () => ({ x: 0, z: 0 }), spielerPos: () => null, teleportiere() {}, onChat() {}, onEnde() {}, beenden() {}, abbrechen() {}, fuehreAuftrag: async (a) => { aufrufe.push([name, a]); return { ausgang: 'erfolg', menge: 0, verbraucht: [], gruende: [] }; } }; bots.set(name, b); return b; },
  });
  l.empfange(hallo(welt.state)); l.empfange({ typ: 'rolle', steuert: true });
  const s = schnappschuss(welt.state); l.empfange(s); for (let i = 0; i < 20; i++) { l.takt(); await null; }
  s.bewohner[0].auftrag = auftrag(); l.empfange(s); await null;
  if (alt === undefined) delete process.env.BRUECKE_BAUEN; else process.env.BRUECKE_BAUEN = alt;
  return aufrufe;
}
test('Leitung: ruft fuehreAuftrag nur bei `auftrag` im Stand, mit haende und ohne BRUECKE_BAUEN=aus', async () => {
  const an = await leitungMit({ haende: true }); assert.equal(an.length, 1); assert.equal(an[0][1].ziel, 'bank'); assert.equal(an[0][1].art, 'bauen');
  assert.equal((await leitungMit({ haende: false })).length, 0, 'haende aus');
  assert.equal((await leitungMit({ haende: true }, 'aus')).length, 0, 'BRUECKE_BAUEN=aus');
});

// ---------- Brücke: auftrag im Stand ----------
function baustelleMitHelfern(seed = 1) {
  const s = createState(seed); let B = null;
  for (let tag = 0; tag < 40 && !((B = s.jahr?.bau)?.st === 'baut'); tag++) advance(s, DAY);
  assert.ok(B?.st === 'baut', 'eine Baustelle in der Bauzeit');
  const d = s.dinge.find((x) => x.id === B.ding); d.fortschritt = 0.8; // bei 0 gäbe es noch nichts zu setzen
  return { s, B, d, kurz: () => schnappschuss(s).bewohner };
}
test('Brücke: `auftrag` (art bauen) steht nur bei Bewohnern, die laut Kern an der Baustelle arbeiten; ohne Baustelle fehlt das Feld', () => {
  const { s, B, d, kurz } = baustelleMitHelfern();
  const helfer = s.npcs.find((n) => n.name === B.h[0]), andere = s.npcs.find((n) => !B.h.includes(n.name));
  Object.assign(helfer, { x: d.x + 10, y: d.y, action: 'wander' }); delete helfer.reise; if (helfer.gesund) helfer.gesund.krank = false;
  const a = kurz().find((n) => n.name === helfer.name).auftrag, pct = Math.round(d.fortschritt * 100);
  assert.ok(a, 'Auftrag da'); assert.equal(a.art, 'bauen'); assert.equal(a.ziel, B.k); assert.equal(a.id, `bau-${B.k}-${pct}-${helfer.id}`, 'stabile id ohne Zähler');
  assert.deepEqual(a.ort, { x: Math.round(d.x * 10) / 10, y: Math.round(d.y * 10) / 10 });
  assert.deepEqual(a.plan, planVon(B.k, d.fortschritt), 'Plan = Blöcke bei diesem Fortschritt, unten zuerst'); assert.ok(a.plan.length <= 64);
  assert.ok(a.plan.every((b) => Number.isInteger(b.dx) && Number.isInteger(b.dy) && Number.isInteger(b.dz) && typeof b.block === 'string'));
  assert.ok(a.plan.every((b, i, l) => i === 0 || b.dy >= l[i - 1].dy), 'unten zuerst');
  assert.equal(a.bis, Math.round(s.t) + 60); assert.match(a.grund, /^hilft beim Bau: /); assert.ok(a.grund.length <= 60);
  assert.equal('baut' in kurz().find((n) => n.name === helfer.name), false, 'altes Feld baut gibt es nicht mehr');
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a, 'reines JSON'); assert.equal(PROTOKOLL_VERSION, 4);
  if (andere) { Object.assign(andere, { x: d.x, y: d.y }); assert.equal('auftrag' in kurz().find((n) => n.name === andere.name), false, 'kein Mitstreiter'); }
  const merk = { x: helfer.x }; Object.assign(helfer, { x: d.x + 400 }); assert.equal('auftrag' in kurz().find((n) => n.name === helfer.name), false, 'weit weg'); helfer.x = merk.x;
  helfer.action = 'sleep'; assert.equal('auftrag' in kurz().find((n) => n.name === helfer.name), false, 'schläft'); helfer.action = 'wander';
  helfer.auftrag = { id: 'fremd' }; assert.equal('auftrag' in kurz().find((n) => n.name === helfer.name), false, 'hat schon einen anderen Auftrag'); delete helfer.auftrag;
  B.st = 'sammeln'; assert.equal('auftrag' in kurz().find((n) => n.name === helfer.name), false, 'noch keine Bauzeit');
  B.st = 'baut'; const vorher = JSON.stringify(s.jahr.bau) + JSON.stringify(d); kurz(); kurz(); assert.equal(JSON.stringify(s.jahr.bau) + JSON.stringify(d), vorher, 'Kern unverändert');
});

test('Brücke: höchstens 4 Bau-Aufträge im Dorf, einer je Bewohner', () => {
  const { s, B, d, kurz } = baustelleMitHelfern();
  const sechs = s.npcs.slice(0, 6); B.h = sechs.map((n) => n.name);
  for (const n of sechs) { Object.assign(n, { x: d.x + 5, y: d.y, action: 'wander' }); delete n.reise; if (n.gesund) n.gesund.krank = false; }
  const mit = kurz().filter((n) => n.auftrag); assert.equal(mit.length, MAX_BAU_AUFTRAEGE); assert.equal(MAX_BAU_AUFTRAEGE, 4);
  assert.deepEqual(mit.map((n) => n.name), sechs.slice(0, 4).map((n) => n.name), 'die ersten vier in fester Reihenfolge');
  assert.equal(new Set(mit.map((n) => n.auftrag.id)).size, 4, 'jede id kommt einmal vor');
  assert.equal(bauAuftraege(s).size, 4);
});

test('Brücke: ein eigenes Bauwerk bekommt einen Plan aus Grundform und Größe', () => {
  const { s, B, d, kurz } = baustelleMitHelfern();
  const helfer = s.npcs.find((n) => n.name === B.h[0]); Object.assign(helfer, { x: d.x + 10, y: d.y, action: 'wander' }); delete helfer.reise; if (helfer.gesund) helfer.gesund.krank = false;
  s.bauEigen = { 'e-unterstand-1-1': { name: 'Unterstand im Park', art: 'unterstand', g: 3, u: helfer.name } }; d.bau = 'e-unterstand-1-1'; d.fortschritt = 1;
  const a = kurz().find((n) => n.name === helfer.name).auftrag;
  assert.equal(a.ziel, 'e-unterstand-1-1'); assert.equal(a.art, 'bauen'); assert.equal(a.id, `bau-e-unterstand-1-1-100-${helfer.id}`);
  assert.deepEqual(a.plan, planVon('e-unterstand-1-1', 1, { art: 'unterstand', groesse: 3 })); assert.ok(a.plan.length === 48);
  assert.match(a.grund, /Unterstand im Park/);
  d.fortschritt = 0.5; assert.ok(kurz().find((n) => n.name === helfer.name).auftrag.plan.length < a.plan.length, 'bei halbem Fortschritt weniger Blöcke');
  s.bauEigen = {}; assert.equal(kurz().find((n) => n.name === helfer.name).auftrag, undefined, 'unbekanntes Bauwerk: kein Plan, kein Auftrag');
  // und der Setzer baut den Plan wirklich
  const bot = attrappe({ inventar: ['oak_fence', 'oak_slab'], pos: [51.5, 1, 31.5] }), erg = [];
  return setzerMitUhr().setzer.fuehre(bot, { ...a, plan: planVon('e-unterstand-1-1', 1, { art: 'unterstand', groesse: 3 }) }, KARTE).then((r) => { erg.push(r); assert.equal(r.ausgang, 'erfolg'); assert.equal(r.menge, 48); });
});

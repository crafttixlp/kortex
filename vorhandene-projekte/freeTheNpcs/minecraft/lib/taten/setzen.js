// Tat "setzen" für den Auftrag `bauen` (Konzept docs/KONZEPT-MINECRAFT-HANDELN.md, Abschnitt 3 und 4): ein Bot setzt die Blöcke
// aus auftrag.plan (relativ zum Bauplatz, unten zuerst) Block für Block in die Welt. Der Kern entscheidet, wer wann woran baut
// (src/bruecke/welt-nachrichten.js, bauAuftraege); hier wird nur nachgezogen.
// Rein testbar: Mineflayer kommt nur über das übergebene bot-Objekt (oder eine Attrappe), Zeit und Warten über jetzt() und warte().
// Sicherheitsregeln, fest eingebaut: es wird nie etwas abgebaut, nur auf freie Luft gesetzt, nur auf Plätze aus dem Plan (also nie
// außerhalb der Baustellenfläche), nie auf einen Block, der schon etwas anderes ist (dort steht vielleicht ein Werk eines Spielers),
// Material nur aus dem eigenen Inventar (sonst Grund `material_fehlt`), nie Lava, Wasser, Feuer oder TNT.
import { kernZuMc } from '../karte.js';
import { gehen, setzen, warten } from '../haende.js';

export const GRENZEN = {
  abstandMs: 4000, // höchstens ein Block alle 4 Sekunden je Bot
  fehltPauseMs: 30_000, // fehlt das Material: so lange nicht noch einmal loggen
  versagtPauseMs: 60_000, // ein Platz, an dem das Setzen nicht ging, ruht so lange
  maxBloeckeJeBauwerk: 200, // feste Obergrenze gesetzter Blöcke je Baustelle und Bot
  maxAusdehnung: 24, // größer als so viele Blöcke in eine Richtung wird nicht gebaut
  maxEntfernung: 24, // ist der Bot weiter als so viele Blöcke von der Baustelle weg, baut er nicht
  nah: 4, // bis zu dieser Entfernung (Blöcke) zum Zielplatz muss er nicht erst losgehen
  maxPlan: 64, // Einträge je Auftrag (Konzept 3.1)
  maxVersuche: 400, // Sicherung gegen Endlosschleifen in einem Auftrag
};
const LUFT = new Set(['air', 'cave_air', 'void_air']);
const FLUESSIG = new Set(['water', 'lava']);
const VERBOTEN = new Set(['lava', 'water', 'fire', 'soul_fire', 'tnt', 'lava_bucket', 'water_bucket']); // Sicherheit, keine Spiellogik

// Darf gebaut werden? haende (Einstellung) muss an sein und die Umgebungsvariable BRUECKE_BAUEN darf nicht 'aus' sein (Standard 'an').
export const umgebungErlaubt = (env = process.env) => String(env?.BRUECKE_BAUEN ?? 'an').trim().toLowerCase() !== 'aus';
export const bauenErlaubt = (einstellungen = {}, env = process.env) => Boolean(einstellungen?.haende) && umgebungErlaubt(env);

const zahl = (v) => typeof v === 'number' && Number.isFinite(v);
const ganz = (v) => Number.isInteger(v) && Math.abs(v) <= 1000;
const ergebnis = (ausgang, menge = 0, verbraucht = {}, gruende = []) => ({ ausgang, menge, verbraucht: Object.entries(verbraucht).map(([name, anzahl]) => ({ name, anzahl })), gruende });

// Prüft den Plan: Liste aus höchstens maxPlan Einträgen { dx, dy, dz, block }. Gibt die Liste (unten zuerst, stabil) oder null.
export function pruefePlan(plan, maxPlan = GRENZEN.maxPlan) {
  if (!Array.isArray(plan) || !plan.length || plan.length > maxPlan) return null;
  if (!plan.every((b) => b && ganz(b.dx) && ganz(b.dy) && ganz(b.dz) && typeof b.block === 'string' && /^[a-z0-9_]{1,60}$/.test(b.block) && !VERBOTEN.has(b.block))) return null;
  return plan.map((b, i) => ({ ...b, i })).sort((a, b) => a.dy - b.dy || a.i - b.i).map(({ i, ...b }) => b);
}
export function ausdehnung(plan) {
  if (!plan?.length) return null;
  const lo = (k) => Math.min(...plan.map((b) => b[k])), hi = (k) => Math.max(...plan.map((b) => b[k]));
  return { dx: hi('dx') - lo('dx') + 1, dy: hi('dy') - lo('dy') + 1, dz: hi('dz') - lo('dz') + 1, anzahl: plan.length };
}

// Welche Plan-Blöcke fehlen noch? Reine Mengenrechnung. ursprung { x, y, z } = Platz (dx 0, dy 0, dz 0) in Blöcken.
// steht(pos) → Blockname an dem Platz (oder null, wenn unbekannt/nicht geladen).
// Ergebnis: { fehlt: [{ pos, block, dy }] von unten nach oben, danach nah zum Bot; stehtSchon, blockiert, ruhend, gesamt }
export function fehlendeBloecke({ plan, ursprung, steht, bot = null, ruht = () => false }) {
  const fehlt = []; let stehtSchon = 0, blockiert = 0, ruhend = 0;
  for (const b of plan) {
    const pos = { x: ursprung.x + b.dx, y: ursprung.y + b.dy, z: ursprung.z + b.dz };
    const da = steht(pos);
    if (da === b.block) { stehtSchon++; continue; }
    if (da == null || !LUFT.has(da)) { blockiert++; continue; } // belegt (anderer Block, Flüssigkeit) oder nicht geladen: nie anfassen
    if (ruht(pos)) { ruhend++; continue; }
    fehlt.push({ pos, block: b.block, dy: b.dy });
  }
  const d = (p) => (bot ? Math.hypot(p.x + 0.5 - bot.x, p.z + 0.5 - bot.z) : 0);
  fehlt.sort((a, b) => a.dy - b.dy || d(a.pos) - d(b.pos));
  return { fehlt, stehtSchon, blockiert, ruhend, gesamt: plan.length };
}

export function erzeugeSetzer({ jetzt = () => Date.now(), log = () => {}, goals = null, warte = warten, env = process.env, grenzen = {} } = {}) {
  const G = { ...GRENZEN, ...grenzen };
  const letzte = new Map(); // Bot-Name → Zeitpunkt des letzten Setzversuchs
  const ruhe = new Map(); // Platz → bis wann gesperrt
  const hoehen = new Map(); // Baustelle → Höhe des Bauplatzes (y), einmal bestimmt, damit sie beim Bauen nicht wandert
  const gesetzt = new Map(); // Baustelle+Bot → Zahl gesetzter Blöcke
  const geloggt = new Map(); // Meldung → Zeitpunkt (nicht dasselbe immer wieder loggen)
  const einmal = (text, t) => { if (t - (geloggt.get(text) ?? -Infinity) > G.fehltPauseMs) { geloggt.set(text, t); log(text); } };

  // Höhe, auf der der Block mit dy 0 stehen soll: der erste Platz über festem Boden, von der Bot-Höhe aus nach unten gesucht
  function bodenHoehe(bot, x, z) {
    const p = bot.entity.position, oben = Math.floor(p.y) + 3;
    for (let y = oben; y >= oben - 10; y--) {
      const b = bot.blockAt(p.floored().offset(x - Math.floor(p.x), y - Math.floor(p.y), z - Math.floor(p.z)));
      if (!b) return null;
      if (!LUFT.has(b.name) && !FLUESSIG.has(b.name) && b.boundingBox !== 'empty') return y + 1;
    }
    return null;
  }

  // Führt einen Auftrag `bauen` aus: setzt Blöcke, bis der Plan steht, das Material fehlt, etwas im Weg ist oder abgebrochen wird.
  // auftrag = { id, art: 'bauen', ziel, ort: { x, y } (Kern-Koordinaten), plan: [{ dx, dy, dz, block }] }, karte wie in karte.js,
  // abbruch() → true, wenn aufgehört werden soll. Ergebnis { ausgang, menge, verbraucht: [{ name, anzahl }], gruende }.
  async function fuehre(bot, auftrag, karte, { abbruch = () => false } = {}) {
    if (!umgebungErlaubt(env)) return ergebnis('unmoeglich', 0, {}, ['abgeschaltet']);
    const ort = auftrag?.ort;
    if (!bot?.entity?.position || !karte || !zahl(ort?.x) || !zahl(ort?.y)) return ergebnis('unmoeglich', 0, {}, ['kein_ziel']);
    const plan = pruefePlan(auftrag.plan, G.maxPlan);
    if (!plan) return ergebnis('unmoeglich', 0, {}, ['plan_falsch']);
    const a = ausdehnung(plan);
    if (Math.max(a.dx, a.dz) > G.maxAusdehnung || a.dy > G.maxAusdehnung) return ergebnis('unmoeglich', 0, {}, ['zu_gross']);
    const name = bot.username ?? '?', ziel = String(auftrag.ziel ?? '?');
    const mc = kernZuMc(karte, ort.x, ort.y), ecke = { x: Math.floor(mc.x), z: Math.floor(mc.z) };
    const sk = `${ziel}|${ecke.x}|${ecke.z}`;
    let menge = 0; const verbraucht = {};
    const aus = (ausgang, gruende = []) => ergebnis(ausgang === 'fehlschlag' && menge > 0 ? 'teil' : ausgang, menge, verbraucht, gruende); // schon etwas gesetzt: nur Teilerfolg
    for (let versuch = 0; versuch < G.maxVersuche; versuch++) {
      if (abbruch()) return ergebnis('abgebrochen', menge, verbraucht, []);
      const t = jetzt(), hier = bot.entity.position;
      if (Math.hypot(hier.x - (ecke.x + a.dx / 2), hier.z - (ecke.z + a.dz / 2)) > G.maxEntfernung) return aus('fehlschlag', ['zu_weit']);
      if (!hoehen.has(sk)) {
        const y = bodenHoehe(bot, ecke.x, ecke.z);
        if (y == null) { einmal(`${name}: Baustelle ${ziel}: kein fester Boden gefunden (Gebiet nicht geladen?).`, t); return aus('fehlschlag', ['kein_ziel']); }
        hoehen.set(sk, y);
      }
      const ursprung = { x: ecke.x, y: hoehen.get(sk), z: ecke.z };
      const basis = hier.floored();
      const vec = (p) => basis.offset(p.x - basis.x, p.y - basis.y, p.z - basis.z);
      const schluessel = (p) => `${sk}|${p.x},${p.y},${p.z}`;
      const r = fehlendeBloecke({
        plan, ursprung, bot: hier,
        steht: (p) => { try { return bot.blockAt(vec(p))?.name ?? null; } catch { return null; } },
        ruht: (p) => (ruhe.get(schluessel(p)) ?? -Infinity) > t,
      });
      if (!r.fehlt.length) {
        if (r.blockiert) return aus('fehlschlag', ['belegt']);
        if (r.ruhend) return aus('fehlschlag', ['weg_versperrt']);
        return ergebnis('erfolg', menge, verbraucht, []);
      }
      const zaehler = `${sk}|${name}`;
      if ((gesetzt.get(zaehler) ?? 0) >= G.maxBloeckeJeBauwerk) return aus('teil', ['zeit']);
      const ziele = r.fehlt[0], pos = vec(ziele.pos);
      // Material zuerst prüfen, damit der Bot nicht für nichts losläuft
      if (!bot.inventory?.items?.().some((i) => i.name === ziele.block)) {
        einmal(`${name}: Material fehlt für ${ziel}: ${ziele.block} (nicht im Inventar), baut nicht.`, t);
        return aus('fehlschlag', ['material_fehlt']);
      }
      // Pause zwischen zwei Blöcken (ein Block alle abstandMs)
      const wartet = G.abstandMs - (t - (letzte.get(name) ?? -Infinity));
      if (wartet > 0) { await warte(wartet); if (abbruch()) return ergebnis('abgebrochen', menge, verbraucht, []); }
      letzte.set(name, jetzt());
      // Nicht im Weg stehen: steht der Bot im Platz selbst (Füße oder Kopf), wartet dieser Platz kurz
      const bx = Math.floor(hier.x), by = Math.floor(hier.y), bz = Math.floor(hier.z);
      if (ziele.pos.x === bx && ziele.pos.z === bz && (ziele.pos.y === by || ziele.pos.y === by + 1)) { ruhe.set(schluessel(ziele.pos), jetzt() + G.abstandMs); continue; }
      const entfernung = Math.hypot(ziele.pos.x + 0.5 - hier.x, ziele.pos.z + 0.5 - hier.z);
      if (entfernung > G.nah) await gehen(bot, pos, { goals, warte });
      if (abbruch()) return ergebnis('abgebrochen', menge, verbraucht, []);
      let ok = false;
      try { ok = await setzen(bot, ziele.block, pos); } catch { ok = false; }
      if (ok === 'fehlt') { einmal(`${name}: Material fehlt für ${ziel}: ${ziele.block}.`, jetzt()); return aus('fehlschlag', ['material_fehlt']); }
      if (ok !== true) { ruhe.set(schluessel(ziele.pos), jetzt() + G.versagtPauseMs); continue; }
      gesetzt.set(zaehler, (gesetzt.get(zaehler) ?? 0) + 1);
      for (const k of [...ruhe.keys()]) if (k.startsWith(`${sk}|`)) ruhe.delete(k); // neuer Block = vielleicht neuer Halt für Plätze, an denen es eben nicht ging
      menge++; verbraucht[ziele.block] = (verbraucht[ziele.block] ?? 0) + 1;
    }
    return aus('teil', ['zeit']);
  }
  return { fuehre };
}

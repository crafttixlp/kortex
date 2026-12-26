// Hände: Grundhandlungen eines Bewohners in Minecraft und ein Ausführer für Abläufe, die der Kern zum Üben schickt
// (stand.bewohner[].ueben, siehe src/core/entdecken/koennen.js). Die Bots handeln damit nur, wenn der Kern es so will.
// Alle Funktionen arbeiten auf einem Mineflayer-Bot (oder einer Attrappe mit denselben Feldern) und sind ohne Server testbar.
// Ohne Zufall: genaue Schritte werden per Hash aus Bot-Name, Schritt und Versuchszähler verschoben.

export const warten = (ms) => new Promise((fertig) => setTimeout(fertig, Math.max(0, ms)));
const FLUESSIG = new Set(['water', 'lava']);
const LUFT = new Set(['air', 'cave_air', 'void_air']);
const feste = (b) => b && !LUFT.has(b.name) && !FLUESSIG.has(b.name) && b.boundingBox !== 'empty';
const mitte = (p) => p.offset(0.5, 0.5, 0.5);

// Kleiner Hash (FNV-1a), damit die Streuung ohne Zufall auskommt
export function hash(text) {
  let h = 0x811c9dc5;
  for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
// Verschiebung in ms von -streuung bis +streuung, fest für denselben Schlüssel
export const versatz = (streuung, schluessel) => (streuung > 0 ? (hash(schluessel) % (2 * Math.round(streuung) + 1)) - Math.round(streuung) : 0);

const gegenstand = (bot, name) => bot.inventory?.items?.().find((i) => i.name === name) ?? null;

// Nimmt einen Gegenstand aus dem Inventar in die Hand. true, false (ging schief) oder 'fehlt' (nicht im Inventar).
export async function nehmen(bot, ziel) {
  if (!ziel) return false;
  if (bot.heldItem?.name === ziel) return true;
  const g = gegenstand(bot, ziel); if (!g) return 'fehlt';
  try { await bot.equip(g, 'hand'); return true; } catch { return false; }
}

export async function schauen(bot, ort) {
  if (!ort) return false;
  try { await bot.lookAt(mitte(ort), true); return true; } catch { return false; }
}

// Springt hoch; mit ziel 'nach vorn' (oder 'vor') zugleich vorwärts, etwa um von einer Kante zu springen
export async function springen(bot, { warte = warten, ziel = null } = {}) {
  const vor = ziel === 'nach vorn' || ziel === 'vor';
  bot.setControlState('jump', true); if (vor) bot.setControlState('forward', true);
  await warte(vor ? 500 : 300);
  bot.setControlState('jump', false); if (vor) bot.setControlState('forward', false);
  return true;
}

// Geht zu einem Block (Pathfinder, wenn goals mitgegeben werden; sonst geradeaus mit Blick dorthin, höchstens maxMs)
export async function gehen(bot, ort, { goals = null, warte = warten, maxMs = 8000 } = {}) {
  if (!ort) return false;
  const nah = () => bot.entity.position.distanceTo(mitte(ort)) <= 1.2;
  if (goals && bot.pathfinder?.goto) {
    try { await bot.pathfinder.goto(new goals.GoalNear(ort.x, ort.y, ort.z, 1)); return true; } catch { return nah(); }
  }
  try { await bot.lookAt(mitte(ort), true); } catch { /* egal */ }
  bot.setControlState('forward', true);
  for (let t = 0; t < maxMs && !nah(); t += 100) await warte(100);
  bot.setControlState('forward', false);
  return nah();
}

export async function abbauen(bot, ort) {
  const b = ort && bot.blockAt(ort);
  if (!b || LUFT.has(b.name) || FLUESSIG.has(b.name)) return false;
  if (bot.canDigBlock && !bot.canDigBlock(b)) return false;
  try { await bot.dig(b); return true; } catch { return false; }
}

// Setzt einen Block (oder Wasser/Lava aus dem Eimer) an ort. Ergebnis wie nehmen().
export async function setzen(bot, ziel, ort) {
  if (!ziel || !ort) return false;
  if (FLUESSIG.has(ziel)) {
    const h = await nehmen(bot, `${ziel}_bucket`); if (h !== true) return h;
    const unten = bot.blockAt(ort.offset(0, -1, 0));
    if (!feste(unten)) return false;
    try { await bot.lookAt(unten.position.offset(0.5, 1, 0.5), true); bot.activateItem(); return true; } catch { return false; }
  }
  const h = await nehmen(bot, ziel); if (h !== true) return h;
  const da = bot.blockAt(ort); if (da && !LUFT.has(da.name) && !FLUESSIG.has(da.name)) return false; // schon belegt
  for (const [dx, dy, dz] of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) {
    const ref = bot.blockAt(ort.offset(dx, dy, dz)); if (!feste(ref)) continue;
    try { await bot.placeBlock(ref, { x: -dx, y: -dy, z: -dz }); return true; } catch { return false; }
  }
  return false;
}

// Holt Wasser oder Lava mit dem leeren Eimer zurück (im Umkreis von 4 Blöcken)
export async function aufheben(bot, ziel) {
  if (!FLUESSIG.has(ziel)) return false;
  const h = await nehmen(bot, 'bucket'); if (h !== true) return h;
  const b = bot.findBlock?.({ matching: (x) => x?.name === ziel, maxDistance: 4 }); if (!b) return false;
  try { await bot.lookAt(mitte(b.position), true); bot.activateItem(); return true; } catch { return false; }
}

// Benutzt etwas: einen Block dieses Namens in der Nähe (Tür, Truhe, Hebel) oder den Gegenstand selbst (essen, Eimer, Werkzeug)
export async function benutzen(bot, ziel, { warte = warten } = {}) {
  if (!ziel) { bot.activateItem(); return true; }
  const b = bot.findBlock?.({ matching: (x) => x?.name === ziel, maxDistance: 4 });
  if (b) { try { await bot.activateBlock(b); return true; } catch { return false; } }
  const h = await nehmen(bot, ziel); if (h !== true) return h;
  bot.activateItem(); await warte(1600); bot.deactivateItem?.();
  return true;
}

// Abstand von den Füßen bis zum nächsten festen Block darunter (in Blöcken), null wenn unter 40 Blöcken nichts ist
export function abstandZumBoden(bot) {
  const p = bot.entity.position, fuss = p.floored();
  for (let d = 0; d <= 40; d++) {
    const b = bot.blockAt(fuss.offset(0, -d, 0));
    if (feste(b)) { const oben = b.position.y + 1; if (oben <= p.y + 1e-6) return { abstand: p.y - oben, block: b }; }
  }
  return null;
}

// Wartet auf „kurz vor dem Boden“: fällt der Bot und ist der Boden höchstens grenze Blöcke entfernt? Ein früher Versatz (negativ)
// löst weiter oben aus, ein später (positiv) wartet danach noch. Gibt den Bodenblock oder null zurück (kein echter Fall).
async function kurzVorDemBoden(bot, verschiebung, { warte, startY, grenze = 3, minFall = 4, maxMs = 6000 }) {
  const start = Math.max(startY ?? -Infinity, bot.entity.position.y);
  for (let t = 0; t < maxMs; t += 50) {
    const vy = bot.entity.velocity?.y ?? 0, b = abstandZumBoden(bot);
    if (b && vy < -0.05) {
      const frueh = verschiebung < 0 ? (-verschiebung / 50) * Math.abs(vy) : 0; // Blöcke, die er in der Zeit fällt (vy je Tick = 50 ms)
      if (b.abstand <= grenze + frueh) {
        if (start - b.block.position.y - 1 < minFall) return null; // zu niedrig: kein Fall, der Schaden machen könnte
        if (verschiebung > 0) await warte(verschiebung);
        return b.block;
      }
    }
    if (b && b.abstand < 0.05 && vy >= -0.05 && t > 400) return null; // schon gelandet oder nie gefallen
    await warte(50);
  }
  return null;
}

const TATEN = new Set(['setzen', 'abbauen', 'benutzen', 'nehmen', 'springen', 'gehen', 'schauen', 'warten', 'aufheben']);

// Arbeitet einen Ablauf ab. schritte wie im Kern: { tat, ziel?, wann?, ort?: [dx, dz] oder [dx, dy, dz] relativ zum Start, nach?: ms, genau? }.
// Ergebnis: { erfolg, abweichung (ms, der größte Versatz genauer Schritte), moeglich (false: fehlende Dinge oder kein echter Fall,
// dann zählt der Versuch nicht), gelungen (Zahl gelungener Schritte), schritte (je Schritt true/false/'fehlt') }.
export async function fuehreAus(bot, schritte, { streuung = 0, versuch = 0, warte = warten, goals = null } = {}) {
  const start = bot.entity.position.floored(), leben = bot.health ?? 20;
  bot.pathfinder?.setGoal?.(null);
  const absolut = (s) => (Array.isArray(s.ort) ? start.offset(s.ort[0] ?? 0, s.ort.length === 2 ? 0 : s.ort[1] ?? 0, s.ort.length === 2 ? s.ort[1] : s.ort[2] ?? 0) : null);
  const aus = []; let abweichung = 0, moeglich = true;
  for (let i = 0; i < (schritte ?? []).length; i++) {
    const s = schritte[i] ?? {};
    const v = s.genau ? versatz(streuung, `${bot.username ?? ''}|${i}|${versuch}`) : 0;
    if (Math.abs(v) > Math.abs(abweichung)) abweichung = v;
    if (Number.isFinite(s.nach) && s.nach > 0) await warte(Math.min(s.nach, 30000));
    if (!TATEN.has(s.tat)) { aus.push(false); continue; } // unbekannte Tat: überspringen, zählt als nicht gelungen
    let ort = absolut(s), r;
    try {
      if (s.wann === 'kurz vor dem Boden') {
        const boden = await kurzVorDemBoden(bot, v, { warte, startY: start.y });
        if (!boden) { moeglich = false; aus.push(false); continue; }
        ort = boden.position.offset(0, 1, 0);
      } else if (s.genau && v > 0) await warte(v);
      switch (s.tat) {
        case 'nehmen': r = await nehmen(bot, s.ziel); break;
        case 'springen': r = await springen(bot, { warte, ziel: s.ziel }); break;
        case 'gehen': r = await gehen(bot, ort, { goals, warte }); break;
        case 'schauen': r = await schauen(bot, ort); break;
        case 'warten': await warte(Math.min(Number.isFinite(s.nach) ? 0 : 1000, 30000)); r = true; break;
        case 'abbauen': r = await abbauen(bot, ort ?? abstandZumBoden(bot)?.block?.position); break;
        case 'setzen': r = await setzen(bot, s.ziel, ort ?? bot.entity.position.floored()); break;
        case 'aufheben': r = await aufheben(bot, s.ziel); break;
        case 'benutzen': r = await benutzen(bot, s.ziel, { warte }); break;
        default: r = false;
      }
    } catch { r = false; }
    if (r === 'fehlt') moeglich = false;
    aus.push(r);
  }
  await warte(800); // Landung und Fallschaden abwarten
  const unverletzt = (bot.health ?? 20) >= leben;
  const gelungen = aus.filter((x) => x === true).length;
  return { erfolg: moeglich && aus.length > 0 && gelungen === aus.length && unverletzt, abweichung, moeglich, gelungen, schritte: aus };
}

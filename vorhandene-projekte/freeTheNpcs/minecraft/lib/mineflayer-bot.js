// Ein Bewohner als Mineflayer-Bot. Erfüllt die Schnittstelle, die die Leitung erwartet.
import mineflayer from 'mineflayer';
import pathfinderPaket from 'mineflayer-pathfinder';
import { wahrnehmen } from './sinne.js';
import { fuehreAus } from './haende.js';
import { blickRichtung } from './zuschauen.js';
import { gefundeneDinge } from './dinge.js';
import { erzeugeSetzer } from './taten/setzen.js';
const { pathfinder, Movements, goals } = pathfinderPaket;

export function botFabrik(server, log = () => {}) {
  return (name) => new Promise((fertig, fehler) => {
    const bot = mineflayer.createBot({ host: server.host ?? '127.0.0.1', port: server.port ?? 25565, username: name, auth: 'offline', version: server.version || false, hideErrors: true });
    bot.loadPlugin(pathfinder);
    let ende = () => {}, beendet = false, gestartet = false;
    const frist = setTimeout(() => { if (!gestartet) { beendet = true; bot.end(); fehler(new Error('keine Antwort vom Server (läuft er? online-mode=false?)')); } }, 30_000);
    bot.once('spawn', () => {
      gestartet = true; clearTimeout(frist);
      const wege = new Movements(bot);
      wege.canDig = false; wege.allow1by1towers = false; wege.allowParkour = true; wege.allowSprinting = true;
      bot.pathfinder.setMovements(wege);
      fertig(adapter);
    });
    bot.on('kicked', (grund) => log(`${name} wurde vom Server geworfen: ${typeof grund === 'string' ? grund : JSON.stringify(grund)}`));
    bot.on('error', (err) => { if (!gestartet) { clearTimeout(frist); fehler(err); } else log(`${name}: ${err.message}`); });
    bot.on('end', () => { if (gestartet && !beendet) ende(); });
    const setzer = erzeugeSetzer({ log, goals });
    let auftragLauf = null; // { an: true } = abbrechen; höchstens ein Auftrag je Bot
    const adapter = {
      name,
      gehe(x, z) { bot.pathfinder.setGoal(new goals.GoalNearXZ(x, z, 1), true); },
      sage(text) { if (text) bot.chat(text); },
      fluester(an, text) { if (text) bot.chat(`/msg ${an} ${text}`); },
      schleichen(an) { if (bot.getControlState('sneak') !== an) bot.setControlState('sneak', an); },
      position() { const p = bot.entity?.position; return p ? { x: p.x, z: p.z } : null; },
      spielerPos(spieler) {
        const e = bot.players[spieler]?.entity ?? bot.nearestEntity((x) => x.type === 'player' && x.username === spieler);
        const p = e?.position; return p ? { x: p.x, z: p.z } : null;
      },
      teleportiere(x, z) { bot.chat(`/tp ${name} ${x.toFixed(1)} ~ ${z.toFixed(1)}`); },
      onChat(cb) { bot.on('chat', (wer, text) => { if (wer !== bot.username) cb(wer, text); }); },
      onEnde(cb) { ende = cb; },
      // Entdecken (lernen.js): was der Bot wahrnimmt, Abläufe üben, Blockwechsel und was der Spieler zeigt
      wahrnehmung() { return wahrnehmen(bot); },
      fuehreAus(schritte, optionen = {}) { return fuehreAus(bot, schritte, { ...optionen, goals }); },
      // Aufträge des Kerns (stand.auftrag, Konzept 3.1): Promise { ausgang, menge, verbraucht, gruende }. Heute nur `bauen` (taten/setzen.js).
      async fuehreAuftrag(auftrag, optionen = {}) {
        if (auftrag?.art !== 'bauen') return { ausgang: 'unmoeglich', menge: 0, verbraucht: [], gruende: ['noch_nicht'] };
        if (auftragLauf) return { ausgang: 'unmoeglich', menge: 0, verbraucht: [], gruende: ['beschaeftigt'] };
        const lauf = auftragLauf = { an: false };
        try { return await setzer.fuehre(bot, auftrag, optionen.karte, { abbruch: () => lauf.an }); } finally { if (auftragLauf === lauf) auftragLauf = null; }
      },
      abbrechen() { if (auftragLauf) auftragLauf.an = true; try { bot.pathfinder?.setGoal?.(null); } catch { /* egal */ } },
      onBlock(cb) {
        bot.on('blockUpdate', (alt, neu) => { if (neu?.position) cb({ alt: alt?.name ?? 'air', neu: neu.name, pos: { x: neu.position.x, y: neu.position.y, z: neu.position.z } }); });
      },
      spielerZeigt(spieler) {
        const e = bot.players[spieler]?.entity; if (!e) return {};
        const hand = e.heldItem ?? e.equipment?.[0] ?? null;
        const gehalten = hand?.name ? { name: hand.name, foodPoints: bot.registry?.foodsByName?.[hand.name]?.foodPoints } : null;
        let angeschaut = null;
        try {
          const r = blickRichtung(e.yaw, e.pitch), dir = e.position.clone(); dir.x = r.x; dir.y = r.y; dir.z = r.z;
          const b = bot.world.raycast(e.position.offset(0, 1.62, 0), dir, 6);
          if (b) angeschaut = { name: b.name, hardness: b.hardness, emitLight: bot.registry?.blocksByName?.[b.name]?.emitLight, diggable: b.diggable };
        } catch { /* kein Blick */ }
        return { gehalten, angeschaut };
      },
      // Dinge, Sehen und Hören, Körpergefühl (welt.js)
      dinge() { return gefundeneDinge(bot); },
      blickGrad() { const y = bot.entity?.yaw ?? 0; return ((Math.atan2(-Math.cos(y), -Math.sin(y)) * 180) / Math.PI + 360) % 360; }, // Kern: 0 Grad = nach +x, y nach unten (= Minecraft +z)
      sichtfrei(p) {
        try { const a = bot.entity.position.offset(0, 1.62, 0), d = a.distanceTo?.({ x: p.x, y: a.y, z: p.z }) ?? 0, v = { x: (p.x - a.x) / (d || 1), y: 0, z: (p.z - a.z) / (d || 1) }; const b = bot.world.raycast(a, v, Math.max(1, d - 0.8)); return !b; } catch { return true; }
      },
      koerperMesswerte() {
        const p = bot.entity?.position; if (!p) return null;
        const b = bot.blockAt(p.floored?.() ?? p), hp = bot.health ?? 20, vor = adapter._hp ?? hp; adapter._hp = hp;
        const nahe = Object.values(bot.entities ?? {}).filter((x) => x !== bot.entity && x.position && x.position.distanceTo(p) < 3 && (x.type === 'player' || x.type === 'mob' || x.type === 'hostile' || x.type === 'animal')).length;
        return { licht: b?.light, himmel: b?.skyLight, regnet: bot.isRaining && (b?.biome?.rainfall ?? 1) > 0 && (b?.biome?.temperature ?? 1) >= 0.15, schneit: bot.isRaining && (b?.biome?.temperature ?? 1) < 0.15, imWasser: Boolean(bot.entity?.isInWater), schaden: Math.max(0, vor - hp), brennt: bot.entity?.onFire === true, temperatur: b?.biome?.temperature, nahe, luft: bot.oxygenLevel != null ? bot.oxygenLevel * 15 : undefined, uebelkeit: Boolean(bot.entity?.effects && Object.values(bot.entity.effects).some((x) => x?.id === 9)) };
      },
      beenden() { beendet = true; bot.quit(); },
    };
  });
}

// Körpergefühl aus Minecraft: rechnet Messwerte eines Bots in rohe Signale 0..1 um (Nachricht "koerper" der Brücke).
// Rein und ohne Server testbar: signaleVon, erzeugeKoerper. Der Adapter (mineflayer-bot.js, koerperMesswerte) liefert die Messwerte.
// Messwerte (alle freiwillig): licht (0..15), himmel (0..15, Himmelslicht), regnet, schneit, imWasser, schaden (verlorene Lebenspunkte
// seit der letzten Messung), brennt, temperatur (Biom, ~0..2), nahe (Anzahl Wesen in 3 Blöcken), geraeusche (Anzahl in den letzten Sekunden),
// luft (0..300, Atemluft), uebelkeit (bool). Fehlt ein Wert, fehlt das Signal; der Kern rechnet es dann selbst.
const clamp = (v) => Math.min(1, Math.max(0, v));
const r2 = (v) => Math.round(clamp(v) * 100) / 100;
const zahl = (v) => typeof v === 'number' && Number.isFinite(v);

// vorher: { naesse } vom letzten Aufruf (Nässe steigt schnell und trocknet langsam)
export function signaleVon(m = {}, vorher = {}) {
  const s = {};
  if (zahl(m.licht)) s.licht = r2(m.licht / 15);
  const nass = m.imWasser ? 1 : (m.regnet || m.schneit) && (!zahl(m.himmel) || m.himmel >= 12) ? 0.8 : 0;
  if (m.imWasser !== undefined || m.regnet !== undefined) { const v = vorher.naesse ?? 0; s.naesse = r2(v + (nass - v) * (nass > v ? 0.6 : 0.08)); }
  if (zahl(m.temperatur)) s.kaelte = r2((m.temperatur < 0.15 ? 0.85 : m.temperatur < 0.3 ? 0.55 : m.temperatur < 0.6 ? 0.25 : m.temperatur > 1.5 ? 0 : 0.1) + (m.schneit ? 0.1 : 0) + (m.imWasser ? 0.3 : 0) - (m.brennt ? 0.5 : 0));
  if (zahl(m.schaden) || m.brennt) s.schmerz = r2(Math.max(zahl(m.schaden) ? m.schaden / 8 : 0, m.brennt ? 0.6 : 0));
  if (zahl(m.nahe)) s.enge = r2((m.nahe - 1) / 4);
  if (zahl(m.geraeusche)) s.laerm = r2(m.geraeusche / 6);
  if (zahl(m.luft) && m.luft < 300) s.x_atemnot = r2(1 - m.luft / 300); // ein Reiz, den der Kern nicht kennt: er bildet selbst ein Wort dafür
  if (m.uebelkeit) s.x_uebelkeit = 0.8;
  return s;
}

// Drossel je Bot: sendet nur Änderungen von mindestens 0.1 (Schmerz: jedes Mal, wenn er auftritt) oder alle auffrischMs, höchstens alle abstandMs.
export function erzeugeKoerper({ abstandMs = 3000, auffrischMs = 20000 } = {}) {
  const je = new Map();
  return {
    faellig(botId, jetzt) { const z = je.get(botId); return !z || jetzt - z.t >= abstandMs; },
    // gibt die Nachricht zurück oder null
    auswahl(botId, wer, messwerte, jetzt) {
      const z = je.get(botId) ?? { t: -Infinity, letzt: {}, senden: -Infinity, naesse: 0 };
      if (jetzt - z.t < abstandMs) return null;
      z.t = jetzt;
      const s = signaleVon(messwerte, { naesse: z.naesse }); if (s.naesse !== undefined) z.naesse = s.naesse;
      const aus = {}; let anders = false;
      for (const [k, v] of Object.entries(s)) { const alt = z.letzt[k]; if (alt === undefined || Math.abs(alt - v) >= 0.1 || (k === 'schmerz' && v > 0)) { aus[k] = v; anders = true; } }
      je.set(botId, z);
      if (!anders && jetzt - z.senden < auffrischMs) return null;
      if (!anders) Object.assign(aus, s); // Auffrischen, damit die Meldung im Kern frisch bleibt
      if (!Object.keys(aus).length) return null;
      Object.assign(z.letzt, s); z.senden = jetzt;
      return { typ: 'koerper', wer, ...aus };
    },
    vergiss(botId) { je.delete(botId); },
  };
}

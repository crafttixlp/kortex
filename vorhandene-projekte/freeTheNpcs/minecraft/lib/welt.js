// Dinge, Sehen und Hören, Körpergefühl in Minecraft: verbindet dinge.js und koerper.js mit der Leitung (Nachrichten ding, sicht, koerper).
// Wirkt nur, wenn der Kern die Teile anhat (hallo.schalter). Fehlende Adapter-Methoden der Bots werden übersprungen (Attrappen).
// Adapter-Methoden (mineflayer-bot.js): dinge() → [{ id, art, name, kann, pos }], koerperMesswerte() → Messwerte (koerper.js),
// blickGrad() → Blickrichtung in Grad im Kern-Sinn (0 = nach +x), sichtfrei(pos) → Sichtlinie zu einem Punkt.
import { erzeugeDingMeldung, dingVonBlock, dingId } from './dinge.js';
import { erzeugeKoerper } from './koerper.js';
import { mcZuKern } from './karte.js';

const KEGEL = 120, REICHWEITE_KERN = 150; // wie im Kern (src/core/sinne.js)
const winkel = (dx, dy) => ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
// Liegt ein Punkt (Kern-Koordinaten) im Sichtkegel eines Bewohners? Reine Hilfe für die Meldung "sicht".
export function imSichtkegel(von, blick, ziel, reichweite = REICHWEITE_KERN, kegel = KEGEL) {
  const dx = ziel.x - von.x, dy = ziel.y - von.y, d = Math.hypot(dx, dy);
  if (d > reichweite) return false; if (d < 25) return true;
  return Math.abs(((winkel(dx, dy) - blick + 540) % 360) - 180) <= kegel / 2;
}
// Baut die Meldung "sicht" für einen Bewohner: Personen (andere Figuren) und bekannte Dinge im Kegel mit freier Sichtlinie (max. 6)
export function baueSicht({ wer, von, blick, personen = [], dinge = [], sichtfrei = () => true, reichweite = REICHWEITE_KERN }) {
  const g = [];
  for (const p of personen) if (imSichtkegel(von, blick, p, reichweite) && sichtfrei(p)) g.push({ art: 'person', id: p.name, d: Math.round(Math.hypot(p.x - von.x, p.y - von.y)) });
  for (const d of dinge) if (imSichtkegel(von, blick, d, reichweite * 0.8) && sichtfrei(d)) g.push({ art: 'ding', id: d.id, d: Math.round(Math.hypot(d.x - von.x, d.y - von.y)) });
  g.sort((a, b) => a.d - b.d); return { typ: 'sicht', wer, gesehen: g.slice(0, 6), gehoert: [] };
}

export function erzeugeWeltTeile({ senden, einstellungen: e = {}, log = () => {}, jetzt, figuren, karte }) {
  const dingMeldung = erzeugeDingMeldung(e.dinge ?? {}), koerper = erzeugeKoerper(e.koerper ?? {});
  const dingeMc = new Map(); // Ding-id → Minecraft-Punkt { x, z } (genau dort, wo es steht)
  const kern = new Map(); // Ding-id → Kern-Punkt (aus der Änderungsnachricht "dinge")
  let schalter = { dinge: 'aus', koerper: 'aus' }, letzteSicht = new Map();

  function hallo(m) {
    schalter = { dinge: m?.schalter?.dinge === 'an' ? 'an' : 'aus', koerper: m?.schalter?.koerper === 'an' ? 'an' : 'aus' };
    if (e.dinge === false) schalter.dinge = 'aus';
    for (const d of m?.dinge ?? []) kern.set(d.id, { x: d.x, y: d.y });
  }
  function empfange(m) {
    switch (m.typ) {
      case 'dinge': kern.clear(); for (const d of m.liste ?? []) kern.set(d.id, { x: d.x, y: d.y }); return true;
      case 'ding': return true;
      default: return false;
    }
  }
  // Wo steht das Ding, das ein Bewohner nutzt? Genauer Minecraft-Punkt, sonst null (dann gilt das Ziel aus dem Kern)
  const zielVon = (dingId_) => dingeMc.get(dingId_) ?? null;

  // Ein Block hat sich geändert (Ohr-Bot): Dinge kommen und gehen
  function blockwechsel({ alt, neu, pos }) {
    if (schalter.dinge !== 'an' || !pos || !karte()) return;
    const id = dingId(pos), da = dingVonBlock(neu);
    if (dingVonBlock(alt) && !da && dingMeldung.kenntId(id)) { senden(dingMeldung.entfernt(id)); dingeMc.delete(id); }
    else if (da) { const p = mcZuKern(karte(), pos.x + 0.5, pos.z + 0.5); dingeMc.set(id, { x: pos.x + 0.5, z: pos.z + 0.5 }); senden({ typ: 'ding', aktion: 'anlegen', id, art: da.art, name: da.name, x: p.x, y: p.y, kann: da.kann }); }
  }

  function takt() {
    const k = karte(); if (!k) return;
    for (const f of figuren().values()) {
      if (!f.bot || f.beschaeftigt) continue;
      const t = jetzt();
      if (schalter.dinge === 'an' && f.bot.dinge && dingMeldung.faellig(f.id, t)) {
        let liste = []; try { liste = f.bot.dinge() ?? []; } catch { /* kein Ding */ }
        const kern_ = liste.map((d) => ({ ...d, ...mcZuKern(k, d.pos.x, d.pos.z) }));
        for (const d of liste) dingeMc.set(d.id, { x: d.pos.x, z: d.pos.z });
        for (const m of dingMeldung.auswahl(f.id, kern_, t)) senden(m);
      }
      if (schalter.koerper === 'an' && f.bot.koerperMesswerte && koerper.faellig(f.id, t)) {
        let w = null; try { w = f.bot.koerperMesswerte(); } catch { /* kein Messwert */ }
        const m = w && koerper.auswahl(f.id, f.id, w, t); if (m) senden(m);
      }
      if ((schalter.dinge === 'an' || schalter.koerper === 'an') && f.bot.blickGrad && !f.lernen?.schlaeft && t - (letzteSicht.get(f.id) ?? -Infinity) >= 4000) {
        letzteSicht.set(f.id, t);
        const pos = f.bot.position(); if (!pos) continue;
        const von = mcZuKern(k, pos.x, pos.z);
        const personen = [...figuren().values()].filter((o) => o !== f && o.bot?.position()).map((o) => ({ name: o.name, ...mcZuKern(k, o.bot.position().x, o.bot.position().z), mc: o.bot.position() }));
        const dinge = [...kern].map(([id, p]) => ({ id, ...p, mc: dingeMc.get(id) }));
        const sichtfrei = (p) => (p.mc && f.bot.sichtfrei ? f.bot.sichtfrei(p.mc) : true);
        senden(baueSicht({ wer: f.id, von, blick: f.bot.blickGrad(), personen, dinge, sichtfrei }));
      }
    }
  }
  return { hallo, empfange, takt, blockwechsel, zielVon, get schalter() { return schalter; } };
}

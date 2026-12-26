// Lernen in Minecraft: verbindet Sinne, Zuschauen und Hände mit der Brücke (Nachrichten welt, zeigen, vormachen, versuch).
// Wirkt nur, wenn der Kern Entdecken anhat (dann tragen die Bewohner im stand das Feld "entdeckt"). Ohne Netz testbar:
// die Bots sind die Adapter aus mineflayer-bot.js (oder Attrappen); fehlende Methoden werden übersprungen.
import { erzeugeSinne, eigenschaften } from './sinne.js';
import { erzeugeZuschauer, deuteBlockwechsel, zeigeZiel, naechsteFigur, MLG } from './zuschauen.js';

const RUHIG = new Set(['hobby', 'relax', 'wander']);
const DINGTATEN = new Set(['setzen', 'abbauen', 'nehmen', 'benutzen', 'aufheben']);
const abstand = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function erzeugeLernen({ senden, einstellungen: e, log = () => {}, jetzt, figuren, spieler, spielerPos, zumSpieler }) {
  const sinne = erzeugeSinne({ abstandMs: (e.sinne?.abstandSekunden ?? 3) * 1000, maxJe: e.sinne?.maxJe ?? 3, wiederMs: (e.sinne?.wiederSekunden ?? 120) * 1000 });
  const zuschauer = erzeugeZuschauer({ ruheMs: 4000 });
  let an = false;
  const figurenMitPos = () => [...figuren().values()].filter((f) => f.bot && !f.beschaeftigt).map((f) => ({ id: f.id, name: f.name, pos: f.bot.position() }));
  const naechsteZumSpieler = () => { const p = spielerPos(); return p ? naechsteFigur(figurenMitPos(), p, 8) : null; };

  function stand(s) {
    an = s.bewohner.some((n) => 'entdeckt' in n);
    for (const n of s.bewohner) {
      const f = figuren().get(n.id); if (!f) continue;
      f.lernen = { ueben: n.ueben ?? null, action: n.action, schlaeft: Boolean(n.schlaeft) };
    }
  }

  function vormachen(r) {
    const p = r.ort ? { x: r.ort.x, z: r.ort.z } : spielerPos();
    const f = p && naechsteFigur(figurenMitPos(), p, 16);
    if (!f) return zumSpieler('Kein Bewohner hat zugesehen (höchstens 16 Blöcke entfernt).');
    senden({ typ: 'vormachen', wer: f.id, name: r.name, schritte: r.schritte });
  }

  // Ein Block hat sich geändert (vom Ohr-Bot gemeldet): war es der Spieler, nahe einem Bewohner?
  function blockwechsel({ alt, neu, pos }) {
    if (!an || !pos) return;
    const tat = deuteBlockwechsel(alt, neu); if (!tat) return;
    const sp = spielerPos(); if (!sp || abstand(sp, pos) > 6) return;
    for (const f of figuren().values()) if (f.beschaeftigt && f.bot && abstand(f.bot.position() ?? { x: 1e9, z: 1e9 }, pos) <= 6) return; // ein Bewohner übt gerade selbst
    if (!naechsteFigur(figurenMitPos(), pos, 16)) return;
    zuschauer.block({ tat, ziel: tat === 'setzen' ? neu : alt, pos: { x: Math.floor(pos.x), y: Math.floor(pos.y), z: Math.floor(pos.z) }, t: jetzt() });
  }

  // Chat ohne Ausrufezeichen: "fertig" beendet ein !zeig
  function chat(text) {
    if (zuschauer.sitzung && String(text).trim().toLowerCase() === 'fertig') { befehl({ befehl: 'fertig' }); return true; }
    return false;
  }

  function befehl(d) {
    if (!['zeig', 'fertig', 'das', 'mlg'].includes(d?.befehl)) return false;
    if (!an) { zumSpieler('Entdecken ist im Kern aus (BRUECKE_ENTDECKEN=an).'); return true; }
    if (d.befehl === 'zeig') { zuschauer.beginne(d.wert, jetzt()); zumSpieler(`Zusehen beginnt${d.wert ? `: „${d.wert}“` : ''}. Bau oder mach es vor, dann !fertig.`); return true; }
    if (d.befehl === 'fertig') { const r = zuschauer.fertig(); if (r) vormachen(r); else zumSpieler('Es wurde nichts vorgemacht.'); return true; }
    const f = naechsteZumSpieler();
    if (!f) { zumSpieler('Kein Bewohner nah genug (höchstens 8 Blöcke).'); return true; }
    if (d.befehl === 'mlg') { senden({ typ: 'vormachen', wer: f.id, name: MLG.name, schritte: MLG.schritte.map((s) => ({ ...s })) }); return true; }
    // !das <Name>: was hält oder betrachtet der Spieler?
    const ohr = [...figuren().values()].find((x) => x.bot?.spielerZeigt)?.bot;
    const z = zeigeZiel(ohr?.spielerZeigt(spieler()) ?? {});
    if (!z) { zumSpieler('Halte etwas in der Hand oder schau auf einen Block, dann !das <Name>.'); return true; }
    const m = { typ: 'zeigen', wer: f.id, schluessel: z.schluessel, eig: z.eig };
    if (d.wert) m.name = d.wert.slice(0, 28);
    senden(m);
    return true;
  }

  function ueben(f) {
    const u = f.lernen?.ueben;
    if (!e.haende || !u?.schritte?.length || !f.bot?.fuehreAus || f.beschaeftigt || f.lernen.schlaeft || !RUHIG.has(f.lernen.action)) return;
    if (jetzt() - (f.geuebt ?? -Infinity) < (e.uebenAbstandSekunden ?? 60) * 1000) return;
    f.geuebt = jetzt(); f.beschaeftigt = true; f.versuchNr = (f.versuchNr ?? 0) + 1;
    f.bot.fuehreAus(u.schritte, { streuung: u.streuung ?? 0, versuch: f.versuchNr }).then((r) => {
      f.beschaeftigt = false; f.ziel = null;
      if (!r?.moeglich) { log(`${f.name} konnte „${u.name}“ gerade nicht üben (fehlende Dinge oder keine Höhe).`); return; }
      const erfolg = Boolean(r.erfolg) && u.vollstaendig !== false; // wer erst einen Teil der Schritte kennt, kann es nicht wirklich
      senden({ typ: 'versuch', wer: f.id, id: u.id, erfolg, abweichung: Number.isFinite(r.abweichung) ? r.abweichung : 0 });
      // Was man mit den Dingen tun kann: je Ziel der Ausgang
      const ziele = new Map(); for (const s of u.schritte) if (s.ziel && DINGTATEN.has(s.tat) && !ziele.has(s.ziel)) ziele.set(s.ziel, s.tat);
      for (const [ziel, tat] of [...ziele].slice(0, 2)) {
        const art = /_bucket$|^(stick|bucket)$/.test(ziel) ? 'gegenstand' : 'block';
        senden({ typ: 'welt', wer: f.id, schluessel: ziel.slice(0, 40), art, eig: eigenschaften(art, { name: ziel }), tat: tat.slice(0, 20), folge: erfolg ? 0.5 : -0.2 });
      }
    }, (err) => { f.beschaeftigt = false; f.ziel = null; log(`${f.name}: Üben ging schief (${err?.message ?? err}).`); });
  }

  function takt() {
    const r = zuschauer.takt(jetzt());
    if (r && an) vormachen(r);
    if (!an) return;
    for (const f of figuren().values()) {
      if (!f.bot || f.lernen?.schlaeft || f.beschaeftigt) continue;
      ueben(f);
      if (f.beschaeftigt || !f.bot.wahrnehmung || !sinne.faellig(f.id, jetzt())) continue;
      let liste;
      try { liste = f.bot.wahrnehmung(); } catch { continue; }
      for (const w of sinne.auswahl(f.id, liste ?? [], jetzt())) senden({ typ: 'welt', wer: f.id, schluessel: w.schluessel.slice(0, 40), art: w.art, eig: w.eig });
    }
  }

  function hallo() {
    if (e.entdecken === true) senden({ typ: 'einstellung', entdecken: 'an' });
    if (e.haende) senden({ typ: 'einstellung', haende: 'ansicht' });
  }

  // Antworten der Brücke auf zeigen, vormachen, versuch, einstellung
  function empfange(m) {
    switch (m.typ) {
      case 'gezeigt': zumSpieler(m.nimmt ? `${m.bewohner} merkt sich „${m.name}“.` : `${m.bewohner} sieht es sich an${m.name ? ` und nennt es „${m.name}“` : ''}.`); return true;
      case 'vorgemacht': zumSpieler(m.schautWeg ? `${m.bewohner} schaut weg.` : `${m.bewohner} hat ${m.kennt} von ${m.ablauf.schritte} Schritten von „${m.ablauf.name}“ behalten.`); return true;
      case 'versucht': log(`${m.bewohner} übt „${m.ablauf}“: ${m.erfolg ? 'gelungen' : 'nicht gelungen'} (Können ${m.koennen}, Versuch ${m.versuche})`); return true;
      case 'einstellung': log(`Kern: entdecken ${m.entdecken}, haende ${m.haende}`); return true;
      default: return false;
    }
  }

  return { stand, takt, befehl, chat, blockwechsel, hallo, empfange, get an() { return an; }, zuschauer };
}

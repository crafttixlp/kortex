// Die Leitung: übersetzt zwischen Kern (Nachrichten der Brücke) und Minecraft (ein Bot je Bewohner).
// Der Kern entscheidet alles. Die Bots laufen nur dorthin, wo der Kern ihren Bewohner sieht, und sagen, was er sagt.
// Ohne Netz und ohne Mineflayer testbar: Bots kommen aus erzeugeBot(name), Nachrichten an den Kern gehen über senden(obj).
import { request as httpAnfrage } from 'node:http';
import { request as httpsAnfrage } from 'node:https';
import { randomBytes } from 'node:crypto';
import { baueKarte, kernZuMc, mcZuKern, ortsListe } from './karte.js';
import { deuteChat, botName, chatZeile, erzeugeBremse, HILFE } from './chat.js';
import { erzeugeLernen } from './lernen.js';
import { erzeugeWeltTeile } from './welt.js';
import { deuteTod, abschiedZeile } from './tod.js';
import { bauenErlaubt } from './taten/setzen.js';
import { erzeugeAuftraege } from './auftraege.js';

// Fragt den Kern, warum eine Verbindung nicht klappt: HTTP-Status des Handshakes (101 = ok, 401 = Schlüssel falsch,
// 429 = Adresse gesperrt), 0 = nicht erreichbar. Der WebSocket der Laufzeit nennt den Status nicht.
export function kernAntwort(adresse, schluessel = null, ms = 3000) {
  return new Promise((ok) => {
    let u;
    try { u = new URL(adresse); if (schluessel) u.searchParams.set('token', schluessel); } catch { return ok(0); }
    const tls = u.protocol === 'wss:', req = (tls ? httpsAnfrage : httpAnfrage)({ hostname: u.hostname.replace(/^\[|\]$/g, ''), port: u.port || (tls ? 443 : 80), path: `${u.pathname}${u.search}`, timeout: ms,
      headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': randomBytes(16).toString('base64') } });
    req.on('upgrade', (res, socket) => { socket.destroy(); ok(101); });
    req.on('response', (res) => { res.resume(); ok(res.statusCode); });
    req.on('timeout', () => { req.destroy(); ok(0); });
    req.on('error', () => ok(0));
    req.end();
  });
}

export const STANDARD = {
  bloeckeProEinheit: 0.1, // 960 x 600 Kern-Einheiten = 96 x 60 Blöcke
  ursprung: { x: -48, z: -30 }, // so liegt die Dorfmitte bei x 0, z 0
  orte: {},
  spieler: '', // Minecraft-Name des Spielers, der "Du" ist; leer = wer zuerst schreibt
  namenVorsilbe: '',
  anmeldeAbstandMs: 4500, // Paper lässt je Adresse nur alle 4 Sekunden eine Anmeldung zu
  sprechblasen: { reichweite: 24, abstandSekunden: 4 },
  neuesZielAbBloecken: 1.5,
  teleportAbBloecken: 0, // 0 = aus; sonst springt ein Bot per /tp, wenn er so weit hinterherhinkt (Bot braucht dann OP)
  tempo: null, // beim Verbinden setzen (0, 1, 4, 12, 60), null = so lassen
  // Entdecken, Zeigen, Vormachen (lernen.js): wirkt nur, wenn der Kern Entdecken anhat
  entdecken: null, // true = beim Verbinden im Kern einschalten, null = so lassen
  haende: false, // true = Bots üben vorgemachte Abläufe wirklich in Minecraft (Kern-Einstellung haende 'ansicht')
  uebenAbstandSekunden: 60, // je Bot höchstens ein Übungsversuch in dieser Zeit
  sinne: { abstandSekunden: 3, maxJe: 3, wiederSekunden: 120 }, // Wahrnehmungen je Bot: Abstand, höchstens so viele je Durchlauf, derselbe Schlüssel erst wieder nach
};

export function mischeEinstellungen(eigene = {}) {
  return { ...STANDARD, ...eigene, ursprung: { ...STANDARD.ursprung, ...eigene.ursprung }, sprechblasen: { ...STANDARD.sprechblasen, ...eigene.sprechblasen }, sinne: { ...STANDARD.sinne, ...eigene.sinne }, orte: { ...eigene.orte } };
}

const abstand = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function erzeugeLeitung({ senden, erzeugeBot, einstellungen = {}, log = () => {}, jetzt = () => Date.now() }) {
  const e = mischeEinstellungen(einstellungen);
  const bremse = erzeugeBremse(e.sprechblasen.abstandSekunden * 1000);
  const figuren = new Map(); // Bewohner-id → { id, name, botName, bot, ziel, blase }
  const vergeben = new Set();
  const warteschlange = [];
  let karte = null, steuert = null, spieler = e.spieler || null, ohr = null, letzteAnmeldung = -Infinity;
  let offeneFrage = null, letzterSpielerPunkt = null, letzterStand = null, aus = false;

  const istBot = (name) => [...figuren.values()].some((f) => f.botName.toLowerCase() === String(name).toLowerCase());
  const botDa = () => [...figuren.values()].find((f) => f.bot)?.bot ?? null;
  const zumSpieler = (text) => { const b = ohr ?? botDa(); if (b && spieler) b.fluester(spieler, chatZeile(text)); else log(text); };
  const spielerMc = () => { if (!spieler) return null; for (const f of figuren.values()) { const p = f.bot?.spielerPos(spieler); if (p) return p; } return null; };
  const lernen = erzeugeLernen({ senden, einstellungen: e, log, jetzt, figuren: () => figuren, spieler: () => spieler, spielerPos: spielerMc, zumSpieler });

  const welt = erzeugeWeltTeile({ senden, einstellungen: e, log, jetzt, figuren: () => figuren, karte: () => karte }); // Dinge, Sehen und Hören, Körpergefühl

  function waehleOhr() {
    if (ohr) return;
    ohr = botDa();
    if (ohr) { ohr.onChat((wer, text) => spielerSchreibt(wer, text)); ohr.onBlock?.((ev) => { lernen.blockwechsel(ev); welt.blockwechsel(ev); }); }
  }

  // ---------- Bots an- und abmelden ----------
  function anmelden(f) {
    warteschlange.push(f);
  }
  async function naechsteAnmeldung() {
    if (!warteschlange.length || jetzt() - letzteAnmeldung < e.anmeldeAbstandMs) return;
    const f = warteschlange.shift();
    if (!figuren.has(f.id)) return;
    letzteAnmeldung = jetzt();
    try {
      f.bot = await erzeugeBot(f.botName);
      if (aus || !figuren.has(f.id)) { f.bot.beenden(); return; }
      log(`${f.name} ist in Minecraft als ${f.botName}`);
      f.bot.onEnde?.(() => { if (ohr === f.bot) ohr = null; f.bot = null; f.ziel = null; if (figuren.has(f.id)) anmelden(f); waehleOhr(); });
      waehleOhr();
    } catch (err) {
      log(`${f.botName} kam nicht auf den Server: ${err?.message ?? err}`);
      if (figuren.has(f.id)) anmelden(f);
    }
  }
  function abmelden(f) {
    figuren.delete(f.id);
    if (f.bot) { if (ohr === f.bot) ohr = null; f.bot.beenden(); waehleOhr(); }
    log(`${f.name} ist nicht mehr im Dorf, ${f.botName} geht vom Server`);
  }

  // ---------- Kern → Minecraft ----------
  // Der Kern erteilt Aufträge (n.auftrag, Konzept 3.1); heute führt die Ansicht nur `bauen` aus (auftraege.js, taten/setzen.js).
  // Nur mit haende UND ohne BRUECKE_BAUEN=aus. Das Ergebnis (getan) wird nur geloggt. TODO H1: als `getan` an den Kern senden.
  const auftraege = erzeugeAuftraege({
    jetzt,
    melde: (g, f) => log(`${f?.name ?? g.wer}: Auftrag ${g.id} (${g.art}) ${g.ausgang}${g.menge ? `, ${g.menge} Blöcke` : ''}${g.gruende.length ? ` [${g.gruende.join(', ')}]` : ''}`),
  });
  function stand(s) {
    letzterStand = s;
    if (!karte) return;
    const da = new Set();
    for (const n of s.bewohner) {
      da.add(n.id);
      let f = figuren.get(n.id);
      if (!f) { f = { id: n.id, name: n.name, botName: botName(n.name, vergeben, e.namenVorsilbe), bot: null, ziel: null, blase: null }; figuren.set(n.id, f); anmelden(f); }
      if (f.bot) auftraege.abgleich(f, bauenErlaubt(e) && !n.schlaeft && karte ? n.auftrag : null, { karte });
      if (!f.bot || f.beschaeftigt) continue; // übt oder baut ein Bot gerade, läuft er nicht los
      const punkt = n.ziel ?? { x: n.x, y: n.y };
      const ziel = (n.nutzt && welt.zielVon(n.nutzt)) || kernZuMc(karte, punkt.x, punkt.y); // nutzt der Bewohner ein Ding, geht der Bot genau dorthin
      const hier = f.bot.position();
      if (e.teleportAbBloecken > 0 && hier && abstand(hier, kernZuMc(karte, n.x, n.y)) > e.teleportAbBloecken) {
        const p = kernZuMc(karte, n.x, n.y); f.bot.teleportiere(p.x, p.z); f.ziel = null;
      }
      if (!f.ziel || abstand(f.ziel, ziel) > e.neuesZielAbBloecken) { f.ziel = ziel; f.bot.gehe(ziel.x, ziel.z); }
      f.bot.schleichen(Boolean(n.schlaeft));
      if (n.bubble && n.bubble !== f.blase) {
        const sp = spieler ? f.bot.spielerPos(spieler) : null;
        const nah = !spieler || (sp && hier && abstand(sp, hier) <= e.sprechblasen.reichweite);
        if (nah && bremse(n.id, jetzt())) f.bot.sage(chatZeile(n.bubble));
      }
      f.blase = n.bubble;
    }
    for (const f of [...figuren.values()]) if (!da.has(f.id)) abmelden(f);
    lernen.stand(s);
  }

  function empfange(m) {
    if (aus) return;
    switch (m?.typ) {
      case 'hallo':
        karte = baueKarte(m, e);
        log(`Kern verbunden. Orte in Minecraft: ${ortsListe(karte).filter((o) => !o.id.startsWith('haus')).map((o) => `${o.name} (${Math.round(o.x)}, ${Math.round(o.z)})`).join(', ')}`);
        if (e.tempo != null) senden({ typ: 'tempo', tempo: e.tempo });
        lernen.hallo(); welt.hallo(m);
        break;
      case 'geladen': empfange(m.hallo); break;
      case 'rolle':
        steuert = m.steuert;
        if (!steuert) log('Achtung: Ein anderes Programm steuert. Minecraft schaut nur zu; Chat an Bewohner geht erst, wenn es getrennt ist.');
        break;
      case 'stand': stand(m); break;
      case 'tod': { const t = deuteTod(m); if (!t) break; const f = figuren.get(t.id); if (f) abmelden(f); zumSpieler(abschiedZeile(t)); break; } // Protokoll 4: der Bot des Verstorbenen verschwindet
      case 'gespraech': {
        offeneFrage = null;
        const f = figuren.get(m.id), antwort = m.zeilen?.at(-1)?.text;
        if (!antwort) break;
        if (f?.bot) { f.bot.sage(chatZeile(antwort)); f.blase = antwort; bremse(f.id, jetzt()); }
        else zumSpieler(`${m.bewohner}: ${antwort}`);
        break;
      }
      case 'bewohner':
        zumSpieler(`${m.name}, ${m.alter ?? '?'} Jahre, ${m.beruf ?? 'ohne Beruf'}, ${m.wesen}. Tut gerade: ${m.aktion}. Denkt: ${m.gedanke ?? '–'} Mag dich: ${m.beziehungZuDir.zuneigung}, vertraut dir: ${m.beziehungZuDir.vertrauen}.`);
        break;
      case 'tempo': log(`Tempo ${m.tempo}`); break;
      case 'fehler':
        if (offeneFrage != null && jetzt() - offeneFrage < 5000) { offeneFrage = null; zumSpieler(m.grund); } else log(`Kern meldet: ${m.grund}`);
        break;
      default: if (!welt.empfange(m)) lernen.empfange(m); break;
    }
  }

  // ---------- Minecraft → Kern ----------
  function spielerPunkt() {
    if (!spieler || !karte) return null;
    for (const f of figuren.values()) { const p = f.bot?.spielerPos(spieler); if (p) return mcZuKern(karte, p.x, p.z); }
    return null;
  }
  // Schickt die Spielerposition an den Kern, damit er weiß, wer in Reichweite ist.
  function meldeSpieler(sofort = false) {
    if (steuert === false) return;
    const p = spielerPunkt();
    if (!p) return;
    if (!sofort && letzterSpielerPunkt && Math.hypot(p.x - letzterSpielerPunkt.x, p.y - letzterSpielerPunkt.y) < 2) return;
    letzterSpielerPunkt = p;
    senden({ typ: 'bewege', x: p.x, y: p.y });
  }

  function spielerSchreibt(wer, text) {
    if (!wer || istBot(wer)) return;
    if (!spieler) { spieler = wer; log(`${wer} spielt jetzt "Du".`); }
    if (wer.toLowerCase() !== spieler.toLowerCase()) return;
    if (lernen.chat(text)) return;
    const d = deuteChat(text);
    if (!d) return;
    if (lernen.befehl(d)) return;
    if (d.befehl === 'hilfe') return zumSpieler(HILFE);
    if (d.befehl === 'unbekannt') return zumSpieler(`Unbekannt: !${d.wert}. ${HILFE}`);
    if (d.befehl === 'tempo' && d.wert == null) return zumSpieler('Tempo braucht eine Zahl: !tempo 0 (Pause), 1, 4, 12 oder 60.');
    if (d.befehl === 'tempo') { offeneFrage = jetzt(); return senden({ typ: 'tempo', tempo: d.wert }); }
    const naechster = letzterStand?.spieler?.naechster ?? null;
    if (d.befehl === 'info') {
      if (naechster == null) return zumSpieler('Niemand in der Nähe.');
      return senden({ typ: 'bewohner', id: naechster });
    }
    meldeSpieler(true);
    offeneFrage = jetzt();
    // Der Kern prüft selbst, wer am nächsten ist. Die Position ist unterwegs, aber der Kern-Spieler läuft erst dorthin
    // (bewege x,y ist ein Ziel): nach einem weiten Sprung kann "Niemand in der Nähe" kommen, bis er angekommen ist.
    senden({ typ: 'sagen', absicht: d.absicht, text: d.text });
  }

  // Regelmäßig aufrufen (z. B. 5-mal pro Sekunde).
  function takt() {
    if (aus) return;
    naechsteAnmeldung();
    meldeSpieler();
    lernen.takt(); welt.takt();
  }

  function beenden() { aus = true; for (const f of figuren.values()) f.bot?.beenden(); figuren.clear(); warteschlange.length = 0; ohr = null; }

  return { empfange, takt, beenden, spielerSchreibt, get figuren() { return figuren; }, get karte() { return karte; }, get spieler() { return spieler; } };
}

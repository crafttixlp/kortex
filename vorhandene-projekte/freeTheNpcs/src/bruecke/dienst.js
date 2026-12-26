// Der Dienst: Uhr, Server und Protokoll zusammengesetzt. Ein Client steuert, weitere schauen zu.
import { readFileSync, writeFileSync, existsSync, renameSync, copyFileSync, openSync, fsyncSync, closeSync } from 'node:fs';
import { startWsServer } from './ws.js';
import { erzeugeWelt, anwenden, takt, hallo, schnappschuss, neueEreignisse, dingeAenderung, todNachrichten } from './protokoll.js';
import { deserialize, serialize } from '../core/save.js';
import { mitspielerRaeumen } from '../core/mitspieler.js';

export const TAKT_PRO_SEKUNDE = 20; // Rechenschritte pro echter Sekunde
const STAND_ALLE = 2; // jeder zweite Schritt sendet einen Stand: 10-mal pro Sekunde
// Wahrnehmungen (welt) und Übungsausgänge (versuch) dürfen auch zuschauende Ansichten melden; was der Spieler tut, nur der Steuernde.
const NUR_STEUERER = new Set(['bewege', 'ansprechen', 'sagen', 'tempo', 'speichern', 'laden', 'neu', 'zeigen', 'vormachen', 'einstellung', 'regie']);

// Schreibt atomar: erst temporär (auf die Platte gezwungen), dann umbenennen. Die vorige Fassung bleibt als .bak.
function schreibeSicher(datei, text) {
  const tmp = `${datei}.tmp`;
  writeFileSync(tmp, text);
  const fd = openSync(tmp, 'r'); try { fsyncSync(fd); } finally { closeSync(fd); }
  if (existsSync(datei)) copyFileSync(datei, `${datei}.bak`);
  renameSync(tmp, datei);
}

// host/token: siehe ws.js. autoSpeichernMinuten: echte Minuten zwischen zwei Sicherungen (0 = aus).
// startTempo: Tempo nach dem Start und sobald niemand mehr verbunden ist (auch krumme Werte, z. B. 1/480 = Echtzeit).
// entdecken ('an' | 'aus' | null) und haende ('ansicht' | 'kern' | null): beim Start (und nach laden/neu) in state.settings setzen; null = so lassen.
export async function startDienst({ port = 8765, host = '127.0.0.1', token = null, seed = 1, datei = null, log = () => {}, uhrAn = true, autoSpeichernMinuten = 0, startTempo = 1, erlaubeNeu = true, entdecken = null, haende = null, eigensinn = null } = {}) {
  const io = datei ? {
    schreibe: (text) => schreibeSicher(datei, text),
    lese: () => (existsSync(datei) ? readFileSync(datei, 'utf8') : null),
  } : null;
  let welt;
  // Beim Start: Spielstand laden; ist er kaputt, die Sicherheitskopie (.bak) versuchen; sonst neues Dorf.
  for (const [pfad, name] of datei ? [[datei, 'Spielstand'], [`${datei}.bak`, 'Sicherheitskopie']] : []) {
    if (welt || !existsSync(pfad)) continue;
    try { welt = erzeugeWelt({ state: deserialize(readFileSync(pfad, 'utf8')), io }); log(`${name} geladen: ${pfad}`); }
    catch (e) { log(`${name} nicht lesbar (${e.message}).`); }
  }
  if (!welt && datei && existsSync(datei)) log('Starte ein neues Dorf.');
  welt ??= erzeugeWelt({ seed, io });
  welt.tempo = startTempo;
  const startEinstellungen = () => {
    if (!entdecken && !haende && !eigensinn) return;
    const st = (welt.state.settings ??= {});
    if (entdecken) st.entdecken = entdecken;
    if (haende) st.haende = haende;
    if (eigensinn) st.eigensinn = eigensinn;
  };
  startEinstellungen();
  if (entdecken || haende || eigensinn) log(`Einstellungen: ${[entdecken && `entdecken ${entdecken}`, haende && `haende ${haende}`, eigensinn && `eigensinn ${eigensinn}`].filter(Boolean).join(', ')}`);

  const clients = new Set();
  let steuerer = null;
  const senden = (c, obj, wichtig = true) => c.send(JSON.stringify(obj), { wichtig });
  const allen = (obj, wichtig = true) => { const t = JSON.stringify(obj); for (const c of clients) c.send(t, { wichtig }); };
  const rolle = (c) => senden(c, { typ: 'rolle', steuert: c === steuerer });
  const naechsterSteuerer = () => { steuerer = clients.values().next().value ?? null; if (steuerer) rolle(steuerer); };

  const ws = await startWsServer({
    port, host, token,
    onVerbindung: (c) => {
      clients.add(c);
      if (!steuerer) steuerer = c;
      log(`Client verbunden (${clients.size} ${clients.size === 1 ? 'Client' : 'Clients'}${c === steuerer ? ', steuert' : ', schaut zu'})`);
      senden(c, hallo(welt.state)); rolle(c); senden(c, schnappschuss(welt.state, welt.tempo));
      c.on('nachricht', (text) => {
        let m;
        try { m = JSON.parse(text); } catch { return senden(c, { typ: 'fehler', grund: 'Kein gültiges JSON.' }); }
        if (NUR_STEUERER.has(m?.typ) && c !== steuerer) return senden(c, { typ: 'fehler', grund: 'Ein anderer Client steuert; du schaust nur zu.' });
        if (m?.typ === 'neu') {
          if (!erlaubeNeu) return senden(c, { typ: 'fehler', grund: 'Auf diesem Server darf kein neues Dorf begonnen werden.' });
          if (io) { try { writeFileSync(`${datei}.vor-neu`, serialize(welt.state)); log(`Altes Dorf gesichert: ${datei}.vor-neu`); } catch (e) { log(`Sichern vor "neu" fehlgeschlagen: ${e.message}`); } }
        }
        if (m?.typ === 'mitspieler') { // weitere Spieler: jeder Client steuert höchstens einen eigenen Gast (die Brücke prüft das nicht)
          if (m.art === 'beitritt' && c.gast) return senden(c, { typ: 'fehler', grund: `Du steuerst schon den Spieler ${c.gast}.` });
          if (['geht', 'bewege', 'sagen'].includes(m.art) && m.name !== c.gast) return senden(c, { typ: 'fehler', grund: 'Das ist nicht dein Spieler.' });
        }
        const antwort = anwenden(welt, m);
        if (!antwort) return;
        if (antwort.typ === 'geladen') startEinstellungen();
        if (antwort.typ === 'geladen') { mitspielerRaeumen(welt.state); for (const x of clients) if (x.gast) { const name = x.gast; x.gast = null; if (anwenden(welt, { typ: 'mitspieler', art: 'beitritt', name }).typ === 'mitspieler') x.gast = name; } } // wer verbunden war, ist weiter dabei
        if (antwort.typ === 'geladen') { allen(antwort); allen(schnappschuss(welt.state, welt.tempo)); log(antwort.quelle === 'neu' ? `Neues Dorf (Startzahl ${antwort.startzahl})` : `Spielstand geladen (${antwort.zeit})`); }
        else if (antwort.typ === 'mitspieler' && (antwort.art === 'beitritt' || antwort.art === 'geht')) { c.gast = antwort.art === 'beitritt' ? antwort.name : null; allen(antwort); }
        else if (antwort.typ === 'tempo' || antwort.typ === 'einstellung') allen(antwort);
        else senden(c, antwort);
        if (antwort.typ === 'regie') { const e = neueEreignisse(welt); if (e) { allen(e, false); for (const t of todNachrichten(welt.state, e.liste)) allen(t); } allen(schnappschuss(welt.state, welt.tempo)); }
        if (antwort.typ === 'ding' || antwort.typ === 'einstellung') { const dg = dingeAenderung(welt); if (dg) allen(dg); }
        if (antwort.typ === 'gespeichert') log(`Gespeichert: ${datei} (${antwort.zeit})`);
      });
      c.on('close', () => {
        clients.delete(c); log(`getrennt (${clients.size} übrig)`);
        if (c.gast) { const a = anwenden(welt, { typ: 'mitspieler', art: 'geht', name: c.gast }); if (a?.typ === 'mitspieler') allen(a); } // ein Gast verlässt mit seinem Client das Dorf
        if (c === steuerer) naechsterSteuerer();
        // Ist niemand mehr da, läuft das Dorf im eingestellten Grundtempo weiter (auch wenn zuletzt Pause war).
        if (!clients.size && welt.tempo !== startTempo) { welt.tempo = startTempo; log(`Niemand verbunden: Tempo zurück auf ${startTempo}`); }
      });
    },
  });

  let schritt = 0;
  const einSchritt = () => {
    takt(welt, 1 / TAKT_PRO_SEKUNDE);
    schritt++;
    const e = neueEreignisse(welt);
    if (e) { allen(e, false); for (const t of todNachrichten(welt.state, e.liste)) allen(t); } // ein Bewohner ist gestorben: Anzeigen lassen Figur und Bot verschwinden
    const dg = dingeAenderung(welt); if (dg) allen(dg); // Dinge: nur bei Änderung
    if (schritt % STAND_ALLE === 0 && clients.size) allen(schnappschuss(welt.state, welt.tempo), false);
  };
  // Ein Aufruf alle 50 ms; verspätete Aufrufe holen höchstens 4 Schritte nach, damit die Welt nie "aufholt" und erstarrt.
  let timer = null, letzte = performance.now(), rest = 0;
  if (uhrAn) {
    timer = setInterval(() => {
      const jetzt = performance.now();
      rest += jetzt - letzte; letzte = jetzt;
      const dauer = 1000 / TAKT_PRO_SEKUNDE;
      for (let i = 0; i < 4 && rest >= dauer; i++) { rest -= dauer; einSchritt(); }
      if (rest > dauer * 4) rest = 0;
    }, 1000 / TAKT_PRO_SEKUNDE);
  }

  const speichere = () => {
    if (!io) return false;
    const a = anwenden(welt, { typ: 'speichern' });
    if (a.typ === 'gespeichert') { log(`Spielstand geschrieben: ${datei} (${a.zeit})`); return true; }
    log(`Speichern fehlgeschlagen: ${a.grund}`); return false;
  };
  const autoTimer = io && autoSpeichernMinuten > 0 ? setInterval(speichere, autoSpeichernMinuten * 60_000) : null;
  autoTimer?.unref?.();
  return {
    port: ws.port, welt, einSchritt, speichere,
    get clients() { return clients.size; },
    async stop({ speichern = true } = {}) {
      if (timer) clearInterval(timer);
      if (autoTimer) clearInterval(autoTimer);
      if (speichern) speichere();
      for (const c of clients) c.close(1001, 'Kern wird beendet');
      await ws.close();
    },
  };
}

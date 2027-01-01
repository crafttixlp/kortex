# Minecraft-Körper für Kortex

Ein eigener Spieler (Mineflayer) auf einem Java-Server, gesteuert vom Gehirn über `../SCHNITTSTELLE.md` (v0.2).
Der Körper ist der TCP-Server auf 127.0.0.1:4711.

## Starten
    npm install
    node start.js

Einstellungen: `MC_HOST` (localhost), `MC_PORT` (25565), `MC_NAME` (Kortex), `MC_VERSION` (1.21.1), `GEHIRN_PORT` (4711).
Der Minecraft-Server braucht `online-mode=false` (nur im eigenen Netz!). Einen Mojang-Server richtest du selbst ein und stimmst dabei dessen EULA zu.

## Fähigkeiten
gehe_zu(ort), abbauen(block), graben, hinaus (Treppe nach oben bis zum Himmel, auch mit der Hand), platzieren(gegenstand), essen(gegenstand), herstellen(gegenstand), ausruesten(gegenstand),
angreifen(wesen), fliehen, erkunden, truhe_leeren, truhe_fuellen(gegenstand), schlafen, benutzen(block), dorf_suchen, dorf_pluendern, dorf_angreifen.
Spieler angreifen ist erlaubt; `SPIELER_ANGREIFEN=nein` sperrt es (in `starte()` ohne Angabe gesperrt).
Lange Aufgaben enden nach etwa 40 s (`noch_nichts_gefunden`, `noch_nicht_fertig`) und machen beim nächsten Aufruf weiter.

## Personen (`PERSONEN=ja`, sonst aus)
`src/personen.js`: meldet Namen (`wer`), Gaben, Schläge und Spielchat als Ereignis `von_person` und kann `geben` (siehe `../gemeinsam/SCHNITTSTELLE-PERSONEN.md`).
Chattext wird nur gemeldet, nie ausgeführt. Der Absender kommt aus der Kennung der Nachricht, nicht aus ihrem Text.
Nur mit Attrappen geprüft, weil flying-squid es nicht kann: Werfen, Aufheben, Schläge, Spielerchat. Das muss sich auf dem echten Server zeigen.

## Testen (ohne Mojang-Server)
    npm test

`test/test.js` nutzt flying-squid (nachgebauter Server), `test/logik.js` Attrappen.
Nur mit Attrappen geprüft, weil flying-squid das nicht kann: essen, herstellen, truhe_leeren, truhe_fuellen, Plündern mit Truhe.
Gar nicht geprüft: schlafen, benutzen, alles auf einem echten Server.

## Später (noch nicht gebaut)
Nether (Portal bauen, Lohenruten) und Enderdrache.

## Spielchat

`SPIELCHAT=ja` (nur mit `PERSONEN=ja`, Standard aus): schreibt im Spielchat, was das Gehirn mit `sagen` schickt. Bremse und Bereinigung in `src/sprich.js`, Test `node test/sprich.js`. Alles Weitere in gemeinsam/spielchat/LIESMICH.md.

`STOPP=ja` (nur mit `PERSONEN=ja`, Standard aus): Sagt ein Mensch ihm im Spielchat "stopp", "hör auf", "lass das", "bleib stehen" oder Ähnliches, bricht der Körper sofort ab und bleibt 10 s stehen. In Lava, unter Wasser und bei Angriff rettet er sich trotzdem. Ohne Namen gilt es für alle im Umkreis von 24 Blöcken, außer er redet gerade mit einem bestimmten Kortex: dann nur für diesen. Kortexe halten einander nicht an. Code `src/stopp.js`, Test `node test/stopp.js`. Gehört zusammen mit gemeinsam/kortex/steuerung.py ab 28.12.2026.

## Mitschreiben fürs Weltmodell (`MITSCHREIBEN=ja`, sonst aus)

Je Handlung eine Zeile JSON in `daten/mitschreiben-<Name>.jsonl`:

- `t`: Spieltick (20 je Sekunde, Uhr des Körpers) zu Beginn der Handlung, bei jeder Änderung noch einmal.
- `bloecke`: sichtbare Änderungen bis 8 Blöcke: `lage` zur Figur, `vor` (25 Zellen, Abstand höchstens 2, Reihenfolge `FELDER` in `src/mitschreiben.js`, y = oben), `nach`. Verdecktes ist `?`, Wasser und Lava tragen die Fließstufe (`water:3`).
- `ziele`: Zellen, an denen er in der Handlung abbaut, setzt oder benutzt (`art`, `lage`, `name` vor der Wirkung), dazu der Ort von `gehe_zu`. Höchstens 16.
- Die Sicht in `vor` zählt an der geänderten Stelle noch den alten Block.
- Dazu `folgen-<Name>.jsonl`: was nach einem eigenen Griff aus der Zelle und ihren Nachbarn wird, siehe `code/weltregeln/uebungsplatz/LIESMICH.md`.
- `ruhig`: mindestens 8 (bei mehr Änderungen ebenso viele) zufällige Zellen ohne Änderung aus demselben Umkreis, mit der Umgebung zu Beginn. `aus`: Zahl der sichtbaren Zellen, aus denen gezogen wurde.
- `ich` und `wesen`: Orte alle 0,5 s relativ zum Start der Handlung, `null` = nicht gesehen.

Deckel: 32 Änderungen, 8 Wesen, 10 Schritte je Handlung, 50 MB je Datei. Test: `node test/mitschreiben.js`.

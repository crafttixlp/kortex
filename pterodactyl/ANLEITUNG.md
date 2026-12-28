# Kortex auf Pterodactyl

Du brauchst zwei Server: einen für Minecraft, einen für Kortex.

## Wichtig vorher
Kortex meldet sich ohne Microsoft-Konto an. Der Minecraft-Server muss deshalb **online-mode=false** haben. Dann kann jeder mit jedem Namen beitreten, auch als du. **Lass den Server nicht offen im Internet.** Sperr den Port mit einer Firewall oder gib ihn nur für deine eigene IP frei.

## 1. Minecraft-Server
1. Neuer Server, Vanilla oder Paper, Version **1.21.1**.
2. Starten und die EULA selbst akzeptieren.
3. In `server.properties`: `online-mode=false`. Neu starten.
4. IP und Port merken (stehen oben im Panel).

## 2. Kortex-Server
1. Als Admin: **Admin → Nests → Import Egg** und `egg-kortex.json` hochladen.
2. Neuer Server mit dem Egg „Kortex“: 1 GB RAM, 2 GB Speicher, 1 CPU-Kern (geschätzt).
3. Im Dateimanager `kortex-pterodactyl.zip` hochladen und entpacken (Unarchive).
4. Unter **Startup**: Minecraft-Adresse und -Port eintragen. Bei „Eigener Server“ `ja` eintragen.
5. Starten. Beim ersten Mal lädt er Node.js und numpy, das dauert kurz.

Anhalten mit **Stop**. Beim nächsten Start lebt Kortex weiter.
Sein Gedächtnis liegt im Ordner `daten`. Nach dem Anhalten sichern (Backup) und nie löschen.

## Aktualisieren, ohne das Gedächtnis zu verlieren
1. **Stop** drücken.
2. Den Ordner `daten` sichern (Backup oder herunterladen).
3. Die neue `kortex-pterodactyl.zip` in denselben Ordner hochladen und entpacken, vorhandene Dateien überschreiben.
4. Starten.

Den Server **nicht neu aufsetzen** und keine Dateien vorher löschen („Reinstall“ mit Löschen würde `daten` entfernen). Die ZIP enthält `daten` nicht. Sie überschreibt aber `einstellungen.txt`: Falls du dort etwas eingetragen hast, trag es wieder ein. Die Felder unter **Startup** bleiben.

## Stand der ZIP (27.12.2026, spät)
Aufmerksamkeit vorerst aus (zum Einschalten `AUFMERKSAMKEIT=ja` in `einstellungen.txt`). Beim Laufen wird keine Erde mehr verbaut, die Dorfsuche endet nach etwa 2 Minuten, Rezept- und Erfolgspakete werden übersprungen (gegen den Lesefehler). Auf dem echten Server noch ungeprüft.

## Spieler angreifen
Kortex darf jetzt auch Spieler angreifen, also auch dich. Zum Sperren `SPIELER_ANGREIFEN=nein` in `einstellungen.txt` eintragen.

## Mehrere Kortexe (erst, wenn einer verlässlich abbaut, isst und herstellt)
- In `einstellungen.txt` `ANZAHL=2` oder `3` eintragen (oder das Feld „Anzahl Kortexe“, wenn das Egg neu importiert ist). Höchstens 10.
- Der erste heißt wie bisher und behält sein Gedächtnis, die anderen `Kortex2`, `Kortex3` …; sie starten im Abstand von 20 Sekunden.
- Speicher: gemessen etwa 200 MB je Kortex, für 10 also mindestens 3 GB einplanen. Am Minecraft-Server genug Plätze (`max-players`) lassen.
- `wissen` in die Konsole tippen: aus allen Tagebüchern entsteht `daten/grundwissen.wissen`. Kortexe mit neuem Tagebuch starten damit.

## Wenn du keine eigenen Eggs einspielen darfst
Nimm beim Hoster ein **Python-Egg (3.12 oder neuer)**. ZIP hochladen und entpacken, in `einstellungen.txt` Adresse, Port und `EIGENER_SERVER=ja` eintragen, als Startdatei `start.py` wählen. Zum Anhalten `stop` in die Konsole tippen.

## Wenn es nicht klappt
- „nicht erreichbar: timed out“, beide Server auf demselben Rechner: Firewall des Rechners freigeben: `ufw allow in on pterodactyl0 to any port PORT proto tcp`.
- `ECONNREFUSED`: Adresse oder Port falsch, oder der Minecraft-Server läuft nicht.
- `socketClosed` und beim Minecraft-Server „Failed to verify username“: `online-mode=false` gilt erst nach einem Neustart des Minecraft-Servers.
- Alle Ausgaben stehen auch in `daten/konsole.log`.
- Schick mir die letzten Zeilen der Konsole.

## Getestet
27.12.2026: läuft auf einem Pterodactyl-Panel (Python 3.12) mit Paper 1.21.1.

# Zwei Gruppen auf einem Kortex-Server
`python3 patchen.py start.py` ändert start.py (Fassung A und C geprüft). Ohne Ordner `gruppe2` läuft alles wie vorher.
- Gruppe 1: Hauptordner, daten/ wie bisher. Gruppe 2: ganzes Paket in `gruppe2/` mit eigener einstellungen.txt und gruppe2/daten/. Ports 4711 ff. und 4811 ff.
- Befehle: stop, stop 1, start 1, stop 2, start 2, wissen 1, wissen 2. Ein Live-Panel für beide, vom Hauptprozess geführt.
- Protokolle: daten/konsole.log, gruppe2/daten/konsole.log, daten/gruppen.log (Panel und Starts).
Geprüft im Nachbau mit je 2 Kortexen (ohne Minecraft-Server): Gruppe 2 anhalten und starten lässt Gruppe 1 weiterlaufen (gleiche Prozesse), "stop" beendet alles.
`python3 last.py start.py` (nach patchen.py): meldet jede Minute "Last in Kernen" je Gruppe, getrennt nach Kern und Spieler. Liest nur /proc.

`start4.py` und `start5.py` sind alte Fassungen von start.py für die Pakete R15 bis R17 (Versuche ENGE und SCHMERZ). Sie haben ihre eigene, alte Zuordnung der Schalter und passen nicht zu Paketen aus dem Repo. Neu gilt nur `pterodactyl/start.py` mit `code/gemeinsam/kortex/schalter.py`.

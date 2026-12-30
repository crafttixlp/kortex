# Nachttest Sprachteil (72 frische Leben)
Braucht Linux x86_64, Python 3.12 oder neuer mit numpy, etwa 3 GB Platz. Kein Netz, kein Minecraft-Server. Schreibt nur in diesen Ordner.

Probelauf (etwa 10 bis 15 Minuten, Zahlen darin bedeuten nichts): `python3 lauf.py --probe`
Lauf: `nohup python3 lauf.py > lauf.log 2>&1 &`

Nutzt die Kerne 16-27 (die 12 kleinen des i7-14700K), je Leben einen Prozess, mit nice 10. Anderes mit `--kerne` und `--gleichzeitig`.
Abgebrochen? Denselben Befehl noch einmal starten, fertige Leben bleiben.
Zurück bitte: Ordner `ergebnis/` (darin ERGEBNIS.txt) und `lauf.log`.
Saaten 176100-176171. Hürden stehen am Ende von SPRACHTEIL-HUERDEN.md und wurden vorher festgelegt.

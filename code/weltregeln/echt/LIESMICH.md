# Weltregeln an echten Minecraft-Daten (30.12.2026)

Hält „Regeln für Blöcke, Netz für Wesen“ auch auf dem Server? Nicht im Kern, kein Schalter. Aufzeichnung mit `MITSCHREIBEN=ja`, zehn Kortexe, rund drei Stunden.

| Überraschung in Bits, kleiner ist besser (alle Fälle, 8 Kortexe) | Regeln | bisheriger Regelfinder | Netz | bloßes Zählen | ohne Wissen |
|---|---|---|---|---|---|
| Was wird aus einer Zelle nahe bei ihm? | 0,125 | 0,220 | **0,123** | 0,133 | 0,256 |
| Was tut das Wesen in der nächsten halben Sekunde? | 1,383 | 1,448 | **1,340** | 1,392 | 1,959 |

**Ergebnis:** Zwei von fünf Hürden gehalten (`HUERDEN.md`).
- **Blöcke:** Die Regeln sind nicht belegt besser als Zählen (Handlung, Block, Abstand). Mit 1000 oder 3000 Fällen ist Zählen im Mittel sogar besser.
- **Wesen:** Das Netz ist belegt besser, der Vorsprung ist klein: 65 % Treffer gegen 63 % mit „macht weiter wie eben“.
- **Noch nicht in den Kern.**

## Warum die Daten für Blöcke wenig hergeben
- Fast alles hat er selbst gegraben oder hingestellt. Wasser oder Lava waren an 17 von 7.274 Änderungen beteiligt, Sand oder Kies erschien 40-mal, meist beim Graben oder Hinstellen. Gerade diese Folgen sollte er sich vorstellen lernen.
- Es fehlt, **welche** Zelle er sich vorgenommen hat. So muss er raten, welchen Block er gleich abbaut. Der Körper weiß es.

## Fehler im Mitschreiben (`code/minecraft/src/mitschreiben.js`)
`aenderung` sieht sich die Umgebung erst nach der Änderung an. Durch das frische Loch sieht er dahinter, hinter einem frischen Block steht „?“. Das verrät den Ausgang. `daten.py` lässt solche Nachbarn weg, verliert damit aber auch Brauchbares. Besser:
1. Sicht so berechnen, als wäre der alte Block noch da.
2. Das Ziel der Handlung mitschreiben, falls es eins gibt.

## Grenzen
- Nur die erste Änderung je Handlung und nur, wenn er stillstand: 40.665 Zellen, davon 1.237 geändert.
- Alle zehn lebten in derselben Welt. Ein Rest vom Verraten durch die Sicht ist nicht ausgeschlossen, die Augenhöhe ist geschätzt.
- Drei Viertel der Schritte stammen von Fischen und Tintenfischen, nicht von Angreifern.

## Dateien
`daten.py` macht aus der Aufzeichnung Fälle, `messen.py` und `auswerten.py` messen. Netz und Bewertung stehen jetzt in `../fremdwelt/vergleich.py`, unverändert.
Starten: `python messen.py <ordner> <ausgabe.jsonl> Kortex,Kortex2`, braucht `pip install "jax[cpu]" optax`. Aufzeichnung: Projektordner, `pterodactyl/server-stand/weltmodell-1230/`.

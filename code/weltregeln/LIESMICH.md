# Weltregeln: Kortex findet heraus, wie die Welt sich verändert (30.12.2026)

Versuch im Auftrag von Le, aus einem eigenen Chat heraus. Nicht im Kern, kein Schalter, auf keinem Server.
Frage: Womit stellt er sich mit **wenig Erfahrung** am besten vor, was als Nächstes geschieht: mit selbst gefundenen Regeln, einem kleinen Netz oder beidem?

| Aufgabe | Regeln | Netz | einfache Tabelle |
|---|---|---|---|
| Blöcke, 10 Erlebnisse (F1, 1 = perfekt) | **1,000** | 0,978 | 0,856 |
| Blöcke mit Zufall, 10 Erlebnisse (F1) | **0,998** | 0,878 | 0,852 |
| ebenso, falsche Zellen nach 20 Schritten im Kopf | **1 %** | 42 % | 65 % |
| Schritt eines Wesens, 1000 Fälle (Treffer, höchstens 56 % möglich) | 39 % | **46 %** | 27 % |

**Ergebnis:** Regeln für Blöcke, Netz für Wesen. Eine Mischung, die selbst wählt, verfehlte ihre Hürde (`HUERDEN.md`).

Solche Regeln findet er, lesbar und ohne Vorgabe (Zahlen = Lage zur Zelle, die dritte zeigt nach oben):

    Holz wird Lava, wenn (0, 0, -1) ist Lava
    Luft wird Wasser, wenn (-1, 0, 0) ist Wasser und (-1, 0, -1) ist nicht Luft und (-1, 0, -1) ist nicht Wasser

- `regelfinder.py`: findet die Regeln, kennt weder Blöcke noch Wesen, nur numpy. `netz.py`: Vergleichsnetz.
- `bloecke.py`, `wesen.py`: die Aufgaben. `messen.py`, `auswerten.py`: messen und Hürden nachrechnen.
- Braucht für das Netz `pip install "jax[cpu]" optax`. Welt aus `../../kortex-versuch/blockwelt.py`.

Vorgegeben: welche Nachbarzellen er vergleichen darf (Abstand höchstens 2), dass alle vier Himmelsrichtungen gleich funktionieren, bei Wesen Abstand und Zahlenvergleiche.
Gelernt: alle Regeln selbst, was dabei zählt und wie sicher es ist.

## Grenzen
- Die Blockwelt besteht selbst aus kurzen Regeln mit direkten Nachbarn. Das hilft dem Regelfinder.
- Alles sichtbar, sechs Blockarten, keine verzögerten Wirkungen. Minecraft hat Fließstufen beim Wasser, Tageszeit, Höhe und Verdecktes.
- Pro Erlebnis ändert sich hier viel mehr als in Minecraft. „10 Erlebnisse“ sind also nicht 10 Handlungen auf dem Server.
- Die Folge des eigenen Griffs ist vorgegeben. Handeln, Planen und gezieltes Ausprobieren wurden nicht geprüft.
- Jäger und Schütze sind erfunden, keine echten Monster.

## Vorschlag für den Weg in den Kern
Nichts davon ist entschieden, das macht Le.
1. **Mitschreiben im Körper** (kann vor dem nächsten Server-Lauf fertig sein): nur geänderte Blöcke nahe der Figur mit ihrer Umgebung (25 Zellen) und dieselbe Zahl unveränderter, dazu je Wesen Art, Lage zur Figur und nächster Schritt. Eigene Datei, nicht ins Tagebuch: Das ist schon bis 191 MB groß. Datenmenge begrenzen, Schalter, Standard aus.
2. **Hier noch einmal messen, an diesen echten Daten:** Regeln gegen Netz gegen Tabelle, getrennt nach Leben. Neue Hürde vorher festlegen.
3. **Erst wenn das hält:** `regelfinder.py` als `kortex/weltregeln.py` hinter einen Schalter (Standard aus), nach Paket 4 des Umsetzungsplans. Nutzen zuerst nur als Warnung vor eigenen Griffen ("dann läuft Lava herein"), gemessen in der neuen Übungswelt aus Paket 5.
4. Wesen danach: Die Vorhersage, wohin ein Angreifer geht, dient Fliehen und Verschanzen.

## Gegenprobe
`fremdwelt/`: dasselbe in Crafter-OO, einer Welt, die wir nicht gebaut haben. Die Aufteilung hält, der Vorsprung der Regeln ist dort viel kleiner.

## An echten Daten
`echt/`: Aufzeichnung vom Server. Bei Blöcken sind die Regeln nicht belegt besser als bloßes Zählen, bei Wesen ist das Netz etwas besser. Noch nicht in den Kern.

## Übungsplatz
`uebungsplatz/`: Räume mit Sand, Kies, Wasser und Lava für einen Testserver, damit er die Folgen seiner Griffe kennenlernt.

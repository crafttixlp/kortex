# Weltregeln in einer fremden Welt (30.12.2026)

Gegenprobe zu `..`: Hält „Regeln für Blöcke, Netz für Wesen“ auch in einer Welt, die wir nicht gebaut haben? Nicht im Kern, kein Schalter, auf keinem Server.
Welt: [Crafter-OO](https://github.com/codezakh/crafter_oo) (MIT), die Testwelt von „One Life to Learn“ (ICLR 2026), ein einfaches 2D-Minecraft. Wird nur benutzt, liegt nicht im Repo.

| Überraschung in Bits, kleiner ist besser | Fälle | Abstimmung (neu) | bisherige Regeln | Netz | Tabelle |
|---|---|---|---|---|---|
| Was bewirkt mein Griff? | 1.000 | **0,60** | 0,73 | 0,74 | 0,64 |
| | 10.000 | **0,18** | 0,44 | 0,20 | 0,45 |
| Was tut das Wesen als Nächstes? | 1.000 | 1,89 | 1,90 | **1,82** | 1,92 |
| | 10.000 | 1,55 | 1,68 | **1,52** | 1,77 |

**Ergebnis:** Die Aufteilung hält: eigene Regeln für Griffe, Netz für Wesen. Der Abstand ist hier viel kleiner als in unserer Blockwelt. Zwei von fünf Hürden gehalten, drei verfehlt (`HUERDEN.md`).
Mit 100 bis 300 Fällen ist bei Griffen die einfache Tabelle am besten. Wer wenig weiß, sollte also zählen, bevor er Regeln vermutet.

Solche Regeln findet er selbst:

    Handlung ist do und davor ist tree: wood+1 dort grass 99%
    Handlung ist do und davor ist stone und wood_pickaxe >= 1: stone+1 dort path 77%, dort path 22%
    Handlung ist do und davor ist stone und stone >= 6: dort path 53%, stone+1 dort path 45%     (der Beutel wird voll)
    Art ist Skeleton und Abstand >= 4: steht 85%

- `abstimmung.py`: Regeln mit Vertrauenskonto, die gemeinsam abstimmen. `welt.py`: die Aufgaben. `messen.py`, `auswerten.py`.
- Starten: `git clone https://github.com/codezakh/crafter_oo` (Commit 9bb7e12), `pip install loguru ruamel.yaml opensimplex pillow imageio pydantic "jax[cpu]" optax`, dann `PYTHONPATH=<crafter_oo> python messen.py ...`.

## Aus den Arbeiten übernommen
- OneLife (arXiv 2510.12088): Jede Regel sagt nur dort etwas, wo sie gilt; gewichtet abstimmen; gelernt wird nur an Fällen, in denen sie galt.
- PoE-World (arXiv 2505.10819): viele kleine Regeln statt einer großen, Unnützes fällt über das Gewicht heraus.
- Nicht übernommen: Dort schreibt ein Sprachmodell die Regeln. Hier findet er sie selbst.

## Grenzen
- 2D-Welt, Zug um Zug, kein fallender Sand, kein fließendes Wasser. Über Blockphysik sagt das nichts.
- Bei Wesen spielt viel Zufall mit. Wie gut man höchstens sein kann, ist nicht berechnet.
- Eine einfache, feste Art zu leben, nicht Kortex' Neugier. Jedes zweite Leben beginnt mit vollem Beutel.

## Zum Mitschreiben im Körper (PR 6), bevor es auf den Server geht
Nur gelesen, nicht ausprobiert:
1. **Fließstufen fehlen:** `aenderung` übergeht Änderungen, bei denen der Name gleich bleibt. Bei Wasser und Lava steckt die Stufe aber in den Eigenschaften. Vorschlag: bei diesen beiden den Stand mitschreiben, etwa `water:3`.
2. **„Meistens geschieht nichts“ geht verloren:** Es gibt nur so viele ruhige Zellen wie geänderte, ohne Änderung gar keine. Damit lernt er, dass sich die Hälfte aller Zellen ändert. Vorschlag: je Handlung mindestens 8 ruhige Zellen und dazu, aus wie vielen sichtbaren sie gezogen sind.
3. **Ruhige Zellen kommen aus kleinerem Umkreis (4) als Änderungen (8)** und zeigen die Umgebung am Ende statt zu Beginn der Handlung. Beides kann ein falsches Zeichen für „ruhig“ werden. Vorschlag: gleicher Umkreis, Auswahl und Umgebung zu Beginn festhalten.
4. **Zeitpunkt:** Bei jeder Änderung den Spieltick mitschreiben, sonst lässt sich Verzögertes nicht lernen.

## Nächster Schritt
Sobald ein Server-Lauf mit `MITSCHREIBEN=ja` da ist: dieselben Verfahren an echten Daten, Hürde vorher. Dann erst über den Kern reden.

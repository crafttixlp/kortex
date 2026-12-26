# Kortex: erster Versuch

Eine kleine 3D-Blockwelt (`blockwelt.py`) und ein kleines Weltmodell (`versuch.py`), das vorhersagt, welche Bloecke sich als Naechstes aendern.

Starten: `pip install "jax[cpu]" optax numpy`, dann `python versuch.py 0,1,2,3,4 8000`. Schnelltest: `python versuch.py 0 1500`.
Ergebnis: `ergebnis.json`.

- `ein_schritt`: `f1` zaehlt nur echte und vorhergesagte Aenderungen (1 = perfekt), `alle` ist die truegerische Trefferquote ueber alle Zellen.
- `vorstellung`: Fehler nach 1, 5, 10, 20 Schritten nur im Kopf, geteilt durch die Zahl der wirklich veraenderten Zellen. Erste Zahl Modell, zweite Tabelle; "nichts aendert sich" waere immer 1.
- `vergessen_[A,B]`: Koennen (f1) in Welt A (Sand, Wasser) und Welt B (Lava, Holz) nach den einzelnen Lernphasen.
- `uneinigkeit`: Wie uneinig sind mehrere Modelle, die nur Welt A kennen? Zeigt, ob das Gehirn merkt, dass etwas neu ist.

Grenzen: Die Welt ist klein, ohne Zufall, voll sichtbar und hat nur Regeln mit den direkten Nachbarn. Minecraft hat das alles nicht.

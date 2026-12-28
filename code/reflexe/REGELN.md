# Nachgerechnete Regeln (Java 1.21.1)

| Regel | Wert | Quelle |
|---|---|---|
| Fall | je Tick erst bewegen, dann v = (v - 0,08) x 0,98 | prismarine-physics 1.11.1 |
| Fallschaden | Fallstrecke - 3 | minecraft.wiki/w/Damage. Das Wiki rundet ab; hier wird aufgerundet (vorsichtiger, höchstens 1 Punkt Unterschied) |
| Wasser | jede Tiefe setzt die Fallstrecke zurück, wenn man es vor dem Boden berührt | minecraft.wiki/w/Damage |
| Einsteigen | setzt die Fallstrecke zurück | minecraft.wiki/w/Damage |
| Reichweite | Blöcke 4,5, Wesen 3 | minecraft.wiki/w/Attribute |
| Füllbare Blöcke | Wasser geht in den Block; Laub ist füllbar, er landet darüber | minecraft.wiki/w/Water_Bucket, /Waterlogging |
| Nether | Wasser verdampft | minecraft.wiki/w/Water_Bucket |
| Wasserfluss | 1 Block je 5 Ticks | minecraft.wiki/w/Fluid |
| Boot | 1,375 breit, 0,5625 hoch | minecraft.wiki/w/Boat |
| Reihenfolge | physicsTick kommt vor dem Positionspaket: Der Server kennt beim Klick die Position davor | mineflayer 4.39.1, physics.js |

Angenommen, nicht belegt: Auf dem Dach eines Bootes gelandet = Schaden wie am Boden. Der Server antwortet frühestens im nächsten Tick. Aufgerundeter Schaden. Jede zehnte Handbewegung einen Tick zu spät (eigene Festlegung, damit er Spielraum lernt).
Nicht nachgebildet: seitliches Abtreiben, Wände, Wesen im Weg, Paper-Bewegungsprüfung.

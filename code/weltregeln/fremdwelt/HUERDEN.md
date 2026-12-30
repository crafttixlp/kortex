# Weltregeln in einer fremden Welt: Hürden (festgelegt am 30.12.2026, vor der Messung)

Warum: In `../` bestand die Testwelt selbst aus kurzen Regeln, das half dem Regelfinder. Crafter-OO hat jemand anderes gebaut (für die Arbeit „One Life to Learn“).
Neu ist `abstimmung.py`: Regeln müssen sich an Fällen nach ihrer Vermutung bewähren (Vertrauenskonto, Vorschlag aus dem Thread „Inneres 3D-Weltmodell“) und stimmen gemeinsam ab.

Aufgaben: `griffe` (was bewirkt meine Handlung) und `wesen` (nächster Schritt von Kuh, Zombie, Skelett, Pfeil). Alle bekommen dieselben Fälle aus denselben Leben, geprüft wird an 10.000 Fällen aus neuen Leben.
Hauptmaß: Überraschung in Bits (wie viel Aussicht gab er dem, was wirklich geschah; kleiner ist besser). Sie zählt mehr als Treffer, weil er mit Gefahren rechnen soll, auch mit unwahrscheinlichen.
Eingestellt an den Saaten 1000 bis 1002, bei Abstimmung (Konto, Zügel, einfache Vermutungen) und Netz (Gewichtsabbau; wie lange es lernt, wählt es selbst). Den Quelltext der Welt habe ich vorher gelesen, die Merkmale aber allgemein gehalten.
Gemessen einmal mit 241000 bis 241007, gepaart je Saat, 95-%-Bootstrapspanne.

1. `griffe`, 1000 Fälle: Abstimmung belegt besser als das Netz.
2. 3000 Fälle, beide Aufgaben: Abstimmung belegt besser als der bisherige Regelfinder (`liste`).
3. Ab 300 Fällen in keiner Aufgabe im Mittel mehr als 0,05 Bits schlechter als das Netz.
4. Ab 1000 Fällen ehrlich: Gesagte und wirkliche Sicherheit liegen im Mittel höchstens 0,05 auseinander.
5. Ab 1000 Fällen in beiden Aufgaben belegt besser als die einfache Tabelle.

Folgen: Halten 2 und 4, ersetzt die Abstimmung den bisherigen Regelfinder. Hält auch 3, braucht es für Wesen kein Netz mehr. Sonst bleibt es dort beim Netz.

## Ergebnis (30.12.2026, `ergebnisse/2026-12-30-fremdwelt.*`, 8 Saaten, einmal gemessen, 241000 bis 241007 verbraucht)
1. Gehalten: `griffe` 1000: 0,60 statt 0,74 Bits, -0,142 [-0,246, -0,031].
2. Gehalten: 3000 Fälle gegen den bisherigen Regelfinder: Griffe -0,168 [-0,234, -0,104], Wesen -0,053 [-0,094, -0,011].
3. **Verfehlt:** `wesen` 1000: 0,067 Bits schlechter als das Netz (erlaubt 0,05). Auch bei 3000 und 10.000 liegt das Netz dort vorn (+0,034, +0,029).
4. **Verfehlt:** `wesen` 1000: Sicherheit 0,065 daneben (erlaubt 0,05). In den übrigen fünf Fällen 0,020 bis 0,041.
5. **Verfehlt:** `griffe` 1000: gegen die Tabelle -0,035 [-0,086, +0,028], nicht belegt. In den übrigen fünf Fällen belegt besser.

**Folge, wie vorher festgelegt:** Der bisherige Regelfinder wird nicht einfach ersetzt (4 verfehlt), und für Wesen bleibt es beim Netz (3 verfehlt).
**Das Vertrauenskonto brachte hier nichts Verlässliches:** Mit wenig Erfahrung bei Wesen half es (100 Fälle: -0,105 [-0,176, -0,040]), ab 1000 schadete es dort leicht (+0,035 [+0,013, +0,058]), bei Griffen kaum ein Unterschied. Den Fortschritt bringt die Abstimmung, nicht das Konto. Falsche Regeln bekommen dort schon ein kleines Gewicht.
**Schwäche:** Wo wirklich etwas geschieht (nicht "nichts", nicht "bewegt"), trifft der bisherige Regelfinder mit 1000 Fällen öfter (44 statt 31 %), mit 10.000 die Abstimmung (67 statt 60 %).

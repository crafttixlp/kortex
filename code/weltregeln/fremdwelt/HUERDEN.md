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

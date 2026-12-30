# Hürde: Was bewirkt ein Ding in der Hand? (festgelegt am 28.12.2026 vor der Messung)

Schalter `hand`, Standard aus. Welt: `pruefen/handwelt.py`. Je Saat ist ausgelost, welches Ding an welchem Ziel wirkt, der Kern erfährt es nicht.
Verglichen mit demselben Kern ohne Schalter, der dieselben Griffe hat. Saaten 136000 bis 136039, je Fassung dieselben.
Eingestellt mit 1000 bis 1015. Spannen: gepaarte 95-%-Bootstrapspanne.

1. **Finden** (`an` gegen `aus`, 5 Spieltage): mindestens 1,0 Wirkungen von 5 mehr, Spanne über 0.
2. **Planen** (`an+ziel` gegen `aus+ziel`, 4 Spieltage; beide erleben vorher dieselben zwei Wirkungen): Mindestens die Hälfte der Leben schafft beide Schritte nacheinander, Spanne des Unterschieds über 0.
3. **Kein Schaden, wo Griffe nichts bewirken** (`an+leer` gegen `aus+leer`, 5 Spieltage): Stufen im Mittel höchstens 0,3 weniger, untere Grenze über -1,0. Tode je Tag im Mittel höchstens 0,15 mehr und Spanne nicht ganz über 0.

Alle drei müssen halten. Ohne Hürde, aber zu berichten: Stufen und Eisen in `an` gegen `aus`. Im Probelauf kam er dort weniger weit (Stufen -1,19 [-1,69, -0,69]), weil die Funde in dieser Welt zu nichts nütze sind und ihn ablenken.
Schalter dabei wie in `werk_messen.py`; werkzeug, uebertragen und regeln sind aus.

## Nachtrag, 28.12.2026, nach der ersten Messung von Punkt 2
Punkt 2 im ersten Lauf (136000 bis 136039): 47,5 % der Leben, ohne Schalter 0 %, Unterschied +0,47 [+0,33, +0,62]. **Hürde (50 %) verfehlt.**
Danach an den Einstellsaaten gesucht: `vormachen` zeigte ihm das Tier nicht, an dem der Griff wirkte (Gruppen am Ort waren zwischengespeichert). Er lernte deshalb falsche Bedingungen. Das ist ein Fehler der Prüfung, im echten Spiel sieht er das Ziel immer.
Behoben, der Kern blieb unverändert. Wiederholung mit frischen Saaten 137000 bis 137039 und derselben Hürde. Beide Ergebnisse werden berichtet.

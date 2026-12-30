Schreibe deutsche Sätze, mit denen Eltern ein Kleinkind um etwas bitten. Natürlich, gesprochen, abwechslungsreich: Satzbau, Verben, Füllwörter, Höflichkeit, Ellipsen, Umstellungen. Keine zwei gleichen Muster.
Format: eine JSON-Datei {"fähigkeit": ["satz", ...]}. Nur Kleinbuchstaben, keine Satzzeichen, höchstens 12 Wörter.
Platzhalter samt Artikel (nie selbst einen Artikel davor schreiben): {x_nom} {x_akk} {x_dat} für das Ding, {y_nom} {y_akk} {y_dat} für das Ziel. Beispiel: "leg {x_akk} in {y_akk}" wird zu "leg den roten ball in die kiste". Schreibe "zu {y_dat}" und "in {y_akk}", nie "zum" oder "ins". Nie {x_...} oder {y_...} durch ein Fürwort ersetzen oder doppelt nennen, jeder Platzhalter genau einmal.
Fähigkeiten und Bedeutung (x und y sind immer etwas anderes):
- nimm: x in die Hand nehmen. x ist Spielzeug oder Essen.
- iss: x essen
- öffne: x aufmachen (Kiste, Schrank, Buch)
- streichle: x streicheln (Tier oder Person)
- geh_hin: zu x hingehen
- schüttle: x schütteln
- lege_in: x in y hineinlegen (nur Bewegung hinein, y meist Möbel)
- lege_auf: x auf y legen
- lege_neben: x neben y legen
- reiche: x der Person oder dem Tier y geben. y kann die sprechende Person selbst sein, dann wird {y_dat} zu "mir", {y_akk} zu "mich", {y_nom} zu "ich"; der Satz muss mit "mir" ebenso stimmen wie mit "dem hund". Verwende dort nur {y_dat}.
Der Satz muss für jedes passende Ding grammatisch und eindeutig sein. Prüfe am Ende mit Python: Format, Platzhalter genau einmal (x überall; y nur bei lege_in, lege_auf, lege_neben, reiche), keine Doppelten.

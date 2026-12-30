# Auftrag: deutsche Bitten, wie Menschen sie wirklich sagen
Ein kleiner lernender Roboter (Kortex) soll gesprochene Bitten verstehen, auch in ungewohnter Form. Schreibe Satzmuster als JSON: {"fähigkeit": ["muster", ...]}.

Regeln: nur Kleinbuchstaben, keine Satzzeichen, 2 bis 14 Wörter, natürliches gesprochenes Deutsch (Eltern, Geschwister, Freunde; auch knapp, umständlich, mit Füllwörtern). Jedes Muster passt für JEDES Ding der Fähigkeit grammatisch und ist eindeutig: Man muss allein aus dem Satz wissen, was zu tun ist. Keine zwei gleichen Baupläne.

Platzhalter (Artikel steckt schon drin, nie selbst einen davor schreiben):
- {x_nom} {x_akk} {x_dat}: "der kleine rote ball" / "den kleinen roten ball" / "dem kleinen roten ball" (manchmal nur mit Farbe, nur mit Größe oder ganz ohne)
- {x_kurz_nom} {x_kurz_akk} {x_kurz_dat}: ohne Eigenschaften, "der ball" / "den ball" / "dem ball"
- {x_art_nom} {x_art_akk}: nur die Eigenschaft, "der kleine" / "den kleinen" oder "den roten"
- {x_mehr_dat}: Mehrzahl, "bällen" (z. B. "von den {x_mehr_dat} {x_art_akk} ...")
- {x_er} {x_ihn} {x_ihm}: Fürwort für x, richtig nach Geschlecht: er/sie/es, ihn/sie/es, ihm/ihr/ihm
- nur bei lege_in, lege_auf, lege_neben, reiche dasselbe für y: {y_nom} {y_akk} {y_dat} {y_er} {y_ihm}
Jedes Muster nennt x wenigstens einmal mit Namen ({x_nom/akk/dat} oder {x_kurz_...} oder {x_mehr_dat} mit {x_art_...}); y ebenso, wo es eins gibt. Schreibe "zu {y_dat}", "in {y_akk}", nie "zum" oder "ins".

Fähigkeiten: nimm (x in die Hand nehmen, auch: aufheben, holen, greifen), iss (essen), öffne (aufmachen), streichle (Tier oder Person), geh_hin (zu x gehen), schüttle, wirf (werfen), lege_in (x in y hinein), lege_auf (x auf y), lege_neben (x neben y), reiche (x der Person oder dem Tier y geben; y ist nie der Sprecher).

Mische je Fähigkeit diese Baupläne:
1. Tätigkeitswort weit weg vom Ding ("{x_akk} da hinten den kannst du jetzt mal nehmen")
2. erst das Ding nennen, dann nur ein Fürwort beim Tätigkeitswort ("siehst du {x_akk} nimm {x_ihn} doch mal")
3. Eigenschaft nachgestellt oder allein ("von den {x_mehr_dat} nimm {x_art_akk}", "nimm {x_kurz_akk} ja {x_art_akk}")
4. Wunsch oder Auskunft statt Befehl ("ich will dass du {x_akk} nimmst", "{x_nom} muss auf {y_akk}")
5. bei reiche: die Person zuerst, dann Fürwörter ("{y_nom} hätte gern {x_akk} gib {x_ihn} {y_ihm}")
6. nur bei nimm: das Tätigkeitswort fehlt ganz, nur das Ding wird verlangt ("{x_akk} bitte", "jetzt {x_akk}")
7. gewöhnliche, aber andere Tätigkeitswörter und Wendungen

Prüfe die Datei am Ende einmal mit Python: gültiges JSON, erlaubte Platzhalter, keine Doppelten, nur a-zäöüß, Leerzeichen und Platzhalter. Lies sonst nichts im Dateisystem.

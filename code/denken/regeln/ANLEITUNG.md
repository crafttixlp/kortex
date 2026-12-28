# Satzpaare für "Kortex"
Kortex ist ein kleines Programm ohne Sprachmodell. Es soll deutsche Satzregeln selbst aus Beispielpaaren finden. Du schreibst solche Paare, keine Regeln.
Eine JSON-Zeile je Paar: {"art": "du", "von": "ich gehe gern ins kino", "zu": "du gehst gern ins kino"}
Alles klein geschrieben, ohne Satzzeichen (nur Fragen enden mit "?"), richtiges Hochdeutsch, einfache Alltagssätze mit 2 bis 9 Wörtern.

- art "du": ich-Satz wird du-Satz. Alles, was sich ändert, ändern (ich/du, mein/dein, mich/dich, mir/dir, Verb). Viele verschiedene Verben, auch unregelmäßige (schlafen, lesen, fahren, haben, sein, müssen) und solche auf -ten, -den, -sen, -zen, -eln, -ern; auch trennbare (ich stehe früh auf), auch mit mein/mich/mir, auch mit zweitem Verb am Ende (ich möchte klavier lernen, ich habe pizza gegessen).
- art "frage": du-Satz wird Ja/Nein-Frage: "du gehst gern ins kino" -> "gehst du gern ins kino?"
- art "weil": Satz wird Nebensatz mit weil: "ich bin heute müde" -> "weil ich heute müde bin"; auch trennbare Verben ("weil ich früh aufstehe"), zwei Verben ("weil ich klavier lernen möchte") und andere Anfänge als ich (der hund, wir, meine schwester).
- art "wen": "das ist X" wird "ich sehe X" mit richtigem Fall: "das ist der hund" -> "ich sehe den hund", "das ist eine alte lampe" -> "ich sehe eine alte lampe", "das ist mein bruder" -> "ich sehe meinen bruder". Mit der, die, das, ein, eine, mein, dein, kein, teils mit Eigenschaftswort.
- art "viele": Einzahl wird Mehrzahl: "ein hund" -> "zwei hunde", "eine katze" -> "zwei katzen". Alltagswörter, alle Mehrzahlarten.

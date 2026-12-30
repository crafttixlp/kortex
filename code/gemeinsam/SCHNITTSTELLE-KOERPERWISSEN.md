# Schnittstelle: Körperwissen (Ergänzung zu ../SCHNITTSTELLE.md v0.2)

Alles freiwillig. Fehlt ein Feld, entscheidet der Kern wie ohne. Der Körper meldet nur, was er sicher weiß.

- **`hallo.faehigkeiten[].hilft`**: Liste von Bedürfnissen, gegen die diese Fähigkeit da ist, z. B. `essen`: `["hunger"]`.
  `["bedrohung"]` bei Fähigkeiten, mit denen er auf einen Angreifer reagieren kann (`fliehen`, `angreifen`). Mit Argument bekommt sie die Art des Angreifers.
- **`wahrnehmung.ich.bewaffnet`** (wahr/falsch): hat er eine Waffe? Fehlt es, gilt er als unbewaffnet.
- **`hilft: ["platz"]`** bei einer Fähigkeit mit Gegenstand, die etwas hergibt (`wegwerfen`): `geht.wegwerfen` nennt, was dafür in Frage kommt, und ist leer, solange mehr als zwei Plätze frei sind. Bestes Werkzeug je Art und Waffen bietet der Körper nicht an. Der Kern wählt daraus das Unnützeste.
- **`wahrnehmung.ich.wach`** (0 bis 1, nur für den Schalter `muede`, der aus ist): fällt in anderthalb Spieltagen ohne Schlaf von 1 auf 0, nach dem Schlafen und nach einem Tod wieder 1. Heute meldet es kein Körper.
- **`wahrnehmung.geht`**: `{fähigkeit: [argumente]}`, was gerade möglich ist. Leere Liste = gerade gar nicht. Bei Fähigkeiten ohne Argument heißt ein Eintrag `null`: möglich. Fehlt eine Fähigkeit, weiß es der Körper nicht. Darf Namen nennen, die nicht in `werte` stehen.
- **`wahrnehmung.wesen[].feind`**: `true` bei Wesen, die von sich aus angreifen, ohne Spieler.
- **`wahrnehmung.braucht`**: `{"herstellen": {name: {"hat": {zutat: volle Menge}, "nahe": [block]}}}`, was ein Rezept braucht. Nur Rezepte, von denen er schon eine Zutat hatte. Kommt nach `hallo` und nach jedem Ergebnis. Erlaubt ist auch `"abbauen"` im selben Format, für sichtbare Blöcke: das nötige Werkzeug, z. B. `{"stone": {"hat": {"wooden_pickaxe": 1}, "nahe": []}}`. Das kommt nur mit dem Schalter WERKZEUG=Nummern (ohne Angabe aus) und nie bei Kortexen mit UEBERTRAGEN: Die sollen das nötige Werkzeug selbst lernen (SCHNITTSTELLE-EIGENSCHAFTEN.md).

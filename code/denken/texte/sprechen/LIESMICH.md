# Sprechen ohne Sprachmodell
`verstehen.py` Sätze zu Fakten (Regeln, `netz.json` für Art und Thema, `finder.json` findet Fakten in freien Sätzen) · `fragen.py` was will jemand wissen (17 Absichten) · `selbst.py` Antworten aus dem eigenen Leben (liest Gehirn und Tagebuch nur) · `plaudern.py` Gespräch · `antworten.py` Satzmuster · `formen.py` lernt neue Satzformen im Gespräch

Satzformen: Versteht er einen Satz nicht, erklärt man ihn ("ich meine, ich mag kaffee"); klingt er komisch, sagt man "sag lieber: du spielst gitarre"; "nein, das stimmt nicht" schwächt eine Form, bis er sie vergisst. Aus mit `Plauderer(..., formen=False)`. Messen: `pruefen/formen_messen.py`, `formen_kontrolle.py`.

    p = Plauderer(Umgang(stile.hallo(), tagebuch="chat.db"), gehirn=g)   # g = laufendes Gehirn, weglassen für reinen Chat
    antwort = p.nachricht("Le", "was hast du dabei?")

Wörter fürs Spiel: `../../uebersetzer` und `woerter_spiel.json`. Üben: `python -m sprechen.ueben netz|finder|fragen <ziel> <saetze...>` (numpy).
Messen: `pruefen/verstehen_messen.py`, `pruefen/fragen_messen.py`. Übungssätze und Hürden: `code/denken/sprache2/`. Ergebnisse: `HUERDEN.md`.

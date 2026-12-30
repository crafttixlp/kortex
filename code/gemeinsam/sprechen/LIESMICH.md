# Sprechen ohne Sprachmodell
`verstehen.py` Sätze zu Fakten (Regeln, `netz.json` für Art und Thema, `finder.json` findet Fakten in freien Sätzen) · `fragen.py` was will jemand wissen (17 Absichten) · `selbst.py` Antworten aus dem eigenen Leben (liest Gehirn und Tagebuch nur) · `plaudern.py` Gespräch · `antworten.py` Satzmuster · `lesen.py` Wörter und Artikel aus Texten · `formen.py` lernt neue Satzformen im Gespräch

Satzformen: Versteht er einen Satz nicht, erklärt man ihn ("ich meine, ich mag kaffee"); klingt er komisch, sagt man "sag lieber: du spielst gitarre"; "nein, das stimmt nicht" schwächt eine Form, bis er sie vergisst. Aus mit `Plauderer(..., formen=False)`. Messen: `pruefen/formen_messen.py`, `formen_kontrolle.py`.

    p = Plauderer(Umgang(stile.hallo(), tagebuch="chat.db"), gehirn=g)   # g = laufendes Gehirn, weglassen für reinen Chat
    antwort = p.nachricht("Le", "was hast du dabei?")

Wörter fürs Spiel: `../../uebersetzer` und `woerter_spiel.json`. Üben: `python -m sprechen.ueben netz|finder|fragen <ziel> <saetze...>` (numpy).
Messen: `pruefen/verstehen_messen.py`, `pruefen/fragen_messen.py`. Übungssätze und Hürden: `code/denken/sprache2/`. Ergebnisse: `HUERDEN.md`.

Satzregeln: `regelfinder.py` findet aus Paaren (vorher, nachher) selbst, was sich wann ändert; es kennt nur Listen von Zeichenketten, keine Grammatik, und taugt auch für anderes als Sprache. `regeln.py` nutzt es für "ich gehe" zu "du gehst", Fragen, Sätze mit weil/dass, wen/wer und lernt Großschreibung (`gross.txt`). Beispiele: `fibel.jsonl`, geübt: `regeln.json` (`python -m sprechen.regeln du=0.5 frage=0.5 weil=0.5 wen=0.75`, ohne numpy). Eigene Beispiele im Gespräch: "ich koche, du kochst" oder "sag lieber: ...". Aus mit `Plauderer(..., regeln=False)`. Messen: `pruefen/regeln_messen.py`, Hürden und Ergebnisse: `code/denken/regeln/HUERDEN-REGELN.md`.

Ansagen: `ansage.py` versteht "das ist meine truhe", "wem gehört ...?" und "geh weg von ..." (nur Satzbau, keine Bedeutung). Standard aus, an mit `Plauderer(..., ansagen=True)`. Messen: `pruefen/ansage_messen.py`, Zahlen: `ANSAGE-HUERDEN.md`.

Zurufe: `zuruf.py` erkennt "und du?", Bemerkungen ("das ist interessant") und Aufforderungen ("bau dich nach oben"), führt aber nichts aus. Standard aus, an mit `Plauderer(..., zurufe=True)`. Schreibt er von sich aus, `plauderer.sagte[wer] = satz` setzen, dann erkennt er Bemerkungen dazu. Messen: `pruefen/zuruf_messen.py`, Zahlen: `ZURUF-HUERDEN.md`.

Hilfe: `Plauderer(..., hilfe=True)` beantwortet "brauchst du hilfe?" mit Ja oder Nein aus Leben und Hunger und bezieht "ja oder nein?" auf die vorige Frage. Standard aus, Zahlen in `ZURUF-HUERDEN.md`, Messen: `pruefen/hilfe_messen.py`.

Rat: `Plauderer(..., rat=funktion)` macht aus "du brauchst aber eine" oder "dein neues ziel ist gold" eine Vermutung für `kortex/tipps.py` (`rat.py`, Netz `rat.json`). Standard aus, im Spielchat RAT=ja, wirkt nur mit TIPPS=ja. Zahlen in `RAT-HUERDEN.md`, Messen: `pruefen/rat_messen.py`.

# Texte für das größere Sprachnetz (Stand 30.12.2026)
Alle Texte werden klein geschrieben und ohne Satzzeichen in Wörter zerlegt, so wie Kortex spricht. Kein Text von Kortex' Prüfsätzen ist dabei.

| Quelle | Inhalt | Lizenz | Herkunft |
|---|---|---|---|
| Tatoeba, deutsche Sätze | ~790 000 kurze Alltagssätze | CC BY 2.0 FR, Sätze von Tatoeba (tatoeba.org), Lizenztext: https://creativecommons.org/licenses/by/2.0/fr/ | https://downloads.tatoeba.org/exports/per_language/deu/deu_sentences.tsv.bz2 |
| Mozilla Common Voice, Satzsammlung Deutsch | ~2,1 Mio. Sätze (Wikipedia-Sätze, Europarl, gesammelte Sätze) | CC0 | https://github.com/common-voice/common-voice (server/data/de) |
| Klexikon (Kinderlexikon), über den Datensatz dennlinger/klexikon | ~2 900 Artikel für Kinder | CC BY-SA 4.0 (Texte von Klexikon und Wikipedia) | https://huggingface.co/datasets/dennlinger/klexikon |

Nicht genommen: CHILDES (echte Eltern-Kind-Gespräche). Lizenz CC BY-NC-SA 3.0, und die TalkBank-Regeln verbieten, die Daten auf Web-Systeme hochzuladen, die sie behalten könnten (https://talkbank.org/share/rules.html). Auf Les eigenem PC wäre es für dieses private Projekt erlaubt, auf einer gemieteten GPU nicht sicher. Nur nach Rückfrage.
Die Netzgewichte enthalten Wissen aus CC-BY-SA-Texten. Wer sie weitergibt, nennt diese Quellen und gibt sie unter CC BY-SA weiter.

**Nachtrag 30.12.2026 05:00:** Le erlaubt CHILDES (deutsche Korpora Leo, Szagun, Rigol, Wagner, Miller), nur auf Les PC und nicht kommerziell. Quelle: MacWhinney, B. (2000). The CHILDES Project. TalkBank, https://childes.talkbank.org, CC BY-NC-SA 3.0, zitiert nach den Angaben jedes Korpus. Daten und damit trainierte Netze verlassen den PC nicht (kein GitHub, kein Projektordner, keine Miet-GPU). Der Download braucht ein TalkBank-Konto: Le lädt die ZIPs nach ~/Downloads.
- 30.12. 05:10: Leo kam über den Projekt-Chat (Les Upload), liegt jetzt in roh/childes/Leo (501 Gespräche, 313 928 Sätze). Netz mit CHILDES: netz.npz; ohne: netz-ohne-childes.npz + worte-ohne-childes.json.
- 30.12. 05:15: Weitere CHILDES-Korpora über Les Upload: Szagun, Weissenborn, Wagner, Miller, Manuela, Koch, Caroline, Rigol (alle deutsch, typisch entwickelte Kinder). Weggelassen: zweisprachige Gespräche (Koch deu/tur, Szagun deu/eng) und die Sätze der Kinder mit Hörimplantat (Szagun CI, die Erwachsenen bleiben). Zusammen mit Leo 960 936 Sätze.

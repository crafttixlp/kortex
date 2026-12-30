# Regeln selbst finden (Versuch vom 27.12.2026)

Kopie des Kerns aus `../gemeinsam` mit `kortex/regeln.py` und kleinen Anschlüssen in `kortex/gehirn.py`. Der gemeinsame Kern ist unverändert.
Schalter `regeln="an"`, wirkt nur zusammen mit `uebertragen="an"` und wenn der Körper `eigenschaften` meldet. Vergleiche: "leichtgläubig", "ohne reiz".

Er vermutet kurze Erklärungen (eine oder zwei Bedingungen), prüft sie an Dingen, aus denen sie nicht entstanden sind, benutzt sie erst danach und verwirft sie nach wenigen Fehlern. Vorgegeben ist nur, wie man vergleichen kann (Zahl gegen Zahl, gleich oder ungleich, dabei oder nicht), nicht welche Eigenschaften zählen. `g.uebertragen.erzaehle()` sagt die geprüften Regeln in Worten.

- Hürden und Ergebnis: `HUERDEN.md`, Rohdaten: `ergebnisse/`
- Prüfen: `python pruefen/test_regeln.py`
- Messen: `pruefen/regeln_vorhersage.py`, `regeln_minecraft.py`, `regelland_messen.py`; Welten: `gesetze.py`, `regelland.py`
- `pruefen/gewichte.py`: Vergleichsfassung mit dem Waehler aus `../gemeinsam/sprechen/regelfinder.py` (Kopie liegt dabei). Nach der Hauptmessung in die beiden Messprogramme aufgenommen.

Für Minecraft fehlte noch: Der Körper meldet Eigenschaften nur für Blöcke und Wesen, nicht für Werkzeuge. Ohne sie kann er Werkzeug und Ding nicht vergleichen.
Rechenzeit in Regelland mit "geht": rund 3,4 statt 2,0 s je Leben (550 Handlungen).
Saaten verbraucht: 160000-160099, 160200-160259, 160300-160399, 161000-161399, 162000-162219, 163000-163039. Eingestellt mit 1000-1039.

## Zweite Fassung
`kortex/bewaehrt.py`, Schalter `regeln="bewährt"` (braucht numpy, sonst nur Regeln): dazu viele kleine Gewichte, die erst nach bestandenen Vorhersagen mitreden. Alle Hürden bestanden, siehe `HUERDEN.md`. Prüfen: `python pruefen/test_bewaehrt.py`.
Rechenzeit in Regelland mit "geht": rund 4,1 statt 2,0 s je Leben. Weitere Saaten verbraucht: 164000-164199, 165000-165099, 165200-165299, 166000-166059.

**Seit 29.12.2026 liegt der Code gepackt in `kortex/archiv/versuche-code.tar.xz`** (Anleitung: `kortex/archiv/LIESMICH.md`). Hier stehen nur noch Texte und Ergebnisse.

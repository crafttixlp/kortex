# Kortex

Ein dauerhaft lernendes künstliches Gehirn nach dem Vorbild des Menschen. Stand: Planung, Etappe 0.

**So startest du:** Repo klonen, darin Claude Code öffnen und schreiben: „Lies Gehirn-Startprompt.md und fang mit Etappe 0 an.“

| Datei oder Ordner | Inhalt |
|---|---|
| `Gehirn-Startprompt.md` | der Auftrag für das neue Projekt |
| `Bericht.pdf` | der Forschungsbericht zum Lesen, mit Schaubild |
| `Bericht.md` | derselbe Text für die KI |
| `kortex-versuch/` | kleine Blockwelt und erstes Weltmodell, mit eigener Anleitung |
| `anschluss/` | Protokoll und Platzhalter-Server für die Mistress-App |
| `forschungsnotizen/` | Rohnotizen mit allen Quellen, teils auf Englisch |
| `vorhandene-projekte/` | freeTheNpcs und Stammtisch 1.10 (Quellcode) zum Nachschlagen |

**Die zwei Formeln aus dem Bericht** (im PDF schwer lesbar):

- Bedürfnisse: D = (Σ |Sollwert − Istwert|^n)^(1/m), Belohnung r = D vorher − D nachher
- Stimmung: δ = r − v, dann m ← m + η'·(δ − m) und v ← v + η·(δ + f·m)

**Nicht im Repo:** die Schlüsseldatei `stammtisch.jks` und die APK. Baue Stammtisch-Updates nur mit deiner alten Schlüsseldatei. `build.sh` erzeugt sonst eine neue, und das Update lässt sich nicht über die alte App installieren.

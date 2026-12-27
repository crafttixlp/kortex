# Kortex anschließen (Protokoll v1)
Alles JSON, optional mit `Authorization: Bearer KENNWORT`. Zeiten in Millisekunden seit 1970.

| Aufruf | Wann | Antwort |
|---|---|---|
| `GET /v1/status` | beim Testen in der App | `{"name", "version"}` |
| `POST /v1/reiz` | der Nutzer schreibt, erledigt oder lehnt etwas ab | beliebiges JSON-Objekt, die App wartet nicht darauf |
| `POST /v1/antwort` | vor jeder Nachricht einer Figur, höchstens 45 s | `{"innen": [], "nachrichten": [], "melden_in": 0}` |

- `reiz`: `person`, `chat`, `art` (`nachricht`, `aufgabe_erledigt`, `aufgabe_abgelehnt`, `strafe_erledigt`, `strafe_abgelehnt`, `strafe_freigekauft`), `von`, `text`, `zeit`
- `antwort`: `person`, `chat`, `anlass`, `hinweis`, `verlauf`, `zustand` (Taler, Regeln, Offenes), `prompt` und `auftrag` (die fertigen Vorgaben inklusive Grenzen)

**Zwei Ausbaustufen**
1. Kortex liefert nur `innen`: Es fühlt und will, das Sprachmodell der App formuliert.
2. Kortex liefert `nachrichten`: Es schreibt selbst. Die Befehle wie `[[task:…]]` gehen auch hier. Gib deinem Sprachmodell `prompt` und `auftrag` mit, sonst kennt es deine Grenzen nicht.

Bei gestoppter Szene fragt die App Kortex nicht. Fällt Kortex aus, übernimmt das eingebaute Gehirn und die App versucht es nach 2 Minuten wieder.

Zum Ausprobieren: `kortex_anschluss.py` starten. Kortex kommt dort in `fuehlen` und `denken`. Nur im eigenen WLAN nutzen, die Verbindung ist unverschlüsselt.

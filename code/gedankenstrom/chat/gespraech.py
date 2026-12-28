"""Gespräch: macht aus Chat-Nachrichten Anlässe und Rückmeldungen für Kortex und aus dessen Antwort eine Anweisung ans Sprachmodell."""
import time

from . import deuten, stile

VERLAUF = 12


class Gespraech:
    def __init__(self, kortex, schreibe, figur="Du bist eine freundliche Chat-Figur.", raum="privat", uhr=time.time, name="Kortex"):
        """kortex: Umgang, schreibe(system, verlauf) -> text"""
        self.name = name
        self.k, self.schreibe, self.figur, self.raum, self.uhr = kortex, schreibe, figur, raum, uhr
        self.verlauf, self.offen, self.n, self.letzte = [], None, 0, None

    def nachricht(self, wer, text, kreis=()):
        """Jemand schreibt -> Antworttext, oder None: In einer Gruppe darf Kortex auch still bleiben."""
        jetzt = self.uhr()
        gemeint = deuten.gemeint(text, self.name, [k for k in kreis if k != wer])
        if self.offen and self.offen["a"]["wahl"] is None:      # war still: Wird es danach direkt gefragt, hätte es reden sollen
            if gemeint == "ich":
                self.k.empfange({"typ": "rueckmeldung", "id": self.offen["id"], "wer": self.offen["wer"], "wert": -0.5, "sicher": 0.7})
            self.offen = None
        elif self.offen and (self.offen["wer"] == wer or gemeint == "ich"):
            self._reaktion(text, (jetzt - self.offen["t"]) / 60)
        elif self.offen and kreis:                              # die anderen reden weiter, als wäre nichts gewesen
            self.k.empfange({"typ": "rueckmeldung", "id": self.offen["id"], "wer": self.offen["wer"], "wert": -0.1, "sicher": 0.5})
            self.offen = None
        lage = deuten.lage(text)
        self.n += 1
        nr = f"{self.raum}-{jetzt:.3f}-{self.n}"
        a = self.k.empfange({"typ": "anlass", "id": nr, "t": jetzt, "wer": wer, "kreis": [wer, *kreis], "lage": lage,
                             "text": text, "erlaubt": stile.erlaubt(lage), "fragen": not kreis and lage not in stile.OHNE_NACHFRAGE,
                             "runde": self.raum if kreis else None, "gemeint": gemeint})
        self.verlauf = (self.verlauf + [(wer, text)])[-VERLAUF:]
        self.letzte = a
        if a["wahl"] is None:
            self.offen = {"wer": wer, "t": jetzt, "id": nr, "a": a}
            return None
        antwort = self.schreibe(self.anweisung(a), self.verlauf)
        self.verlauf = (self.verlauf + [("ich", antwort)])[-VERLAUF:]
        self.offen = {"wer": wer, "t": jetzt, "id": nr, "a": a}
        return antwort

    def _reaktion(self, text, minuten):
        o, self.offen = self.offen, None
        wert, sicher = deuten.rueckmeldung(text, minuten, o["a"]["wahl"])
        self.k.empfange({"typ": "rueckmeldung", "id": o["id"], "wer": o["wer"], "wert": wert, "sicher": sicher})
        if o["a"]["nachfrage"] and (w := deuten.antwort_auf(text)):
            self.k.empfange({"typ": "wissen", "wer": o["wer"], "thema": o["a"]["nachfrage"], "wert": w, "auf_frage": True})

    def anweisung(self, a):
        z = [self.figur, "", stile.ANSAGE[a["wahl"]]]
        if a["regeln"]:
            z += ["", "Halte dich an:"] + ["- " + r for r in a["regeln"]]
        if a["wissen"]:
            z += ["", "Das weißt du schon (nur nutzen, wenn es passt):"] + [f"- {stile.THEMEN.get(t, t)}: {w}" for t, w in a["wissen"].items()]
        if a["erinnerungen"]:
            z += ["", "Daran erinnerst du dich:"] + [f"- {e['wer']}: {e['text'][:160]}" for e in a["erinnerungen"]]
        if a["nachfrage"]:
            z += ["", f"Frag am Ende beiläufig nach: {stile.THEMEN.get(a['nachfrage'], a['nachfrage'])}."]
        return "\n".join(z)

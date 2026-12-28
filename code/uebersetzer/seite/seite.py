"""Verbindet Kortex und Übersetzer mit der Mitlese-Seite. Läuft im Browser (Pyodide), der Kern ist unverändert."""
import json
import sys
import types
from pathlib import Path

if sys.platform == "emscripten":            # gibt es im Browser nicht, gebraucht wird es hier auch nicht
    sys.modules.setdefault("sqlite3", types.ModuleType("sqlite3"))

from kortex import Gehirn                                       # noqa: E402
from uebersetzer import Mitleser, Uebersetzer, Woerterbuch      # noqa: E402
from uebungswelt import Welt                                    # noqa: E402

ORT = Path(__file__).resolve().parent / "woerter"
NAMEN = json.loads((ORT / "gegenstaende.json").read_text("utf-8"))


class Seite:
    def __init__(self):
        self.setze([])

    # --- Wörter ---

    def setze(self, liste):
        """Wörterbuch neu aus allem Gesagten aufbauen; so wirken auch Ändern und Löschen richtig."""
        alt = getattr(self, "w", None)
        self.w = Woerterbuch([ORT / "minecraft.json"])
        for x in liste:
            try:
                self.w.lerne_wort(x["name"], x["text"])
            except (KeyError, ValueError, TypeError, AttributeError):
                pass                        # ein kaputter Eintrag darf die Seite nicht aufhalten
        if alt:
            for k, n in alt.fehlt.items():
                if self.w.wort(k.partition(":")[2], False).herkunft == "fehlt":
                    self.w.fehlt[k] = n
        self.u = Uebersetzer(self.w)
        return self.wortstand()

    def wortstand(self):
        return {"kennt": sum(self.w.wort(n, False).herkunft != "fehlt" for n in NAMEN), "von": len(NAMEN),
                "neu": self.w.neu["woerter"]}

    def frage(self, ohne):
        """Zuerst, was Kortex selbst gerade fehlt, dann das Wort, das am meisten weitere erschließt."""
        for _, name, _, n in self.w.fragen(99):
            if name not in ohne:
                return {"name": name, "oft": n, "gedanke": True}
        for name, n, beispiele in self.w.lohnend(NAMEN, 1, ohne):
            return {"name": name, "oft": n, "beispiele": [b for b in beispiele if b != name]}
        return None

    def deute(self, text):
        wort, unklar = self.w.deute(text)
        return {"text": wort.als_text() if wort and wort.artikel else wort.text if wort else "", "unklar": unklar}

    # --- Leben ---

    def leben(self, saat):
        self.welt = Welt(saat)
        self.g = Gehirn(self.welt.hallo(), [("besiegt:ender_dragon", 1)], saat)
        self.g.wahrnehmen(self.welt.wahrnehmung())
        self.m = Mitleser(self.g)

    def schritt(self):
        g, vorher = self.g, self.g.lage
        h, verb, a = g.entscheide()
        gedanken = [self.m.vorhaben(h)]
        erg, er = self.welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, erg, self.welt.wahrnehmung(), er)
        gedanken += self.m.erlebnis(vorher, h, erg["ok"], er)
        gedanken += self.m.strom()
        return {"nr": g.nr, "gedanken": [{"g": x, "satz": self.u.sage(x)} for x in gedanken],
                "leben": self.welt.leben, "hunger": self.welt.hunger, "tag": self.welt.t // 24000 + 1,
                "ziel": "besiegt:ender_dragon" in self.welt.erreicht}

    def sage(self, liste):
        """Alte Gedanken mit dem heutigen Wörterbuch noch einmal übersetzen, ohne Lücken doppelt zu zählen."""
        zahl = self.w.fehlt.copy()
        o = [self.u.sage(g) for g in liste]
        self.w.fehlt = zahl
        return o


s = Seite()


def rufe(name, *a):
    """Einziger Zugang für die Seite: JSON hinein, JSON heraus."""
    return json.dumps(getattr(s, name)(*map(json.loads, a)), ensure_ascii=False)

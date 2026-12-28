"""Das Zimmer mit echten Plätzen (wege.py), in dem die anderen Gefühle haben (familie.py)."""
from familie import Familie
from wege import Wege

GEFUEHL = ("rg", "zeigt", "wesen", "wohl", "unlust", "schon", "buch", "genervt")


class Daheim(Familie, Wege):
    MENSCH = False          # auf der Seite entscheidet der Mensch selbst, was ihm guttut

    @classmethod
    def aus(cls, z, von=None):
        """Macht aus einem Zuhause eines mit Plätzen und Gefühlen. von: Zimmer, dessen Leute sich so zeigen, wie Kortex es kennt"""
        if not hasattr(z, "zeigt"):
            for k in GEFUEHL:
                setattr(z, k, getattr(von, k))
        if hasattr(z, "platz"):
            z.__class__ = cls
            return z
        return super().aus(z)

    def handle(self, v, ziel=None):
        if not self.MENSCH or ziel != self.wer or v == "streichle":
            return super().handle(v, ziel)
        davor = self.unlust.pop(ziel, None), self.wohl.get(ziel, .85), len(self.buch)
        ok, grund, er = super().handle(v, ziel)
        self.wohl[ziel] = davor[1]
        del self.buch[davor[2]:]
        return ok, grund, [e for e in er if e["art"] != "gehoert"]

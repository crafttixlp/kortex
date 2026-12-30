"""Einfache Vergleichsfassung: Er antwortet mit der Antwort, die er auf die ähnlichste gehörte Frage hörte, bevorzugt beim selben Ding."""
from kortex.gespraech import Gespraech


class Papagei(Gespraech):
    FRAGT, ERZAEHLT = "", False

    def _lerne_paar(self, q, a, blick, antwortet, sicher=None):
        self.__dict__.setdefault("paare", []).append((frozenset(q["worte"]), blick or q["blick"], tuple(a)))
        del self.paare[:-3000]

    def denke(self, q):
        self.wer, f = q["wer"], set(q["worte"])
        if not self.__dict__.get("paare"):
            return None
        _, _, a = max((len(f & p) / len(f | p) + .3 * bool(q["blick"] and q["blick"] == b), i, a) for i, (p, b, a) in enumerate(self.paare))
        return {"art": "stur", "ding": None, "wert": None, "worte": list(a)}

    def _weiss_nicht(self):
        return None

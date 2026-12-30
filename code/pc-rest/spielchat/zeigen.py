"""Wörter durch Zeigen: "das ist ein Dorf" merkt sich, was Kortex gerade sieht; "was ist das?" vergleicht.

Fest vorgegeben sind nur die Satzformen. Was zu einem Wort gehört, kommt allein aus den gezeigten Beispielen:
was selten ist (im Vergleich zu allem, was er sonst sieht), zählt mehr. Ja und Nein danach verschieben das Wort.
"""
import json
import math
import re
from pathlib import Path

ZEIGT = re.compile(r"^\W*(?:das|dies|hier) (?:hier )?ist (?:auch )?(ein|eine) ([a-zäöüß]{3,30})\W*$", re.I)
PRUEFT = re.compile(r"^\W*ist das (?:hier )?(ein|eine) ([a-zäöüß]{3,30})\W*$", re.I)
FRAGT = re.compile(r"^\W*was ist (?:das|hier)(?: hier)?\W*$", re.I)
JA = re.compile(r"^\W*(ja|richtig|genau|stimmt)\b\W*$", re.I)
NEIN = re.compile(r"^\W*(nein|falsch|nee|stimmt nicht)\b\W*$", re.I)
SICHER = 0.3                # ab dieser Ähnlichkeit traut er sich, ein Wort zu nennen
FRIST = 60                  # Sekunden, so lange gilt ein Ja oder Nein seiner Vermutung


class Zeigen:
    def __init__(self, pfad, uhr):
        self.pfad, self.uhr = Path(pfad) if pfad else None, uhr
        self.woerter, self.sonst, self.zahl = {}, {}, 0     # Wort -> Beispiele; Merkmal -> wie oft überhaupt gesehen
        self.szene, self.gezaehlt, self.vermutet = set(), 0, None
        if self.pfad and self.pfad.exists():
            d = json.loads(self.pfad.read_text(encoding="utf-8"))
            self.woerter, self.sonst, self.zahl = d["woerter"], d["sonst"], d["zahl"]

    def sieh(self, m):
        self.szene = {b["name"] for b in m.get("bloecke") or []} | {
            "wesen:" + w["art"] for w in m.get("wesen") or [] if w.get("art") and w["art"] not in ("player", "item")}
        if self.szene and self.uhr() - self.gezaehlt >= 20:
            self.gezaehlt, self.zahl = self.uhr(), self.zahl + 1
            for x in self.szene:
                self.sonst[x] = self.sonst.get(x, 0) + 1

    def _gewicht(self, x):
        return math.log((self.zahl + 2) / (self.sonst.get(x, 0) + 1)) + 0.1

    def _gleich(self, a, b):
        a, b = set(a), set(b)
        alle = sum(map(self._gewicht, a | b))
        return sum(map(self._gewicht, a & b)) / alle if alle else 0.0

    def _wert(self, wort):
        w = self.woerter[wort]
        ja = max((self._gleich(self.szene, s) for s in w["ja"]), default=0.0)
        nein = max((self._gleich(self.szene, s) for s in w["nein"]), default=0.0)
        return 0.0 if nein > ja else ja

    def _merke(self, wort, art, artikel=None):
        w = self.woerter.setdefault(wort, {"artikel": "ein", "ja": [], "nein": []})
        if artikel:
            w["artikel"] = artikel.lower()
        w[art].append(sorted(self.szene))
        if self.pfad:
            neu = self.pfad.with_suffix(".neu")
            neu.write_text(json.dumps({"woerter": self.woerter, "sonst": self.sonst, "zahl": self.zahl}, ensure_ascii=False), encoding="utf-8")
            neu.replace(self.pfad)
        return w

    def antwort(self, text):
        """-> None: kein Satz übers Zeigen."""
        t = self.uhr()
        offen, self.vermutet = self.vermutet, None
        if offen and t - offen[1] < FRIST and (JA.match(text) or NEIN.match(text)):
            ja = bool(JA.match(text))
            self.szene, jetzt = set(offen[2]), self.szene       # gemeint ist, was er beim Raten sah
            self._merke(offen[0], "ja" if ja else "nein")
            self.szene = jetzt
            return "Gut, das merke ich mir." if ja else f"Gut, dann ist das hier k{self.woerter[offen[0]]['artikel']} {offen[0]}. Was ist es?"
        zeigt, prueft, fragt = ZEIGT.match(text), PRUEFT.match(text), FRAGT.match(text)
        if not (zeigt or prueft or fragt):
            self.vermutet = offen
            return None
        if not self.szene:
            return "Ich sehe gerade nichts, was ich mir merken kann."
        if zeigt:
            wort = zeigt[2].capitalize()
            n = len(self._merke(wort, "ja", zeigt[1])["ja"])
            seltenes = sorted(self.szene, key=self._gewicht, reverse=True)[:3]
            return f"{wort}, gemerkt ({n}. Beispiel). Mir fällt auf: {', '.join(x.removeprefix('wesen:') for x in seltenes)}."
        if prueft:
            wort = prueft[2].capitalize()
            if wort not in self.woerter or not self.woerter[wort]["ja"]:
                return f"Was {wort} ist, hat mir noch niemand gezeigt."
            self.vermutet = wort, t, sorted(self.szene)
            return "Ich glaube ja. Stimmt das?" if self._wert(wort) >= SICHER else "Ich glaube nein. Ist es doch eins?"
        wort = max(self.woerter, key=self._wert, default=None)
        if wort is None or self._wert(wort) < SICHER:
            return "Das kenne ich noch nicht. Was ist das?"
        self.vermutet = wort, t, sorted(self.szene)
        return f"Ich glaube, das ist {self.woerter[wort]['artikel']} {wort}. Stimmt das?"

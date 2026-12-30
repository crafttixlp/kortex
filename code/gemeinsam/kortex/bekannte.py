"""Bekannte: erkennt andere am Namen wieder, merkt sich, was es mit ihnen erlebt, und lernt, was Geben bei wem bewirkt.

Geben ist nicht vorgeschrieben. Jede Begegnung ist ein Versuch: etwas geben, angreifen oder in Ruhe lassen.
Gezählt wird, was die Person in der Zeit danach tut (Gaben, Schläge, Worte). Lohnt sich Geben bei jemandem
nicht mehr als In-Ruhe-Lassen, hört es bei ihm wieder auf. Ein Name ist kein Beweis, wer dahintersteckt.
Nutzt wahl.py aus dem Umgang: Erfahrung mit einem hilft ein wenig auch bei Fremden.
"""
import math
import random
from collections import deque

from .neugier import Neugier, stufe
from .wahl import Wahl

LASSEN, GEBEN, ANGREIFEN = "lassen", "geben", "angreifen"
VERGEBLICH = "vergeblich"       # wollte geben, die Person nahm es nicht: eine Weile nicht wieder, sonst lernt es daraus nichts
ANGENOMMEN = "angenommen"


class Bekannte:
    FRIST = 2400                # Ticks: so lange danach zählt, was die Person tut
    MUT = 0.5                   # wie stark Ungewisses zum Ausprobieren lockt
    MUEHE = 0.05                # so viel muss Geben mindestens bringen
    SCHMERZ = 2.0               # Gewicht von verlorenem Leben
    WERT = 6.0                  # wie stark es jemanden schont, der ihm guttut
    MERKEN = 200                # so viele Erlebnisse mit Personen hält es zum Erzählen bereit
    ANTEIL = 4                  # gibt höchstens diesen Teil eines Vorrats (1/4)

    def __init__(self, saat=0):
        self.saat = saat
        self.wahl = Wahl([LASSEN, GEBEN, ANGREIFEN], neugier=False)
        self.offen = {}         # wer -> [was es tat, womit, seit wann, was seither von der Person kam, wie lange sie dabei da war]
        self.erlebtes = deque(maxlen=self.MERKEN)   # Fakten zum Erzählen, das Neueste zuletzt
        self.konto = {}         # wer -> gezählte Erlebnisse, zum Erzählen

    # --- Erleben ---------------------------------------------------------------

    def erlebe(self, w, handlung, ok, ereignisse, t, nr=0, geschont=()):
        """w: Wahrnehmung vor der Handlung, t: Zeit danach. geschont: wen es dabei sicher nicht angriff. Alles hier steht so im Tagebuch."""
        for wer, o in list(self.offen.items()):
            if w["t"] - o[2] >= self.FRIST:
                self._schliesse(wer)
        for wer in anwesende(w):
            if wer not in self.offen:
                self.offen[wer] = [LASSEN, "", w["t"], 0.0, 0]
                self._zaehle(wer, "begegnungen")
        akt, wer, womit = self._tat(w, handlung, ok, geschont)
        if akt:
            alt = self.offen.get(wer)           # eine kaum begonnene Begegnung sagt nichts über das In-Ruhe-Lassen
            if alt and (alt[0] != LASSEN or w["t"] - alt[2] >= self.FRIST / 2):
                self._schliesse(wer)
            self.offen[wer] = [akt, womit, w["t"], 0.0, 0]
            self._zaehle(wer, akt)
            if akt != VERGEBLICH:
                self._merke(nr, wer, "gegeben" if akt == GEBEN else "angegriffen", womit)
        for wer in anwesende(w):
            self.offen[wer][4] += t - w["t"]
        for x in ereignisse:
            if x["art"] != "von_person":
                continue
            d = x["daten"]
            if d["was"] == ANGENOMMEN:          # erst nach der Handlung genommen: also doch gegeben
                o = self.offen.get(d["wer"])
                if o and o[0] == VERGEBLICH and o[1] == d.get("name"):
                    self.offen[d["wer"]] = [GEBEN, o[1], t, 0.0, 0]
                    self._zaehle(d["wer"], GEBEN)
                    self._merke(nr, d["wer"], "gegeben", o[1])
                continue
            if d["was"] == "benutzt":           # nur gesehen, tat ihm nichts: gehört zu besitz.py
                self._zaehle(d["wer"], "benutzt")
                continue
            wert = {"gabe": d.get("wert", 0.0), "schaden": -self.SCHMERZ * (d.get("menge") or 0)}.get(d["was"], d.get("wert", 0.0))
            self.offen.setdefault(d["wer"], [LASSEN, "", t, 0.0, 0])[3] += wert
            self._zaehle(d["wer"], d["was"])
            self._merke(nr, d["wer"], {"gabe": "geschenkt", "schaden": "geschlagen", "text": "gesagt"}.get(d["was"], d["was"]),
                        d.get("name") or d.get("text") or "")

    @staticmethod
    def _tat(w, handlung, ok, geschont=()):
        verb, _, arg = handlung.partition(":")
        if verb == GEBEN:
            wer, _, womit = arg.partition("|")
            return GEBEN if ok else VERGEBLICH, wer, womit
        if verb == ANGREIFEN and (wer := naechste(w, arg, geschont)):
            return ANGREIFEN, wer, ""
        return None, None, None

    def _schliesse(self, wer):
        akt, womit, _, wert, da = self.offen.pop(wer)
        if akt == VERGEBLICH:
            return
        # Wer nur kurz da war, konnte wenig tun: Das zählt entsprechend weniger, sonst sähe Weggehen aus wie Frieden.
        anteil = min(1.0, max(0.1, da / self.FRIST))
        self.wahl.lerne(akt, womit, wer, False, max(-1.0, min(1.0, wert / anteil)), anteil)

    def _merke(self, nr, wer, was, ding):
        self.erlebtes.append({"art": "person", "wer": wer, "was": was, "ding": ding, "nr": nr})

    def fakten(self):
        """Erlebnisse mit Personen. was: geschenkt, geschlagen, gesagt (von ihnen), gegeben, angegriffen (von ihm selbst)"""
        return list(self.erlebtes)

    def _zaehle(self, wer, was):
        k = self.konto.setdefault(wer, {})
        k[was] = k.get(was, 0) + 1

    # --- Entscheiden -----------------------------------------------------------

    def erwartet(self, akt, wer, womit=""):
        return self.wahl.schaetze(akt, womit, wer)[0]

    def schonung(self, wer):
        """1 = wie bei jedem Fremden, gegen 0 = es hätte zu viel zu verlieren, diesen anzugreifen"""
        if wer is None:
            return 1.0
        ruhe = self.erwartet(LASSEN, wer)
        return math.exp(-self.WERT * (max(0.0, ruhe) + max(0.0, ruhe - self.erwartet(ANGREIFEN, wer))))

    def geschenk(self, w, kosten):
        """Reizt es, jemandem hier etwas zu geben? kosten: (ding, anzahl) -> wie sehr es ihm selbst fehlen würde.
        -> (wer, ding, anzahl, reiz) oder None"""
        best = None
        for wer in anwesende(w):
            o = self.offen.get(wer)
            if o and o[0] != LASSEN and w["t"] - o[2] < self.FRIST:
                continue                        # erst abwarten, was daraus wird
            # Eine Laune je Begegnung: Sonst würde bei jedem Schritt neu gewürfelt und irgendwann immer gegeben.
            laune = random.Random(f"{self.saat}/{wer}/{o[2] if o else w['t']}")
            ruhe, fremd = self.erwartet(LASSEN, wer), self._ungewiss(("o,wer", GEBEN, wer)) * laune.gauss(0, 1)
            for ding, n in sorted((w.get("inventar") or {}).items()):
                if not n:
                    continue
                zahl = max(1, n // self.ANTEIL)
                neu = self._ungewiss(("o,lage", GEBEN, ding)) * laune.gauss(0, 1)
                reiz = (self.erwartet(GEBEN, wer, ding) - ruhe + self.MUT * (fremd + 0.5 * neu)
                        - self.MUEHE - kosten(ding, zahl))
                if reiz > 0 and (best is None or reiz > best[3]):
                    best = wer, ding, zahl, reiz
        return best

    def _ungewiss(self, k):
        return self.wahl.streuung / math.sqrt(self.wahl.ebenen.get(k, (0, 0.0))[1] / self.wahl.ZUG + 1)

    def erzaehle(self):
        """Wen es kennt, wer ihm guttut zuerst"""
        return [{"wer": x, "erwartet": round(self.erwartet(LASSEN, x), 2), **self.konto[x]}
                for x in sorted(self.konto, key=lambda x: -self.erwartet(LASSEN, x))]


def anwesende(w):
    return sorted({x["wer"] for x in w.get("wesen") or [] if x.get("wer")})


def naechste(w, art, ohne=()):
    """Name der nächsten Person dieser Art; dorthin richtet der Körper einen Angriff. None: niemand mit Namen"""
    da = [(math.dist(x["pos"], w["ich"]["pos"]), x.get("wer") or "") for x in w.get("wesen") or [] if x["art"] == art and x.get("wer") not in ohne]
    return min(da)[1] or None if da else None


def ersatz(anzahl, rest, preis):
    """0..1: Wie mühsam wäre es, das wieder zu beschaffen? Aus einem großen Vorrat fehlt es kaum."""
    muehe = 1.0 if preis == math.inf else anzahl * preis / (anzahl * preis + 60)
    return muehe / (1 + stufe(rest))


def eigenwert(ding, anzahl, lage, gebraucht, hilft):
    """0..1: Wie viel bringt es, anzahl davon zu haben, zusätzlich zu dem in der Lage?"""
    if hilft:
        return 1.0
    return max(0.0, Neugier.sammelwert("hat:" + ding, lage, gebraucht)) * (1 - 0.5 ** anzahl)

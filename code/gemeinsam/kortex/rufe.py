"""Rufe: Was heißt ein Wort, das ihm jemand mitten in einer Handlung zuruft? Das lernt es allein aus den Folgen.

Vorgegeben sind drei Dinge, die es auf einen Zuruf hin tun kann: weitermachen, etwas anderes tun, innehalten. Und dass Schläge
und Schimpfen schlecht sind, Gaben und Lob gut. Kein Wort hat von Anfang an eine Bedeutung, es gibt keine Wortliste.
Ein fremdes Wort lässt es weitermachen. Bringt das bei diesem Wort öfter Ärger als bei anderen, probiert es das andere.
Gemerkt wird je Wort, mit etwas Gewicht für Wortpaare, die Tätigkeit und die Person; so gilt Gelerntes auch in neuen Lagen,
Ausnahmen lernt es trotzdem. Geschätzt wird mit einem Gauß-Prozess über die letzten Zurufe.
"""
import math
import re

import numpy as np

WEITER, ANDERES, INNEHALTEN = "weiter", "anderes", "innehalten"
GEN = 0.1                       # so wenig gilt, was es bei einem Wort lernte, gleich für alle Worte
TUN = WEITER, ANDERES, INNEHALTEN


def worte(text):
    """Kleingeschrieben, gedehnte Buchstaben zählen einfach: "Stoppp" klingt wie "stop" """
    return re.findall(r"\w+", re.sub(r"(\w)\1+", r"\1", (text or "").lower()))[:12]


class Rufe:
    FRIST = 600                 # Ticks: so lange nach dem Zuruf zählt, was die Person tut
    RUHE = 600                  # so lange lässt es nach "anderes" oder "innehalten", was es gerade tat
    PAUSE = 160                 # so lange hält es höchstens inne, wenn die Person nichts weiter tut
    MUEHE = 0.3                 # so viel besser muss Aufhören aussehen
    RAUSCHEN = 0.3
    PROBE = 0.7
    MERKEN = 300

    def __init__(self):
        self.faelle = []        # (Merkmale, Folge -1..1)
        self.offen = {}         # wer -> [Worte, was es tat, Tätigkeit, seit wann, Folge]
        self.ruht = {}          # Handlung -> bis wann
        self.alpha = self.L = None
        self.schon = 0          # so viel von der laufenden Handlung hat es schon gehört

    # --- Zuhören ---------------------------------------------------------------

    def hoere(self, d, t, handlung, zufall=None):
        """Etwas kam von einer Person, auch mitten in der Handlung. Was es auf einen Zuruf hin tut, steht danach in d["zuruf"]
        und so im Tagebuch; beim Nachlesen gilt das, was dort steht. -> weiter, anderes, innehalten oder None"""
        if "zeit" not in d:
            if zufall is None:
                return None                     # altes Tagebuch: Damals hörte es noch nicht so zu
            d["zeit"] = t
        t = d["zeit"]
        self._schliesse(t)
        wer, was = d["wer"], d["was"]
        o = self.offen.get(wer)
        if wert := self._wert(d):
            if o:
                o[4] += wert
                if was == "text" and "zuruf" not in d:
                    return None                 # Lob und Schimpfen sind die Folge, kein neuer Zuruf
        if was != "text" or not d.get("mir", True) or d.get("will") or d.get("bitte"):      # was er schon versteht, ist kein Rätsel
            return None
        if not (ws := worte(d.get("text"))) or wert and o:
            return None
        verb = handlung.partition(":")[0]
        if "zuruf" not in d:
            if zufall is None:
                return None
            d["zuruf"] = self.waehle(ws, verb, wer, zufall)
        tat = d["zuruf"]
        if o and o[0] == ws and o[1] == tat == WEITER:
            o[3] = t                            # dasselbe noch einmal, weil es nicht hörte: eine einzige Lehre
        else:
            self._schliesse(math.inf, wer)
            self.offen[wer] = [ws, tat, verb, t, 0.0]
        if tat != WEITER:
            self.ruht[handlung] = t + self.RUHE
        return tat

    @staticmethod
    def _wert(d):
        """Klar gut oder klar schlecht; wie fest der Schlag war, ist fast egal"""
        w = {"schaden": -(d.get("menge") or 0.01), "gabe": 0.1}.get(d["was"], d.get("wert") or 0.0)
        return math.copysign(0.5 + min(0.5, abs(w)), w) if w else 0.0

    def _schliesse(self, t, wer=None):
        for x in [wer] if wer else list(self.offen):
            if x in self.offen and not 0 <= t - self.offen[x][3] <= self.FRIST:      # nach einem Neustart zählt der Körper wieder von vorn
                ws, tat, verb, _, wert = self.offen.pop(x)
                self.faelle = [*self.faelle, (self._merkmale(ws, tat, verb, x), max(-1.0, min(1.0, wert)))][-self.MERKEN:]
                self.L = None

    # --- Schätzen --------------------------------------------------------------

    @staticmethod
    def _merkmale(ws, tat, verb, wer):
        """-> {Merkmal: Wert}. Lange Sätze verteilen dieselbe Aufmerksamkeit auf mehr Worte."""
        lass, n = tat != WEITER, 1 / math.sqrt(len(ws))
        x = {("immer",): 0.3, ("wer", wer): 0.3, ("lass", lass): GEN}
        for w in set(ws):
            x["wort", w] = 0.3 * n
            x["lass", w, lass] = 0.7 * n
            x["tat", w, tat] = 0.4 * n
            x["bei", w, lass, verb] = 0.3 * n
            x["von", w, lass, wer] = 0.3 * n
        for p in zip(ws, ws[1:]):
            x["paar", p, lass] = 0.6 * n
        return x

    @staticmethod
    def _kern(a, b):
        if len(a) > len(b):
            a, b = b, a
        return sum(v * b[k] for k, v in a.items() if k in b)

    def schaetze(self, ws, verb, wer):
        """-> (erwartete Folge je Tun, Streuung dazu)"""
        x = [self._merkmale(ws, tat, verb, wer) for tat in TUN]
        eigen = np.array([[self._kern(a, b) for b in x] for a in x])
        if not self.faelle:
            return np.zeros(3), eigen
        if self.L is None:
            k = np.array([[self._kern(a, b) for b, _ in self.faelle] for a, _ in self.faelle])
            self.L = np.linalg.cholesky(k + self.RAUSCHEN * np.eye(len(k)))
            self.alpha = np.linalg.solve(self.L.T, np.linalg.solve(self.L, np.array([y for _, y in self.faelle])))
        k = np.array([[self._kern(a, b) for b, _ in self.faelle] for a in x])
        v = np.linalg.solve(self.L, k.T)
        return k @ self.alpha, eigen - v.T @ v

    def waehle(self, ws, verb, wer, zufall):
        m, s = self.schaetze(ws, verb, wer)
        if max(m[1:]) - m[0] <= self.MUEHE:
            return WEITER
        # Einmal Ärger kann Zufall sein: Je unsicherer es ist, desto öfter prüft es nach, ob Weitermachen doch geht
        # und ob etwas anderes tun oder stehen bleiben gemeint ist.
        x = [z + zufall.gauss(0, 1) * self.PROBE * math.sqrt(max(1e-9, s[i, i])) for i, z in enumerate(m)]
        x[0] += self.MUEHE
        return TUN[max(range(3), key=x.__getitem__)]

    # --- Folgen für sein Tun -----------------------------------------------------

    def erlebe(self, handlung, ereignisse, t):
        """Nach der Handlung, auch beim Nachlesen im Tagebuch: was es davon nicht schon mittendrin gehört hat"""
        for x in [x for x in ereignisse if x["art"] == "von_person"][self.schon:]:
            self.hoere(x["daten"], t, handlung)
        self.schon = 0

    def mittendrin(self, d, t, handlung, zufall):
        self.schon += 1
        return self.hoere(d, t, handlung, zufall)

    def verwehrt(self, handlung, t):
        return 0 < self.ruht.get(handlung, t) - t <= self.RUHE

    def erzaehle(self, wer="", verb=""):
        """Welche einzelnen Worte es für ein Zeichen zum Aufhören hält -> [(Wort, wie sicher)]"""
        alle = {k[1] for x, _ in self.faelle for k in x if k[0] == "wort"}
        o = [(w, round(float(max(m[1:]) - m[0]), 2)) for w in sorted(alle) for m, _ in [self.schaetze([w], verb, wer)]]
        return sorted((x for x in o if x[1] > self.MUEHE), key=lambda x: -x[1])

"""Benennen: Welches Wort gehört zu welcher seiner Handlungen? Das lernt es, wenn jemand spricht, während es etwas tut.

Vorgegeben ist keine Wortliste und keine Liste von Handlungen: Jede Fähigkeit, auch eine, die erst später dazukommt, und jedes
Ding kann ein Wort bekommen. Ein Wort meint das, wobei es viel öfter fällt als andere Worte. Was immer fällt ("jetzt", "du"),
meint also nichts Bestimmtes. Tut es auf ein Wort hin etwas und wird gelobt, zählt das stark; kommt Ärger, zählt es dagegen.
Verb und Ding lernt es getrennt, so versteht es auch Paare, die es noch nie zusammen hörte.
"""
import math

from .rufe import Rufe, worte as _worte

ENDUNG = ("en", "st", "e", "t", "n")
VORSILBEN = ("ab", "an", "auf", "aus", "ein", "her", "hin", "los", "weg", "zu")    # trennbar: "bau das ab" -> auch "abbau"


def staemme(text):
    """"graben", "grabe", "grabst" klingen für es gleich"""
    o, ws = [], _worte(text)
    for w in ws:
        for e in ENDUNG:
            if len(w) - len(e) >= 3 and w.endswith(e):
                w = w[:-len(e)]
                break
        o.append(w)
    if len(ws) > 1 and ws[-1] in VORSILBEN:
        o += [ws[-1] + w for w in o[:-1]]
    return list(dict.fromkeys(o))


class Benennen:
    VERSEHEN = 0.2              # so oft fällt ein Wort auch, wenn es gerade etwas anderes tut
    NICHTS = 0.7                # so wahrscheinlich meint ein fremdes Wort gar nichts davon
    SICHER = 0.6                # so sicher muss es sein, damit es danach handelt
    LOB = 3.0
    FRIST = 1200                # Ticks: so lange nach der Handlung zählt Lob oder Ärger dafür

    def __init__(self):
        self.wort = {}          # Wort -> wie oft gehört
        self.paar = {}          # Wort -> {("tun" oder "ding", was): wie oft dabei}
        self.offen = {}         # wer -> [Worte, was es darauf tat, wann]: Kommt jetzt Lob oder Ärger?
        self.mal = 0.0          # wie oft jemand sprach
        self.sicht = None       # entsteht mit dem ersten Satz über etwas Gesehenes
        self.alle = {"tun": {}, "ding": {}}     # was es überhaupt tat, während jemand sprach

    def lerne(self, text, handlung, davor="", g=1.0):
        """Jemand sagte das, während es gerade das tat. Wer schreibt, meint manchmal noch die Handlung davor:
        Beide kommen in Frage, und erst viele Male zeigen, welche.
        g: Lob zählt mehr, Ärger ist negativ"""
        ks = {k for h in (handlung, davor) if h for verb, _, ding in [h.partition(":")] for k in (("tun", verb), ("ding", ding)) if k[1]}
        self.mal += max(0.0, g)
        ws = staemme(text)
        for k in ks:
            self.alle[k[0]][k[1]] = self.alle[k[0]].get(k[1], 0) + max(0.0, g)
            for w in ws:
                p = self.paar.setdefault(w, {})
                p[k] = p.get(k, 0) + g
        for w in ws:
            self.wort[w] = self.wort.get(w, 0) + abs(g)

    def erlebe(self, handlung, davor, ereignisse, t):
        """Alles, was dabei zu ihm gesagt wurde, und ob ein Wort, nach dem es handelte, richtig verstanden war"""
        for x in ereignisse:
            if x["art"] == "eltern":            # das Elternteil (spielchat/elternteil.py)
                self.lerne(x["daten"]["text"], handlung, davor)
            elif x["art"] == "eltern_sicht":    # Namen für Dinge, die er nur sieht (sehen.py)
                if not self.sicht:
                    from .sehen import Sehen
                    self.sicht = Sehen()
                self.sicht.lerne(x["daten"]["text"], x["daten"]["da"])
        for d in (x["daten"] for x in ereignisse if x["art"] == "von_person"):
            wer, o = d["wer"], self.offen.get(d["wer"])
            if o and not 0 <= t - o[2] <= self.FRIST:
                o = self.offen.pop(wer) and None
            if wert := Rufe._wert(d):
                if o:
                    self.lerne(o[0], o[1], g=self.LOB if wert > 0 else -1.0)
                    del self.offen[wer]
            elif d["was"] == "text" and d.get("mir"):
                if d.get("tut") and d.get("folgt"):
                    self.offen[wer] = [d["text"], d["tut"], t]
                elif not d.get("will") and not d.get("bitte") and "?" not in d["text"]:
                    self.lerne(d["text"], handlung, davor)

    def meint(self, w):
        """-> {("tun" oder "ding", was): wie wahrscheinlich das Wort genau das meint}"""
        p, n = self.paar.get(w) or {}, self.wort.get(w, 0)
        o = {}
        for k, da in p.items():
            if da <= 0:
                continue
            alle = self.alle[k[0]]
            q = min(0.95, (alle[k[1]] + 0.5) / (self.mal + 1))
            ja = 1 - self.VERSEHEN * (1 - q)    # meint es das, fällt es fast nur dabei
            o[k] = da * math.log(ja / q) + (n - da) * math.log((1 - ja) / (1 - q))
        if not o:
            return {}
        je = (1 - self.NICHTS) / (len(self.alle["tun"]) + len(self.alle["ding"]))
        e = {k: je * math.exp(min(60.0, x)) for k, x in o.items()}
        summe = self.NICHTS + sum(e.values())
        return {k: x / summe for k, x in e.items()}

    def verstehe(self, text, tun, dinge):
        """tun: {Fähigkeit: nimmt sie ein Ding?}, dinge: Fähigkeit -> Dinge, mit denen sie gerade in Frage kommt
        -> (Handlung, wie sicher) oder None. Die Handlung ist ohne Ding, wenn es keines heraushört."""
        nein = {}
        for w in staemme(text):
            for k, x in self.meint(w).items():
                nein[k] = nein.get(k, 1.0) * (1 - x)
        o = sorted(((1 - x, k[1]) for k, x in nein.items() if k[0] == "tun" and k[1] in tun), reverse=True)
        if len(o) > 1 and o[1][0] >= self.SICHER:       # "stell das hin": "stell" allein hieße herstellen, "hinstell" entscheidet
            ganz = {k[1] for w in staemme(text) if w.startswith(VORSILBEN) for k, x in self.meint(w).items() if k[0] == "tun" and x >= self.SICHER}
            if len(vor := [x for x in o if x[0] >= self.SICHER and x[1] in ganz]) == 1:
                o = vor
        if not o or o[0][0] < self.SICHER or len(o) > 1 and o[1][0] >= self.SICHER:
            return None                         # nichts herausgehört, oder zweierlei zugleich
        s, verb = o[0]
        if not tun[verb]:
            return verb, s
        da = set(dinge(verb))
        d = max(((1 - x, k[1]) for k, x in nein.items() if k[0] == "ding" and k[1] in da), default=(0, ""))
        return (f"{verb}:{d[1]}" if d[0] >= self.SICHER else verb), s

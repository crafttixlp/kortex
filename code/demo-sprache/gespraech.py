"""Gespräche: Fragen verstehen, antworten, beim Thema bleiben, sich an gestern erinnern, von sich aus reden.

Angelegt ist: Tonfall und Blick, dass auf eine Frage eine Antwort folgt, dass man einander abwechselt, und welche Arten von Wissen es in sich findet:
wie etwas aussieht, wo es liegt, ob etwas stimmt, was wer wann tat, warum, wer etwas gemacht hat, wie es ihm geht, was es will.
Gelernt ist alles über Worte: wonach eine Frage fragt, welche Worte eine Antwort sind, was "gestern", "müde", "weil", "und der andere" heißt.
Es lernt aus Gesprächen, denen es zuhört: Welche Art Wissen erklärt die Antwort, die dort fiel? Und aus "genau" und "nein" auf die eigenen Antworten.
Die Bedeutung von Dingwörtern und Orten kommt aus worte.py. Weiß es etwas nicht, sagt es das oder schweigt; geraten wird nicht.
"""
import math
import random

from .worte import ICH, ORT

SEHEN, LAGE, STIMMT, TAT, ZEIT, WER, GRUND, GEFUEHL, WUNSCH, HEISST = "sehen", "lage", "stimmt", "tat", "zeit", "wer", "grund", "gefühl", "wunsch", "heißt"
ARTEN = (SEHEN, LAGE, STIMMT, TAT, ZEIT, WER, GRUND, GEFUEHL, WUNSCH, HEISST)
SELBST, DU = "#selbst", "#du"           # wer antwortet, wer fragt
ANFANG, ENDE = "<", ">"
FORM = ("rund", "lang", "flach", "weich", "hohl", "eckig", "beine", "fell")
AUSSEN = ("r", "g", "b", *FORM, "größe", *ORT)


class Tafel:
    """Wie oft fiel ein Wort bei welchem Wert? wert(worte, x): wie sehr sprechen die Worte für x"""

    def __init__(self, ruhig=3.0, fehlt=0.0):
        self.je, self.alle, self.ruhig, self.fehlt = {}, {}, ruhig, fehlt

    def dazu(self, worte, x, g=1.0):
        self.alle[x] = self.alle.get(x, 0.0) + g
        for w in dict.fromkeys(worte):
            d = self.je.setdefault(w, {})
            d[x] = d.get(x, 0.0) + g

    def weg(self, worte, x, g):
        """So war es nicht"""
        self.alle[x] = max(0.1, self.alle.get(x, 0.0) - g)
        for w in dict.fromkeys(worte):
            if x in self.je.get(w, ()):
                self.je[w][x] = max(0.0, self.je[w][x] - g)

    def eins(self, w, x):
        d = self.je.get(w)
        if not d or not self.alle:
            return 0.0
        n = sum(self.alle.values())
        p = (self.alle.get(x, 0.0) + 0.5) / (n + 0.5 * (len(self.alle) + 1))
        return math.log((d.get(x, 0.0) + self.ruhig * p) / (sum(d.values()) + self.ruhig) / p)

    def wert(self, worte, x):
        s = sum(self.eins(w, x) for w in dict.fromkeys(worte))
        if self.fehlt and (nx := self.alle.get(x, 0.0)) > 3:       # was sonst dabei fällt und jetzt fehlt
            n, da = sum(self.alle.values()), set(worte)
            for w, d in self.je.items():
                if w not in da and d.get(x, 0.0) > 0.3 * nx:
                    pw = sum(d.values()) / n
                    s += self.fehlt * min(0.0, math.log(max(.02, 1 - d[x] / (nx + 1)) / max(.02, 1 - pw * n / (n + 1))))
        return s


class Zeichen(Tafel):
    """Dasselbe, aber ein Wort genügt: Es zählt nur das, das am deutlichsten für x steht, nicht, was sonst noch oft dabei fällt"""

    def eins(self, w, x):
        d, nx = self.je.get(w), self.alle.get(x, 0.0)
        if not d or not nx:
            return 0.0
        hier, sonst, n = d.get(x, 0.0), sum(d.values()) - d.get(x, 0.0), sum(self.alle.values()) - nx
        s = hier + sonst
        return max(-4.0, min(4.0, math.log((hier + .3) / (nx + 1)) - math.log((sonst + .3) / (n + 1)))) * s / (s + 2)

    def wert(self, worte, x):
        return max((self.eins(w, x) for w in worte), default=0.0)

    def sicher(self, w, x):
        """Wie sicher ist, dass w mit dem Wert zu tun hat und für x spricht? Zufällige Häufungen bei seltenen Worten zählen nicht."""
        d = self.je.get(w)
        if not d or len(self.alle) < 2:
            return 0.0
        s, n = sum(d.values()), sum(self.alle.values())
        if d.get(x, 0.0) / s <= self.alle.get(x, 0.0) / n:
            return 0.0
        g = 2 * sum(a * math.log(a / s / (self.alle[y] / n)) for y, a in d.items() if a) - 3 * (len(self.alle) - 1)
        return max(0.0, min(1.0, g / 8)) * (3 + 3 * math.log(d[x] / s / (self.alle[x] / n)))


class Deuter(Tafel):
    """Lernt aus Irrtum: Nur was die anderen Worte noch nicht erklären, wird einem Wort zugeschrieben. So überstimmt "oder" das "ist"."""

    def __init__(self, tempo=.1):
        super().__init__()
        self.TEMPO = tempo
        self.kraft = {}                 # wort -> {x: wie sehr es für x spricht}

    def chancen(self, worte):
        """-> {x: wahrscheinlichkeit}"""
        z = {x: sum(self.kraft.get(w, {}).get(x, 0.0) for w in dict.fromkeys(worte)) for x in self.alle}
        m = max(z.values(), default=0.0)
        e = {x: math.exp(v - m) for x, v in z.items()}
        n = sum(e.values())
        return {x: v / n for x, v in e.items()}

    def dazu(self, worte, x, g=1.0):
        self.alle[x] = self.alle.get(x, 0.0) + g
        self._ruecke(worte, {y: (y == x) - p for y, p in self.chancen(worte).items()}, g)

    def weg(self, worte, x, g):
        if x in self.alle:
            self._ruecke(worte, {x: -self.chancen(worte)[x]}, g)

    def _ruecke(self, worte, fehler, g):
        for w in dict.fromkeys(worte):
            d = self.kraft.setdefault(w, {})
            for y, f in fehler.items():
                d[y] = d.get(y, 0.0) + self.TEMPO * g * f


class Gespraech:
    MERKT = 400             # so viele Ereignisse behält es
    KLAR = 1.0              # so deutlich muss eine Art Wissen die Antwort erklären, damit es daraus lernt
    GANZ = True
    NENNT = 1.0
    ZAHLEN = True
    ANDERES = True          # fehlen die Worte für das eine, erzählt es etwas anderes
    SICHER = 0.5            # so sicher muss es sein, sonst sagt es, dass es das nicht weiß
    DINGLICH = 4.0          # so gut muss ein Wort auf ein Ding passen, um sein Name zu sein
    FADEN = True            # False: Vergleich, der jede Frage für sich nimmt
    FRAGT = "neugier"       # "neugier", "zufall" (Vergleich) oder "" (fragt nie von sich aus)
    ERZAEHLT = True
    NOT = 0.45              # ab hier zählt ein Bedürfnis als Grund für das, was es tut

    def __init__(self, worte, faehigkeit, saat=0):
        self.w, self.faehigkeit, self.saat = worte, faehigkeit, saat
        self.nacht, self.gefuehle, self.nr = 0, {}, 0
        self.wiewort, self.wiebei = {}, {}
        self.grundwort = {}             # (wer, tat) -> Zeichen: Wort -> warum das war
        self.zeitwort = {}              # (wer, tat) -> Zeichen: Wort -> wann das war
        self.taten = []                 # {nacht, nr, v, x, y, wer, ok, grund, her}  her: "erlebt" oder "gehört"
        self.fragt = Deuter()     # Wort einer Frage -> Art Wissen
        self.gleich = Deuter(.25)        # Wort einer Frage -> fragt es dasselbe wie eben?
        self.bezug = Tafel(2.0)         # Wort einer Frage -> geht es um das von eben, um ein gleiches anderes, um etwas Neues?
        self.profil, self.profil_n = {}, 0             # Wort einer Frage -> worüber die Antwortworte etwas sagen, auch aus Irrtum gelernt
        self.sagt = {a: Zeichen() for a in (TAT, ZEIT, WER, GEFUEHL)}
        self.antw = {}                  # (art, womit die frage anfängt) -> Tafel: Wort einer Antwort -> was dabei galt
        self.in_antwort = {}
        self.daneben = {}               # womit die Frage anfängt -> wie weit es daneben lag, wonach sie fragt
        self.leer = {}                  # Antwort, die nichts von dem sagt, was es selbst weiß -> [anzahl, {wort der frage: anzahl}]
        self.saetze = {}                # (art, wert) -> {antwort: anzahl}
        self.auf = {}                   # (womit die frage anfing, antwort) -> anzahl
        self.rahmen = {}                # art -> {rahmen: anzahl}
        self.nach = {}                  # wort -> {nächstes: anzahl}
        self.nach2 = {}                 # (wort, wort) -> {nächstes: anzahl}
        self.zahl = {}
        self.da, self.sicher = [], 0.0
        self.sprecher, self.erfahren = set(), {}
        self.faden = None               # {art, ding, ...}: worum es eben ging
        self.offen = None               # Frage an es
        self.eben = None                # was es eben geantwortet hat
        self.fragen = {}                # allgemeine Fragen, bei denen nur der Blick sagt, worum es geht: {worte: [anzahl, profil]}
        self.lohnt, self.leute = [2.0, 2.0], {}     # hat Fragen etwas gebracht; wer redet gern mit ihm
        self.naehe = 0.0                # wie sehr es sich nach jemandem sehnt
        self.mein = None                # was es eben von sich aus gefragt hat
        self._pr, self._nz, self._gr = {}, (-1, {}), -1
        self.mich, self.gestellt = Tafel(2.0), Tafel(2.0)       # Worte, wenn mit ihm etwas geschieht; Wort einer Frage -> nach wessen Taten?
        self.schafft = {}               # fähigkeit -> so oft entstand dabei etwas Neues
        self.spanne = {}                # wort für eine lage -> so lagen die Dinge, wenn es fiel
        self.steht_fuer = {}            # (rolle im rahmen) -> {wort: anzahl}

    # --- Hilfen ---------------------------------------------------------------------

    def _enge(self, wort):
        """Worüber sagt das Wort etwas? {eigenschaft: 0 bis 1}"""
        b = self.w.bild.get(wort)
        if not b:
            return {}
        n = b[0]
        alt = self._pr.get(wort)
        if alt and alt[0] == self.nr // 200:
            return alt[1]
        g, W = self._grund, self.w
        aus = {k: 1 - W._vermute(W._oft(b, k), b[1].get(k, 0.0), b[2].get(k, 0.0), *g[k])[0][0] for k in AUSSEN if k in g and W._oft(b, k) >= 1}
        self._pr[wort] = self.nr // 200, aus
        return aus

    def _frisch(self):
        """Was es sich zu Worten und Dingen zurechtgelegt hat, gilt eine Weile, dann denkt es neu darüber nach"""
        if self._nz[0] != self.nr // 100:
            self._nz = self.nr // 100, {}
        return self._nz[1]

    def _ganz(self, wort):
        """So gut passt das Wort auf das, was es meint"""
        z = self._frisch()
        if wort not in z:
            b = self.w.bild.get(wort)
            z[wort] = self.w._passt(wort, [{k: x / n for k, x in b[1].items() if (n := self.w._oft(b, k))}], self._grund)[0] if b else 0.0
        return z[wort]

    def _ohne_ort(self, ding):
        return {k: v for k, v in self.w._aussehen(ding, self.wer).items() if k not in ORT}

    def _name_passt(self, wort, ding):
        """Wie gut passt das Wort auf das Aussehen, gleich wo es liegt?"""
        if self.w.NAMEN and (wen := self.w.namen.wen(wort)):       # ein Name passt auf einen, gleich wie er aussieht
            return 6.0 if ding in wen else -6.0
        z, k = self._frisch(), (wort, ding, ding == self.wer)
        if k not in z:
            z[k] = self.w._passt(wort, [self._ohne_ort(ding)], self._grund)[0] if self._ganz(wort) > .5 else 0.0
        return z[k]

    def _gleichartig(self, a, b):
        x, y = self.w.eigen.get(a, {}), self.w.eigen.get(b, {})
        return a != b and bool(x) and bool(y) and sum((x.get(k, 0) - y.get(k, 0)) ** 2 for k in FORM) < .12

    def _bezug(self, ding, faden):
        if not faden or not faden.get("ding"):
            return "neu"
        return "eben" if ding == faden["ding"] else "gleiches" if self._gleichartig(ding, faden["ding"]) else "neu"

    def _alter(self, t):
        d = self.nacht - t["nacht"]
        if d == 0:
            return "eben" if self.nr - t["nr"] <= 3 else "heute"
        return "gestern" if d == 1 else "früher"

    def _tag(self, t):
        """Nach wie vielen Nächten? Gezählt, bis es zu lange her ist"""
        return min(2, self.nacht - t["nacht"])

    def _rolle(self, wer, antwortet, fragt):
        return SELBST if wer == antwortet else DU if wer == fragt else wer

    # --- Erleben ----------------------------------------------------------------------

    def sieh(self, w):
        self.gefuehle = dict(w.get("gefuehle") or {})
        self.da = [d for d in (w.get("eigenschaften") or {}) if d != ICH and "weite" not in self.w.eigen.get(d, {})]

    def _zustand(self):
        if not self.gefuehle:
            return None
        k = max(sorted(self.gefuehle), key=self.gefuehle.get)
        return k if self.gefuehle[k] > self.NOT + .05 else "nichts"

    def erlebe(self, vor, h, ok, ereignisse, nach, nr, grund=None, bitte=False):
        """Nach worte.erlebe: was geschah und was dabei gesprochen wurde"""
        if self.ZAHLEN and not self.w.reihe:
            self.w.reihe = self.zahlen.reihe
        self.nr = nr
        if nr // 20 != self._gr:
            self._gr, self._grund = nr // 20, self.w._grund()
        self.wer = None
        verb, _, arg = h.partition(":")
        gefuehl_vor = dict(vor.get("gefuehle") or {})
        self.vorher = set(vor.get("eigenschaften") or {})
        self.sieh(nach)
        self.umgeraeumt = len([d for d in self.da if d not in self.vorher]) > 1
        self.naehe = min(1.0, self.naehe + .01)
        if arg and verb != self.faehigkeit and verb in self.w.faehig and verb not in ("geh", "geh_hin"):
            hand = next(iter(vor.get("inventar") or {}), None)
            x, y = (hand, arg) if self.w.faehig[verb].get("haelt") else (arg, None)
            if x and (ok or grund):
                not_ = max(sorted(gefuehl_vor), key=gefuehl_vor.get) if gefuehl_vor else None
                hilft = verb in self.hilft_gegen and not_ in self.hilft_gegen[verb] and gefuehl_vor[not_] > .3
                neu = [d for d in self.da if d not in (vor.get("eigenschaften") or {})]
                if ok and x not in (nach.get("eigenschaften") or {}) and len(neu) == 1:       # aus dem einen wurde ein anderes
                    x = neu[0]
                    self.schafft[verb] = self.schafft.get(verb, 0) + 1
                self._tat(verb, x, y, ICH, ok, grund if not ok else "bitte" if bitte else not_ if hilft else None)
        for e in ereignisse:
            d = e.get("daten") or {}
            if e["art"] == "geschlafen":
                self._tat("schlafe", ICH, None, ICH, True, "müde")
                self.nacht += 1
                self.faden = None
            elif e["art"] == "gehoert":
                self._hoere(d)
        self.eben = None if self.eben and self.eben["nr"] < nr - 1 else self.eben

    hilft_gegen = {}

    def _tat(self, v, x, y, wer, ok=True, grund=None, her="erlebt"):
        self.taten.append({"nacht": self.nacht, "nr": self.nr, "v": v, "x": x, "y": y, "wer": wer, "ok": ok, "grund": grund, "her": her})
        del self.taten[:-self.MERKT]

    def _folge(self, worte):
        for a, b, c in zip([None, ANFANG, *worte], [ANFANG, *worte], [*worte, ENDE]):
            d = self.nach.setdefault(b, {})
            d[c] = d.get(c, 0) + 1
            if a:
                d = self.nach2.setdefault((a, b), {})
                d[c] = d.get(c, 0) + 1
        for x in worte:
            self.zahl[x] = self.zahl.get(x, 0) + 1

    def _hoere(self, d):
        worte, wer, art, blick = list(d["worte"]), d.get("wer"), d.get("melodie"), d.get("blick")
        self.wer, self.danach = wer, list(d.get("danach") or ())
        self.sprecher.add(wer)
        if art == "zaehlen":
            self.zahlen.hoere_zaehlen(worte[-1], bool(d.get("erstes")))
            return
        self.zahlen.eben = None
        if self.sprachteil and worte and art != "tadel":
            self._hoer_mit(worte, art)
        t = d.get("gesehen")
        if art == "bitte" and self.ZAHLEN:
            self.zahlen.hoere_bitte(worte)
        if art in ("zeigen", "warnung", "bericht", "antwort", "erzaehlen", "bitte"):
            self._folge(worte)
        if art in ("zeigen", "antwort") and blick and blick != ICH:     # da geht es um ein Ding, nicht um es selbst
            self.mich.dazu([w for w in worte if not self._ist_name(w)] or worte, False)
        if art == "bericht" and t and t[1] and t[1] != ICH:
            self._tat(*t, d.get("tut") or wer)
        elif art == "erzaehlen":
            if t:
                if t[1] in self.da and t[1] not in self.vorher and not self.umgeraeumt:
                    self.schafft[t[0]] = self.schafft.get(t[0], 0) + 1
                self._tat(*t, d.get("tut") or wer)
            self._geschichte(worte, wer, bool(t or d.get("jetzt") and self.taten), blick)
        elif art == "anteil":
            if self.mein:
                self._erfolg(wer, True)
            else:
                self._lerne_gefuehl(worte)
        elif art == "abwehr":
            self._erfolg(wer, False)
        elif art == "frage" and "an" in d:
            q = {"worte": worte, "wer": wer, "an": d["an"], "blick": blick, "nr": self.nr}
            if d["an"] == ICH:
                self.offen = q
            else:
                self.belauscht = q
        elif art == "antwort":
            fuer_mich = d.get("fuer") == ICH
            q = self.letzte if fuer_mich else self.belauscht if self.belauscht and self.belauscht["an"] == wer else None
            if self.mein and d.get("an") == ICH and not fuer_mich:
                self._belehrt(worte, wer, blick)
            elif d.get("gesehen"):
                self._lerne_wunsch(d["gesehen"][1])
            elif q:
                self.paar = q, worte
                self._lerne_paar(q, worte, blick, ICH if fuer_mich else wer)
        elif art == "lob" and self.eben:
            e, self.eben = self.eben, None
            self._lerne_paar(e["frage"], e["worte"], e["inhalt"].get("ding"), ICH, sicher=e["inhalt"])
        elif art == "tadel" and self.eben:      # vielleicht war gar nicht danach gefragt
            e, self.eben = self.eben, None
            if e["inhalt"]["art"] != "zahl":
                self.fragt.weg(self._klingt(e["frage"]["worte"]), e["inhalt"]["art"], .2)

    belauscht = letzte = paar = thema = None

    @property
    def zahlen(self):
        if not self.__dict__.get("_zahlen"):
            from .zaehlen import Zaehlen
            self._zahlen = Zaehlen(self)
        return self._zahlen

    # --- Lernen aus Gesprächen -----------------------------------------------------------

    def _lerne_gefuehl(self, worte):
        if z := self._zustand():
            self.sagt[GEFUEHL].dazu(worte, z)

    @staticmethod
    def _klingt(worte):
        """Der Anfang eines Satzes fällt besonders auf, und kurze Sätze kennt es bald als Ganzes"""
        return [*worte, *([ANFANG + " ".join(worte) + ENDE] if len(worte) < 6 else []), ANFANG + worte[0], ANFANG + " ".join(worte[:2])]

    def _neue_worte(self, frage, antwort):
        """Was sagt die Antwort, das die Frage nicht schon sagte? Dazu zählt auch, was sie aus mehreren genannten Möglichkeiten auswählt"""
        neu = [w for w in antwort if w not in frage or self._ausgewaehlt(w, frage, antwort)]
        return neu or list(antwort)

    def _ausgewaehlt(self, w, frage, antwort):
        """Nennt die Frage noch ein Wort, das über dasselbe spricht, und die Antwort lässt es weg?"""
        e = self._enge(w)
        if self._ganz(w) < .8 or max(e.values(), default=0) < .6 or self._ist_name(w):
            return False
        return any(v not in antwort and self._ganz(v) > .8 and self._aehnlich(self._enge(v), e) > -1 for v in frage if v != w)

    def _profil_dazu(self, frage, worte):
        """worte: die Worte der Antwort, die etwas über das Ding sagen"""
        kl = list(dict.fromkeys(self._klingt(frage)))
        anfang = kl[-1]
        for w in worte:
            self.daneben[anfang] = .85 * self.daneben.get(anfang, 2.0) - .15 * self._aehnlich(self._enge(w), self._erwartet(frage) or {})
            e, bisher = self._enge(w), self._summe(kl)
            self.profil_n += 1
            for q in kl:
                p = self.profil.setdefault(q, {})
                for k in AUSSEN:
                    p[k] = p.get(k, 0.0) + .4 * (e.get(k, 0.0) - bisher[k]) / len(kl)

    def _summe(self, kl):
        return {k: sum(self.profil.get(q, {}).get(k, 0.0) for q in kl) for k in AUSSEN}

    def _erwartet(self, frage):
        """Worüber sagen die Antworten auf solche Fragen etwas?"""
        if not self.profil_n:
            return None
        return {k: min(1.0, max(0.0, v)) for k, v in self._summe(list(dict.fromkeys(self._klingt(frage)))).items()}

    def _aehnlich(self, enge, erwartet):
        return -sum((enge.get(k, 0.0) - erwartet.get(k, 0.0)) ** 2 for k in AUSSEN)

    def _lagen(self, worte, x):
        """(wie gut, anhaltspunkt, wort für die lage, wort für den anhaltspunkt), die beste Deutung als Ort neben etwas"""
        W, best = self.w, (0.0, None, None, None)
        if not W.lage_bild or not all(k in W.eigen.get(x, {}) for k in ORT):
            return best
        grund = W._grund(W.lage_alles)
        for l in self.da:
            if l == x or not (v := W._liegt(x, l)):
                continue
            namen = [(self._name_passt(w, l), w) for w in worte if self._ist_name(w)] or [(0.0, None)]
            n = max(namen)
            if n[0] < self.DINGLICH or self._name_passt(n[1], x) > n[0] - 2:
                continue
            for w in worte:
                if w != n[1] and (s := W._passt(w, [v], grund, W.lage_bild)[0]) > .3:
                    if self._beschreibt(w) and self._name_passt(w, l) > self._ganz(w) - 1:
                        s -= 2          # "neben der großen": das sagt wohl eher, wie der Anhaltspunkt aussieht
                    if s + min(n[0], 6) > best[0]:
                        best = s + min(n[0], 6), l, w, n[1]
        return best

    def _platz_passt(self, w, x):
        """Sagt das Wort, wo im Zimmer x ist ("oben"), ohne etwas anderes zu nennen? Wie gut passt es, oder None"""
        z, k = self._frisch(), ("platz", w, x, self.nr)
        if k not in z:
            z[k], ganz = None, self._ganz(w)
            e = self._enge(w)
            if ganz > 1.5 and max(e.get(o, 0) for o in ORT) > .6 and ganz - self._name_passt(w, x) > 1.5:
                hier = self.w._passt(w, [self.w._aussehen(x, self.wer)], self._grund)[0]
                z[k] = hier if hier > ganz - 1 else None
        return z[k]

    def _tat_wert(self, worte, t, fragt, antwortet, frage=()):
        """Wie gut beschreiben diese Worte dieses Ereignis?"""
        s = self.sagt[TAT].wert(worte, t["v"]) + self.sagt[ZEIT].wert(worte, self._alter(t))
        s += self.sagt[WER].wert(worte, self._rolle(t["wer"], antwortet, fragt))
        for d in (t["x"], t["y"]):
            if d and d in self.w.eigen and d != ICH:
                s += max(0.0, max(self._hier_name(w, d) for w in worte)) if worte else 0.0
        return s

    def _hier_name(self, w, d):
        return min(6.0, self._name_passt(w, d)) if self._ist_name(w) else 0.0

    def _benutzt(self, w):
        """Wie oft hörte es das Wort in einer Antwort als Namen oder Eigenschaft eines Dings?"""
        return sum(self.steht_fuer.get(k, {}).get(w, 0) for k in ("ding", "anhalt"))

    def _ist_name(self, w):
        """Meint es ein Ding, also die ganze Form, nicht nur eine Eigenschaft? "sie" passt auch auf vieles, sagt aber über die Form wenig"""
        if self._ganz(w) <= self.DINGLICH or self.in_antwort.get(w, 0) >= 10 and self._benutzt(w) < .2 * self.in_antwort[w]:
            return False
        e = self._enge(w)
        return sum(e.get(k, 0) for k in FORM) / len(FORM) >= .5

    def _finde_tat(self, worte, fragt, antwortet, taten=None, frisch=.002):
        """-> (abstand zum zweitbesten, ereignis, wert)"""
        best = [(-math.inf, None)]
        gesehen = set()
        for t in reversed((taten if taten is not None else self.taten)[-280:]):
            k = t["v"], t["x"], t["y"], t["wer"], self._alter(t), t["ok"]
            if k in gesehen:
                continue
            gesehen.add(k)
            best.append((self._tat_wert(worte, t, fragt, antwortet) - frisch * (self.nr - t["nr"]) - (0 if t["ok"] else 1.0), t))
        best.sort(key=lambda x: -x[0])
        return best[0][0] - (best[1][0] if len(best) > 1 else 0), best[0][1], best[0][0]

    def _geschichte(self, worte, wer, dabei, blick):
        """Jemand erzählt, was geschah"""
        if dabei:
            t = self.taten[-1]
        elif blick:                     # es geht um das, was da ist: wer hat es gemacht?
            t = next((t for t in reversed(self.taten) if t["x"] == blick and t["ok"]), None)
        else:
            _, t, s = self._finde_tat(worte, None, wer)
            dinge = [d for d in (t["x"], t["y"]) if d and d != ICH] if t else []
            if t and dinge and max(self._hier_name(w, dinge[0]) for w in worte) < self.DINGLICH:
                t = None
            if not t or s < 3:
                self._gehoert(worte, wer)
                return
            if t["x"] == ICH and self._welche_tat(worte)[1] != t["v"]:
                self._gehoert(worte, wer)
                return
        if not t:
            return
        self._merke_satz(worte, t, SELBST if t["wer"] == wer else DU if t["wer"] == ICH else "wer")
        self.mich.dazu([w for w in worte if not self._ist_name(w)] or worte, ICH in (t["x"], t["y"]) and t["wer"] != ICH)
        alle = [w for w in worte if not self._ist_name(w)] or worte
        # Wird nur über das Ding geredet, sagen Worte, die in jeder Antwort fallen ("das ist"), nichts über die Tat
        self.sagt[TAT].dazu([w for w in alle if dabei or not blick or self.in_antwort.get(w, 0) < 30], t["v"])
        self.sagt[ZEIT].dazu(alle, self._alter(t))
        self.sagt[WER].dazu(worte, SELBST if t["wer"] == wer else DU if t["wer"] == ICH else t["wer"])

    wiewort = {}                    # was davor stand -> {Wort fürs Aussehen: wie oft}
    WIE = .7                        # so gut muss ein Wort zum Aussehen passen
    wiebei = {}                     # Wort fürs Aussehen -> bei welchen Dingen es fiel
    WIE_GANZ = 7.0                  # "roten" meint etwas ganz Bestimmtes, "den" nicht
    WIE_TREFF = .65                 # so nah muss das Ding an dem sein, was das Wort sonst meint
    WIE_SAGT = 3.0                  # und so gut, damit er es selbst sagt
    danach = ()                     # was nach einer Sprechpause noch kam
    grundwort = {}
    zeitwort = {}
    VERDACHT = 7            # so viel genügt, um es lieber nicht zu sagen
    ZEITWORT = 10           # ab so viel mehr als Zufall gilt ein Wort als Zeitwort
    sprachteil = ()                 # was mithört, wie man Gedanken in Worte fasst

    def _nenne(self, x):
        """Der Name, aber kein Wort, das selbst nur vor Namen steht ("dem" vor "hund")"""
        n = self._name(x)
        d = self.nach.get(n) or {}
        namen = {w: k for w, k in d.items() if w != ENDE and self._ist_name(w)}
        if n and sum(namen.values()) > .5 * sum(d.values()):
            n = max((w for w in namen if self._name_passt(w, x) > self._ganz(w) - 2), key=lambda w: (self._name_passt(w, x), namen[w]), default=None)
        return n

    def _anzeichen(self, tafeln, worte, ab=None):
        """Wofür stehen die Worte? Verglichen wird nur bei gleicher Tat und gleicher Person, sonst hielte es "habe" für ein Wort wie "eben" """
        aus = []
        for w in dict.fromkeys(worte):
            o, e = {}, {}               # wie oft fiel w bei diesem Wert, und wie oft wäre es durch Zufall?
            for Z in tafeln.values():
                if d := Z.je.get(w):
                    n, m = sum(Z.alle.values()), sum(d.values())
                    for a, x in Z.alle.items():
                        o[a], e[a] = o.get(a, 0.0) + d.get(a, 0.0), e.get(a, 0.0) + m * x / n
            best = max((((o[a] - e[a]) ** 2 / e[a], a) for a in sorted(o) if o[a] > e[a] > 0), default=(0, None))
            if best[0] > (ab or self.ZEITWORT):
                aus.append(best[1])
        return aus

    def _zeiten(self, worte):
        """Welche Zeiten nennen die Worte?"""
        return self._anzeichen(self.zeitwort, worte)

    def _gruende(self, worte):
        """Welche Gründe nennen die Worte?"""
        return [g for g in self._anzeichen(self.grundwort, worte) if g != "-"]

    def _in_worte(self, t, rolle):
        """Der Sprachteil sucht Worte für ein Ereignis -> Worte oder None"""
        netz = next((x for x in self.sprachteil if hasattr(x, "sage")), None)
        g = netz and self._gedanke(t, rolle)
        if not g:
            return None
        if g["wann"] == "früher" or rolle == SELBST and g["wann"] == "eben":
            g["wann"] = None                # dafür hat noch niemand ein Wort gesagt; eben Getanes sieht jeder
        a = self._suche(netz, g)
        return self._setze_ein(g, a[0], self._nenne(t["wer"]) if rolle == "wer" else None) if a else None

    def _suche(self, netz, g):
        """Erst mit allem, was es dazu weiß, sonst mit weniger -> (satz mit Plätzen, wie sicher) oder None. g behält, was es wirklich sagt."""
        kennt = self._wie_wort(g["aussehen"], self._wie_worte(self.wiebei))[0] > self.WIE_SAGT
        voll = g["grund"]
        nie = () if g["wann"] else {w for w in netz.worte if w[0] not in "{<>" and self._anzeichen(self.zeitwort, [w], self.VERDACHT)}      # ohne Zeit im Gedanken auch kein "gestern"
        for wie, grund in dict.fromkeys((("+", voll), (None, voll), ("+", None), (None, None))):
            if wie and not kennt:
                continue
            g["wie"], g["grund"] = wie, grund
            a = netz.sage(g, lambda s: self.hoert_sich(g, s), nie=nie)
            if a and a[1] > .5:
                return a
        return None

    def hoert_sich(self, g, satz):
        """Er hört sich selbst zu, bevor er spricht: Versteht er den Satz so, wie er ihn meint?"""
        if any(w[0] != "{" and self._ist_name(w) for w in satz):
            return False                    # da käme etwas vor, an das er gar nicht denkt
        if self._wie_worte(satz):
            return False                    # eine Farbe, die er nur nachplappert
        worte = [w for w in satz if w[0] != "{"]
        T, d = self.sagt[TAT], dict.fromkeys(worte)
        klar = {v: (round(max((T.eins(w, v) for w in d), default=0.0), 1), sum(max(0.0, T.eins(w, v)) for w in d)) for v in sorted(T.alle)}
        if g["v"] not in klar or klar[g["v"]] < max(klar.values()) or klar[g["v"]][0] < 1:
            return False                    # das deutlichste Wort zählt: "gegeben" wiegt mehr als "hast" und "heute" zusammen
        if not g["wann"] and self._anzeichen(self.zeitwort, worte, self.VERDACHT):
            return False                    # er wollte gar nicht sagen, wann: Da genügt schon der Verdacht
        for a in self._zeiten(worte):
            if a != g["alter"] and not (a == "heute" and g["alter"] == "eben"):
                return False                # "gestern", obwohl es heute war
        gr = self._gruende(worte)
        if g.get("grund") not in (gr or [None]) or len(set(gr)) > 1:
            return False                    # ein anderer Grund, oder er wollte einen nennen und tut es nicht
        if "{wie}" in satz:
            w = self._setze_ein(g, satz)
            wort = w and w[satz.index("{wie}")]
            gut = self._wie_wort(g["aussehen"], [wort])[0] if w else 0.0
            if w and gut < self.WIE_TREFF * self._ganz(wort):
                return False                # "weiß" ist nur das nächstbeste: Dann sagt es lieber keine Farbe
            if gut < self.WIE_SAGT or gut < self._wie_wort(g["aussehen"], self._wie_worte(self.wiebei))[0] - self.WIE_SAGT:
                return False                # er wüsste ein viel besseres Wort, kennt es hier aber nicht
        if satz.count(satz[0]) > 1:
            return False                    # "du hast du": zweimal gesagt, wer es war
        r = {k: self.sagt[WER].eins(satz[0], k) for k in (SELBST, DU)}
        if satz.count(max(worte, key=lambda w: T.eins(w, g["v"]))) > 1:
            return False                    # "gegeben gegeben"
        return g["wer"] not in r or r[g["wer"]] == max(r.values()) > 0

    def _gedanke(self, t, rolle):
        """Ein Ereignis als Gedanke mit den eigenen Worten für die Dinge, oder None"""
        if not t["ok"] or ICH in (t["x"], t["y"]) or t["v"] == "schlafe":
            return None
        x, y = self._nenne(t["x"]), self._nenne(t["y"]) if t["y"] else None
        return {"v": t["v"], "wer": rolle, "wann": self._alter(t), "alter": self._alter(t), "grund": t["grund"], "warum": t["grund"] or "-", "aussehen": t["x"], "wie": None, "ding": x, "ziel": y} if x and (y or not t["y"]) else None

    def _wie_wort(self, x, worte):
        """Welches der Worte beschreibt am besten, wie das Ding aussieht? -> (wie gut, wort)"""
        da = [w for w in dict.fromkeys(worte) if w in self.w.bild and not self._ist_name(w)]
        if x not in self.w.eigen or not da:
            return 0.0, None
        return max((self.w._passt(w, [self._ohne_ort(x)], self._grund)[0], w) for w in da)

    def _wie_worte(self, worte):
        """Welche der Worte sagen, wie etwas aussieht?"""
        return [w for w in worte if w[0] != "{" and len(self.wiebei.get(w, ())) >= 3 and self._ganz(w) > self.WIE_GANZ and sum(self.wiewort.get(w, {}).values()) < 3]     # "dem" steht selbst vor solchen Worten

    def _setze_ein(self, g, satz, wer=None):
        """Der Satz mit Plätzen -> Worte. Für das Aussehen nimmt es ein Wort, das nach demselben Wort davor schon fiel ("den roten", "die rote")"""
        aus = []
        for w in satz:
            if w == "{wie}":
                w = self._wie_wort(g["aussehen"], self._wie_worte(self.wiewort.get(aus[-1] if aus else "", ())))[1]
                if not w:
                    return None
            aus.append({"{ding}": g["ding"], "{ziel}": g["ziel"], "{wer}": wer}.get(w) or w)
        return aus

    def _hoer_mit(self, worte, art):
        """Auch was es nicht als Ereignis erkennt, zeigt, wie man über ein Ding spricht"""
        namen = [w for w in dict.fromkeys(worte) if self._ist_name(w)]
        if len(namen) == 1 and worte.count(namen[0]) == 1:
            for s in self.sprachteil:
                s.hoere({"v": f"#{art}", "wer": None, "wann": None, "ding": namen[0], "ziel": None}, ["{ding}" if w == namen[0] else w for w in worte])
        elif len(namen) == 2 and all(worte.count(n) == 1 for n in namen):      # "gib dem hund den ball": Womit tut man etwas, und wer oder was ist das Ziel?
            z = {n: sum((t["y"] is not None and self._name_passt(n, t["y"]) > self._ganz(n) - 1) - (t["x"] != ICH and self._name_passt(n, t["x"]) > self._ganz(n) - 1)
                        for t in self.taten[-120:]) for n in namen}
            ziel, ding = max(namen, key=z.get), min(namen, key=z.get)
            if z[ziel] > z[ding]:
                for s in self.sprachteil:
                    s.hoere({"v": f"#{art}", "wer": None, "wann": None, "ding": ding, "ziel": ziel}, ["{ding}" if w == ding else "{ziel}" if w == ziel else w for w in worte])

    def _merke_satz(self, worte, t, rolle):
        if not self.sprachteil or not (g := self._gedanke(t, rolle)):
            return
        if any(w not in g.values() and self._ist_name(w) for w in worte if rolle != "wer"):
            return                      # da ist noch von etwas die Rede, das nicht im Gedanken steht
        rest = [w for w in worte if w not in (g["ding"], g["ziel"])]
        self.zeitwort.setdefault((rolle, t["v"]), Zeichen()).dazu(rest, g["alter"])
        self.grundwort.setdefault((rolle, t["v"]), Zeichen()).dazu([*rest, *self.danach], g["warum"])
        if g["grund"] not in self._gruende([*rest, *self.danach]):
            g["grund"] = None               # der Satz sagt nicht, warum
        if not self._zeiten(worte):
            g["wann"] = None                # der Satz sagt nicht, wann es war
        satz = list(worte)
        for k in ("ding", "ziel"):
            if g[k]:
                if satz.count(g[k]) != 1:
                    return
                satz[satz.index(g[k])] = "{" + k + "}"
        if rolle == "wer":
            if not (n := self._name(t["wer"])) or satz.count(n) != 1:
                return
            satz[satz.index(n)] = "{wer}"
        i = satz.index("{ding}")
        if i > 1 and satz[i - 1][0] != "{" and self._wie_wort(t["x"], [satz[i - 1]])[0] > self.WIE:
            d = self.wiewort.setdefault(satz[i - 2], {})
            d[satz[i - 1]] = d.get(satz[i - 1], 0) + 1
            self.wiebei.setdefault(satz[i - 1], set()).add(g["ding"])
            if self._wie_worte([satz[i - 1]]):
                g["wie"], satz[i - 1] = "+", "{wie}"
        satz += self.danach
        for s in self.sprachteil:
            s.hoere(g, satz)

    def _welche_tat(self, worte):
        """Welche Tat beschreiben die Worte zusammen? Worte wie "dich" fallen bei allem, was mit ihm geschieht, und zählen weniger"""
        T = self.sagt[TAT]
        g = {w: .6 if self.mich.wert([w], True) >= .7 else 1.0 for w in dict.fromkeys(worte)}
        return max(((sum(x * max(0.0, T.eins(w, v)) for w, x in g.items()), v) for v in sorted(T.alle)), default=(0.0, None))

    def _gehoert(self, worte, wer):
        """Davon weiß es selbst nichts: Es merkt sich, was ihm erzählt wurde, als gehört, nicht als erlebt"""
        T, v = self.sagt[TAT], self._welche_tat(worte)[1]
        if not v or T.wert(worte, v) < 1:
            return
        rollen = {r: self.sagt[WER].wert(worte, r) for r in self.sagt[WER].alle}
        r = max(sorted(rollen), key=rollen.get, default=None)
        dinge = [(max(self._hier_name(w, d) for w in worte), d) for d in self.da if d != wer]
        x = ICH if r != DU and self._meint_mich(worte) else max(dinge)[1] if dinge and max(dinge)[0] > self.DINGLICH and T.wert(worte, v) > 2 else None
        if x and r:
            self._tat(v, x, None, wer if r == SELBST else ICH if r == DU else r, her="gehört")

    def _meint_mich(self, worte):
        """'dich', 'mich': Worte, die fallen, wenn mit ihm etwas getan wird"""
        def immer(d):
            return d.get(True, 0) >= 3 and d[True] > 1.5 * d.get(False, 0)
        return any(self.mich.wert([w], True) > .7 and immer(self.mich.je[w]) for w in worte if not self._ist_name(w))

    def _arten_der_antwort(self, q, a, x):
        """{art: (wie gut erklärt sie diese Antwort, wert)}"""
        neu, fragt, an = self._neue_worte(q["worte"], a), q["wer"], q["an"]
        aus, wert = {}, {GEFUEHL: self._zustand() if an == ICH else None}
        if self.w.NAMEN and (n := self._welcher_name(q, neu)):
            aus[HEISST] = 6.5, n
        e = None
        if x and x in self.w.eigen:
            e, best = self._erwartet(q["worte"]), None
            for w in neu:               # Welches Wort beschreibt es? Eins, das passt und von dem spricht, wonach solche Fragen sonst fragen
                if self._ganz(w) > .8 and (hier := self._name_passt(w, x)) > .6 * self._ganz(w) and max(self._enge(w).values(), default=0) > .6:
                    g = min(4.0, hier) + (self._aehnlich(self._enge(w), e) if e else 0.0)
                    if best is None or g > best[0]:
                        best = g, w, min(4.0, 2 + hier)
            if best:
                aus[SEHEN] = best[2], best[1]
            l = self._lagen(neu, x)
            if l[1]:
                aus[LAGE] = min(l[0], 10.0), l
            elif not any(self._ist_name(w) for w in neu) and (orte := [(s, w) for w in neu if (s := self._platz_passt(w, x)) is not None]):
                aus[LAGE] = min(5.0, 2 + max(orte)[0]), (max(orte)[0], None, max(orte)[1], None)
            u = self._urteil(q, x)
            if u is not None:
                wert[STIMMT] = u
        if x and (t := next((t for t in reversed(self.taten) if t["x"] == x and t["ok"] and self._macht(t)), None)):
            wert[WER] = self._rolle(t["wer"], an, fragt)
        _, t, s = self._finde_tat(q["worte"], an, fragt)
        if t and s > 3 and not self._nennt_zeit(q["worte"]):
            wert[ZEIT] = self._tag(t) if t["ok"] else None
        _, t, s = self._finde_tat(q["worte"], an, fragt, [t for t in self.taten[-30:] if t["grund"] and t["wer"] == an][-6:], .3)
        if t:
            wert[GRUND] = t["grund"]
        for k, v in wert.items():
            if v is not None:
                aus[k] = max(self._zeigt(k, w, v, q["worte"]) for w in neu), v
        w = aus.get(SEHEN, (0, None))[1]
        if w and STIMMT in aus and self.steht_fuer.get("ding", {}).get(w, 0) >= max(3, .4 * self.in_antwort.get(w, 0)):
            del aus[STIMMT]             # wer beschreibt, wie es ist, sagt nicht ja oder nein
        ab, t, s = self._finde_tat(a, fragt, an)
        if t and LAGE not in aus and any(self._hier_name(w, t["x"]) >= self.DINGLICH and self._benutzt(w) >= 2 for w in a if t["x"] != ICH) and max((self.sagt[TAT].sicher(w, t["v"]) for w in a if not self._ist_name(w)), default=0) > 2:
            aus[TAT] = min(s, 14.0), t
        return aus

    def _welcher_name(self, q, worte):
        """Nennt die Antwort den Namen dessen, auf den gezeigt wird, der antwortet oder der fragt? -> (wer, name)"""
        for rolle, k in (("blick", q["blick"]), (SELBST, q["an"]), (DU, q["wer"])):
            if k and (rolle == "blick" or not q["blick"]):
                for w in worte:
                    if k in self.w.namen.wen(w):
                        return rolle, w
        return None

    def _nach_wem(self, q):
        """Nach wessen Namen ist gefragt? -> rolle"""
        if q["blick"]:
            return "blick"
        t = self.__dict__.get("wessen")
        c = t.chancen(q["worte"]) if t and t.alle else {}
        return max(sorted(c), key=c.get) if c else SELBST

    def _zeigt(self, k, w, v, frage):
        """Sagt w, welcher Wert gilt? Das muss unter Fragen, die gleich anfangen, so sein: Wer immer nur nach eben gefragt wird, dessen
        Antworten sagen nichts über die Zeit"""
        t = self.antw.get((k, frage[0]))
        return t.sicher(w, v) if t else 0.0

    def _nennt_zeit(self, worte):
        """Wer selbst "gestern" sagt, fragt nicht nach dem Wann"""
        Z = self.sagt[ZEIT]
        return len(Z.alle) > 1 and max((Z.sicher(w, x) for w in worte for x in Z.alle), default=0) > 4 and max(Z.wert(worte, x) for x in Z.alle) > 2.5

    def _macht(self, t):
        """Entstand das Ding dabei? Dann gab es vorher keine Tat damit"""
        return self.schafft.get(t["v"], 0) >= 2

    def _urteil(self, q, x):
        """Stimmt, was die Frage über x sagt? True, False oder None (sagt nichts darüber)"""
        if self._zustand() and q["an"] == ICH and not q["blick"]:
            z = [(self.sagt[GEFUEHL].wert([w], g), g) for w in q["worte"] for g in self.gefuehle]
            if z and max(z)[0] > 1.5:
                return self.gefuehle[max(z)[1]] > self.NOT + .05
        if not x:
            return None
        schlecht, inhalt = 0.0, False
        for w in q["worte"]:
            ganz = self._ganz(w)
            if ganz > .8 and self.steht_fuer.get("ding", {}).get(w, 0) >= 3 and max(self._enge(w).get(k, 0) for k in (*FORM, "r", "g", "b", "größe")) > .6:
                inhalt = True
                schlecht = max(schlecht, (ganz - self._name_passt(w, x)) / min(4.0, .5 * ganz))
        return schlecht < 1.0 if inhalt else None

    def _fehlt(self, q):
        """Nennt die Frage ein Ding, das hier nicht zu finden ist?"""
        for w in q["worte"]:
            if self.w.NAMEN and (wen := self.w.namen.wen(w)):
                if not any(k in self.da or k == ICH for k in wen):
                    return True
                continue
            if sum(self.steht_fuer.get(k, {}).get(w, 0) for k in ("ding", "anhalt")) >= 3 and (g := self._ganz(w)) > self.DINGLICH and max(self._enge(w).get(k, 0) for k in FORM) > .6 and all(self._name_passt(w, d) < g - 4 for d in self.da):
                return True
        return False

    def _lerne_paar(self, q, a, blick, antwortet, sicher=None):
        """Eine Frage und die Antwort darauf"""
        if self.ZAHLEN and not q["blick"]:
            self.wer = q["wer"]
            self.zahlen.lerne(q["worte"], a, 2.0 if sicher else 1.0)
            if sicher and sicher["art"] == "zahl" or self.zahlen.antworte(q["worte"]) is not False:
                return
        q = {**q, "an": antwortet}
        self.wer = q["wer"]
        if self.w.NAMEN and not sicher and self.fragt.chancen(self._klingt(q["worte"])).get(HEISST, 0) > .5:      # nach einem Namen gefragt: Die Antwort nennt ihn
            k = {"blick": q["blick"], SELBST: antwortet, DU: q["wer"]}[self._nach_wem(q)]
            if k and k != ICH:
                for w in dict.fromkeys(a):
                    h = self.w.hiess.setdefault(w, {})
                    h[k] = h.get(k, 0) + 1
                self.w.namen.zeigt(a, k)
        self._folge(a) if sicher else None
        x = blick or q["blick"]
        unbekannt = self._fehlt(q)
        faden = self.faden
        moeglich = self._arten_der_antwort(q, a, x)
        bisher = {k: max(-3.0, math.log(p + 1e-9)) for k, p in self.fragt.chancen(self._klingt(q["worte"])).items()}      # wonach fragt so etwas sonst?
        if sicher:
            art, wert = sicher["art"], sicher.get("wert")
        else:
            art, (staerke, wert) = max(moeglich.items(), key=lambda m: min(m[1][0], 10.0 if m[0] == TAT else 6.0) + bisher.get(m[0], -3.0) if m[1][0] >= self.KLAR else -9 + m[1][0], default=(None, (0.0, None)))
            for w in dict.fromkeys(a):
                self.in_antwort[w] = self.in_antwort.get(w, 0) + 1
            if not unbekannt:           # es zählt bei allem mit, was es sein könnte
                for k in (STIMMT, ZEIT, WER, GRUND, GEFUEHL):
                    if k in moeglich:
                        self.antw.setdefault((k, q["worte"][0]), Zeichen()).dazu(self._neue_worte(q["worte"], a), moeglich[k][1])
            if staerke < self.KLAR:
                if unbekannt:
                    n, je = self.leer.setdefault(tuple(a), [0, {}])
                    self.leer[tuple(a)][0] = n + 1
                    for w in dict.fromkeys(q["worte"]):
                        je[w] = je.get(w, 0) + 1
                return
        kl, weiter = self._klingt(q["worte"]), False
        if faden and self.nr - faden["nr"] <= 2:
            # Nur was die Frage nicht schon selbst sagt, kommt aus dem, worum es eben ging
            allein = self.fragt.chancen(kl).get(art, 0) > .9
            if art == SEHEN and isinstance(wert, str) and faden["art"] == SEHEN and faden.get("profil"):
                eigen, eben = (self._aehnlich(self._enge(wert), {k: (p or {}).get(k, 0.0) for k in AUSSEN}) for p in (self._erwartet(q["worte"]), faden["profil"]))
                nochmal = None if abs(eigen - eben) < .3 else eben > eigen
            else:
                nochmal = art == faden["art"] and not allein
            if nochmal is not None:
                self.gleich.dazu(kl, nochmal)
            weiter = art == faden["art"] and self.gleich.chancen(kl).get(True, 0) > .5
            if x and art in (SEHEN, LAGE):
                self.bezug.dazu(q["worte"], self._bezug(x, faden))
        elif x and art in (SEHEN, LAGE):
            self.gleich.dazu(self._klingt(q["worte"]), False)
            self.bezug.dazu(q["worte"], "neu")
        if not weiter:
            self.fragt.dazu(kl, art)
        neu = self._neue_worte(q["worte"], a)
        erwartet = None
        if art == SEHEN:
            wort = wert if isinstance(wert, str) else None
            if wort:
                if not weiter:
                    self._profil_dazu(q["worte"], [wort])
                erwartet = self._enge(wort)
                if q["blick"] and not self._nennt_ding(q["worte"]):
                    f = self.fragen.setdefault(tuple(q["worte"]), [0, None])
                    f[0] += 1
            self._rahmen(art, a, {wort: "ding"} if wort else {})
        elif art == HEISST:
            self._rahmen((HEISST, wert[0]), a, {wert[1]: "ding"})
            if not q["blick"]:
                self.__dict__.setdefault("wessen", Deuter()).dazu(q["worte"], wert[0])
        elif art == LAGE and isinstance(wert, tuple):
            if wert[1] and x:
                self.spanne.setdefault(wert[2], []).append(self.w._liegt(x, wert[1]))
                del self.spanne[wert[2]][:-60]
            self._rahmen(*(((LAGE, wert[2]), a, {wert[2]: "lage", wert[3]: "anhalt"}) if wert[1] else (LAGE, a, {wert[2]: "platz"})))
        elif art == TAT:
            t = wert
            namen = {max(a, key=lambda w: self._hier_name(w, d)): s for d, s in ((t["x"], "ding"), (t["y"], "ziel")) if d and d in self.w.eigen and d != ICH}
            rest = [w for w in a if w not in namen]
            v = max(rest, key=lambda w: self.sagt[TAT].eins(w, t["v"]), default=None)
            self.sagt[TAT].dazu(rest, t["v"])
            self.sagt[WER].dazu([a[0]], self._rolle(t["wer"], antwortet, q["wer"]))
            if v and len(namen) == (2 if t["y"] else 1):
                self._rahmen((TAT, t["v"], self._rolle(t["wer"], antwortet, q["wer"]) if self._rolle(t["wer"], antwortet, q["wer"]) in (SELBST, DU) else "wer"), a, namen, t)
            r = self._rolle(t["wer"], antwortet, q["wer"])
            self._merke_satz(a, t, r if r in (SELBST, DU) else "wer")
            self.gestellt.dazu(q["worte"], (self._rolle(t["wer"], antwortet, q["wer"]) if t["wer"] in (antwortet, q["wer"]) else "wer"))
        if art == WER and x and (t := next((t for t in reversed(self.taten) if t["x"] == x and self._macht(t)), None)):
            self.sagt[TAT].dazu([w for w in q["worte"] if self._ganz(w) < self.DINGLICH], t["v"])
        if art not in (SEHEN, LAGE, TAT, WUNSCH, HEISST) and (sicher or self.fragt.chancen(self._klingt(q["worte"]))[art] > .3):
            s = self.saetze.setdefault((art, wert), {})
            s[tuple(a)] = s.get(tuple(a), 0) + (2 if sicher else 1)
            for w in dict.fromkeys(q["worte"][:2]):
                self.auf[w, tuple(a)] = self.auf.get((w, tuple(a)), 0) + 1
        self.faden = {"art": art, "ding": x, "profil": erwartet, "nr": self.nr, "worte": q["worte"]}

    def _nennt_ding(self, worte):
        return any(self._ist_name(w) for w in worte)

    def _lerne_wunsch(self, k):
        """Erst sagte jemand etwas, dann bekam er k: Das hatte er gewollt"""
        q, a = self.paar or (None, None)
        self.paar = None
        if not q or k not in self.w.eigen:
            return
        wort = max(a, key=lambda w: self._hier_name(w, k))
        if self._hier_name(wort, k) >= self.DINGLICH * .75:
            self.fragt.dazu(self._klingt(q["worte"]), WUNSCH)
            self._rahmen(WUNSCH, a, {wort: "ding"})

    def _rahmen(self, art, a, rollen, t=None):
        if not rollen or None in rollen or self._zu_lang(a):
            return
        r = tuple("{" + rollen[w] + "}" if w in rollen else w for w in a)
        for w, rolle in rollen.items():
            f = self.steht_fuer.setdefault(rolle, {})
            f[w] = f.get(w, 0) + 1
        d = self.rahmen.setdefault(art, {})
        d[r] = d.get(r, 0) + 1

    @staticmethod
    def _zu_lang(a):
        return len(a) > 9

    # --- Antworten -------------------------------------------------------------------

    def _wovon(self, q, faden):
        """Um welches Ding geht es? -> (ding oder None, wie sicher)"""
        if q["blick"]:
            return q["blick"], 1.0
        if self._meint_mich(q["worte"]):
            return ICH, 1.0
        werte = {}
        for d in self.da:
            s = sum(self._name_passt(w, d) for w in q["worte"] if self._ganz(w) > 1.5)
            if faden:
                s += 2 * self.bezug.wert(q["worte"], self._bezug(d, faden))
            werte[d] = s
        if not werte:
            return None, 0.0
        x = max(sorted(werte), key=werte.get)
        if faden and faden["ding"] in self.da and not self._nennt_ding(q["worte"]):
            b = {k: self.bezug.wert(q["worte"], k) for k in self.bezug.alle}
            if b and max(sorted(b), key=b.get) == "eben":
                return faden["ding"], .8
        if werte[x] < 1.0 or faden and werte.get(faden["ding"], -9) > werte[x] - .5 and not any(self._ist_name(w) for w in q["worte"]):
            return (faden["ding"], .6) if faden and faden["ding"] in self.da else (None, 0.0)       # nichts genannt: wohl noch dasselbe wie eben
        return x, 1 / sum(math.exp(min(0.0, s - werte[x])) for s in werte.values())

    def deute(self, q):
        """-> (art, wie sicher, faden der gilt oder None, geht es weiter wie eben?)"""
        faden = self.faden if self.FADEN and self.faden and q["nr"] - self.faden["nr"] <= 2 else None
        n = sum(self.fragt.alle.values())
        if n < 10:
            return None, 0.0, None, False
        kl = self._klingt(q["worte"])
        z = {a: math.log(p + 1e-9) for a, p in self.fragt.chancen(kl).items()}
        satz = self.fragt.kraft.get(ANFANG + " ".join(q["worte"]) + ENDE) if faden and self.GANZ else None
        if satz:                        # diesen Satz kennt es als Ganzes: Er heißt auch mitten im Gespräch dasselbe
            a = max(sorted(z), key=z.get)
            if a not in (faden["art"], SEHEN, LAGE) and math.exp(z[a]) >= self.SICHER and satz.get(a, 0) == max(satz.values()) > .1:
                return a, math.exp(z[a]), faden, False
        gleich = 0.0                    # wie wahrscheinlich fragt es nach demselben wie eben ("und der andere?")
        if faden and faden["art"] in z and len(self.gleich.alle) == 2:
            gleich = min(.98, max(.02, self.gleich.chancen(kl)[True]))
            for a in z:                 # auch wer nicht "und ..." sagt, kann noch einmal nach derselben Art fragen
                z[a] += math.log(max(gleich, 1 - gleich) if a in (faden["art"], SEHEN) else 1 - gleich)
        a = max(sorted(z), key=z.get)
        p = {k: math.exp(s - z[a]) for k, s in z.items()}
        p, zweite = 1 / sum(p.values()), max((v for k, v in p.items() if k != a), default=0.0)
        return a, max(p, min(p / .3, 1.0) * .8 / (1 + zweite)), faden, gleich > .5 and a == faden["art"]

    def denke(self, q):
        """-> {art, ding, wert, worte} oder None, wenn es die Antwort nicht weiß"""
        self.wer = q["wer"]
        if self.ZAHLEN and not q["blick"] and (z := self.zahlen.antworte(q["worte"])) is not False:
            self.sicher = 1.0
            return {"art": "zahl", "ding": None, "wert": z, "worte": list(z) if isinstance(z, tuple) else [z]} if z else None
        art, sicher, faden, weiter = self.deute(q)
        self.sicher = sicher
        if not art or sicher < self.SICHER or art in (SEHEN, LAGE) and self._fehlt(q):
            return None
        o = {"art": art, "ding": None, "wert": None}
        self.thema = art, None, None
        if art in (SEHEN, LAGE, WER, STIMMT):
            x, klar = self._wovon(q, faden)
            if art != STIMMT and (not x or klar < self.SICHER):
                return None
            o["ding"] = x
            e = art == SEHEN and (faden["profil"] if weiter and faden.get("profil") and self.daneben.get(self._klingt(q["worte"])[-1], 2.0) > .8 else self._erwartet(q["worte"]))
            self.thema = art, x, e or None
        if art == SEHEN:
            o["wert"] = self._wort_fuer(o["ding"], e, q["worte"])
            return {**o, "worte": [o["wert"]]} if o["wert"] else None
        if art == HEISST:
            rolle = self._nach_wem(q)
            k = {"blick": q["blick"], SELBST: ICH, DU: q["wer"]}[rolle]
            n = self.w.namen.name(k)
            satz = n and (self._fuelle((HEISST, rolle), {"ding": n}) or [n])
            return {**o, "ding": k, "wert": (rolle, n), "worte": satz} if n else None
        if art == LAGE:
            return self._sage_ort(o)
        if art == TAT:
            return self._sage_tat(o, q)
        if art == WUNSCH:
            k = self._will()
            satz = k and self._fuelle(WUNSCH, {"ding": self._name(k)}, k)
            return {**o, "ding": k, "worte": satz} if satz else None
        if art == STIMMT:
            o["wert"] = self._urteil(q, o["ding"])
        elif art == WER:
            t = next((t for t in reversed(self.taten) if t["x"] == o["ding"] and self._macht(t)), None)
            o["wert"] = self._rolle(t["wer"], ICH, q["wer"]) if t else None
        elif art == GEFUEHL:
            o["wert"] = self._zustand()
        elif art == ZEIT:
            _, t, s = self._finde_tat(q["worte"], ICH, q["wer"], [t for t in self.taten if t["ok"]])
            o["wert"] = self._tag(t) if t and s > 3 else None
        elif art == GRUND:
            _, t, s = self._finde_tat(q["worte"], ICH, q["wer"], [t for t in self.taten[-30:] if t["grund"] and t["wer"] == ICH][-6:], .3)
            o["wert"] = t["grund"] if t else None
        if o["wert"] is None:
            return None
        satz = self._spruch(art, o["wert"], q["worte"])
        if not satz and art == WER and o["wert"] in self.w.eigen and (name := self._name(o["wert"])):
            satz = [name]               # nach diesem Menschen hat noch niemand gefragt, aber wie er heißt, weiß es
        return {**o, "worte": satz} if satz else None

    def _spruch(self, art, wert, frage):
        """Was man auf solche Fragen sagt, wenn das gilt, und sonst nicht"""
        best, oft = None, max(self.saetze.get((art, wert), {0: 0}).values())
        for a, n in self.saetze.get((art, wert), {}).items():
            alle = sum(d.get(a, 0) for (b, _), d in self.saetze.items() if b == art)
            s = math.log(n / (n + 2)) + 2 * math.log(n / alle) + .1 * math.log(n) + math.log((max(self.auf.get((w, a), 0) for w in frage[:2]) + .3) / (n + .3)), a
            if n >= max(2, .2 * oft) and (best is None or s > best):
                best = s
        return list(best[1]) if best else None

    def _nur_hier(self, x):
        """Ein Wort, das fast nur fiel, wenn auf dieses Ding oder eines von gleicher Form gezeigt wurde: So heißt es wohl, auch wenn es erst
        einmal fiel"""
        z, k = self._frisch(), ("nur", x)
        if k not in z:
            art = {d for d in self.w.eigen if d == x or self._gleichartig(d, x)}
            best = max(((sum(n for d, n in h.items() if d in art) / sum(h.values()), sum(h.values()), w) for w, h in self.w.hiess.items() if h and not art.isdisjoint(h)), default=(0, 0, None))
            z[k] = best[2] if best[0] > .8 else None
        return z[k]

    def _fragt_namen(self, erwartet):
        """Sind die Worte, die solche Fragen sonst beantworten, Namen?"""
        w = max((w for w, n in self.steht_fuer.get("ding", {}).items() if n >= 3 and self._enge(w)), key=lambda w: self._aehnlich(self._enge(w), erwartet), default=None)
        return bool(w) and self._ist_name(w)

    def _wort_fuer(self, x, erwartet, frage=()):
        """Das Wort, das von x sagt, wonach gefragt ist"""
        if not erwartet:
            return None
        best = None
        ueblich = self.steht_fuer.get("ding", {})
        for w, n in ueblich.items():
            if n < max(3, .15 * self.in_antwort.get(w, 0), self.steht_fuer.get("lage", {}).get(w, 0)) or not (e := self._enge(w)):
                continue
            nah = self._aehnlich(e, erwartet)
            ganz, hier = self._ganz(w), self._name_passt(w, x)
            if ganz < .8 or ganz - hier > 3:
                continue
            s = 2 * nah + min(hier, 6.0) - 2 * (ganz - hier) + .3 * math.log(n + 1), w
            if best is None or s > best:
                best = s
        return best[1] if best and best[0] > -1 else self._nur_hier(x) if self._fragt_namen(erwartet) else None

    def _name(self, x):
        """Wie heißt es? Das Wort, das seine Form meint und zu ihm passt"""
        if self.w.NAMEN and x in self.w.wesen:
            if n := self.w.namen.name(x):
                return n
            nur = self.steht_fuer.get("ding", {})
        else:
            nur = None
        best = None
        for w, n in self.zahl.items():
            if n < 2 or (ganz := self._ganz(w)) < self.DINGLICH:
                continue
            if self._benutzt(w) < max(2, .15 * self.in_antwort.get(w, 0)) and x not in self.w.hiess.get(w, ()):
                continue                # nie so benutzt gehört
            if nur is not None and (nur.get(w, 0) < 3 or self.w.namen.wen(w)):
                continue
            e = self._enge(w)
            if sum(e.get(k, 0) for k in FORM) / len(FORM) < .5:
                continue
            hier = self._name_passt(w, x)
            s = min(hier, 8.0) - (ganz - hier) - 2 * sum(e.get(k, 0) for k in ("r", "g", "b")) * (n < 30) + 2 * self.w._hiess(w, [x])[0] + .1 * math.log(n), w
            if ganz - hier < 3 and (best is None or s > best):
                best = s
        return best[1] if best else self._nur_hier(x) if nur is None else None

    def _fuelle(self, art, worte, ding=None):
        """Einen gehörten Rahmen mit anderen Worten füllen; das Wort vor dem Ding richtet sich nach dem, was üblich klingt"""
        if None in worte.values():
            return None
        best = None
        for r, n in self.rahmen.get(art, {}).items():
            slots = {t[1:-1] for t in r if t[0] == "{"}
            if slots != set(worte) or n < 2 and len(self.rahmen[art]) > 3:
                continue
            satz, s = [], .5 * math.log(n) - .1 * len(r) - 4 * any(t[0] != "{" and self._beschreibt(t) for t in r)      # "neben der großen" passt nicht immer
            for i, t in enumerate(r):
                if t[0] != "{":
                    satz.append(t)
                    continue
                neu = worte[t[1:-1]]
                if satz and t not in ("{lage}", "{platz}") and i and r[i - 1][0] != "{":
                    vor = satz[-2] if len(satz) > 1 else ANFANG
                    g, k = max((self._klang(vor, x, neu), x) for x in {satz[-1], *(x for x, d in self.nach.items() if d.get(neu, 0) >= 1 and x != ANFANG and self.steht_fuer.get("ding", {}).get(x, 0) < 3)})
                    satz[-1] = k
                    s += .3 * g
                elif t not in ("{lage}", "{platz}"):
                    s += .3 * self._klang(satz[-2] if len(satz) > 1 else ANFANG, satz[-1] if satz else ANFANG, neu)
                satz.append(neu)
            if best is None or s > best[0]:
                best = s, satz
        return best[1] if best else None

    def _beschreibt(self, w):
        e = self._enge(w)
        return self._ganz(w) > .8 and max((e.get(k, 0) for k in ("r", "g", "b", "größe")), default=0) > .6

    def _klang(self, a, b, c):
        """Wie üblich ist es, nach a erst b und dann c zu sagen?"""
        da, db, dab = self.nach.get(a, {}), self.nach.get(b, {}), self.nach2.get((a, b), {})
        return math.log((da.get(b, 0) + .02) / (sum(da.values()) + 1)) + math.log((db.get(c, 0) + .02) / (sum(db.values()) + 1)) + math.log(dab.get(c, 0) + .1)

    def _so_gehoert(self, w, v):
        """Lag es schon einmal ähnlich, als das Wort fiel? Weiter weg als je gehört sagt es das nicht"""
        alle = self.spanne.get(w, ())
        if len(alle) < 5:
            return False
        for k, x in v.items():
            q = sorted(a[k] for a in alle)
            rand = len(q) // 15
            if not q[rand] - .02 <= x <= q[-1 - rand] + .02:
                return False
        return True

    def _sage_ort(self, o):
        W, x = self.w, o["ding"]
        if not W.lage_bild or not all(k in W.eigen.get(x, {}) for k in ORT):
            return None
        grund, best = W._grund(W.lage_alles), None
        zahl = self.steht_fuer.get("lage", {})
        woerter = [w for w, n in zahl.items() if n >= max(3, .06 * max(zahl.values()), .2 * self.in_antwort.get(w, 0)) and n > 2 * self.steht_fuer.get("ding", {}).get(w, 0) and w in W.lage_bild]
        for l in self.da:
            if l == x or any(self._gleichartig(l, d) for d in self.da) and not (self.w.NAMEN and self.w.namen.name(l)) or self.w.NAMEN and not self._name(l) or not (v := W._liegt(x, l)):
                continue
            for w in woerter:
                b = W.lage_bild[w]
                ganz = W._passt(w, [{k: q / n for k, q in b[1].items() if (n := W._oft(b, k))}], grund, W.lage_bild)[0]
                hier = W._passt(w, [v], grund, W.lage_bild)[0]
                s = 3 * (hier - ganz) + .3 * hier - 3 * v["weit"]
                if hier > .5 and hier > ganz - 1.5 and self._so_gehoert(w, v) and (best is None or s > best[0]):
                    best = s, w, l
        if not best:                    # nichts in der Nähe: wo im Zimmer?
            orte = [(s, w) for w, n in self.steht_fuer.get("platz", {}).items() if n >= max(3, .2 * self.in_antwort.get(w, 0)) and (s := self._platz_passt(w, x)) is not None]
            satz = orte and self._fuelle(LAGE, {"platz": max(orte)[1]})
            return {**o, "wert": (0.0, None, max(orte)[1], None), "worte": satz} if satz else None
        name = self._name(best[2])
        satz = self._fuelle((LAGE, best[1]), {"lage": best[1], "anhalt": name})
        return {**o, "wert": (0.0, best[2], best[1], name), "worte": satz} if satz else None

    def _sage_tat(self, o, q):
        alle = []
        rollen = {r: self.gestellt.wert(q["worte"], r) for r in self.gestellt.alle}
        for t in self.taten[-280:]:
            if not t["ok"] or t["v"] == "schlafe" or ICH in (t["x"], t["y"]):
                continue
            r = self._rolle(t["wer"], ICH, q["wer"])
            s = 2 * rollen.get(r if r in (SELBST, DU) else "wer", -3.0) + 2 * self.sagt[ZEIT].wert(q["worte"], self._alter(t)) - min(3.0, .05 * (self.nr - t["nr"]))
            if r not in (SELBST, DU):
                s += 2 * max(0.0, max(self._hier_name(w, t["wer"]) for w in q["worte"])) if t["wer"] in self.w.eigen else -5
            alle.append((s, t["nr"], len(alle), t, r))
        gesagt, zeit = set(), None
        for s, _, _, t, r in sorted(alle, reverse=True):       # fehlen ihm für das eine die Worte, erzählt es etwas anderes, das auch stimmt
            if s < 0 or len(gesagt) > 12:
                break
            zeit = zeit or (self._alter(t), r)
            if (self._alter(t), r) != zeit:                    # nur aus der Zeit, nach der gefragt ist
                continue
            if (k := (t["v"], t["x"], t["y"], t["wer"])) in gesagt:
                continue
            gesagt.add(k)
            worte = {"ding": self._name(t["x"]), **({"ziel": self._name(t["y"])} if t["y"] else {})}
            if satz := self._in_worte(t, r if r in (SELBST, DU) else "wer"):
                return {**o, "wert": t, "ding": t["x"], "worte": satz}
            satz = self._fuelle((TAT, t["v"], r if r in (SELBST, DU) else "wer"), worte)
            if satz and max(self.sagt[TAT].eins(w, t["v"]) for w in satz) > self.NENNT:       # ein Wort muss auch sagen, was es tat
                if r not in (SELBST, DU):
                    satz[0] = self._name(t["wer"]) or satz[0]
                return {**o, "wert": t, "ding": t["x"], "worte": satz}
            if not self.ANDERES:
                break
        return None

    def _will(self):
        s = self.w.sprechen
        if s and s.wunsch:
            return s.wunsch[1]
        t = next((t for t in reversed(self.taten[-4:]) if t["wer"] == ICH and not t["ok"]), None)
        return t["x"] if t else None

    def _weiss_nicht(self):
        """Was andere sagen, wenn nach etwas gefragt ist, das hier niemand sieht, ganz gleich, wie die Frage lautet"""
        best = [(n * (1 - max(je.values()) / (n + 1)), a) for a, (n, je) in self.leer.items() if n >= 3]
        return list(max(best)[1]) if best and max(best)[0] > 1 else None

    def antworte(self):
        """-> Worte auf eine offene Frage oder None"""
        q, self.offen = self.offen, None
        if not q or not self.w.gehoert:
            return None
        self.letzte, self.thema = q, None
        o = self.denke(q)
        if o:
            self.eben = {"frage": q, "worte": list(o["worte"]), "inhalt": o, "nr": self.nr}
            self.faden = {"art": o["art"], "ding": o["ding"], "nr": self.nr, "worte": q["worte"], "profil": self._enge(o["wert"]) if o["art"] == SEHEN else None}
            return list(o["worte"])
        if self.thema and self.thema[1]:        # auch wenn es das nicht weiß, war das eben das Thema
            self.faden = {"art": self.thema[0], "ding": self.thema[1], "nr": self.nr, "worte": q["worte"], "profil": self.thema[2]}
        return self._weiss_nicht()

    # --- Von sich aus reden -----------------------------------------------------------

    def _kennt(self, x):
        """Wie gut weiß es, wie x heißt? 0 bis 1"""
        n, nur = self._name(x), self._nur_hier(x)
        if n and n == nur and self._ganz(n) < self.DINGLICH:
            return 1 - .5 ** sum(self.w.hiess[nur].values())       # einmal gehört ist noch nicht sicher
        if not n:
            return 0.0
        return 1 / (1 + math.exp(2.0 - self._name_passt(n, x) + 2 * max(0.0, self._ganz(n) - self._name_passt(n, x) - 1)))

    def _erfolg(self, wer, gut):
        p = self.leute.setdefault(wer, [1.0, 2.0])
        p[0], p[1] = p[0] * .95 + gut, p[1] * .95 + 1
        if gut:
            self.naehe = max(0.0, self.naehe - .5)
        self.mein = None

    def _belehrt(self, worte, wer, blick):
        """Die Antwort auf seine eigene Frage: Daraus lernt es wie aus einem Zeigen"""
        m = self.mein
        if blick and blick == m["ding"]:
            vorher = m["kennt"]
            self.w.lerne(worte, None, blick, None, wer)
            for w in dict.fromkeys(worte):
                h = self.w.hiess.setdefault(w, {})
                h[blick] = h.get(blick, 0) + 1
            self._nz, self._pr = (-1, {}), {}
            self._grund = self.w._grund()
            self.lohnt = [self.lohnt[0] * .97 + max(0.0, self._kennt(blick) - vorher), self.lohnt[1] * .97]
        self._erfolg(wer, True)

    def will_reden(self, w):
        """-> (worte, blick) oder None. Gründe: etwas nicht kennen, oder Sehnsucht nach jemandem, der gern mit ihm redet"""
        if self.offen or self.w.bitte or not self.FRAGT and not self.ERZAEHLT:
            return None
        r = random.Random(f"{self.saat}/{self.nr}/von sich aus")
        leute = [d for d in self.da if d in {x["art"] for x in w.get("wesen") or []} and self._spricht(d)]
        if not leute:
            return None
        gern = {p: r.betavariate(self.leute.get(p, (1.0, 2.0))[0] + .5, self.leute.get(p, (1.0, 2.0))[1] - self.leute.get(p, (1.0, 2.0))[0] + .5) for p in leute}
        p = max(sorted(gern), key=gern.get)
        self.mein = None
        if self.FRAGT and self.fragen:
            dinge = [d for d in self.da if d not in leute]
            if not dinge:
                return None
            if self.FRAGT == "zufall":
                x, drang = r.choice(sorted(dinge)), .1
            else:
                fremd = {d: (1 - self._kennt(d)) / (1 + self.erfahren.get(d, 0)) ** 2 for d in dinge}
                x = max(sorted(fremd), key=fremd.get)
                drang = fremd[x] ** 2 * min(1.0, .1 + 3 * self.lohnt[0] / self.lohnt[1])      # hat Fragen schon oft nichts gebracht, lässt es das eher
            if r.random() < drang * gern[p]:
                name = [(.2 * math.log(f[0]) + self._aehnlich(self._mittel_name(), self._erwartet(q)), q) for q, f in self.fragen.items() if f[0] >= 3]
                if name:
                    self.mein = {"ding": x, "kennt": self._kennt(x), "wer": p}
                    self.erfahren[x] = self.erfahren.get(x, 0) + 1
                    self.lohnt[1] += 1
                    return list(max(name)[1]), x
        if self.ERZAEHLT and r.random() < self.naehe * gern[p] * .5:
            t = next((t for t in reversed(self.taten[-20:]) if t["wer"] == ICH and t["ok"] and t["x"] != ICH and t["v"] != "schlafe"), None)
            satz = t and self._in_worte(t, SELBST) or t and self._fuelle((TAT, t["v"], SELBST), {"ding": self._name(t["x"]), **({"ziel": self._name(t["y"])} if t["y"] else {})})
            if satz:
                self.mein = {"ding": None, "kennt": 0.0, "wer": p}
                return satz, p
        return None

    def _spricht(self, d):
        return d in self.sprecher

    def _mittel_name(self):
        """Worüber sagen Namen etwas? Über die Form."""
        return {k: float(k in FORM or k == "größe") for k in AUSSEN}

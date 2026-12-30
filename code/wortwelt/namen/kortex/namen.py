"""Namen: Wer heißt wie, wer ist gemeint, wenn jemand gerufen wird?

Angelegt ist: Der Körper erkennt ein Wesen wieder, auch wenn es anders aussieht oder woanders ist. Ein Wort kann für genau einen stehen. Wer
spricht, schaut den an, den er meint. Was am Anfang und am Ende eines Satzes steht, fällt auf, ebenso, ob der Rest
allein auch ein Satz wäre und ob das Wort ihn selbst, einen anderen
oder noch nichts benennt.
Gelernt ist: welche Worte Namen sind und wessen (auch der eigene), woran man das bei einem neuen Wort merkt ("ein ..." oder nicht),
und wann ein Satz ihm gilt.
"""
import math

ICH = "ich"
WER_GEMEINT = {"ich": ("ich",), "anderer": ("anderer",)}


class Namen:
    OFT = 4             # ab so vielen Malen sieht es selbst, ob ein Wort nur einem gilt
    SICHER = .5
    ZAEHLT = 5.0        # so viel zählt ein Name in einer Bitte

    def __init__(self, worte, Sinn):
        self.w, self.ansinn, self.lehrt, self.bei, self.enden, self.anfang = worte, Sinn(), {}, {}, set(), set()
        self.zuletzt, self.erste, self.letzte, self.fiel = None, {}, {}, {}
        self.ansinn.TEMPO = 1.0     # Rufe sind selten und deutlich: Hier lernt es schneller

    # --- Wessen Name? ---------------------------------------------------------------

    def zeigt(self, worte, k):
        """Jemand sprach von k: Steht hier ein Wort nur für einen?"""
        for i, w in enumerate(worte):
            h = self.w.hiess.get(w, {})
            n = sum(h.values())
            if n <= self.OFT:
                self.bei.setdefault(w, []).append((worte[i - 1] if i else "", i == len(worte) - 1))
            if n in (self.OFT, 4 * self.OFT) and w in self.bei and k in self.w.wesen:      # jedes neue Wort lehrt es, ob so vorgestellte einem allein gehören
                einer = max(h.values()) > .8 * n
                for wie in {*self.bei[w], *(x[1] for x in self.bei[w])}:
                    self.lehrt.setdefault(wie, [0, 0])[einer] += 1

    def _neues(self, w):
        """Ein kaum gehörtes Wort: Gehörten andere Worte, die so vorkamen, einem allein?"""
        z = 0.0
        for wie in set(self.bei.get(w, ())):
            b = self.lehrt.get(wie[1], (0, 0))
            grund = (b[1] + .5) / (b[0] + b[1] + 1)
            a = self.lehrt.get(wie, (0, 0))
            p = (a[1] + grund) / (a[0] + a[1] + 1)
            z += math.log((p + .01) / (1.01 - p))
        return 1 / (1 + math.exp(-z)) if self.lehrt else .5

    def wert(self, w, k):
        """0 bis 1: Ist w der Name von k?"""
        h = self.w.hiess.get(w)
        if not h or k not in h:
            return 0.0
        n = sum(h.values())
        teil = h[k] / n
        if n >= self.OFT:
            return max(0.0, (teil - .2) / .8) if teil > .4 else 0.0     # zwei dürfen gleich heißen
        return self._neues(w) * (teil > .4)

    def wen(self, w):
        """-> alle, die so heißen"""
        h = self.w.hiess.get(w)
        if not h or max(h.values()) <= .4 * sum(h.values()):
            return []
        return [k for k in h if (k in self.w.wesen or k == ICH) and self.wert(w, k) > self.SICHER]

    def name(self, k):
        """Wie heißt k?"""
        s = [(self.wert(w, k) + .02 * math.log(h[k]), w) for w, h in self.w.hiess.items() if k in h and self.wert(w, k) > self.SICHER]
        return max(s)[1] if s else None

    # --- Wer ist gemeint? -------------------------------------------------------------

    def _verwandt(self, w):
        """Fängt es an wie ein Wort, das es gut kennt ("kommen" wie "komm"), ist es kein ganz fremdes"""
        return len(w) > 4 and any(len(x) > 3 and x[:4] == w[:4] and abs(len(x) - len(w)) <= 3 and self.w._mal(x) >= 8 and not self.wen(x) for x in self.w.tat)

    def _art(self, w):
        wen = self.wen(w)
        if ICH in wen:
            return "#ich"
        fremd = self.w._mal(w) < self.OFT and self.w.__dict__.get("laut", {}).get(w, 0) < 8
        return "#anderer" if wen else "#neu" if fremd and not self._verwandt(w) else "#wort"

    def hoere(self, worte):
        """So fing schon ein Satz an, so hörte schon einer auf"""
        self.anfang.add(tuple(worte[:2]))
        for w, wo in [(worte[0], self.erste), (worte[-1], self.letzte), *((w, self.fiel) for w in worte)]:
            wo[w] = wo.get(w, 0) + 1
        self.enden.add(tuple(worte[-2:]))

    def _oft(self, w, wo):
        return wo.get(w, 0) > .05 * self.fiel.get(w, 0)

    def _sagt_tat(self, worte, ab=8):
        """Ist hier schon gesagt, was zu tun ist? Dazu muss es ein Wort kennen, das fast immer bei derselben Tat fiel"""
        for w in worte:
            je = {}
            for v, n in self.w.tat.get(w, {}).items():
                v = (v if isinstance(v, str) else v[0]).split("_")[0]
                je[v] = je.get(v, 0) + n
            if je and sum(je.values()) >= ab and max(je.values()) > .6 * sum(je.values()):
                return True
        return False

    def _deutlich(self, worte):
        """Ein vertipptes "apfl" ist kein neues Wort"""
        laut = dict(self.w.__dict__.get("laut", {}))
        klar = self.w.hoere_hin(worte)
        self.w.laut = laut
        return klar

    def _marken(self, worte):
        """Wer oder was steht vorn und hinten, und wäre der Rest allein auch ein Satz?"""
        worte = self._deutlich(worte)
        a, z = self._art(worte[0]), self._art(worte[-1])
        ende, anfang = worte[-3:-1], worte[1:3]
        kann_an, kann_aus = anfang and self._oft(anfang[0], self.erste), ende and self._oft(ende[-1], self.letzte)
        vorn = ("satz" if kann_an else "tat") if self._sagt_tat(worte[1:]) else "anfang" if kann_an else "rest"
        hinten = ("satz" if self._sagt_tat(worte[:-1]) else "ende") if kann_aus else "rest"
        m = [f"vorn:{a} {vorn}"] + ([f"hinten:{z} {hinten}"] if hinten != "rest" else [])      # nach "geh zu" fehlt noch etwas: Das ist kein Ruf
        m = [x for x in m if "#wort" not in x]          # nur was auffällt, zählt
        return m if any("rest" not in x for x in m) else ["", *m]       # gehört das Wort wohl zum Satz, gilt er meist doch ihm

    def gilt_mir(self, worte):
        return self.ansinn.chancen(self._marken(worte), WER_GEMEINT)["ich"] if self.ansinn.mal else 1.0

    def lerne_ruf(self, marken, mir, g=1.0):
        self.ansinn.lerne(marken, WER_GEMEINT, "ich" if mir else "anderer", g)

    def hoere_bitte(self, worte, an):
        """-> (gilt sie ihm?, worte ohne den Ruf)"""
        m = self._marken(worte)
        p = self.gilt_mir(worte)
        mir = an == ICH if an else p >= .5
        self.zuletzt = m
        if an:
            self.lerne_ruf(m, mir)
        ohne = list(worte)
        if mir and len(ohne) > 2:           # der eigene Name sagt nichts darüber, was zu tun ist
            ohne = [w for i, w in enumerate(ohne) if i not in (0, len(ohne) - 1) or ICH not in self.wen(w)]
        return mir, ohne

    def ordne(self, worte, o):
        """Wer mit Namen genannt ist, der ist gemeint, nicht sein Doppelgänger"""
        for w in dict.fromkeys(worte):
            wen = [k for k in self.wen(w) if k != ICH]
            if wen:
                s = self.ZAEHLT * max(self.wert(w, k) for k in wen)
                for m in o:
                    if not any(k in m[1:3] for k in wen):
                        o[m] -= s

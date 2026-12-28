"""Worte: Bedeutung durch Erleben lernen. Wörter sind zuerst nur fremde Zeichenfolgen.

Der Körper meldet, was gesagt wird (Ereignis "gehoert") und wie Dinge aussehen ("eigenschaften"), siehe SCHNITTSTELLE-WORTE.md.
Kortex hört, was gerade geschieht, und merkt sich je Wort zweierlei:
- wie die Dinge aussahen, um die es dabei ging. Worin sie sich gleichen und von anderen abheben, das meint das Wort.
- was dabei getan wurde.
Dazu, wie weh ihm tat, worüber es gesagt wurde.
Angeboren ist nur: Tonfall (zeigen, bitten, loben ...), Blickrichtung, und dass Zusammengehöriges im Satz beieinander steht.
Welches Wort ein Ding, eine Farbe, eine Handlung oder gar nichts meint, steht nirgends.
"""
import math
import random

FERTIG = "schau"            # damit zeigt es, dass es fertig ist: Es schaut den an, der gebeten hat


class Worte:
    EGAL = 0.7              # so wahrscheinlich sagt ein Wort über eine Eigenschaft erst einmal nichts
    STUFEN = (0.5, 0.2, 0.08, 0.03, 0.01)       # so eng kann es sie sonst meinen (Anteil an der üblichen Streuung)
    VERSEHEN = 0.15         # so oft war etwas anderes gemeint, als es dachte
    ENG = 0.06              # genauer sieht es nicht hin
    GLATT = 0.3             # dasselbe für Handlungen
    FEHLT = 1.0             # so viel zählt ein Wort, das bei dieser Handlung sonst fällt, jetzt aber fehlt
    TADEL = 1.0             # so viel zählt ein "nein" gegen eine Handlung
    UNSINN = 6.0            # passt ein Satz so schlecht zum Gezeigten, war wohl etwas anderes gemeint
    GEDULD = 8              # so viele Schritte bleibt es höchstens an einer Bitte
    AUA = 0.1               # so viel erwarteter Schmerz nimmt ihm fast alle Lust

    def __init__(self, faehig, saat=0, ordnung=True):
        self.faehig = {n: a for n, a in faehig.items() if a and n != FERTIG}
        self.kann_schauen = FERTIG in faehig
        self.saat, self.ordnung = saat, ordnung     # ordnung=False: Vergleich ohne Satzbau
        self.sucht = True           # probiert bei Unsicherheit Verschiedenes; False: nimmt immer das Wahrscheinlichste
        self.eigen = {}             # ding -> {eigenschaft: zahl}
        self.alles = [0.0, {}, {}]  # Anzahl, Summen, Quadratsummen über alles, wovon je die Rede war
        self.bild = {}              # wort -> dasselbe für dieses Wort
        self.tat, self.taten = {}, {}       # wort -> {fähigkeit: anzahl}, {fähigkeit: anzahl}
        self.nicht = {}             # (wort, fähigkeit) -> so oft getadelt
        self.folge, self.reihen = {}, [1.0, 1.0]    # wort -> {reihenfolge: anzahl}
        self.schmerz = {}           # wort -> [anzahl, summe]
        self.nehmen = {}            # fähigkeit -> so oft hatte es danach das Ding in der Hand
        self.gesagt = {}            # ding -> Worte, die zuletzt darüber fielen
        self.bitte, self.gehoert, self.gelobt = None, 0, []

    # --- Wahrnehmen ---------------------------------------------------------------

    def sieh(self, w):
        for ding, e in (w.get("eigenschaften") or {}).items():
            self.eigen[ding] = {k: float(v) for k, v in e.items() if isinstance(v, (int, float))}

    def _aussehen(self, ding, wer):
        return {**self.eigen.get(ding, {}), "spricht": float(ding == wer)}

    # --- Lernen -------------------------------------------------------------------

    @staticmethod
    def _dazu(s, x, g=1.0):
        s[0] += g
        for k, v in x.items():
            s[1][k] = s[1].get(k, 0.0) + g * v
            s[2][k] = s[2].get(k, 0.0) + g * v * v

    def _grund(self):
        """Mittel und Streuung über alles, wovon je die Rede war"""
        n, s, q = self.alles
        return {k: (m := v / n, max(self.ENG ** 2, q[k] / n - m * m)) for k, v in s.items()} if n else {}

    def _passt(self, wort, xs, grund):
        """Wie viel spricht dafür, dass das Wort von diesem Ding handelt? Je Ding eine Zahl, 0 = sagt nichts."""
        b = self.bild.get(wort)
        if not b or not grund:
            return [0.0] * len(xs)
        werte = [0.0] * len(xs)
        for k, (m0, v0) in grund.items():
            arten = self._vermute(b[0], b[1].get(k, 0.0), b[2].get(k, 0.0), m0, v0)
            for i, x in enumerate(xs):
                e = x.get(k, 0.0)
                hier = (e - m0) ** 2 / (2 * v0)
                werte[i] += math.log(sum(p * math.exp(min(50.0, hier - (e - m) ** 2 / (2 * v))) for p, m, v in arten))
        return [max(-self.UNSINN, w) for w in werte]

    def _vermute(self, n, summe, quadrate, m0, v0):
        """Wie eng meint ein Wort diese Eigenschaft? Je Stufe: (glaube, mitte, streuung), glaube schon durch die Breite geteilt.
        Die erste Stufe heißt: Das Wort sagt über diese Eigenschaft nichts."""
        mitte = summe / n
        rest = max(0.0, quadrate - n * mitte * mitte)
        ab = (mitte - m0) ** 2
        lls = [math.log(self.EGAL) - n / 2 * math.log(v0) - (rest + n * ab) / (2 * v0)]
        form = [(m0, v0)]
        for stufe in self.STUFEN:
            v = max(self.ENG ** 2, stufe * v0)
            breit = v + n * v0
            lls.append(math.log((1 - self.EGAL) / len(self.STUFEN)) - n / 2 * math.log(v) - rest / (2 * v) + 0.5 * math.log(v / breit) - n * ab / (2 * breit))
            form.append(((v * m0 + v0 * summe) / breit, v + v * v0 / breit))
        hoch = max(lls)
        ps = [math.exp(x - hoch) for x in lls]
        g = sum(ps)
        aus = [(p / g * (1 - self.VERSEHEN) * math.sqrt(v0 / v), m, v) for p, (m, v) in zip(ps, form)]
        aus[0] = (aus[0][0] + self.VERSEHEN, m0, v0)
        return aus

    def _teile(self, worte, x, y, wer):
        """Welche Worte handeln vom Ding, welche vom Ziel? -> (worte zum ding, worte zum ziel, reihenfolge)"""
        if y is None:
            return worte, [], None
        if not self.ordnung:
            return worte, worte, None
        grund = self._grund()
        p = [self._passt(w, [self._aussehen(x, wer), self._aussehen(y, wer)], grund) for w in worte]
        r = self._reihe(worte)
        beste = max((sum(a[i] for a in p[:k]) + sum(a[1 - i] for a in p[k:]) + r[i], -abs(2 * k - len(worte)), i, k)
                    for i in (0, 1) for k in range(1, len(worte)))
        _, _, i, k = beste
        return (worte[:k], worte[k:], 0) if i == 0 else (worte[k:], worte[:k], 1)

    def _reihe(self, worte):
        """Kommt bei solchen Worten zuerst das Ding (0) oder zuerst das Ziel (1)?"""
        g = sum(self.reihen)
        r = [math.log(n / g) for n in self.reihen]
        for w in set(worte):
            f = self.folge.get(w)
            if f:
                for i in (0, 1):
                    r[i] += math.log((f[i] + self.reihen[i] / g) / (self.reihen[i] + 1) / ((sum(f) + 1) / (g + 1)))
        return r

    def lerne(self, worte, tat, ding, ziel, wer):
        """Ein Satz und das, wovon er wohl handelte."""
        if ding not in self.eigen or len(worte) < 2 and ziel:
            return
        wd, wz, reihe = self._teile(worte, ding, ziel, wer)
        grund = self._grund()
        for ws, d in ((wd, ding), (wz, ziel)):
            if not ws or d not in self.eigen:
                continue
            x = self._aussehen(d, wer)
            passt = sum(self._passt(w, [x], grund)[0] for w in ws)
            g = 1.0 if passt > -self.UNSINN else 0.1        # da war wohl von etwas anderem die Rede
            self._dazu(self.alles, x, g)
            for w in ws:
                self._dazu(self.bild.setdefault(w, [0.0, {}, {}]), x, g)
        if reihe is not None:
            self.reihen[reihe] += 1
            for w in set(worte):
                self.folge.setdefault(w, [0.0, 0.0])[reihe] += 1
        if tat:
            self.taten[tat] = self.taten.get(tat, 0) + 1
            for w in set(worte):
                t = self.tat.setdefault(w, {})
                t[tat] = t.get(tat, 0) + 1

    def erlebe(self, vor, h, ok, ereignisse, nach, schaden, nr, arten):
        """Was es eben tat und was dabei gesagt wurde."""
        self.sieh(vor)
        self.sieh(nach)
        verb, _, arg = h.partition(":")
        tat = None
        if arg:
            for w in self.gesagt.get(arg, ()):              # tat weh, worüber das gesagt wurde?
                s = self.schmerz.setdefault(w, [0, 0.0])
                s[0] += 1
                s[1] += schaden
            if arg in (nach.get("inventar") or {}) and arg not in (vor.get("inventar") or {}):
                self.nehmen[verb] = self.nehmen.get(verb, 0) + 1
            if ok and verb in self.faehig:
                hand = next(iter(vor.get("inventar") or {}), None)
                tat = (verb, hand, arg) if self.faehig[verb].get("haelt") else (verb, arg, None)
        for d in (e["daten"] for e in ereignisse if e["art"] == "gehoert"):
            worte, wer, art = list(d["worte"]), d.get("wer"), d.get("melodie")
            self.gehoert += 1
            if art in ("zeigen", "warnung") and d.get("blick"):
                self.lerne(worte, None, d["blick"], None, wer)
                self.gesagt[d["blick"]] = set(worte)
            elif art == "bericht":
                t = d.get("gesehen") or tat
                if t and t[1]:
                    self.lerne(worte, t[0], t[1], t[2], wer)
            elif art == "bitte":
                self.bitte = {"worte": worte, "wer": wer, "schritte": 0, "getan": False,
                              "meint": self.verstehe(worte, wer, nach, arten, f"{self.saat}/{nr}")}
            elif art in ("lob", "tadel") and self.bitte:
                b, self.bitte = self.bitte, None
                if b["getan"] and b["meint"]:
                    self.gelobt.append(art == "lob")
                    if art == "lob":
                        self.lerne(b["worte"], *b["meint"], b["wer"])
                    else:
                        for w in set(b["worte"]):
                            k = w, b["meint"][0]
                            self.nicht[k] = self.nicht.get(k, 0) + 1
        b = self.bitte
        if b and b["meint"]:
            if h == f"{b['meint'][0]}:{b['meint'][2] or b['meint'][1]}":
                b["getan"] = True               # getan oder vergeblich versucht: jetzt hinschauen
            b["schritte"] += 1
            if b["schritte"] > self.GEDULD:
                self.bitte = None

    # --- Verstehen ----------------------------------------------------------------

    def _handlung(self, worte):
        """{fähigkeit: wie viel spricht dafür}"""
        g, n = sum(self.taten.values()), len(self.faehig)
        werte, da = {}, set(worte)
        for v in self.faehig:
            nv = self.taten.get(v, 0)
            s = 0.0
            for w, t in self.tat.items():               # auch was fehlt, sagt etwas: ohne "neben" ist wohl nicht "daneben" gemeint
                if v in t and w not in da:
                    pw = (sum(t.values()) + self.GLATT) / (g + 2 * self.GLATT)
                    s += self.FEHLT * min(0.0, math.log((1 - (t[v] + self.GLATT * pw) / (nv + self.GLATT)) / (1 - pw)))
            for w in set(worte):
                t = self.tat.get(w, {})
                pw = (sum(t.values()) + self.GLATT) / (g + 2 * self.GLATT)
                s += math.log((t.get(v, 0) + self.GLATT * pw) / (nv + self.GLATT) / pw)
                s -= math.log(1 + self.TADEL * self.nicht.get((w, v), 0) / (1 + t.get(v, 0))) / len(worte)
            werte[v] = s
        return werte

    def moegliche(self, w, arten):
        """Was hier alles gemeint sein könnte: {fähigkeit: Dinge, auf die sie sich richten kann}, und was es nehmen kann"""
        da = {"block": sorted({b["name"] for b in w.get("bloecke") or []} | set(w.get("inventar") or {})),
              "wesen": sorted({x["art"] for x in w.get("wesen") or []})}
        ziele = {v: [d for a in arten.get(v) or (self.faehig[v]["art"],) for d in da.get(a, ())] for v in self.faehig}
        return ziele, da["block"]

    def verstehe(self, worte, wer, w, arten, saat):
        """-> (fähigkeit, ding, ziel) oder None"""
        ziele, dinge = self.moegliche(w, arten)
        alle = sorted({d for z in ziele.values() for d in z} | set(dinge))
        if not alle or not worte:
            return None
        o = self._bewerte(worte, wer, ziele, dinge, alle)
        if not o:
            return None
        hoch = max(o.values())
        if not self.sucht:
            return sorted((m for m, s in o.items() if s == hoch), key=str)[0]
        meint = sorted(o, key=str)
        return random.Random(saat).choices(meint, [math.exp(o[m] - hoch) for m in meint])[0]

    def _bewerte(self, worte, wer, ziele, dinge, alle):
        grund, tat, nr = self._grund(), self._handlung(worte), {d: i for i, d in enumerate(alle)}
        xs = [self._aussehen(d, wer) for d in alle]
        p = [self._passt(x, xs, grund) for x in worte]
        n = len(worte)
        vorn = [[0.0] * len(alle)]                  # vorn[k][d]: Summe über die ersten k Worte
        for zeile in p:
            vorn.append([a + b for a, b in zip(vorn[-1], zeile)])
        ganz, r, o = vorn[-1], self._reihe(worte), {}
        lz = math.log(len(alle))
        paar = {}
        for v, zs in ziele.items():
            if not self.faehig[v].get("haelt"):
                for z in zs:
                    o[v, z, None] = tat[v] + ganz[nr[z]] - lz
                continue
            for d in dinge:
                i = nr[d]
                for z in zs:
                    if z == d:
                        continue
                    if (d, z) not in paar:
                        j = nr[z]
                        if self.ordnung and n > 1:
                            paar[d, z] = max(max(vorn[k][i] + ganz[j] - vorn[k][j] + r[0], vorn[k][j] + ganz[i] - vorn[k][i] + r[1])
                                             for k in range(1, n)) - math.log(n)
                        else:
                            paar[d, z] = ganz[i] + ganz[j]
                    o[v, d, z] = tat[v] + paar[d, z] - 2 * lz
        return o

    # --- Handeln ------------------------------------------------------------------

    def schritt(self, lage):
        """Nächster Schritt für das, worum es gebeten wurde, oder None"""
        b = self.bitte
        if not b or not b["meint"]:
            return None
        if b["getan"]:
            return FERTIG if self.kann_schauen else None
        verb, ding, ziel = b["meint"]
        if not ziel:
            return f"{verb}:{ding}"
        return f"{verb}:{ziel}" if "hat:" + ding in lage else self.nehmen and f"{max(sorted(self.nehmen), key=self.nehmen.get)}:{ding}"

    def lust(self, ding):
        """1 = unbedenklich, gegen 0 = was darüber gesagt wurde, klingt nach Schmerz"""
        schlimm = max((s[1] / (s[0] + 3) for w in self.gesagt.get(ding, ()) if (s := self.schmerz.get(w))), default=0.0)
        return max(0.02, 1 - schlimm / self.AUA)

"""Worte: Bedeutung durch Erleben lernen. Wörter sind zuerst nur fremde Zeichenfolgen.

Der Körper meldet, was gesagt wird (Ereignis "gehoert") und wie Dinge aussehen ("eigenschaften"), siehe SCHNITTSTELLE-WORTE.md.
Kortex hört, was gerade geschieht, und merkt sich je Wort zweierlei:
- wie die Dinge aussahen, um die es dabei ging. Worin sie sich gleichen und von anderen abheben, das meint das Wort.
- was dabei getan wurde.
Dazu, wie weh ihm tat, worüber es gesagt wurde.
Eine Bitte kann heißen: tu es, lass es, oder: eins davon, aber nicht das. Woran man das hört, lernt es aus Lob und Tadel.
Klappt etwas nicht, kann es selbst etwas sagen (sprechen.py).
Angeboren ist nur: Tonfall (zeigen, bitten, loben ...), Blickrichtung, und dass Zusammengehöriges im Satz beieinander steht.
Welches Wort ein Ding, eine Farbe, eine Handlung oder gar nichts meint, steht nirgends.
"""
import math
import random
from functools import lru_cache

TU, LASS, OHNE = "tu", "lass", "ohne"       # so kann eine Bitte gemeint sein; OHNE: das eine, aber nicht das andere
FERTIG = "schau"            # damit zeigt es, dass es fertig ist: Es schaut den an, der gebeten hat


ICH = "ich"                 # es selbst, wenn von ihm die Rede ist


@lru_cache(200000)
def gleicher_teil(a, b):
    """Längstes gemeinsames Stück, gemessen an der Länge des kürzeren Wortes; unter vier Lauten zählt es nicht"""
    a, b = sorted((a, b), key=len)
    for n in range(len(a), 3, -1):
        if any(a[i:i + n] in b for i in range(len(a) - n + 1)):
            return n / len(a)
    return 0.0


class Worte:
    BEI, NEBENBEI = 3.0, 1.0    # so vorsichtig nimmt es Erzähltes als Hinweis darauf, was eine Bitte verlangt
    MERKT = 25              # so viele Beispiele zählen höchstens für die Frage, was ein Wort meint
    EGAL = 0.7              # so wahrscheinlich sagt ein Wort über eine Eigenschaft erst einmal nichts
    STUFEN = (0.5, 0.2, 0.08, 0.03, 0.01)       # so eng kann es sie sonst meinen (Anteil an der üblichen Streuung)
    VERSEHEN = 0.15         # so oft war etwas anderes gemeint, als es dachte
    ENG = 0.06              # genauer sieht es nicht hin
    GLATT = 0.3             # dasselbe für Handlungen
    FREMD = 1.0             # nach so vielen Malen zählt ein Wort halb
    RUHIG = 6.0             # so viele Male muss es ein Wort hören, bis es halb so viel sagt wie möglich
    FEHLT = 1.0             # so viel zählt ein Wort, das bei dieser Handlung sonst fällt, jetzt aber fehlt
    TADEL = 1.0             # so viel zählt ein "nein" gegen eine Handlung
    TEILEN = 0.5            # die meisten Stellen, an denen man teilen könnte, laufen aufs Gleiche hinaus
    BENANNT = 11.0           # so deutlich muss bei "dies, aber nicht das" auch "dies" genannt sein
    EIGEN = 0.5             # so viel Ähnliches braucht es, bis es etwas sagt
    GLEICH = 0.75           # so viel muss gleich klingen
    UNSINN = 6.0            # passt ein Satz so schlecht zum Gezeigten, war wohl etwas anderes gemeint
    GEDULD = 8              # so viele Schritte bleibt es höchstens an einer Bitte
    GESETZT = 20.0          # nach so vielen Malen ändert sich, was ein Wort dazu sagt, langsamer
    LERNT = 2.5             # so schnell lernt es, woran man Verbote erkennt
    AUA = 0.1               # so viel erwarteter Schmerz nimmt ihm fast alle Lust

    def __init__(self, faehig, saat=0, ordnung=True, sprache=None):
        self.faehig = {n: a for n, a in faehig.items() if a and n != FERTIG}
        self.kann_schauen = FERTIG in faehig
        self.saat, self.ordnung = saat, ordnung     # ordnung=False: Vergleich ohne Satzbau
        self.sucht = True           # probiert bei Unsicherheit Verschiedenes; False: nimmt immer das Wahrscheinlichste
        self.eigen = {}             # ding -> {eigenschaft: zahl}
        self.alles = [0.0, {}, {}]  # Anzahl, Summen, Quadratsummen über alles, wovon je die Rede war
        self.bild = {}              # wort -> dasselbe für dieses Wort
        self.tat, self.taten = {}, {}       # aus Bitten: wort -> {fähigkeit: anzahl}, {fähigkeit: anzahl}
        self.beitat, self.beitaten = {}, {}     # dasselbe aus Erzähltem ("du legst ..."): Da klingt manches anders
        self.nicht = {}             # (wort, fähigkeit) -> so oft getadelt
        self.folge, self.reihen = {}, [1.0, 1.0]    # wort -> {reihenfolge: anzahl}
        self.schmerz = {}           # wort -> [anzahl, summe]
        self.verbotsort, self.folgt = [1.0, 1.0], {}      # stand das Verbotswort vor oder nach dem Ausgeschlossenen?
        self.gedeutet = {}          # wort -> wie oft es schon half zu lernen, wie etwas gemeint ist
        self.nehmen = {}            # fähigkeit -> so oft hatte es danach das Ding in der Hand
        self.deutet = {(TU, ""): 1.5, (LASS, ""): -3.0, (OHNE, ""): -3.0}      # (lesart, wort) -> spricht dafür (+) oder dagegen (-)
        self.verneint = True        # False: Vergleich, der nur "tu es" kennt
        self.sprechen = None
        if sprache:
            from .sprechen import Sprechen
            self.sprechen = Sprechen(self, sprache)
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
            if len(arten) == 1:                 # sagt darüber nichts
                continue
            for i, x in enumerate(xs):
                e = x.get(k)
                if e is None:                   # weiß es von sich selbst nicht, wie es aussieht
                    continue
                hier = (e - m0) ** 2 / (2 * v0)
                s = 0.0
                for p, m, v in arten:
                    s += p * math.exp(min(50.0, hier - (e - m) ** 2 / (2 * v)))
                werte[i] += math.log(s)
        traut = b[0] / (b[0] + self.FREMD)          # kaum gehörten Worten traut es noch wenig zu
        return [max(-self.UNSINN, w) * traut for w in werte]

    def _vermute(self, n, summe, quadrate, m0, v0):
        """Wie eng meint ein Wort diese Eigenschaft? Je Stufe: (glaube, mitte, streuung), glaube schon durch die Breite geteilt.
        Die erste Stufe heißt: Das Wort sagt über diese Eigenschaft nichts."""
        mitte = summe / n
        if n > self.MERKT:              # noch mehr Beispiele machen es nicht sicherer: Nie Gesehenes ist nicht ausgeschlossen
            quadrate, summe, n = quadrate * self.MERKT / n, summe * self.MERKT / n, self.MERKT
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
        rest = [aus[0], *(a for a, p in zip(aus[1:], ps[1:]) if p > 0.01 * g)]      # Unwahrscheinliches weglassen, das spart Zeit
        return [(1.0, m0, v0)] if len(rest) == 1 else rest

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
        for w in dict.fromkeys(worte):
            f = self.folge.get(w)
            if f:
                for i in (0, 1):
                    r[i] += math.log((f[i] + self.reihen[i] / g) / (self.reihen[i] + 1) / ((sum(f) + 1) / (g + 1)))
        return r

    def lerne(self, worte, tat, ding, ziel, wer, bitte=False):
        """Ein Satz und das, wovon er wohl handelte."""
        if ding not in self.eigen or len(worte) < 2 and ziel:
            return
        wd, wz, reihe = self._teile(worte, ding, ziel, wer)
        grund = self._grund()
        for ws, d in ((wd, ding), (wz, ziel)):
            if not ws or d not in self.eigen and d != ICH:
                continue
            x = self._aussehen(d, wer)
            passt = sum(self._passt(w, [x], grund)[0] for w in ws)
            g = 1.0 if passt > -self.UNSINN else 0.1        # da war wohl von etwas anderem die Rede
            self._dazu(self.alles, x, g)
            for w in ws:
                self._dazu(self.bild.setdefault(w, [0.0, {}, {}]), x, g)
        if reihe is not None:
            self.reihen[reihe] += 1
            for w in dict.fromkeys(worte):
                self.folge.setdefault(w, [0.0, 0.0])[reihe] += 1
        if tat:
            taten, tat_von = (self.taten, self.tat) if bitte else (self.beitaten, self.beitat)
            taten[tat] = taten.get(tat, 0) + 1
            for w in dict.fromkeys(worte):
                t = tat_von.setdefault(w, {})
                t[tat] = t.get(tat, 0) + 1

    def erlebe(self, vor, h, ok, ereignisse, nach, schaden, nr, arten, grund=None):
        """Was es eben tat und was dabei gesagt wurde."""
        self.sieh(vor)
        self.sieh(nach)
        verb, _, arg = h.partition(":")
        tat = None
        if self.sprechen:
            self.sprechen.erlebe(vor, h, ok, ereignisse, nach, grund)
            if verb == self.sprechen.faehigkeit:
                arg = ""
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
        falsch = None                                       # die Bitte, die es eben falsch verstand
        for d in (e["daten"] for e in ereignisse if e["art"] == "gehoert"):
            worte, wer, art = list(d["worte"]), d.get("wer"), d.get("melodie")
            self.gehoert += 1
            if self.sprechen:
                self.sprechen.hoere(worte, art)
            if art in ("zeigen", "warnung") and d.get("blick"):
                self.lerne(worte, None, d["blick"], None, wer)
                self.gesagt[d["blick"]] = set(worte)
            elif art == "bericht":
                t = d.get("gesehen") or tat
                if falsch and d.get("gesehen"):             # erst "nein", dann vorgemacht: Das war also gemeint
                    lesart = self._erklaert(falsch["werte"], tuple(t))
                    self._lerne_lesart(lesart, falsch["worte"], True)
                    if lesart == OHNE and t[1] in falsch["folgt"]:
                        self.verbotsort[falsch["folgt"][t[1]]] += 1
                    if lesart == TU:
                        self.lerne(falsch["worte"], *t, falsch["wer"], bitte=True)
                    falsch = None
                if t and t[1]:
                    self.lerne(worte, t[0], t[1], t[2], wer)
            elif art == "bitte":
                self.bitte = {"worte": worte, "wer": wer, "schritte": 0, "getan": False,
                              "meint": self.verstehe(worte, wer, nach, arten, f"{self.saat}/{nr}"), "sicher": self.sicher, "werte": self.werte, "folgt": self.folgt}
                self.bitte["getan"] = bool(self.bitte["meint"]) and self.bitte["meint"][3] == LASS      # nichts tun ist schnell getan
            elif art in ("lob", "tadel") and self.bitte:
                b, self.bitte = self.bitte, None
                if b["getan"] and b["meint"]:
                    self.gelobt.append(art == "lob")
                    tun, lesart = b["meint"][:3], b["meint"][3]
                    if art == "lob":
                        self._lerne_lesart(lesart, b["worte"], True)
                        if lesart == OHNE:
                            self.verbotsort[b["folgt"][tun[1]]] += 1
                        if lesart == TU:                # sonst ist nicht gesagt, dass es den Rest richtig verstand
                            self.lerne(b["worte"], *tun, b["wer"], bitte=True)
                    else:                               # war die Sache klar, lag es wohl daran, wie es gemeint war
                        falsch = b
                        self._lerne_lesart(lesart, b["worte"], False, b["sicher"] if lesart != LASS else 1.0)
                        for w in dict.fromkeys(b["worte"]):
                            k = w, tun[0]
                            self.nicht[k] = self.nicht.get(k, 0) + 1 - b["sicher"]
        b = self.bitte
        if b and b["meint"]:
            if h == f"{b['meint'][0]}:{b['meint'][2] or b['meint'][1]}":
                b["getan"] = True               # getan oder vergeblich versucht: jetzt hinschauen
            b["schritte"] += 1
            if b["schritte"] > self.GEDULD:
                self.bitte = None

    # --- Verstehen ----------------------------------------------------------------

    def _lesarten(self, worte):
        """{lesart: log, wie wahrscheinlich diese Worte so gemeint sind}"""
        if not self.verneint:
            return {TU: 0.0}
        z = {a: sum(self.deutet.get((a, w), 0.0) for w in dict.fromkeys(["", *worte])) for a in (TU, LASS, OHNE)}
        hoch = max(z.values())
        summe = hoch + math.log(sum(math.exp(x - hoch) for x in z.values()))
        return {a: x - summe for a, x in z.items()}

    def _erklaert(self, werte, tat):
        """Vorgemacht wurde tat: Welche Lesart erklärt die Worte dazu besser?"""
        return OHNE if werte.get((*tat, OHNE), -math.inf) > werte.get((*tat, TU), -math.inf) else TU

    def _lerne_lesart(self, lesart, worte, richtig, g=1.0):
        """So war es gemeint, oder gerade nicht so. Jedes Wort des Satzes wird ein wenig mitverantwortlich."""
        p = {a: math.exp(x) for a, x in self._lesarten(worte).items()}
        for w in dict.fromkeys(["", *worte]):
            self.gedeutet[w] = self.gedeutet.get(w, 0) + g
        for a in p:
            soll = float(a == lesart) if richtig else 0.0 if a == lesart else p[a] / max(1e-9, 1 - p[lesart])
            d = self.LERNT * g * (soll - p[a])
            for w in dict.fromkeys(["", *worte]):
                self.deutet[a, w] = self.deutet.get((a, w), 0.0) + (d if w else 0.2 * d) / math.sqrt(1 + self.gedeutet[w] / self.GESETZT)

    def _klingt_wie(self, wort):
        """{fähigkeit: anzahl} aus Worten, die einen langen Teil mit diesem gemeinsam haben"""
        aus = {}
        for w, t in self.tat.items():
            if w == wort or not (g := gleicher_teil(w, wort)) >= self.GLEICH:
                continue
            for v, n in t.items():
                aus[v] = aus.get(v, 0.0) + n * g ** 2
        return aus

    def _handlung(self, worte):
        """{fähigkeit: wie viel spricht dafür}"""
        g, n = sum(self.taten.values()), len(self.faehig)
        werte, da, nah = {}, set(worte), {w: self._klingt_wie(w) for w in worte}
        for v in self.faehig:
            nv = self.taten.get(v, 0)
            s = 0.0
            for w, t in self.tat.items():               # auch was fehlt, sagt etwas: ohne "neben" ist wohl nicht "daneben" gemeint
                if v in t and w not in da:
                    pw = (sum(t.values()) + self.GLATT) / (g + 2 * self.GLATT)
                    s += self.FEHLT * min(0.0, math.log((1 - (t[v] + self.GLATT * pw) / (nv + self.GLATT)) / (1 - pw)))
            pv = (nv + 1) / (g + n)
            pb = (self.beitaten.get(v, 0) + 1) / (sum(self.beitaten.values()) + n)       # so oft wird davon ohnehin erzählt
            for w in dict.fromkeys(worte):
                t = self.tat.get(w, {})         # seltene Worte sagen wenig, auch nicht dagegen; ähnlich Klingendes hilft aus
                pw = (nah[w].get(v, 0.0) + self.EIGEN * pv) / (sum(nah[w].values()) + self.EIGEN)
                s += math.log((t.get(v, 0) + self.RUHIG * pw) / (sum(t.values()) + self.RUHIG) / pv)
                if (e := self.beitat.get(w)) and len(self.beitaten) > 1:
                    pe = (e.get(v, 0) + self.BEI * pb) / (sum(e.values()) + self.BEI)       # aus Erzähltem zählt nur, was für etwas spricht
                    s += self.NEBENBEI * max(0.0, math.log(pe / pb))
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
        """-> (fähigkeit, ding, ziel, lesart) oder None. self.sicher: wie sicher Handlung und Ding sind"""
        self.sicher, self.werte, self.folgt = 0.0, {}, {}
        ziele, dinge = self.moegliche(w, arten)
        alle = sorted({d for z in ziele.values() for d in z} | set(dinge))
        if not alle or not worte:
            return None
        o = self._bewerte(worte, wer, ziele, dinge, alle)
        if not o:
            return None
        self.werte = o
        hoch = max(o.values())
        meint = sorted(o, key=str)
        ps = [math.exp(o[m] - hoch) for m in meint]
        wahl = random.Random(saat).choices(meint, ps)[0]
        self.sicher = sum(p for m, p in zip(meint, ps) if m[3:] == wahl[3:] and m[:3] == wahl[:3]) / sum(p for m, p in zip(meint, ps) if m[3:] == wahl[3:])
        if not self.sucht:
            return sorted((m for m, s in o.items() if s == hoch), key=str)[0]
        return wahl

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
        lesen = self._lesarten(worte)
        ohne = {}                                   # vorn das Gemeinte, hinten das Ausgeschlossene, oder umgekehrt
        if OHNE in lesen and n > 2 and len(alle) > 2:
            nicht = [self.deutet.get((LASS, x), 0.0) for x in worte]       # Verbotsworte zeigen, welcher Teil das Ausgeschlossene nennt
            for k in range(1, n):
                hinten = max(nicht[k:]) - max(nicht[:k])
                v0, v1 = vorn[k], [a - b for a, b in zip(ganz, vorn[k])]
                for ja, nein, x in ((v0, v1, hinten), (v1, v0, -hinten)):
                    weg = min(0.0, x)
                    a, b = sorted(range(len(alle)), key=nein.__getitem__)[:-3:-1]
                    von, bis = (k, n) if nein is v1 else (0, k)
                    verbot = max(range(von, bis), key=lambda q: (nicht[q], -q))
                    for i in range(len(alle)):
                        j = b if i == a else a
                        s = ja[i] + nein[j] + min(0.0, nein[j] - nein[i]) - 2 * max(0.0, self.BENANNT - ja[i]) + weg      # das Gemeinte wird auch genannt
                        trennt = max(range(von, bis), key=lambda q: (p[q][j] - p[q][i], -q))
                        folgt = 0 if verbot < trennt else 1             # steht das Verbotswort vor oder nach dem, was den Unterschied macht?
                        s += math.log(self.verbotsort[folgt] / sum(self.verbotsort))
                        if s > ohne.get(i, -math.inf):
                            ohne[i], self.folgt[alle[i]] = s, folgt
        paar = {}
        for v, zs in ziele.items():
            if not self.faehig[v].get("haelt"):
                for z in zs:
                    s = tat[v] + ganz[nr[z]] - lz
                    o[v, z, None, TU] = s + lesen[TU]
                    if LASS in lesen:
                        o[v, z, None, LASS] = s + lesen[LASS]
                    if ohne:
                        o[v, z, None, OHNE] = tat[v] + ohne[nr[z]] - 2 * lz - self.TEILEN * math.log(2 * n) + lesen[OHNE]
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
                    o[v, d, z, TU] = tat[v] + paar[d, z] - 2 * lz + lesen[TU]
        return o

    # --- Handeln ------------------------------------------------------------------

    def schritt(self, lage):
        """Nächster Schritt für das, worum es gebeten wurde, oder None"""
        b = self.bitte
        if not b or not b["meint"]:
            return None
        if b["getan"]:
            return FERTIG if self.kann_schauen else None
        verb, ding, ziel, _ = b["meint"]
        if not ziel:
            return f"{verb}:{ding}"
        return f"{verb}:{ziel}" if "hat:" + ding in lage else self.nehmen and f"{max(sorted(self.nehmen), key=self.nehmen.get)}:{ding}"

    def lust(self, ding):
        """1 = unbedenklich, gegen 0 = was darüber gesagt wurde, klingt nach Schmerz"""
        schlimm = max((s[1] / (s[0] + 3) for w in self.gesagt.get(ding, ()) if (s := self.schmerz.get(w))), default=0.0)
        return max(0.02, 1 - schlimm / self.AUA)

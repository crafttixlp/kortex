"""Mitfühlen: merkt, wie es anderen geht, und lernt, was ihnen guttut und was nicht.

Angelegt ist nur: Andere fühlen wohl so wie es selbst, und es ist ihm nicht gleich, wenn es jemandem schlechter geht als sonst.
Alles andere lernt es:
- Was eine Miene bedeutet, vom eigenen Körper: So sehe und klinge ich, wenn es mir gut oder schlecht geht.
- Was wem hilft: aus der Miene des anderen vor und nach dem, was es tat. Auch Lassen ist etwas, das helfen kann.
- Was Worte wie "nein" heißen: Wie ging es aus, wenn es nach solchen Worten dasselbe noch einmal tat?
Es gibt keine Regel "bei Traurigkeit tu das" und keine Liste von Worten, die Abwehr bedeuten.
"""
import math
import random

LASSEN = "lassen"


class Mitfuehlen:
    MERKEN = 260            # so viele Erlebnisse behält es (Lassen ebenso viele)
    FREMD = 0.25            # so viel zählt, was bei anderen half, gegenüber demselben
    ZUG = 2.0               # so viele Erlebnisse braucht es, um eine Erwartung halb zu glauben
    NAH = 0.35              # so ähnlich müssen Dinge sein, damit das eine etwas über das andere sagt
    SCHLECHTER = 0.15       # so viel schlechter als sonst muss es jemandem gehen, damit es auffällt
    MUEHE = 0.04            # so viel besser als Lassen muss es mindestens werden
    MUT = 0.12              # wie sehr es Ungewisses ausprobiert
    NACHHALL = 800          # Ticks: so lange bezieht es Worte noch auf das, was es eben tat
    PAUSE = 400             # Ticks: was gar nicht ging, lässt es so lange
    DRANBLEIBEN = 1200      # Ticks: so lange bleibt es bei dem, was es gerade ausprobieren will
    GRIFFE = 150            # so viele Versuche, etwas zu tun, merkt es sich mit dem, wie das Ding aussah und wo es lag

    def __init__(self, faehig, saat=0):
        self.faehig, self.saat = faehig, saat
        self.sucht = True
        self.miene = {}             # merkmal -> [n, Σx, Σy, Σxx, Σxy, Σyy] über die eigene Miene x und das eigene Wohl y
        self.sonst = [0.0, 0]       # wie es anderen meist geht: Summe, Anzahl
        self.eigen = {}
        self.erlebt = {}            # akt -> [(ding, wer, wohl davor, wirkung)]
        self.gesagt = {}            # (akt, wer) -> (worte, wann)
        self.wort = {}              # wort -> [anzahl, Summe der Abweichung vom Erwarteten], wenn es danach dasselbe wieder tat
        self.ohne_worte = [0, 0.0]
        self.zaehlt, self._nah, self._neu = {}, {}, 0      # merkmal -> zählt es für die Wirkung von Dingen?
        self.pech = {}
        self.griff = {}             # fähigkeit -> [(wie es aussah, geklappt?)]

    # --- Mienen lesen --------------------------------------------------------------

    def _spueren(self, w):
        y = min(w["ich"].get("leben", 1), w["ich"].get("hunger", 1))
        for k, x in (w["ich"].get("miene") or {}).items():
            s = self.miene.setdefault(k, [0, 0.0, 0.0, 0.0, 0.0, 0.0])
            for i, z in enumerate((1, x, y, x * x, x * y, y * y)):
                s[i] += z

    def lies(self, miene):
        """Wie geht es jemandem, der so aussieht? Jedes Merkmal sagt so viel, wie es beim eigenen Befinden sagte. -> 0..1 oder None"""
        oben = unten = 0.0
        for k, x in (miene or {}).items():
            n, sx, sy, sxx, sxy, syy = self.miene.get(k, (0,) * 6)
            if n < 20:
                continue
            vx, vy, c = sxx / n - (sx / n) ** 2, syy / n - (sy / n) ** 2, sxy / n - sx * sy / n / n
            if vx < 1e-6 or vy < 1e-6 or c * c / vx / vy < 0.05:
                continue
            steigung = c / vy                       # so ändert sich die Miene mit dem Befinden
            rest = max(1e-4, vx - c * c / vy)
            g = steigung ** 2 / rest
            oben += g * (sy / n + (x - sx / n) / steigung)
            unten += g
        return min(1.2, max(-0.2, oben / unten)) if unten else None

    def andere(self, w):
        return {x["art"]: y for x in w.get("wesen") or [] if (y := self.lies(x.get("miene"))) is not None}

    # --- Lernen --------------------------------------------------------------------

    def erlebe(self, vor, h, ok, ereignisse, nach):
        self._spueren(nach)
        self.eigen.update(vor.get("eigenschaften") or {})
        a, b = self.andere(vor), self.andere(nach)
        verb, _, arg = h.partition(":")
        ding = next(iter(vor.get("inventar") or {}), None) if (self.faehig.get(verb) or {}).get("haelt") else None
        if arg in (vor.get("eigenschaften") or {}):
            liste = self.griff.setdefault(verb, [])
            liste.append((vor["eigenschaften"][arg], ok))
            del liste[:-self.GRIFFE]
        if not ok and arg:
            self.pech[verb, arg] = nach["t"]
        for wer in sorted(a.keys() & b.keys()):
            self.sonst[0] += a[wer]
            self.sonst[1] += 1
            if wer == arg and ok:
                self._merke(verb, ding, wer, a[wer], b[wer] - a[wer], vor["t"])
            elif wer != arg and self._schlecht(a[wer]) and vor["t"] // 20 % 2:
                self._merke(LASSEN, None, wer, a[wer], b[wer] - a[wer], vor["t"])
        if arg in a and ok:                         # was sagt er dazu?
            worte = [x for e in ereignisse if e["art"] == "gehoert" and e["daten"].get("wer") == arg and e["daten"].get("melodie") != "bitte" for x in e["daten"]["worte"]]
            self.gesagt[verb, arg] = tuple(dict.fromkeys(worte)), nach["t"]

    def _merke(self, akt, ding, wer, davor, wirkung, t):
        if akt != LASSEN:
            worte, seit = self.gesagt.get((akt, wer), ((), -math.inf))
            if t - seit <= self.NACHHALL:           # noch einmal dasselbe: Hieß das vorhin Gesagte etwas dafür?
                rest = wirkung - self._erwartet(akt, ding, wer, davor)[0]
                for s in [self.wort.setdefault(x, [0, 0.0]) for x in worte] or [self.ohne_worte]:
                    s[0] += 1
                    s[1] += rest
                wirkung -= self.warnung(akt, wer, t)    # was am Nein von eben lag, sagt nichts über sonst
        liste = self.erlebt.setdefault(akt, [])
        liste.append((ding, wer, davor, wirkung))
        del liste[:-self.MERKEN]
        if ding:
            self._neu += 1
            if self._neu % 40 == 0:
                self._was_zaehlt(liste[-150:])

    def warnung(self, akt, wer, t):
        """Wie viel schlechter (unter 0) geht es wohl aus, weil dazu eben etwas gesagt wurde?"""
        worte, seit = self.gesagt.get((akt, wer), ((), -math.inf))
        if t - seit > self.NACHHALL:
            return 0.0
        return max((s[1] / (s[0] + self.ZUG) for x in worte if (s := self.wort.get(x))), key=abs, default=0.0)

    def _was_zaehlt(self, liste):
        """Welche Eigenschaften sagen voraus, ob ein Ding guttut? Probiert, ob es Bekanntes ohne eine davon besser erklärt."""
        paare = [(i, j, (1.0 if x[1] == y[1] else self.FREMD), self.eigen[x[0]], self.eigen[y[0]])
                 for i, x in enumerate(liste) for j, y in enumerate(liste[:i]) if x[0] in self.eigen and y[0] in self.eigen]
        alle = sorted({k for x in liste for k in self.eigen.get(x[0], ())})

        def fehler(gilt):
            o, u, q = [0.0] * len(liste), [self.ZUG * 0.3] * len(liste), 2 * self.NAH ** 2
            for i, j, g, a, b in paare:
                g *= math.exp(-sum((a.get(k, 0) - b.get(k, 0)) ** 2 for k in gilt) / q)
                o[i] += g * liste[j][3]
                o[j] += g * liste[i][3]
                u[i] += g
                u[j] += g
            return sum((x[3] - a / b) ** 2 for x, a, b in zip(liste, o, u))
        gilt = {k for k in alle if self.zaehlt.get(k, True)}
        jetzt = fehler(gilt)
        for k in random.Random(f"{self.saat}/{self._neu}").sample(alle, min(4, len(alle))):
            anders = gilt ^ {k}
            if anders and (f := fehler(anders)) < jetzt * 0.995:
                gilt, jetzt = anders, f
        self.zaehlt = {k: k in gilt for k in alle}
        self._nah.clear()

    # --- Erwarten ------------------------------------------------------------------

    def _aehnlich(self, a, b):
        if a == b:
            return 1.0
        if (a, b) not in self._nah:
            x, y = self.eigen.get(a), self.eigen.get(b)
            self._nah[a, b] = self._nah[b, a] = 0.0 if not x or not y else math.exp(
                -sum((x.get(k, 0) - y.get(k, 0)) ** 2 for k in x if self.zaehlt.get(k, True)) / 2 / self.NAH ** 2)
        return self._nah[a, b]

    def _erwartet(self, akt, ding, wer, davor):
        """-> (wie sehr sich das Befinden ändert, wie ungewiss das ist)"""
        eig = [0.0, 0.0]
        fr = [0.0, 0.0]
        for d, x, vorher, wirkung in self.erlebt.get(akt, ()):
            g = (self._aehnlich(d, ding) if ding else 1.0) * max(0.0, 1 - 2 * abs(vorher - davor))
            s = eig if x == wer else fr
            s[0] += g
            s[1] += g * wirkung
        fremd = self.FREMD * fr[1] / (self.FREMD * fr[0] + self.ZUG)
        return (fremd * self.ZUG + eig[1]) / (self.ZUG + eig[0]), 1 / math.sqrt(1 + eig[0] + self.FREMD * fr[0] / 2)

    def _bekommt(self, verb, x):
        """Klappt das wohl mit etwas, das so aussieht und dort liegt? Aus ähnlichen Versuchen, vorher ist es zuversichtlich."""
        ja = n = 1.0
        for y, ok in self.griff.get(verb or None, ()):
            g = math.exp(-sum((x[k] - y.get(k, 0)) ** 2 for k in x) / 2 / self.NAH ** 2)
            n += g
            ja += g * ok
        return ja / n

    def _schlecht(self, wohl):
        return self.sonst[1] > 20 and wohl < self.sonst[0] / self.sonst[1] - self.SCHLECHTER

    def will(self, w, arten, nr, nehmen="nimm"):
        """Geht es hier jemandem schlecht, und könnte es etwas tun? -> handlung oder None"""
        best, hand = None, next(iter(w.get("inventar") or {}), None)
        t = w["t"]
        arm = any(self._schlecht(y) for y in self.andere(w).values())
        dinge = [b["name"] for b in w.get("bloecke") or [] if arm and (b["name"] == hand or self._bekommt(nehmen, (w.get("eigenschaften") or {}).get(b["name"], {})) > 0.5)]
        for wer, wohl in sorted(self.andere(w).items()):
            if not self._schlecht(wohl):
                continue
            ruhe = self._erwartet(LASSEN, None, wer, wohl)[0]
            for akt, a in self.faehig.items():
                if not a or "wesen" not in arten.get(akt, (a["art"],)) or t - self.pech.get((akt, wer), -math.inf) < self.PAUSE:
                    continue
                for ding in ([hand] if hand else []) + [d for d in dinge if d != hand] if a.get("haelt") else (None,):
                    if ding and ding != hand and t - self.pech.get(("nimm", ding), -math.inf) < self.PAUSE:
                        continue
                    e, ungewiss = self._erwartet(akt, ding, wer, wohl)
                    e += self.warnung(akt, wer, t) + (self.MUT * ungewiss * random.Random(f"{self.saat}/{t // self.DRANBLEIBEN}/{wer}/{akt}/{ding}").gauss(0, 1) if self.sucht else 0) - ruhe - self.MUEHE
                    if e > 0 and (best is None or e > best[0]):
                        best = e, akt, ding, wer
        if not best:
            return None
        _, akt, ding, wer = best
        return f"{akt}:{wer}" if not ding or ding == hand else ("hole", ding)

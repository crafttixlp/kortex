"""Worte: Bedeutung durch Erleben lernen. Wörter sind zuerst nur fremde Zeichenfolgen.

Der Körper meldet, was gesagt wird (Ereignis "gehoert") und wie Dinge aussehen ("eigenschaften"), siehe SCHNITTSTELLE-WORTE.md.
Kortex hört, was gerade geschieht, und merkt sich je Wort zweierlei:
- wie die Dinge aussahen, um die es dabei ging. Worin sie sich gleichen und von anderen abheben, das meint das Wort.
- was dabei getan wurde.
Dazu, wie weh ihm tat, worüber es gesagt wurde.
Eine Bitte kann heißen: tu es, lass es, oder: eins davon, aber nicht das. Woran man das hört, lernt es aus Lob und Tadel.
Klappt etwas nicht, kann es selbst etwas sagen (sprechen.py).
Angeboren ist nur: Tonfall (zeigen, bitten, loben ...), Blickrichtung, und dass Zusammengehöriges im Satz beieinander steht.
Meldet der Körper auch, wo Dinge sind, lernt es ebenso Worte für Orte ("links"), für Richtungen, in die es gehen kann, und dafür,
wie zwei Dinge zueinander liegen ("neben der Kiste"): Dann nennt der Satz außer dem Gemeinten noch etwas, an dem man es findet.
Welches Wort ein Ding, eine Farbe, eine Handlung oder gar nichts meint, steht nirgends.
"""
import math
import random
from functools import lru_cache

TU, LASS, OHNE = "tu", "lass", "ohne"       # so kann eine Bitte gemeint sein; OHNE: das eine, aber nicht das andere
FERTIG = "schau"            # damit zeigt es, dass es fertig ist: Es schaut den an, der gebeten hat


ORT = ("rechts", "vorn", "oben")            # so nennt der Körper, wo etwas ist (Merkmale, keine Worte)
ICH = "ich"                 # es selbst, wenn von ihm die Rede ist


@lru_cache(200000)
def gleicher_teil(a, b):
    """Längstes gemeinsames Stück, gemessen an der Länge des kürzeren Wortes; unter vier Lauten zählt es nicht"""
    a, b = sorted((a, b), key=len)
    for n in range(len(a), 3, -1):
        if any(a[i:i + n] in b for i in range(len(a) - n + 1)):
            return n / len(a)
    return 0.0


@lru_cache(200000)
def fast_gleich(a, b):
    """Ein Laut zu viel, zu wenig, anders oder zwei vertauscht?"""
    if a == b or abs(len(a) - len(b)) > 1 or min(len(a), len(b)) < 3 or max(len(a), len(b)) < 4:
        return False
    i = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
    x, y = a[i:], b[i:]
    return x[1:] == y or x == y[1:] or x[1:] == y[1:] or x[:2] == y[1::-1] and x[2:] == y[2:]


UMLAUT = str.maketrans("äöü", "aou")
FORMEN = ("rund", "lang", "flach", "weich", "hohl", "eckig", "beine", "fell")


class Wegsinn:
    """Wohin und was dort tun? Jedes Wort spricht für Handlungen und für Merkmale des Wegs (nach rechts, zwei weit). Gelernt wird aus Irrtum:
    Was "links" schon erklärt, wird nicht auch "grab" zugeschrieben. So versteht es Zusammenstellungen, die es nie hörte."""
    TEMPO, HALB = 0.4, 30.0

    def __init__(self):
        self.kraft, self.mal = {}, {}       # wort -> {handlung oder (merkmal, wert): wie sehr es dafür spricht}; so oft gehört

    @staticmethod
    def _marken(v, e):
        return [v, *((k, round(x, 1)) for k, x in e.items() if isinstance(x, (int, float)))]

    def chancen(self, worte, wahl):
        """wahl: {(handlung, weg): marken} -> {(handlung, weg): wahrscheinlichkeit}"""
        ks = [self.kraft[w] for w in dict.fromkeys(worte) if w in self.kraft]
        zahl = {m: sum(k.get(m, 0.0) for k in ks) for m in {m for ms in wahl.values() for m in ms}}
        z = {a: sum(zahl[m] for m in ms) for a, ms in wahl.items()}
        hoch = max(z.values())
        g = sum(math.exp(x - hoch) for x in z.values())
        return {a: math.exp(x - hoch) / g for a, x in z.items()}

    def lerne(self, worte, wahl, war, g=1.0):
        soll = {}
        for m in wahl[war]:
            soll[m] = 1.0
        for a, p in self.chancen(worte, wahl).items():
            for m in wahl[a]:
                soll[m] = soll.get(m, 0.0) - p
        for w in dict.fromkeys(worte):
            n = self.mal[w] = self.mal.get(w, 0) + 1
            k = self.kraft.setdefault(w, {})
            for m, d in soll.items():
                k[m] = k.get(m, 0.0) + self.TEMPO * g * d / math.sqrt(1 + n / self.HALB)


class Worte:
    NAMEN = False           # Namen einzelner Wesen, Rufe (namen.py)
    BEZUG = False           # achtet darauf, welche Worte im Satz zusammengehören (bezug.py)
    wesen = ()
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
    HIESS = 2.0             # so viel zählt, dass ein Wort schon einmal genau von diesem einen Ding gesagt wurde und kaum von anderen
    SINN = 12.0             # so viel spricht ein Wort höchstens für ein Ding, sonst übertönt es alle anderen
    FRISCH = 150.0          # so viele Beispiele behält ein Wort im Gedächtnis, dann verdrängen neue die alten
    GEDULD = 8              # so viele Schritte bleibt es höchstens an einer Bitte
    GESETZT = 20.0          # nach so vielen Malen ändert sich, was ein Wort dazu sagt, langsamer
    VAGE = 0.0
    LERNT = 2.5             # so schnell lernt es, woran man Verbote erkennt
    GENANNT = 5.0           # so deutlich muss der Anhaltspunkt selbst genannt sein
    ANHALT = 1.0            # so ungern nimmt es an, dass noch ein zweites Ding als Anhaltspunkt genannt ist
    GEHOER = True           # False: Vergleich, der jedes vertippte Wort für ein fremdes hält
    reihe = None            # sagt die Zahlworte auf, wenn es zählen lernt
    ZAHLSINN = 1.0          # lernt, ob eins oder mehrere gemeint sind
    FORMSINN = True         # achtet dabei darauf, wie ein Wort aus einem bekannten gebildet ist
    WERSINN = 1.0           # so viel sagt das Lernen aus Irrtum darüber, ob der gemeint ist, der spricht
    WER = {True: ("spricht",), False: ("andere",)}
    DINGWORT = 0.25         # so viel sagt der Name eines Dings darüber, was damit zu tun ist
    NAME = 4.0              # so gut muss ein Wort auf etwas passen, um ein Name zu sein
    TATSINN = 1.0           # so viel zählt, was es aus Irrtum über Handlungsworte lernte
    AUA = 0.1               # so viel erwarteter Schmerz nimmt ihm fast alle Lust

    def __init__(self, faehig, saat=0, ordnung=True, sprache=None):
        self.faehig = {n: a for n, a in faehig.items() if a and n != FERTIG}
        self.kann_schauen = FERTIG in faehig
        self.saat, self.ordnung = saat, ordnung     # ordnung=False: Vergleich ohne Satzbau
        self.sucht = True           # probiert bei Unsicherheit Verschiedenes; False: nimmt immer das Wahrscheinlichste
        self.hier = []              # was eben zu sehen ist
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
        self.lage_alles, self.lage_bild = [0.0, {}, {}, {}], {}      # wie alles, bild, aber dafür, wie zwei Dinge zueinander liegen
        self.hiess = {}             # wort -> {ding: so oft wurde darauf gezeigt und dabei das Wort gesagt}
        self.lage_folge = [1.0, 1.0]    # kam in Bitten zuerst das Gemeinte oder zuerst der Anhaltspunkt?
        self.lage_da = {}               # wort -> [so oft in Sätzen mit Anhaltspunkt, so oft ohne]; "" zählt alle
        self.lage_wort = [1.0, 1.0]     # steht das Wort dafür, wie es liegt, beim Anhaltspunkt oder beim Ding?
        self.lage_irgend = [0.0, {}, {}, {}]        # wie beliebige Dinge zueinander liegen: Als Anhaltspunkt nennt man anderes als irgendwas
        self.gesagt = {}            # ding -> Worte, die zuletzt darüber fielen
        self.bitte, self.gehoert, self.gelobt = None, 0, []

    # --- Wahrnehmen ---------------------------------------------------------------

    @property
    def namen(self):
        if "_namen_" not in self.__dict__:
            from .namen import Namen
            self._namen_, self.wesen = Namen(self, Wegsinn), set()
        return self._namen_

    @property
    def bezug(self):
        if "_bezug_" not in self.__dict__:
            from .bezug import Bezug
            self._bezug_ = Bezug(self)
        return self._bezug_

    def sieh(self, w):
        if self.NAMEN:
            self.namen.w.wesen.update(x["art"] for x in w.get("wesen") or ())
        self.hier = list(w.get("eigenschaften") or {})
        self.richtungen = list(w.get("richtungen") or [])
        for ding, e in (w.get("eigenschaften") or {}).items():
            self.eigen[ding] = {k: float(v) for k, v in e.items() if isinstance(v, (int, float))}

    def _aussehen(self, ding, wer):
        return {**self.eigen.get(ding, {}), "spricht": float(ding == wer)}

    # --- Lernen -------------------------------------------------------------------

    @staticmethod
    def _dazu(s, x, g=1.0):
        if len(s) == 3:                     # aus älteren Leben: Da war alles immer bekannt
            s.append(dict.fromkeys(s[1], s[0]))
        s[0] += g
        for k, v in x.items():
            s[3][k] = s[3].get(k, 0.0) + g
            s[1][k] = s[1].get(k, 0.0) + g * v
            s[2][k] = s[2].get(k, 0.0) + g * v * v

    def _merke(self, s, x, g=1.0):
        """Wie _dazu, aber Altes verblasst: Sonst ließe sich an einem oft gehörten Wort nichts mehr richtigstellen"""
        self._dazu(s, x, g)
        if s[0] > self.FRISCH:
            f = self.FRISCH / s[0]
            s[0] = self.FRISCH
            for d in s[1:]:
                for k in d:
                    d[k] *= f

    @staticmethod
    def _oft(s, k):
        return s[3].get(k, 0.0) if len(s) > 3 else s[0]

    def _grund(self, alles=None):
        """Mittel und Streuung über alles, wovon je die Rede war"""
        s = alles or self.alles
        return {k: (m := v / n, max(self.ENG ** 2, s[2][k] / n - m * m)) for k, v in s[1].items() if (n := self._oft(s, k))}

    def _passt(self, wort, xs, grund, bild=None):
        """Wie viel spricht dafür, dass das Wort von diesem Ding handelt? Je Ding eine Zahl, 0 = sagt nichts."""
        b = (self.bild if bild is None else bild).get(wort)
        if not b or not grund:
            return [0.0] * len(xs)
        werte = [0.0] * len(xs)
        for k, (m0, v0) in grund.items():
            if (n := self._oft(b, k)) < 0.05:
                continue
            arten = self._vermute(n, b[1].get(k, 0.0), b[2].get(k, 0.0), m0, v0)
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
        return [min(self.SINN, max(-self.UNSINN, w)) * traut for w in werte]

    def _hiess(self, wort, dinge):
        """Wurde das Wort genau bei diesem Ding gesagt? Worte, die bei vielem fallen, sagen dazu nichts."""
        h = getattr(self, "hiess", {}).get(wort)
        if not h:
            return [0.0] * len(dinge)
        summe, n = sum(h.values()), len(dinge)
        return [self.HIESS * max(0.0, math.log((h.get(d, 0) + 0.1) / (summe + 0.1 * n) * n)) if d in h else 0.0 for d in dinge]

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

    # --- Wo etwas ist ---------------------------------------------------------------

    def _liegt(self, a, b):
        """Wie liegt a zu b? {merkmal: zahl}, leer, wenn es das nicht sieht"""
        x, y = self.eigen.get(a, {}), self.eigen.get(b, {})
        d = {k: x[k] - y[k] for k in ORT if k in x and k in y}
        if len(d) < len(ORT):
            return {}
        return {**d, "|rechts|": abs(d["rechts"]), "weit": math.sqrt(sum(v * v for v in d.values()))}

    def _mit_anhalt(self, worte):
        """Wie sehr klingen diese Worte danach, dass noch ein Anhaltspunkt genannt ist? (log) Auch was fehlt, zählt:
        Ohne "neben", "vor" oder "auf" ist wohl keiner dabei. worte: ohne die Namen von Dingen, die kommen da wie dort vor."""
        mit, ohne = self.lage_da.get("", (0, 0))
        g = 0.0
        for w in dict.fromkeys(worte):
            a, b = self.lage_da.get(w, (0, 0))
            g += max(-3.0, min(3.0, math.log((a + 0.5) / (mit + 1) * (ohne + 1) / (b + 0.5)))) * (a + b) / (a + b + 3)
        for w, (a, b) in self.lage_da.items():
            if w and w not in worte and a + b >= 10:
                g += math.log((1 - a / (mit + 1)) / (1 - b / (ohne + 1)))
        return max(-10.0, min(10.0, g + math.log((mit + 1) / (ohne + 1))))

    def _anhalt(self, worte, wen, alle, p, nr, wer, dazu=None, bitte=True):
        """Nennt der Satz außer dem Gemeinten noch etwas, an dem man es findet? wen: was gemeint sein könnte.
        p: je Wort, wie es auf alle passt. dazu: von diesem darf nebenbei auch die Rede sein ("gib mir ...").
        -> {ding: (wert, anhaltspunkt, worte zum ding, worte zum anhaltspunkt)}"""
        n, aus = len(worte), {}
        orte = [d for d in alle if all(k in self.eigen.get(d, {}) for k in ORT)]
        if n < 3 or len(orte) < 2:
            return aus
        grund = self._grund(self.lage_alles)
        paare = [(d, l) for d in wen if d in orte for l in orte if d != l]
        xs = [self._liegt(d, l) for d, l in paare]
        lage = [self._passt(w, xs, grund, self.lage_bild) for w in worte]
        ueblich = self._passt("", xs, self._grund(self.lage_irgend), {"": self.lage_alles}) if self.lage_irgend[0] else [0.0] * len(xs)
        # Den Anhaltspunkt erkennt es daran, wie er aussieht, nicht daran, wo er steht: "vorne" ist nicht der Name dessen, was vorne steht
        nur, allg = [{k: v for k, v in self._aussehen(l, wer).items() if k not in ORT} for l in orte], self._grund()
        heisst = [dict(zip(orte, map(sum, zip(self._passt(w, nur, allg), self._hiess(w, orte))))) for w in worte]
        extra = [q[nr[dazu]] for q in p] if dazu in nr else [-math.inf] * n
        kosten, je = self._mit_anhalt([w for w, q in zip(worte, heisst) if max(q.values()) < self.GENANNT]) - math.log(2 * n) - self.ANHALT, {}
        folge = [math.log(x / sum(self.lage_folge)) if bitte else 0.0 for x in self.lage_folge]
        for (d, _), u in zip(paare, ueblich):
            je[d] = je.get(d, 0.0) + math.exp(u)
        for j, (d, l) in enumerate(paare):
            i, fest = nr[d], kosten + ueblich[j] - math.log(je[d])       # welchen Anhaltspunkt nähme man wohl?
            a = [max(p[q][i], lage[q][j], extra[q]) for q in range(n)]
            b = [max(heisst[q][l], lage[q][j], extra[q]) for q in range(n)]
            if sum(map(max, a, b)) + fest <= aus.get(d, (-math.inf,))[0]:
                continue
            ganz_a, ganz_b, links_a, links_b = sum(a), sum(b), 0.0, 0.0
            name = [max(0.0, heisst[q][l]) for q in range(n)]
            ganz_name, links_name = sum(name), 0.0
            wo = max(range(n), key=lambda q: (lage[q][j], -q))
            bei = [math.log(x / sum(self.lage_wort)) for x in self.lage_wort]
            for k in range(1, n):
                links_a, links_b, links_name = links_a + a[k - 1], links_b + b[k - 1], links_name + name[k - 1]
                for wert, vorn, genannt in ((links_a + ganz_b - links_b, True, ganz_name - links_name), (links_b + ganz_a - links_a, False, links_name)):
                    wert += folge[not vorn] + bei[(wo < k) == vorn] - 2 * max(0.0, self.GENANNT - genannt)
                    if wert + fest > aus.get(d, (-math.inf,))[0]:
                        zum = [q for q in range(n) if (q < k) == vorn and max(p[q][i], extra[q]) >= lage[q][j] - 0.5]
                        aus[d] = wert + fest, l, zum, (wo < k) == vorn, vorn, [q for q in range(n) if (q < k) != vorn and max(heisst[q][l], extra[q]) >= lage[q][j] - 0.5]
        return aus

    def _lerne_lage(self, worte, ding, wer, bitte=False):
        """-> die Worte zum Ding und zum Anhaltspunkt, wenn einer genannt ist: [(worte, ding)] oder None"""
        orte = sorted(d for d in self.hier if ding != d and all(k in self.eigen.get(d, {}) for k in ORT))
        if not orte or not all(k in self.eigen.get(ding, {}) for k in ORT):
            return None
        for i in range(2):
            self._dazu(self.lage_irgend, self._liegt(ding, orte[(self.gehoert * 7 + i * 3) % len(orte)]))
        alle, grund = [ding, *orte], self._grund()
        xs = [self._aussehen(d, wer) for d in alle]
        p = [self._passt(w, xs, grund) for w in worte]
        a = self._anhalt(worte, [ding], alle, p, {d: i for i, d in enumerate(alle)}, wer, bitte=bitte).get(ding)
        mit = bool(a) and a[0] > sum(q[0] for q in p)
        for w in dict.fromkeys(["", *worte]):
            self.lage_da.setdefault(w, [0, 0])[not mit] += 1
        if not mit:
            return None
        _, l, zum, beim_ding, vorn, zu_l = a
        if bitte:
            self.lage_folge[not vorn] += 1
        self.lage_wort[beim_ding] += 1
        x = self._liegt(ding, l)
        self._dazu(self.lage_alles, x)
        for w in worte:
            self._merke(self.lage_bild.setdefault(w, [0.0, {}, {}, {}]), x)
        # Aus dem Teil zum Anhaltspunkt lernt es keine Namen: Dort stehen meist Möbel und Tiere, und bald hieße "neben" selbst "Tier"
        return [([worte[q] for q in zum], ding)]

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

    def _ohne_taeter(self, worte, tut, ding, ziel, wer):
        """Erzählt jemand, was ein anderer tut, handeln manche Worte von dem. -> (die übrigen, die vom Täter)"""
        rest = [d for d in (ding, ziel) if d in self.eigen]
        p = [self._passt(w, [self._aussehen(d, wer) for d in (tut, *rest)], self._grund()) for w in worte]
        bei_tut = [w for w, q in zip(worte, p) if q[0] > max(q[1:]) - 0.1]       # weiß es das nicht, denkt es an beide
        return [w for w, q in zip(worte, p) if q[0] <= max(q[1:]) + 0.1], bei_tut

    # --- Wie viele --------------------------------------------------------------------

    def _gleiche(self, ding):
        """Alles hier, was dieselbe Form hat"""
        x = self.eigen.get(ding, {})
        return [d for d in self.hier if d != ICH and (y := self.eigen.get(d)) and (d == ding or sum((x.get(k, 0) - y.get(k, 0)) ** 2 for k in FORMEN) < .07)]

    def _abstand(self, a, b):
        x, y = self.eigen.get(a) or {}, self.eigen.get(b) or {}
        return sum((x.get(k, 0) - y.get(k, 0)) ** 2 for k in FORMEN) if x and y else 9.0

    def _nennt_ding(self, w):
        """Sagt man das Wort immer zu Dingen einer Form ("Ball") oder zu allem Möglichen ("rot")?"""
        z = getattr(self, "_nennt", None)
        if not z or z[0] != self.gehoert // 100:
            z = self._nennt = self.gehoert // 100, {}
        if w in z[1]:
            return z[1][w]
        h = [(n, d) for d, n in self.hiess.get(w, {}).items() if d in self.eigen]
        alle = sum(n for n, _ in h)
        z[1][w] = alle >= 2 and max(sum(n for n, d in h if self._abstand(d, x) < .15) for _, x in sorted(h, reverse=True)[:3]) > .35 * alle
        return z[1][w]

    def _gemeinte(self, worte, x):
        """Alles hier von der Form von x, wozu das Wort dafür passt"""
        passt = lambda w, d: self._passt(w, [{k: v for k, v in self._aussehen(d, None).items() if k not in ORT}], self._grund())[0]
        namen = [(passt(w, x), w) for w in dict.fromkeys((self.grundform(w) or [w])[0] for w in worte) if w in self.bild and self._nennt_ding(w)]
        nah = [d for d in self.hier if d != ICH and d in self.eigen and (d == x or self._abstand(d, x) < .16)]
        if not namen:
            return self._gleiche(x)
        gut, w = max(namen)
        return [d for d in nah if d == x or passt(w, d) > gut - 4]

    def _zahlwahl(self, n, worte=()):
        """Eins, zwei, ... oder alle: {anzahl: marken}. "genannt": Beim Zählen käme es genau bis zu einem Wort, das im Satz fällt"""
        reihe = self.reihe() if self.reihe else []
        nennt = {i + 1 for i, w in enumerate(reihe) if w in worte}
        return {i: (*(("genannt",) if i in nennt else ()), *(("mehr als genannt",) if nennt and i > max(nennt) else ()), *(() if nennt else (("zahl", min(i, 4)),)), *(("mehrere",) if i > 1 else ("eins",)), *(("alle",) if i == n and i > 1 else ())) for i in range(1, n + 1)}

    def grundform(self, w):
        """Steckt in dem Wort ein bekanntes kürzeres ("Bälle", "Ball")? -> (das bekannte, was anders ist) oder None. Was der Unterschied bedeutet, lernt es."""
        z = getattr(self, "_formen", None)
        if not z or z[0] != self.gehoert // 100:
            glatt = {}
            for b in self.hiess:                    # nur Namen: "wirf" ist nicht "wir" und etwas dazu
                if len(b) > 1 and self._mal(b) >= 8 and self._nennt_ding(b):
                    glatt.setdefault(b.translate(UMLAUT), []).append(b)
            z = self._formen = self.gehoert // 100, glatt, {}
        if w not in z[2]:
            g, aus = w.translate(UMLAUT), None
            for n in range(len(g), max(1, len(g) - 3), -1):
                b = [b for b in z[1].get(g[:n], ()) if b != w and (n > 2 or len(g) > n + 1)]
                if b:
                    aus = max(b, key=self._mal), "+" + g[n:] + ("~" if w.translate(UMLAUT) != w and b[0][:n] != w[:n] else "")
                    break
            z[2][w] = aus
        return z[2][w]

    def _zahlworte(self, worte):
        """Die Worte, und bei jedem, das aus einem bekannten gebildet ist, auch die Art der Bildung. "#": Eins davon kennt es vom Zählen"""
        reihe = self.reihe() if self.reihe else ()
        return [*worte, *(f[1] for w in dict.fromkeys(worte) if self.FORMSINN and (f := self.grundform(w))), *(["#"] if any(w in reihe for w in worte) else [])]

    def _lerne_zahl(self, worte, ding, n, g=1.0):
        da = max(len(self._gemeinte(worte, ding)), n)
        if self.ZAHLSINN and da > 1 and ding != ICH:
            self.zahlsinn = getattr(self, "zahlsinn", None) or Wegsinn()
            self.zahlsinn.lerne(self._zahlworte(worte), self._zahlwahl(da, worte), n, g)

    def _wie_viele(self, worte, meint, werte, wuerfel):
        """Eins oder mehrere? -> die anderen, die auch gemeint sind"""
        v, x, y, wie = meint
        self.zahl_sicher = 1.0
        if wie != TU or not self.ZAHLSINN or not getattr(self, "zahlsinn", None) or x in self.richtungen:
            return []
        gleiche = [d for d in self._gemeinte(worte, x) if (v, d, y, TU) in werte]
        if len(gleiche) < 2:
            return []
        p = self.zahlsinn.chancen(self._zahlworte(worte), self._zahlwahl(len(gleiche), worte))
        n = wuerfel.choices(list(p), list(p.values()))[0] if self.sucht else max(p, key=p.get)
        self.zahl_sicher = p[n]                 # ein "nein" kann auch an der Anzahl liegen
        return sorted((d for d in gleiche if d != x), key=lambda d: -werte[v, d, y, TU])[:n - 1]

    def lerne(self, worte, tat, ding, ziel, wer, bitte=False, tut=None, viele=None, roh=None):
        """Ein Satz und das, wovon er wohl handelte."""
        if ding in self.eigen and (not ziel or bitte):
            self._lerne_zahl(roh or worte, ding, len(viele or [ding]), 1.0 if bitte or viele else 0.5)
            for d in (viele or ())[1:]:              # so sieht das Wort auch aus
                self._merke_aussehen(worte, d, wer)
        if ding not in self.eigen or len(worte) < 2 and ziel:
            return
        alle_worte = worte
        if tut in self.eigen and tut not in (ding, ziel):
            worte, bei_tut = self._ohne_taeter(worte, tut, ding, ziel, wer)
            for w in bei_tut:
                self._merke(self.bild.setdefault(w, [0.0, {}, {}, {}]), self._aussehen(tut, wer), 0.5 if w in worte else 1.0)
            self._dazu(self.alles, self._aussehen(tut, wer))
            if not worte or len(worte) < 2 and ziel:
                worte = alle_worte
        wd, wz, reihe = self._teile(worte, ding, ziel, wer)
        grund = self._grund()
        teile = self._lerne_lage(worte, ding, wer, bitte) if ziel is None and (bitte or tat is None) and self.hier else None
        for ws, d in teile or ((wd, ding), (wz, ziel)):
            if not ws or d not in self.eigen and d != ICH:
                continue
            x = self._aussehen(d, wer)
            passt = sum(self._passt(w, [x], grund)[0] for w in ws)
            g = 1.0 if passt > -self.UNSINN else 0.1        # da war wohl von etwas anderem die Rede
            self._dazu(self.alles, x, g)
            for w in ws:
                self._merke(self.bild.setdefault(w, [0.0, {}, {}, {}]), x, g)
        if reihe is not None:
            self.reihen[reihe] += 1
            for w in dict.fromkeys(worte):
                self.folge.setdefault(w, [0.0, 0.0])[reihe] += 1
        if tat and ding in getattr(self, "richtungen", ()) and tat in (wahl := self._wege()):
            self.wegsinn = getattr(self, "wegsinn", None) or Wegsinn()
            self.wegsinn.lerne(alle_worte, wahl[None], (tat, ding), 1.0 if bitte else 0.5)
        if tat in self.faehig and self.TATSINN:
            self.tatsinn = getattr(self, "tatsinn", None) or Wegsinn()
            self.tatsinn.lerne(alle_worte, {v: (v,) for v in self.faehig}, tat, 1.0 if bitte else 0.5)
        if tat in self.faehig and self.WERSINN and wer in self.hier:
            self.wersinn = getattr(self, "wersinn", None) or Wegsinn()
            self.wersinn.lerne(alle_worte, self.WER, (ziel or ding) == wer, 1.0 if bitte else 0.5)
        if tat:
            taten, tat_von = (self.taten, self.tat) if bitte else (self.beitaten, self.beitat)
            taten[tat] = taten.get(tat, 0) + 1
            for w in dict.fromkeys(alle_worte):
                t = tat_von.setdefault(w, {})
                t[tat] = t.get(tat, 0) + 1

    def _merke_aussehen(self, worte, ding, wer):
        if ding in self.eigen:
            x = self._aussehen(ding, wer)
            self._dazu(self.alles, x)
            for w in worte:
                self._merke(self.bild.setdefault(w, [0.0, {}, {}, {}]), x)

    def _wege(self):
        """Alles, was es mit einer Richtung tun kann: {None: {(fähigkeit, weg): marken}, fähigkeit: True}"""
        kann = [v for v, a in self.faehig.items() if "richtung" in (a.get("arten") or (a.get("art"),))]
        return {None: {(v, z): Wegsinn._marken(v, self.eigen.get(z, {})) for v in kann for z in self.richtungen}, **dict.fromkeys(kann, True)}

    def _ordne_wege(self, worte, o):
        """Ob überhaupt ein Weg gemeint ist, sagen Handlung und Merkmale wie sonst. Welcher, entscheidet der Wegsinn."""
        sinn = getattr(self, "wegsinn", None)
        da = {}
        for m in o:
            if m[1] in self.richtungen:
                da.setdefault(m[3], []).append(m)
        if not sinn or not da:
            return
        wahl = self._wege()[None]
        p = sinn.chancen(worte, wahl)
        for ms in da.values():
            hoch = max(o[m] for m in ms)
            for m in ms:
                o[m] = hoch + math.log(max(1e-12, p.get(m[:2], 0.0)))

    def _lerne_bitte(self, b, tat, viele=None):
        """Es zählt, wie alles aussah und lag, als die Bitte kam"""
        jetzt = self.eigen, self.hier
        self.eigen, self.hier = {**self.eigen, **b.get("eigen", {})}, b.get("hier", [])
        self.lerne(b["worte"], *tat, b["wer"], bitte=True, viele=viele, roh=b.get("roh"))
        self.eigen, self.hier = jetzt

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
        if self.BEZUG:
            self.bezug.zeit = nach.get("t", 0)
        falsch = None                                       # die Bitte, die es eben falsch verstand
        for d in (e["daten"] for e in ereignisse if e["art"] == "gehoert"):
            worte, wer, art = list(d["worte"]), d.get("wer"), d.get("melodie")
            self.gehoert += 1
            if self.NAMEN:
                self.namen.hoere(worte)
            if self.sprechen:
                self.sprechen.hoere(worte, art)
            if self.BEZUG and art != "bitte":
                self.bezug.hoere(worte)
                self.bezug.merke(worte)
            if art in ("zeigen", "warnung") and d.get("blick"):
                self.lerne(worte, None, d["blick"], None, wer, viele=d.get("viele"))
                self.gesagt[d["blick"]] = set(worte)
                for w in dict.fromkeys(worte):
                    h = self.hiess.setdefault(w, {})
                    h[d["blick"]] = h.get(d["blick"], 0) + 1
                if self.NAMEN:
                    self.namen.zeigt(worte, d["blick"])
            elif art == "bericht":
                t = d.get("gesehen") or tat
                if self.NAMEN and self.bitte and d.get("tut") not in (None, wer) and d.get("gesehen") and self.bitte.get("ruf"):      # ein anderer tut es: Der war gemeint
                    self.namen.lerne_ruf(self.bitte["ruf"], False)
                    self.bitte = None
                if falsch and d.get("gesehen"):             # erst "nein", dann vorgemacht: Das war also gemeint
                    lesart = self._erklaert(falsch["werte"], tuple(t))
                    if falsch.get("sicht"):
                        self.bezug.lerne(falsch["sicht"], lambda m: m[:3] == tuple(t) and m[3] == lesart)
                    self._lerne_lesart(lesart, falsch["worte"], True)
                    if lesart == OHNE and t[1] in falsch["folgt"]:
                        self.verbotsort[falsch["folgt"][t[1]]] += 1
                    if lesart == TU:
                        self._lerne_bitte(falsch, t, d.get("viele"))
                    falsch = None
                if t and t[1]:
                    self.lerne(worte, t[0], t[1], t[2], wer, tut=d.get("tut") if d.get("tut") != wer else None, viele=d.get("viele"))
            elif art == "bitte":
                if self.NAMEN:
                    mir, worte = self.namen.hoere_bitte(worte, d.get("an"))
                    if not mir:
                        self.bitte = None
                        continue
                roh, worte = worte, self.hoere_hin(worte)
                self.roh = roh
                self.bitte = {"worte": worte, "wer": wer, "schritte": 0, "getan": False,
                              "meint": self.verstehe(worte, wer, nach, arten, f"{self.saat}/{nr}"), "sicher": self.sicher * getattr(self, "zahl_sicher", 1.0), "werte": self.werte, "folgt": self.folgt, "eigen": dict(self.eigen), "hier": self.hier}
                self.bitte |= {"roh": roh, "erst": self.bitte["meint"], "noch": list(self.auch), "auch": self.auch}
                if self.BEZUG:
                    self.bitte["sicht"] = self.bezug.zuletzt if self.bitte["meint"] else None
                    self.bezug.hoere(worte)
                    self.bezug.merke(worte)
                if self.NAMEN:
                    self.bitte["ruf"] = self.namen.zuletzt
                self.bitte["getan"] = bool(self.bitte["meint"]) and self.bitte["meint"][3] == LASS      # nichts tun ist schnell getan
            elif art in ("lob", "tadel") and self.bitte:
                b, self.bitte = self.bitte, None
                if b["getan"] and b["meint"]:
                    self.gelobt.append(art == "lob")
                    erst = b.get("erst") or b["meint"]
                    tun, lesart = erst[:3], erst[3]
                    if art == "lob" and b.get("ruf"):
                        self.namen.lerne_ruf(b["ruf"], True, .5)
                    if b.get("sicht"):
                        if art == "tadel":
                            self.bezug.lerne(b["sicht"], (lambda m: m[3] != LASS) if lesart == LASS else lambda m: m != tuple(erst), .5)
                        else:
                            self.bezug.lerne(b["sicht"], (lambda m: m[3] == LASS) if lesart == LASS else lambda m: m == tuple(erst))
                    if art == "lob":
                        self._lerne_lesart(lesart, b["worte"], True)
                        if lesart == OHNE:
                            self.verbotsort[b["folgt"][tun[1]]] += 1
                        if lesart == TU:                # sonst ist nicht gesagt, dass es den Rest richtig verstand
                            self._lerne_bitte(b, tun, [tun[1], *b["auch"]] if b.get("auch") else None)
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
                if b.get("noch"):               # oder das nächste davon
                    b["meint"], b["getan"], b["schritte"] = (b["meint"][0], b["noch"].pop(0), b["meint"][2], TU), False, -1
            b["schritte"] += 1
            if b["schritte"] > self.GEDULD + 2 * len(b.get("auch") or ()):
                self.bitte = None

    # --- Verstehen ----------------------------------------------------------------

    def _mal(self, w):
        """So oft hörte es das Wort schon"""
        return sum(self.tat.get(w, {}).values()) + sum(self.beitat.get(w, {}).values()) + sum(self.hiess.get(w, {}).values())

    def hoere_hin(self, worte):
        """In einer Bitte: Klingt ein fremdes Wort fast wie ein gut bekanntes, war wohl das gemeint ("nim"). Zwei zusammengezogene Worte trennt
        es, wenn es beide kennt ("nachoben"). Zeigt jemand auf etwas und nennt es, lernt es dagegen das neue Wort."""
        aus, laut = [], self.__dict__.setdefault("laut", {})
        for w in worte:
            laut[w] = laut.get(w, 0) + 1
            if not self.GEHOER or self._mal(w) >= 3 or w in self.hiess:
                aus.append(w)
                continue
            oft = {x: self._mal(x) for x in {*self.tat, *self.hiess}}
            teile = [(min(oft.get(w[:i], 0), oft.get(w[i:], 0)), w[:i], w[i:]) for i in range(3, len(w) - 2)]
            nah = [(n, x) for x, n in oft.items() if n >= 8 and fast_gleich(w, x)]
            if self.ZAHLSINN and (f := self.grundform(w)):          # "Klötze": ein Klotz, und etwas ist anders
                aus.append(f[0])
            elif laut[w] > 3:                                       # so oft vertippt sich niemand: ein eigenes Wort
                aus.append(w)
            elif nah:
                aus.append(max(nah)[1])
            elif teile and max(teile)[0] >= 8:
                aus += max(teile)[1:]
            else:
                aus.append(w)
        return aus

    def _lesarten(self, worte):
        """{lesart: log, wie wahrscheinlich diese Worte so gemeint sind}"""
        if not self.verneint:
            return {TU: 0.0}
        klar = lambda x: math.copysign(max(0.0, abs(x) - self.VAGE), x)       # viele Worte, die je ein wenig danach klingen, sind noch kein Verbot
        z = {a: self.deutet.get((a, ""), 0.0) + sum(klar(self.deutet.get((a, w), 0.0)) for w in dict.fromkeys(worte) if w) for a in (TU, LASS, OHNE)}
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

    def _ist_name(self, w):
        """Heißt so ein Ding? Dann fiel es, als jemand auf etwas zeigte, und passt nur auf wenige"""
        z = getattr(self, "_namen", None)
        if not z or z[0] != self.gehoert // 200:
            z = self._namen = self.gehoert // 200, {}
        if w not in z[1]:
            b = self.bild.get(w)
            z[1][w] = bool(b) and sum(self.hiess.get(w, {}).values()) >= 2 and self._passt(w, [{k: x / n for k, x in b[1].items() if (n := self._oft(b, k))}], self._grund())[0] > self.NAME
        return z[1][w]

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
                f = self.DINGWORT if self.DINGWORT < 1 and self._ist_name(w) else 1.0
                s += f * math.log((t.get(v, 0) + self.RUHIG * pw) / (sum(t.values()) + self.RUHIG) / pv)
                if (e := self.beitat.get(w)) and len(self.beitaten) > 1:
                    pe = (e.get(v, 0) + self.BEI * pb) / (sum(e.values()) + self.BEI)       # aus Erzähltem zählt nur, was für etwas spricht
                    s += f * self.NEBENBEI * max(0.0, math.log(pe / pb))
                s -= math.log(1 + self.TADEL * self.nicht.get((w, v), 0) / (1 + t.get(v, 0))) / len(worte)
            werte[v] = s
        if self.TATSINN and getattr(self, "tatsinn", None):         # was das Ding schon erklärt, spricht nicht auch für die Handlung
            for v, p in self.tatsinn.chancen(worte, {v: (v,) for v in self.faehig}).items():
                werte[v] += self.TATSINN * math.log(max(1e-4, p) * n)
        return werte

    def moegliche(self, w, arten):
        """Was hier alles gemeint sein könnte: {fähigkeit: Dinge, auf die sie sich richten kann}, und was es nehmen kann"""
        da = {"block": sorted({b["name"] for b in w.get("bloecke") or []} | set(w.get("inventar") or {})),
              "wesen": sorted({x["art"] for x in w.get("wesen") or []}), "richtung": sorted(w.get("richtungen") or [])}
        ziele = {v: [d for a in arten.get(v) or (self.faehig[v]["art"],) for d in da.get(a, ())] for v in self.faehig}
        return ziele, da["block"]

    def verstehe(self, worte, wer, w, arten, saat):
        """-> (fähigkeit, ding, ziel, lesart) oder None. self.sicher: wie sicher Handlung und Ding sind"""
        self.sicher, self.werte, self.folgt, self.auch = 0.0, {}, {}, []
        ziele, dinge = self.moegliche(w, arten)
        alle = sorted({d for z in ziele.values() for d in z} | set(dinge))
        if not alle or not worte:
            return None
        o = self._bewerte(worte, wer, ziele, dinge, alle, True)
        if not o:
            return None
        self.werte = o
        hoch = max(o.values())
        meint = sorted(o, key=str)
        ps = [math.exp(o[m] - hoch) for m in meint]
        wahl = random.Random(saat).choices(meint, ps)[0]
        self.sicher = sum(p for m, p in zip(meint, ps) if m[3:] == wahl[3:] and m[:3] == wahl[:3]) / sum(p for m, p in zip(meint, ps) if m[3:] == wahl[3:])
        if not self.sucht:
            wahl = sorted((m for m, s in o.items() if s == hoch), key=str)[0]
        self.auch = self._wie_viele(getattr(self, "roh", None) or worte, wahl, o, random.Random(f"{saat}/viele"))
        return wahl

    def _bewerte(self, worte, wer, ziele, dinge, alle, orte=False):
        grund, tat, nr = self._grund(), self._handlung(worte), {d: i for i, d in enumerate(alle)}
        xs = [self._aussehen(d, wer) for d in alle]
        p = [[a + b for a, b in zip(self._passt(x, xs, grund), self._hiess(x, alle))] for x in worte]
        n = len(worte)
        vorn = [[0.0] * len(alle)]                  # vorn[k][d]: Summe über die ersten k Worte
        for zeile in p:
            vorn.append([a + b for a, b in zip(vorn[-1], zeile)])
        ganz, r, o = vorn[-1], self._reihe(worte), {}
        lz = math.log(len(alle))
        an, an_mir = {}, {}
        if orte and self.lage_bild:
            if ICH in self.hier and ICH not in nr:      # auch es selbst kann ein Anhaltspunkt sein
                alle_i = [*alle, ICH]
                p_i = [z + self._passt(x, [self._aussehen(ICH, wer)], grund) for x, z in zip(worte, p)]
            else:
                alle_i, p_i = alle, p
            nr_i = {d: i for i, d in enumerate(alle_i)}
            an = {d: a[0] for d, a in self._anhalt(worte, alle, alle_i, p_i, nr_i, wer).items()}
            an_mir = {d: a[0] for d, a in self._anhalt(worte, dinge, alle_i, p_i, nr_i, wer, wer).items()} if wer in nr else {}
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
        paar, an_zu = {}, {}
        if self.BEZUG and an:                       # "gib Oma die Banane im Korb"
            for y in {z for v, zs in ziele.items() if self.faehig[v].get("haelt") for z in zs} - set(dinge):
                if max(q[nr[y]] for q in p) > self.GENANNT:
                    an_zu[y] = {d: a[0] for d, a in self._anhalt(worte, dinge, alle_i, p_i, nr_i, wer, y).items()}
        for v, zs in ziele.items():
            if not self.faehig[v].get("haelt"):
                for z in zs:
                    s = tat[v] + max(ganz[nr[z]], an.get(z, -math.inf)) - lz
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
                        if z == wer and d in an_mir and not self.BEZUG:
                            paar[d, z] = max(paar[d, z], an_mir[d])
                    o[v, d, z, TU] = tat[v] + paar[d, z] - 2 * lz + lesen[TU]
        if self.BEZUG:
            passt = lambda x: [a + b for a, b in zip(self._passt(x, xs, grund), self._hiess(x, alle))]
            self.bezug.ordne(worte, o, p, nr, paar, an, an_zu, ganz, passt, r)
        if getattr(self, "richtungen", None):
            self._ordne_wege(worte, o)
        if self.WERSINN and getattr(self, "wersinn", None) and wer in nr:
            q = self.wersinn.chancen(worte, self.WER)
            for m in o:
                if m[3] == TU:
                    o[m] += self.WERSINN * math.log(max(1e-9, q[(m[2] or m[1]) == wer]))
        if self.NAMEN:
            self.namen.ordne(worte, o)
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

"""python vonselbst.py <ordner> <saat> [lernen=600]: Wann lohnt es sich, von sich aus zu reden?
Kortex hat einen eigenen Zustand (will etwas Bestimmtes, sucht etwas, hat Hunger, ist müde, etwas tut weh, oder nichts davon), unterschiedlich stark. Ein Elternteil ist frei oder beschäftigt; das sieht er.
Er darf schweigen oder sagen, was in ihm vorgeht. Das Elternteil reagiert nur auf das, was es aus den WORTEN versteht: Es bringt das genannte Ding, Essen, das Bett oder tröstet. Falsche oder fehlende Worte bringen nichts oder das Falsche.
Reden kostet etwas Mühe, und wer beschäftigt ist, wird meist ungeduldig. Ob Reden sich lohnt, lernt er nur aus dem, was danach mit ihm geschieht."""
import hashlib, json, os, pickle, random, sys, collections
import leben, reden, wege, wege_pruefen as P
from daheim import Daheim
from plauderheim import Plauderheim
from plaudern import PERFEKT, WEIL
from zuhause import FARBEN
from kortex.gespraech import SELBST, DU, Zeichen, Gespraech
from kortex.sprachteil import Sprachteil, ZweiSprachteile
P.Wege, wege.Wege.NIE = Daheim, set(); reden.Plaudern = Plauderheim
pass
Gespraech.KLEINE, Gespraech.LIEBER = 3, .85
O = sys.argv[1]
Q = open(__file__.replace(os.path.basename(__file__), "sprachteil_messen.py")).read()
Q = Q[Q.index("MIT = set()"):Q.index("e = {k: {")]


class Leben:
    def __init__(self, s):
        self.s, self.H = s, pickle.load(open(f"{O}/{s}.pkl", "rb"))
        self.g, self.z = pickle.load(open(f"{O}/{s}.pkl.leben", "rb")); self.G = self.g.gespraech
        self.raum = {"SELBST": SELBST, "DU": DU, "WEIL": WEIL, "z": self.z}; exec(Q, self.raum)
        self.neu()
        self.ereignisse = []
        for t in self.G.taten:
            for r in ((SELBST, DU) if t["wer"] == "ich" else ("wer",)):
                if (q := self.G._gedanke(t, r)) and t["v"] in PERFEKT and t["x"] in self.z.dinge and (t["y"] in self.z.dinge if t["y"] or t["v"] == "reiche" else True) and t["wer"] in (*self.z.dinge, "ich"):
                    self.ereignisse.append((t, r, q))

    def neu(self):
        self.G.zeitwort, self.G.grundwort = {}, {}
        self.netz, self.i = ZweiSprachteile(int(self.s)), 0

    def hoere(self, q, s):
        q, G = dict(q), self.G
        if q["wer"]:
            w = [x for x in s if x[0] != "{"]; q.setdefault("warum", "-")
            G.zeitwort.setdefault((q["wer"], q["v"]), Zeichen()).dazu(w, q["alter"]); G.grundwort.setdefault((q["wer"], q["v"]), Zeichen()).dazu(w, q["warum"])
            q["grund"] = q["warum"] if q["warum"] in G._gruende(w) else None
            q["wann"] = q["alter"] if G._zeiten(w) else None
        self.netz.hoere(q, list(s)); self.i += 1
        if self.i % 500 == 0:
            self.netz.neu_deuten(G._zeiten, G._gruende, G._wie_worte)

    def gedanke(self, q):
        q = {**q, "grund": q["warum"] if q["warum"] != "-" else None}
        if q["wann"] == "früher": q["wann"] = None
        return q

    def erzaehle(self, r):
        """Was es zu einem eigenen Erlebnis sagt -> (gedanke, satz mit Plätzen) oder None. "ich habe ...", von sich selbst"""
        for _ in range(4):
            t, rolle, q = r.choice(self.ereignisse); q = self.gedanke(q)
            if tabu(q): continue
            if a := self.G._suche(self.netz, q):
                return t, rolle, q, a[0]


def pruefe(L, kennt):
    e = collections.Counter(); seh = set(); hoerte = {v: sum(PERFEKT[v] in s for q, s in L.H if q["v"] == v) for v in PERFEKT}
    for t, r, q in reversed(L.ereignisse):
        k = (q["v"], r, q["ding"], q["ziel"], q["alter"], q["grund"], t["wer"])
        if k in seh: continue
        seh.add(k); q = L.gedanke(q); name = L.G._nenne(t["wer"]) if r == "wer" else ""
        zeit = {"eben": ["eben", "heute"], "heute": ["heute"], "gestern": ["gestern"]}.get(q["wann"], [])
        alle = L.raum["erlaubt"](t, r, zeit, q["grund"]); a = L.G._suche(L.netz, q)
        neu = hoerte[q["v"]] >= 3 and ((q["v"], q["ding"], q["ziel"]) not in kennt and (q["ziel"] or (None, q["ding"]) not in kennt))
        w = L.G._setze_ein(q, a[0], name) if a else None; gut = bool(w) and " ".join(w) in alle
        e["n"] += 1; e["sagt"] += bool(w); e["gut"] += gut; e["neu n"] += bool(neu); e["neu gut"] += bool(neu) and gut
        if w:
            z = L.z; teile = set(w); namen = {x.name for x in z.dinge.values()} - {z.heisst(t["wer"])}; soll = {z.dinge[x].name for x in (t["x"], t["y"]) if x}
            farben = {f for x in w if (f := z._stamm(x)) in FARBEN}
            e["falsch"] += bool((teile & namen) - soll or (teile & set(PERFEKT.values())) - {PERFEKT[t["v"]]} or (teile & {"eben", "heute", "gestern"}) - set(zeit) or farben - {z.dinge[t["x"]].farbe})
    return dict(e)



from kortex.sprachteil import Zaehler
from zuhause import DER
def tabu(q): return False


M = {tuple(k.split("|")): v for k, v in json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "welt/lagen_saetze.json"))).items() if k != "_"}
ROLLE = {"selbst": SELBST, "du": DU, "alle": "#alle"}
OHNE = {"hunger", "müde", "weh"}
fremd = lambda v, name: v not in OHNE and hashlib.sha256(f"{v} {name}".encode()).digest()[0] % 2 == 0


def saetze(z, v, rolle, x, y):
    d = z.dinge.get(x); f = z.dinge.get(y); aus = []
    for m in M[v, rolle]:
        e = {"N": d and f"{DER['nom'][d.g]} {d.name}", "A": d and f"{DER['akk'][d.g]} {d.name}", "D": f and f"{DER['dat'][f.g]} {f.name}", "F": d and d.farbe}
        aus.append(" ".join(e.get(w, w) or w for w in m.split()))
    return aus


class Redner(Leben):
    def neu(self):
        super().neu(); self.lagewort = Zeichen(); self.zaehl = Zaehler()

    def situation(self, r, v, rolle, pruef=False):
        """-> (gedanke, x, y) aus Dingen, die es kennt"""
        if v in OHNE: return self.denk(v, rolle, None, None), None, None
        z, D = self.z, self.dinge
        for _ in range(40):
            x = r.choice(D); y = r.choice(D) if v.startswith("liegt") else None
            if v == "farbe" and not z.dinge[x].farbe or y and z.dinge[y].name == z.dinge[x].name: continue
            if not pruef and fremd(v, z.dinge[x].name): continue
            if (q := self.denk(v, rolle, x, y)): return q, x, y

    def denk(self, v, rolle, x, y):
        a, b = x and self.G._nenne(x), y and self.G._nenne(y)
        if x and not a or y and not b: return None
        return {"v": "~" + v, "wer": ROLLE[rolle], "wann": None, "alter": None, "grund": None, "warum": "-", "aussehen": x, "wie": "+" if v == "farbe" else None, "ding": a, "ziel": b}

    def hoere_lage(self, r):
        v, rolle = r.choice(sorted(M)); s = self.situation(r, v, rolle)
        if not s: return
        q, x, y = s; satz = r.choice(saetze(self.z, v, rolle, x, y)).split()
        for k in ("ding", "ziel"):
            if q[k]:
                if satz.count(q[k]) != 1: return                # versteht den Namen nicht
                satz[satz.index(q[k])] = "{" + k + "}"
        if v == "farbe":
            w = satz[-1]
            if self.G._wie_wort(x, [w])[0] > self.G.WIE:
                d = self.G.wiewort.setdefault(satz[-2], {}); d[w] = d.get(w, 0) + 1; self.G.wiebei.setdefault(w, set()).add(q["ding"]); satz[-1] = "{wie}"
            else: return
        self.lagewort.dazu([w for w in satz if w[0] != "{"], (q["v"], q["wer"]))
        self.netz.hoere(q, satz); self.zaehl.hoere(q, satz); self.gehoert[v, rolle] += 1

    def passt(self, q, satz):
        """Hört es sich selbst so, wie es das meint?"""
        if any(w[0] != "{" and self.G._ist_name(w) for w in satz) and q["ding"]: return False
        if "{wie}" in satz:             # eine Farbe nur, wenn er sich sicher ist, wie im Alltag
            G = self.G; w = G._setze_ein(q, satz); wort = w and w[satz.index("{wie}")]; gut = G._wie_wort(q["aussehen"], [wort])[0] if wort else 0
            if gut < G.WIE_SAGT or gut < G.WIE_TREFF * G._ganz(wort) or gut < G._wie_wort(q["aussehen"], G._wie_worte(G.wiebei))[0] - G.WIE_SAGT: return False
        T, w = self.lagewort, [w for w in dict.fromkeys(satz) if w[0] != "{"]
        k = {x: sum(T.eins(a, x) for a in w if a not in self.netz.ist.kleine()) for x in T.alle}          # alle Worte zusammen: "ich will ... nicht"
        return bool(k) and k.get((q["v"], q["wer"]), 0) == max(k.values()) > 0

    def sage(self, q):
        nie = {w for w in self.netz.ist.worte if w[0] not in "{<>" and w not in self.netz.ist.kleine() and self.G._anzeichen(self.G.zeitwort, [w])}
        a = self.netz.sage(q, lambda s: self.passt(q, s), nie=nie)
        return a[0] if a and a[1] > .5 else None


def lerne(l, n, r):
    l.neu(); l.gehoert = collections.Counter(); l.G.wiewort = {k: dict(v) for k, v in wiewort.items()}; l.G.wiebei = {k: set(v) for k, v in wiebei.items()}
    wann = collections.Counter(int(r.random() * len(l.H)) for _ in range(n))
    for i, (q, s) in enumerate(l.H):
        l.hoere(q, s)
        for _ in range(wann[i]): l.hoere_lage(r)


def pruefe_lagen(l, r):
    e = {}; bsp = []
    for v, rolle in sorted(M):
        c = e[f"{v}|{rolle}"] = collections.Counter(); seh = set()
        for _ in range(60):
            s = l.situation(r, v, rolle, True)
            if not s: continue
            q, x, y = s; k = x and l.z.dinge[x].name, y and l.z.dinge[y].name
            if k in seh or len(seh) >= 16: continue
            seh.add(k); art = "fremd" if x and fremd(v, k[0]) else "bekannt"
            soll = set(saetze(l.z, v, rolle, x, y)); andere = {b for a in M if a != (v, rolle) and (a[0].startswith("liegt") <= bool(y)) and (a[0] in OHNE or x) for b in saetze(l.z, *a, x, y)} - soll
            for n in ("netz", "zähler"):
                a = l.sage(q) if n == "netz" else (l.zaehl.sage(q) or [None])[0]
                w = a and l.G._setze_ein(q, a); t = " ".join(w) if w else None
                c[n, art, "n"] += 1; c[n, art, "sagt"] += bool(t); c[n, art, "gut"] += t in soll; c[n, "anderes"] += t in andere
                if n == "netz": bsp.append((v, rolle, art, t or "-", "✓" if t in soll else sorted(soll)[0]))
    return e, bsp



REDEN = "will", "sucht", "hunger", "müde", "weh"
MUEHE, UNGEDULD = .1, .3


def versteht(l, worte, raum):
    """Was ein Mensch versteht: die Situation, deren Sätze am besten passen, wenn es eindeutig ist -> (zustand, ding) oder None"""
    w = set(worte); G = []
    for v in REDEN:
        for x in raum if v not in OHNE else (None,):
            if x and l.z.dinge[x].name not in w: continue
            for s in saetze(l.z, v, "selbst", x, None):
                b = set(s.split()) - {"der", "die", "das", "den"}; G.append((len(b & w) / len(b | w - {"der", "die", "das", "den"}), v, x))
    G.sort(key=lambda g: -g[0])
    return G[0][1:] if G and G[0][0] >= .6 and (len(G) < 2 or not any(g[0] == G[0][0] and g[1:] != G[0][1:] for g in G[1:])) else None


def lage(l, r):
    raum = r.sample(l.dinge, 5); namen = {}
    raum = [x for x in raum if namen.setdefault(l.z.dinge[x].name, x) == x]
    v = r.choice((*REDEN, None, None)); x = r.choice(raum) if v in ("will", "sucht") else None
    return raum, v, x, r.random() if v else 0.0, r.random() < .35            # Zustand, Ding, wie stark, beschäftigt


def folge(l, raum, v, x, stark, zu_tun, satz, r):
    """-> (wie viel besser es ihm danach geht, erfüllt?, verstanden)"""
    if not satz: return 0.0, False, None
    if zu_tun and r.random() < .8: return -MUEHE - UNGEDULD, False, "beschäftigt"
    m = versteht(l, satz, raum)
    if m is None: return -MUEHE, False, None
    gut = v is not None and m == (v, x)
    return (stark if gut else 0) - MUEHE, gut, m


class Lust:
    """Lernt, was Reden ihm gebracht hat: je Zustand, Stärke (grob) und ob jemand Zeit hat. Unbekanntes schätzt es nach dem, was ähnlich war."""
    def __init__(self): self.n, self.s = collections.Counter(), collections.Counter()
    def merk(self, v, stark, zu_tun): return [(v, int(stark * 4), zu_tun), (int(stark * 4), zu_tun), (zu_tun,)]
    def wert(self, *a):
        w = 0.0
        for k in reversed(self.merk(*a)): w = (self.s[k] + 4 * w) / (self.n[k] + 4)
        return w
    def lerne(self, a, b):
        for k in self.merk(*a): self.n[k] += 1; self.s[k] += b


s, N = sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 600
l = Redner(s); wiewort, wiebei = l.G.wiewort, l.G.wiebei
l.dinge = sorted(x for x in l.G.w.eigen if x in l.z.dinge and l.z.dinge[x].art not in ("mensch", "kind", "werk"))
lerne(l, 800, random.Random(s))
fest = {}
def worte(v, x):
    """Was er sagt, wenn er diesen Zustand hat. Ohne Zustand plappert er etwas über ein Ding, das er sieht"""
    if (v, x) not in fest:
        q = l.denk(v, "selbst", x, None); a = q and l.sage(q); fest[v, x] = a and l.G._setze_ein(q, a)
    return fest[v, x]

lust, r = Lust(), random.Random(s + "l"); verlauf = []
def spiele(wahl, r, lernt=None):
    e = collections.Counter()
    for i in range(400 if lernt is None else N):
        raum, v, x, stark, zu_tun = lage(l, r); redet = wahl(i, v, stark, zu_tun, r)
        satz = worte(v or "will", x if v else r.choice(raum)) if redet else None
        b, gut, m = folge(l, raum, v, x, stark, zu_tun, satz, r)
        if redet and lernt is not None: lernt.lerne((v, stark, zu_tun), b)
        e["wohl"] += b; art = "nichts" if not v or stark < .1 else "beschäftigt" if zu_tun else "stark" if stark >= .4 else "schwach"
        e[art, "n"] += 1; e[art, "redet"] += redet; e[art, "gut"] += gut
        if redet and satz:
            e["gesagt"] += 1; e["richtig"] += " ".join(satz) in saetze(l.z, v or "will", "selbst", x, None) if v else 0; e["mit grund"] += bool(v); e["falsch verstanden"] += m not in (None, "beschäftigt") and v is not None and m != (v, x)
    return {" ".join(k) if isinstance(k, tuple) else k: w for k, w in e.items()}

probier = lambda i, v, st, zu, r: r.random() < max(.05, .5 * (1 - i / (.6 * N))) or lust.wert(v, st, zu) > 0
spiele(probier, r, lust)
aus = {"gelernt": spiele(lambda i, v, st, zu, r: lust.wert(v, st, zu) > 0, random.Random(s + "t")),
       "stumm": spiele(lambda *a: False, random.Random(s + "t")), "immer": spiele(lambda i, v, st, zu, r: True, random.Random(s + "t")),
       "regel": spiele(lambda i, v, st, zu, r: v is not None, random.Random(s + "t")), "bestens": spiele(lambda i, v, st, zu, r: v is not None and st * (.2 if zu else 1) > MUEHE + (.8 * UNGEDULD if zu else 0), random.Random(s + "t"))}
json.dump(aus, open(f"{O}/{s}-selbst{os.environ.get('NAME', '')}.json", "w"), ensure_ascii=False)
for k, e in aus.items(): print(k, e)
for (v, x), w in list(fest.items())[:40]: print(v, " ".join(w or ["-"]))

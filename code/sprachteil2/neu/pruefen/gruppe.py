"""python gruppe.py <ordner> <a> <b> <c> <d> [k]: Lernen Kortexe besser sprechen, wenn sie einander zuhören?
a, b, c sind Lernende, d hat schon ein ganzes Leben Sprechen geübt (guter Sprecher). Vier Fassungen, dieselben Leben, dieselben Prüfgedanken:
allein      nur Menschen (die Sätze ihres eigenen Lebens)
anfaenger   dazu je Menschensatz k Sätze voneinander: Jeder erzählt mit seinem jetzigen Können von einem eigenen Erlebnis, die anderen zwei hören zu und lernen (auch Fehler)
guter       dazu ebenso viele Sätze von d
menschen    dazu ebenso viele Menschensätze aus dem Leben von d (Obergrenze: Was brächte einfach mehr Menschliches?)
Annahme: Zuhörer sehen das Erlebnis des anderen und deuten es richtig. Neu ist ein Prüfgedanke nur, wenn seine Verbindung in KEINER Fassung zu hören war."""
import hashlib, json, pickle, random, sys, collections
import leben, reden, wege, wege_pruefen as P
from daheim import Daheim
from plauderheim import Plauderheim
from plaudern import PERFEKT, WEIL
from zuhause import FARBEN
from kortex.gespraech import SELBST, DU, Zeichen, Gespraech
from kortex.sprachteil import Sprachteil
P.Wege, wege.Wege.NIE = Daheim, set(); reden.Plaudern = Plauderheim
for k, v in {"GLEICH": 1, "SCHLUSS": 3, "PAAR": 1, "TRAUM": 3, "FOLGE": 1}.items(): setattr(Sprachteil, k, v)
Gespraech.KLEINE, Gespraech.LIEBER = 3, .85
O, NAMEN, K = sys.argv[1], sys.argv[2:6], int(sys.argv[6]) if len(sys.argv) > 6 else 1
Q = open(__file__.replace("gruppe.py", "sprachteil_messen.py")).read()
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
        self.netz, self.i = Sprachteil(int(self.s)), 0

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


def tabu(q):
    """Die Hälfte der Verbindungen, die kein Mensch sagte: Darüber spricht auch kein Kortex, damit etwas wirklich Neues zum Prüfen bleibt"""
    k = q["v"], q["ding"], q["ziel"]
    return k not in von_menschen and hashlib.sha256(repr(k).encode()).digest()[0] % 2 == 0


L = [Leben(s) for s in NAMEN]; d = L.pop()
for q, s in d.H: d.hoere(q, s)
menschen = [(q, s) for q, s in d.H if q["wer"]]
paare = lambda q: {(q["v"], q["ding"], q["ziel"])}
kennt = {(q["v"], q["ding"], q["ziel"]) for l in (*L, d) for q, s in l.H if q["wer"]} | {(None, q["ding"]) for l in (*L, d) for q, s in l.H if not q["wer"] and s[-1] in PERFEKT.values()}
von_menschen = set(kennt)
netze, gesagt = {}, collections.Counter()
for art in ("allein", "anfaenger", "guter", "menschen"):
    for l in L: l.neu()
    r = random.Random(f"{NAMEN}{art}"); n = [0, 0, 0]
    for i in range(max(len(l.H) for l in L)):
        for j, l in enumerate(L):
            if i >= len(l.H): continue
            q, s = l.H[i]; l.hoere(q, s)
            if not q["wer"] or art == "allein": continue
            for _ in range(K):
                if art == "menschen":
                    x = r.choice(menschen)
                else:
                    sprecher = d if art == "guter" else L[r.choice([x for x in range(3) if x != j])]
                    x = sprecher.erzaehle(r)
                    if not x: continue
                    t, rolle, q2, satz = x
                    name = sprecher.G._nenne(t["wer"]) if rolle == "wer" else ""; w = sprecher.G._setze_ein(q2, satz, name)
                    zeit = {"eben": ["eben", "heute"], "heute": ["heute"], "gestern": ["gestern"]}.get(q2["wann"], [])
                    gesagt[art] += 1; gesagt[art, "gut"] += bool(w) and " ".join(w) in sprecher.raum["erlaubt"](t, rolle, zeit, q2["grund"])
                    kennt |= paare(q2); x = q2, satz
                l.hoere(*x)
    netze[art] = [(l.netz, l.G.zeitwort, l.G.grundwort) for l in L]
aus = {}
for art, N in netze.items():
    aus[art] = []
    for l, (l.netz, l.G.zeitwort, l.G.grundwort) in zip(L, N):
        aus[art].append(pruefe(l, kennt))
json.dump({"werte": aus, "gesagt": {" ".join(k) if isinstance(k, tuple) else k: v for k, v in gesagt.items()}}, open(f"{O}/gruppe-{'-'.join(NAMEN)}-k{K}.json", "w"), ensure_ascii=False)
for art, X in aus.items():
    c = sum((collections.Counter(x) for x in X), collections.Counter()); print(art, dict(c), f"neu {c['neu gut'] / max(1, c['neu n']):.1%} gesagt {c['gut'] / max(1, c['sagt']):.1%}")
print(dict(gesagt))

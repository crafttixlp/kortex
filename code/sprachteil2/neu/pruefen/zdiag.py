"""python zwei.py <ordner> <saat> [saetze=800]: mehr Satzarten. Er sieht eine Situation (jemand zeigt, sucht, will, gibt; etwas liegt auf etwas) und hört dazu einen Satz.
Die Situation kommt fertig herein, wie ein Gedanke. Welche Worte dazu passen, lernt das Netz selbst, gemischt unter die Sätze seines Lebens.
Bei jeder Satzart kommt die Hälfte der Dinge nie vor: Daran wird geprüft, ob er sie überträgt. Vergleich: der Zähler, und dieselben alten Prüfungen ohne die neuen Sätze."""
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
for k, v in json.loads(os.environ.get('GEH', '{}')).items(): setattr(Gespraech, k, v)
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
        self.lagewort.dazu([w for w in satz if w[0] != "{" or w == "{wie}"], (q["v"], q["wer"]))      # dass eine Farbe vorkommt, sagt auch etwas
        self.netz.hoere(q, satz); self.zaehl.hoere(q, satz); self.gehoert[v, rolle] += 1

    def passt(self, q, satz):
        """Hört es sich selbst so, wie es das meint?"""
        if any(w[0] != "{" and self.G._ist_name(w) for w in satz) and q["ding"]: return False
        if "{wie}" in satz:             # eine Farbe nur, wenn er sich sicher ist, wie im Alltag
            G = self.G; w = G._setze_ein(q, satz); wort = w and w[satz.index("{wie}")]; gut = G._wie_wort(q["aussehen"], [wort])[0] if wort else 0
            if gut < G.WIE_SAGT or gut < G.WIE_TREFF * G._ganz(wort) or G.WIE_NAH and gut / G._ganz(wort) < max(G._wie_wort(q["aussehen"], [x])[0] / G._ganz(x) for x in G._wie_worte(G.wiebei)) - G.WIE_NAH \
                or not G.WIE_NAH and gut < G._wie_wort(q["aussehen"], G._wie_worte(G.wiebei))[0] - G.WIE_SAGT: return False
        T, w = self.lagewort, [w for w in dict.fromkeys(satz) if w[0] != "{" or w == "{wie}"]
        k = {x: sum(T.eins(a, x) for a in w if a not in self.netz.ist.kleine()) for x in T.alle}          # alle Worte zusammen: "ich will ... nicht"
        return bool(k) and k.get((q["v"], q["wer"]), 0) == max(k.values()) > 0

    def sage(self, q):
        nie = {w for w in self.netz.ist.worte if w[0] not in "{<>" and w not in self.netz.ist.kleine() and self.G._anzeichen(self.G.zeitwort, [w])}
        a = self.netz.sage(q, lambda s: self.passt(q, s), nie=nie)
        if q["v"] == "~farbe" and not (a and a[1] > .5):
            b = self.netz.sage(q, None, nie=nie); Z = []
            def spur(fr, ev, arg):
                if ev == "call": return spur if fr.f_code.co_name == "passt" else None
                if ev == "return": Z.append((fr.f_lineno, {k: (round(v, 2) if isinstance(v, float) else v) for k, v in fr.f_locals.items() if k in ("gut", "wort", "w", "k")}))
                return spur
            if b: sys.settrace(spur); self.passt(q, b[0]); sys.settrace(None)
            G = self.G; print("DIAG", q["ding"], b, Z, "namen", [x for x in b[0] if x[0] != "{" and G._ist_name(x)] if b else None, "wahr", self.z.dinge[q["aussehen"]].farbe, {f: (round(G._wie_wort(q["aussehen"], [f])[0], 1), round(G._ganz(f), 1), G.wiewort.get("ist", {}).get(f), len(G.wiebei.get(f, ())), sum(G.wiewort.get(f, {}).values())) for f in FARBEN})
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


s, N = sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 800
l = Redner(s); wiewort, wiebei = l.G.wiewort, l.G.wiebei
l.dinge = sorted(x for x in l.G.w.eigen if x in l.z.dinge and l.z.dinge[x].art not in ("mensch", "kind", "werk"))
kennt = {(q["v"], q["ding"], q["ziel"]) for q, t in l.H if q["wer"]} | {(None, q["ding"]) for q, t in l.H if not q["wer"] and t[-1] in PERFEKT.values()}
lerne(l, 0, random.Random(s)); ohne = pruefe(l, kennt)
lerne(l, N, random.Random(s)); mit = pruefe(l, kennt); e, bsp = pruefe_lagen(l, random.Random(s + "p"))
json.dump({"ohne": ohne, "mit": mit, "gehoert": {"|".join(k): v for k, v in l.gehoert.items()}, "lagen": {k: {" ".join(a): n for a, n in c.items()} for k, c in e.items()}}, open(f"{O}/{s}-fdiag{os.environ.get('NAME', '')}.json", "w"), ensure_ascii=False)
print("ohne", ohne, "\nmit", mit, "\n", dict(l.gehoert), len(l.dinge))
for b in bsp: print(*b)

"""Bezug: Welche Worte im Satz gehören zusammen?

Worte zählt Kortex sonst einzeln, egal wo sie stehen. Hier achtet er darauf, was bei welchem genannten Ding steht: "leg die puppe neben den stock"
und "neben den stock leg die puppe" haben dieselben Worte in anderer Folge, "neben" gehört beide Male zum Stock.

Angelegt ist: Ein Satz hat Stellen, an denen ein Ding genannt wird. Zu so einer Stelle gehören die Worte, die sonst auch vor Namen stehen. Was direkt
davor oder danach steht, fällt auf, ebenso, welche Worte sonst noch im Satz sind. Eben Genanntes bleibt im Sinn, auch in den nächsten Satz hinein.
Gelernt ist, aus Irrtum bei Bitten: welche Worte vor Namen stehen, was "neben" oder "daneben" an welcher Stelle über das Ding sagt, was es heißt,
wenn ein Ding genannt ist, das sonst keine Rolle spielt, und dass "sie" zu dem passt, was vorher mit "die" genannt wurde. Kein Wort steht im Code.
"""
import math

TU, LASS, OHNE = "tu", "lass", "ohne"


class Bezug:
    TEMPO, HALB = 1.0, 5.0
    NAH = 120               # so lange bleibt Genanntes im Sinn (Zeit des Körpers, rund sechs Handlungen)
    REIN = .6               # so einheitlich muss ein Wort zu Dingen einer Form gesagt werden, um ihr Name zu sein
    GENANNT = 1.5           # so gut muss ein Name passen, damit das Ding dort genannt ist
    HOECHST = 6.0           # so viel sagt ein einzelner Anhaltspunkt höchstens

    def __init__(self, w):
        self.w = w
        self.kraft, self.mal = {}, {}       # merkmal -> wie sehr es dafür spricht, so oft daraus gelernt
        self.vor = {}                       # wort -> [so oft direkt vor einem Namen, so oft vor einem Namen oder Begleiter, so oft überhaupt]
        self.eben, self.zeit = None, 0      # der letzte Satz und wann er fiel
        self.namen = 0, {}
        self.mit = {}                       # name -> {womit die Stelle anfängt, an der er steht: so oft}

    # --- Stellen --------------------------------------------------------------------

    def _name(self, w):
        """Heißt so ein Ding? Dann sagt man es fast nur zu Dingen einer Form, und es steht selten vor einem anderen Namen"""
        if self.namen[0] != self.w.gehoert // 100:
            self.namen = self.w.gehoert // 100, {}
        z = self.namen[1]
        if w not in z:
            h = [(n, d) for d, n in self.w.hiess.get(w, {}).items() if d in self.w.eigen]
            alle = sum(n for n, _ in h)
            eins = alle >= 2 and max(sum(n for n, d in h if self.w._abstand(d, x) < .16) for _, x in sorted(h, reverse=True)[:3]) / alle
            z[w] = (eins > self.REIN or eins > self.REIN / 2 and self.vor.get(w, (0, 0, 0))[2] >= 5 and self.w._ist_name(w)) and not self._begleitet(w)
        return z[w]

    def _begleitet(self, w):
        a, b, n = self.vor.get(w, (0, 0, 0))
        return n >= 5 and a > .12 * n and b > .45 * n

    def hoere(self, worte):
        """Jeder Satz lehrt, welche Worte vor Namen stehen"""
        name = bei = False
        for w in reversed(worte):
            z = self.vor.setdefault(w, [0, 0, 0])
            z[0] += name
            z[1] += bei
            z[2] += 1
            name = self._name(w)
            bei = name or bei and self._begleitet(w)
        for a, b in self.stellen(worte):
            if b - a > 1:
                d = self.mit.setdefault(worte[b - 1], {})
                d[worte[a]] = d.get(worte[a], 0) + 1

    def _meist(self, name):
        """Womit fängt es meistens an, wenn von so etwas die Rede ist? ("die" bei Tasse)"""
        d = self.mit.get(name)
        return max(sorted(d), key=d.get) if d else None

    def stellen(self, worte):
        """-> [(anfang, ende)], das letzte Wort ist der Name"""
        aus, frei = [], 0
        for i, w in enumerate(worte):
            if self._name(w):
                a = i
                while a > frei and self._begleitet(worte[a - 1]):
                    a -= 1
                aus.append((a, i + 1))
                frei = i + 1
        return aus

    def merke(self, worte):
        self.eben = (list(worte), self.zeit) if self.stellen(worte) else self.eben

    # --- Merkmale -------------------------------------------------------------------

    def _sicht(self, worte):
        """Was an dem Satz auffällt: Stellen (auch die aus dem Satz davor), was bei ihnen steht, und die übrigen Worte"""
        st = self.stellen(worte)
        drin = {q for a, b in st for q in range(a, b)}
        frei = [q for q in range(len(worte)) if q not in drin]
        orte = []
        for nr, (a, b) in enumerate(st):
            orte.append({"alt": False, "dabei": tuple(dict.fromkeys(worte[a:b - 1])), "davor": worte[a - 1] if a and a - 1 not in drin else "<" if not a else "|",
                         "danach": worte[b] if b < len(worte) and b not in drin else ">" if b >= len(worte) else "|", "nr": nr, "bis": b, "worte": worte[a:b]})
        if self.eben and self.zeit - self.eben[1] <= self.NAH:
            alt = self.eben[0]
            for nr, (a, b) in enumerate(self.stellen(alt)):
                orte.append({"alt": True, "dabei": tuple(dict.fromkeys(alt[a:b - 1])), "davor": alt[a - 1] if a else "<", "danach": alt[b] if b < len(alt) else ">", "nr": nr, "bis": 0, "worte": alt[a:b]})
        vor_st, nach_st = {a - 1 for a, _ in st}, {b for _, b in st}
        rest = []
        for i, q in enumerate(frei):
            x = worte[q]
            rest += [x, x + "_" if q in vor_st else "_" + x if q in nach_st else x + "."]
            rest.append((worte[frei[i - 1]] if i else "<") + " " + x)
        return {"orte": orte, "neu": len(st), "rest": tuple(dict.fromkeys(rest)), "frei": frei, "worte": worte}

    def _merkmale(self, s, schluessel):
        """Alles, was für diese Deutung zählt. schluessel: (fähigkeit, lesart, zwei Dinge?, zeigt der Rest, wo es liegt?, stelle des Dings, stelle des Ziels)"""
        v, l, zwei, anhalt, *wo = schluessel
        aus = [("v", v, r) for r in s["rest"]] + [("l", l, r) for r in s["rest"]]
        aus += [("n", v, min(2, s["neu"])), ("n2", zwei, min(2, s["neu"]))]
        for rolle, i in zip(("ziel1",) if not zwei else ("ding", "ziel"), wo):
            if i is None:
                aus += [("ohne", rolle, s["neu"] > 0), ("ohne", rolle, v)]
                continue
            o = s["orte"][i]
            aus += [("alt", rolle, o["alt"], s["neu"] > 0), ("nr", rolle, min(2, o["nr"]))]
            aus += [("in", rolle, x) for x in o["dabei"]]
            if not o["alt"]:
                aus += [("vor", rolle, o["davor"]), ("nach", rolle, o["danach"]), ("vor", rolle, v, o["davor"]), ("nach", rolle, v, o["danach"])]
            if len(s["orte"]) > 1 or o["alt"]:      # welches von mehreren passt zu "sie", "ihn", "den"?
                aus += [("paar", x, s["worte"][q]) for x in o["dabei"] for q in s["frei"] if q >= o["bis"]]
                if (x := self._meist(o["worte"][-1])):
                    aus += [("sorte", x, s["worte"][q]) for q in s["frei"] if q >= o["bis"]]
        for i, o in enumerate(s["orte"]):
            if i not in wo and not o["alt"]:
                seite = "nur" if wo[0] is None or s["orte"][wo[0]]["alt"] else "vorn" if i < wo[0] else "hinten"      # vor oder nach dem Ding?
                art = "anhalt" if anhalt else "übrig"
                aus += [(art, zwei), (art, seite), (art + " vor", o["davor"]), (art + " vor", seite, o["davor"]), (art + " nach", o["danach"])]
        return aus

    def _wert(self, s, schluessel):
        z = s.setdefault("werte", {})
        if schluessel not in z:
            k = self.kraft
            z[schluessel] = sum(k.get(m, 0.0) for m in self._merkmale(s, schluessel))
        return z[schluessel]

    # --- Deuten ---------------------------------------------------------------------

    def ordne(self, worte, o, p, nr, paar, an, an_zu, ganz, passt, folge):
        """Rechnet in o (deutung -> wert) ein, was wozu gehört. p: je Wort, wie es auf jedes Ding passt.
        an, an_zu: Werte, wenn ein Teil des Satzes nur sagt, wo das Ding liegt ("die Banane im Korb"); an_zu je Empfänger. folge: wie sehr diese Worte sonst danach klingen, dass zuerst das Ding (0) oder zuerst das Ziel (1) kommt"""
        s = self._sicht(worte)
        orte, n = s["orte"], len(nr)
        for ort in orte:
            ort["p"] = [0.0] * n
            zeilen = p[ort["bis"] - len(ort["worte"]):ort["bis"]] if not ort["alt"] else [passt(x) for x in ort["worte"]]
            for z in zeilen:
                for i in range(n):
                    ort["p"][i] += z[i]
            ort["name"] = zeilen[-1]
        sonst = [p[q] for q in s["frei"]]
        summe = [sum(z[i] for z in sonst) for i in range(n)]
        neu, alt = [i for i, x in enumerate(orte) if not x["alt"]], [i for i, x in enumerate(orte) if x["alt"]]
        wo = []
        for d in range(n):                                  # an welcher Stelle ist es genannt?
            a = max((i for i in neu if orte[i]["name"][d] > self.GENANNT), key=lambda i: orte[i]["p"][d], default=None)
            b = max((i for i in alt if orte[i]["name"][d] > self.GENANNT), key=lambda i: orte[i]["p"][d], default=None) if a is None else None
            wo.append(a if a is not None else b)
        wahl = {}
        for m in o:
            v, x, y, l = m
            i, j = nr.get(x), nr.get(y) if y else None
            if i is None or y and j is None:
                continue
            a, b = wo[i], wo[j] if y else None
            if y and a is not None and a == b:              # eine Stelle nennt nur eins
                if orte[a]["p"][i] >= orte[a]["p"][j]:
                    b = None
                else:
                    a = None
            stelle = (a, b) if y else (a,)
            k, liegt = (v, l, bool(y), False, *stelle), (v, l, bool(y), True, *stelle)
            wahl[m] = k
            if not orte or l != TU:
                o[m] += self._wert(s, k)
                continue
            if not y:
                e, war, da = ganz[i], max(ganz[i], an.get(x, -math.inf)), an.get(x, -math.inf)
                if len(neu) > 1 or a is not None and orte[a]["alt"]:
                    e = summe[i] + (orte[a]["p"][i] if a is not None else sum(orte[q]["p"][i] for q in neu))
            else:
                e, da = paar[x, y], an_zu.get(y, {}).get(x, -math.inf)
                war = e
                if a is not None and b is not None:
                    e = sum(max(z[i], z[j]) for z in sonst) + orte[a]["p"][i] + orte[b]["p"][j] - 1.0
                    e += sum(min(0.0, max(orte[q]["p"][i], orte[q]["p"][j])) for q in neu if q not in (a, b))
                    if not orte[a]["alt"] and not orte[b]["alt"]:
                        e += folge[a > b]
            e += self._wert(s, k)
            if da > -math.inf and da + self._wert(s, liegt) > e:      # beides ist möglich, das Wahrscheinlichere zählt
                e, wahl[m] = da + self._wert(s, liegt), liegt
            o[m] += e - war
        s.pop("werte", None)
        for ort in orte:
            del ort["p"], ort["name"]
        self.zuletzt = s, wahl, o

    # --- Lernen ---------------------------------------------------------------------

    def lerne(self, sicht, passt, g=1.0):
        """So war es gemeint. passt(deutung) sagt, ob sie dazu stimmt; bleiben mehrere, teilen sie sich die Zustimmung."""
        s, wahl, o = sicht
        gut = {m: o[m] for m in wahl if passt(m)}
        if not gut:
            return
        hoch = max(o.values())
        p = {m: math.exp(x - hoch) for m, x in o.items() if x > hoch - 12}
        ganz, spitze = sum(p.values()), max(gut.values())
        soll = {m: math.exp(x - spitze) for m, x in gut.items() if x > spitze - 8}
        teil = sum(soll.values())
        je = {}
        for m, x in soll.items():
            je[wahl[m]] = je.get(wahl[m], 0.0) + x / teil
        for m, x in p.items():
            if m in wahl:
                je[wahl[m]] = je.get(wahl[m], 0.0) - x / ganz
        d = {}
        for k, x in je.items():
            if abs(x) > .002:
                for f in self._merkmale(s, k):
                    d[f] = d.get(f, 0.0) + x
        for f, x in d.items():
            if abs(x) > .002:
                n = self.mal[f] = self.mal.get(f, 0) + abs(x)
                self.kraft[f] = max(-self.HOECHST, min(self.HOECHST, self.kraft.get(f, 0.0) + self.TEMPO * g * x / math.sqrt(1 + n / self.HALB)))

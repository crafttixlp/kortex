"""Welten mit verborgenen Gesetzen. Je Saat werden andere Eigenschaften, Richtungen und Zahlen ausgewürfelt; Namen sind sinnlos.

vergleich: Es klappt, wenn das Beste, was man dabeihat, in einer Eigenschaft mindestens so groß ist wie eine Eigenschaft des Dings
schloss:   Es klappt, wenn etwas Mitgeführtes in einem Merkmal zum Ding passt
schwelle:  Es hängt nur am Ding: ab einem Wert klappt es nie
keins:     Jedes Ding ist ausgewürfelt. Hier gibt es nichts zu finden (Kontrolle)
Weiche Dinge (vergleich, schloss) gehen auch mit bloßen Händen. Jedes zehnte Ding ist eine Ausnahme.
"""
import random

ARTEN = "vergleich", "schloss", "schwelle", "keins"
ZAHLEN = ["mur", "pel", "tas", "gon"]           # sinnlose Namen, damit niemand Bedeutung hineinliest
WORTE = {"fib": ["a", "b", "c", "d"], "lor": ["e", "f", "g", "h"]}


class Gesetz:
    def __init__(self, saat, art, ausnahmen=0.1):
        r = self.r = random.Random(f"gesetz{art}{saat}")
        self.art, self.ausnahmen, self.vergeben = art, ausnahmen, set()
        self.k, self.q = r.choice(ZAHLEN), r.choice(ZAHLEN)     # Eigenschaft am Ding, Eigenschaft am Werkzeug
        self.wort_d, self.wort_w = (r.choice(sorted(WORTE)) for _ in "ab")
        self.passt = dict(zip(WORTE[self.wort_w], WORTE[self.wort_d])) if self.wort_d != self.wort_w else None
        self.weich = r.uniform(1.0, 2.0)
        self.grenze = r.uniform(3, 6)
        self.eigen, self.klar = {}, {}

    def name(self):
        while True:
            s = "".join(self.r.choice("bdfgklmnprstvz") + self.r.choice("aeiou") for _ in range(3))
            if s not in self.vergeben:
                self.vergeben.add(s)
                return s

    def _aussehen(self, hoechstens):
        r = self.r
        e = {k: round(r.uniform(0.3, hoechstens), 2) for k in ZAHLEN}
        return {**e, **{k: r.choice(v) for k, v in WORTE.items()}}

    def ding(self, hoechstens=8.0, **fest):
        d = self.name()
        self.eigen[d] = {**self._aussehen(8.0), self.k: round(self.r.uniform(0.3, hoechstens), 2), **fest}
        if self.r.random() < (1 if self.art == "keins" else self.ausnahmen):
            self.klar[d] = self.r.random() < 0.5
        return d

    def werkzeug(self, wert, wort=None):
        d = self.name()
        self.eigen[d] = {**self._aussehen(8.0), self.q: wert}
        if wort:
            self.eigen[d][self.wort_w] = wort
        if self.passt:                      # verschiedene Merkmale haben verschiedene Wörter: in die Wörter des Dings übersetzen
            self.eigen[d][self.wort_w] = self.passt[self.eigen[d][self.wort_w]]
        return d

    def klappt(self, ding, hat, ausnahme=True):
        e = self.eigen[ding]
        if ausnahme and ding in self.klar:
            return self.klar[ding]
        if self.art == "keins":
            return self.klar.get(ding, False)
        if self.art == "schwelle":
            return e[self.k] < self.grenze
        if self.art == "vergleich":
            return e[self.k] < self.weich or any(self.eigen[h][self.q] >= e[self.k] for h in hat)
        return e[self.k] < self.weich or any(self.eigen[h][self.wort_w] == e[self.wort_d] for h in hat)

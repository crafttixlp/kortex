"""Bitten, in denen nur noch "ihn", "sie" oder "den" steht: Das Ding wurde vorher genannt, im selben Satz oder in dem davor, oft neben einem zweiten.

Sätze entstehen aus einem Anfang und einer Bitte. "|" trennt zwei nacheinander gesagte Sätze. a ist ein anderes Ding, das nur mit erwähnt wird.
Verfasser der Übungssätze: Claude. Geprüft wird mit Mustern eines anderen Verfassers.
"""
from frei import FUER, Hof5
from zuhause import DER

EINS = ["siehst du {x_akk}", "da liegt {x_nom}", "guck mal {x_nom}", "kennst du {x_akk}", "das ist {x_nom}", "hast du {x_akk} gesehen", "hier ist {x_nom}", "ich sehe {x_akk}", "schau dir mal {x_akk} an", "da haben wir {x_akk}"]
ZWEI = ["da sind {x_nom} und {a_nom}", "da sind {a_nom} und {x_nom}", "siehst du {x_akk} und {a_akk}", "siehst du {a_akk} und {x_akk}", "neben {a_dat} ist {x_nom}", "{x_nom} liegt bei {a_dat}",
        "hier ist {a_nom} und da ist {x_nom}", "ich sehe {x_akk} und auch {a_akk}", "hier haben wir {a_akk} und {x_akk}", "guck mal {x_nom} und {a_nom}"]
BITTEN = {
    "nimm": ["nimm {x_p}", "nimm {x_p} bitte", "heb {x_p} mal auf", "kannst du {x_p} nehmen", "{x_den} sollst du nehmen", "hol {x_p} bitte"],
    "iss": ["iss {x_p}", "iss {x_p} bitte", "iss {x_p} mal auf", "kannst du {x_p} essen", "{x_den} darfst du essen"],
    "öffne": ["mach {x_p} auf", "mach {x_p} bitte auf", "kannst du {x_p} aufmachen", "{x_den} sollst du aufmachen", "öffne {x_p} mal"],
    "streichle": ["streichle {x_p}", "streichle {x_p} mal", "kannst du {x_p} streicheln", "{x_den} darfst du streicheln", "bitte streichel {x_p}"],
    "geh_hin": ["geh zu {x_ihm}", "geh mal zu {x_ihm} hin", "kannst du zu {x_ihm} gehen", "lauf zu {x_ihm}"],
    "schüttle": ["schüttle {x_p}", "schüttel {x_p} mal", "kannst du {x_p} schütteln", "{x_den} sollst du schütteln"],
    "wirf": ["wirf {x_p}", "wirf {x_p} mal weg", "kannst du {x_p} werfen", "{x_den} darfst du werfen"],
    "lege_in": ["leg {x_p} in {y_akk}", "kannst du {x_p} in {y_akk} legen", "in {y_akk} sollst du {x_p} legen", "pack {x_p} bitte in {y_akk}"],
    "lege_auf": ["leg {x_p} auf {y_akk}", "kannst du {x_p} auf {y_akk} legen", "auf {y_akk} sollst du {x_p} legen", "leg {x_p} bitte oben auf {y_akk}"],
    "lege_neben": ["leg {x_p} neben {y_akk}", "kannst du {x_p} neben {y_akk} legen", "neben {y_akk} sollst du {x_p} legen", "leg {x_p} bitte neben {y_akk} hin"],
    "reiche": ["gib {y_dat} {x_p}", "bring {x_p} zu {y_dat}", "kannst du {y_dat} {x_p} geben", "{y_dat} sollst du {x_p} geben", "gib {x_p} mal {y_dat}"]}


def muster(r):
    """Übungsmuster: je Fähigkeit eine Funktion, die eins würfelt"""
    def eins(v):
        zwei = r.random() < .5
        return f"{r.choice(ZWEI if zwei else EINS)} {'|' if r.random() < (.5 if zwei else .75) else ''} {r.choice(BITTEN[v])}"
    return eins


class Bezugswelt:
    FUERWORT = .25          # so oft steht in einer Bitte nur das Fürwort
    danach = None

    def bezugsatz(self, tat, form):
        """-> (satz davor oder None, bitte) oder None, wenn das Muster hier nicht passt"""
        v, x, y = tat
        r, d = self.r, self.dinge[x]
        if x == self.wer or d.art == "mensch" and d.name == self.dinge[self.wer].name:
            return None
        if y and ("{y_" not in form and y != self.wer or y == self.wer and "{y_nom}" in form):      # "gib mir ...": Dann ist der gemeint, der spricht
            return None
        if "{a_" in form:
            dativ = "{x_ihm}" in form
            andere = [k for k in self.ort if k not in (x, y, self.wer) and self.dinge[k].name != d.name and FUER["ihm" if dativ else "ihn"][self.dinge[k].g] != FUER["ihm" if dativ else "ihn"][d.g]]
            if not andere:
                return None
            a = r.choice(andere)
        form = form.replace("{x_p}", r.choice(["{x_ihn}", "{x_den}"]))
        self.sagt_x = ""
        for n, k in (("x", x), ("a", a if "{a_" in form else None), ("y", y)):
            for fall in ("nom", "akk", "dat"):
                if (p := f"{{{n}_{fall}}}") in form:
                    t = self.nenne(k, fall)
                    self.sagt_x += " " + t if n == "x" else ""
                    form = form.replace(p, t)
        form = form.replace("{x_den}", DER["akk"][d.g])
        for was in FUER:
            form = form.replace(f"{{x_{was}}}", FUER[was][d.g])
        w = f" {' '.join(form.split())} "
        for lang, kurz in (("zu dem", "zum"), ("zu der", "zur"), ("in das", "ins"), ("bei dem", "beim"), ("von dem", "vom"), ("auf das", "aufs"), ("in dem", "im")):
            if r.random() < .85:
                w = w.replace(f" {lang} ", f" {kurz} ")
        vor, _, bitte = w.partition("|")
        return (vor.strip(), bitte.strip()) if bitte else (None, w.strip())

    def ausgedacht(self):
        while (t := super().ausgedacht())[0] == "streichle" and self.dinge[t[1]].art == "mensch":       # Menschen lassen sich hier nicht streicheln, das wäre immer "geht nicht"
            pass
        return t

    def _eltern(self, v, tat):
        r = self.r
        if not (self.bitte or self.viel or self.frage_offen or self.mengen) and r.random() < self.BITTEN * self.FUERWORT:
            t = self.machbar()
            if t[0] in BITTEN and (s := self.bezugsatz(t, muster(r)(t[0]))):
                self.bitte, self.getan = (t, "tu"), []
                self.gebeten += 1
                self.gleich_gut = self.gemeint(t[1], self.sagt_x)
                if s[0]:
                    self.sage(s[0], "frage")
                return self.sage(s[1], "bitte")
        return super()._eltern(v, tat)


class Hof7(Bezugswelt, Hof5):
    pass

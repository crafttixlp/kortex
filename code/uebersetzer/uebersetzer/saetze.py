"""Sätze bilden: ein Gedanke (kleines Wörterbuch aus Fakten) -> ein bis zwei einfache deutsche Sätze.

Gedankenarten: lage, vorhaben, erlebnis, regel, gefahr, frage, wissen und die des Gedankenstroms
(jetzt, wieso, erinnerung, vermutung, ratlos, einfall, einsicht, bestaetigt, widerlegt, schreck). Aufbau siehe ../LIESMICH.md.
Kennt eine Art nicht? Dann wird der Gedanke roh gezeigt statt geraten.
"""
from .woerterbuch import WEM, WEN, WER

SICHER, GLAUBT = 0.8, 0.5


def liste(xs, wort="und"):
    xs = list(xs)
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + f" {wort} " + xs[-1] if xs else ""


def _satz(s):
    s = " ".join(s.split())
    return s[:1].upper() + s[1:] + ("" if s[-1:] in ".?!" else ".")


class Uebersetzer:
    def __init__(self, woerterbuch):
        self.w = woerterbuch

    def sage(self, g):
        f = getattr(self, "_" + str(g.get("art")), None)
        if f is None:
            return "Diesen Gedanken kann ich noch nicht übersetzen: " + ", ".join(f"{k} = {v}" for k, v in g.items())
        return " ".join(_satz(s) for s in f(g) if s)

    # --- Bausteine ---------------------------------------------------------------

    def tun(self, handlung, vergangen=False):
        """'abbauen:stone' -> 'Stein abbauen' oder 'habe Stein abgebaut'"""
        verb, _, arg = handlung.partition(":")
        arg, _, dim = arg.partition("@")
        m = self.w.handlung(verb)
        if "|" in arg and not (m and "{wer}" in m[0]):     # "nutzen_auf:wesen|ding": was er dabei in der Hand hielt
            arg, _, ding = arg.partition("|")
            return self.tun(f"{verb}:{arg}", vergangen) + (f" ({self.w.wort(ding).sag(WEN)} in der Hand)" if ding else " (mit leerer Hand)")
        if m is None:
            ding = f" mit {self.w.wort(arg).sag(WEM)}" if arg else ""
            return f"habe „{verb}“{ding} gemacht" if vergangen else f"„{verb}“{ding} machen"
        s = m[1 if vergangen else 0]
        wer, strich, ding = arg.partition("|")  # "geben:NAME|ding"
        if strich:
            arg, s = ding, s.replace("{wer}", wer)
        if arg:
            w = self.w.wort(arg)
            s = s.replace("{wen}", w.sag(WEN)).replace("{wem}", w.sag(WEM))
        return s + (f" ({self.w.ort(dim)})" if dim else "")

    def zustand(self, fakt, n=1):
        """Fakt als Teilsatz-Paar (Anfang, Verb am Ende): ('ich 3 Holz', 'habe')"""
        art, _, x = fakt.partition(":")
        if art == "hat":
            return f"ich {self.w.wort(x).sag(WEN, n)}", "habe"
        if art == "in_hand":
            return f"ich {self.w.wort(x).sag(WEN)} in der Hand", "habe"
        if art == "nahe":
            return f"{self.w.wort(x).sag(WER)} in der Nähe", "ist"
        if art == "in":
            return f"ich {self.w.ort(x)}", "bin"
        if art == "besiegt":
            return f"ich {self.w.wort(x).sag(WEN, n)} besiegt", "habe"
        if art == "begriff":
            name = self.w.neu["namen"].get(x)
            if name:
                return name, "ist"
            self.w.fehlt["begriff:" + x] += 1
            teile = self.w.neu["begriffe"].get(x)
            if teile:                           # noch ohne Namen: aus seinen Bestandteilen umschreiben
                *vorn, letzt = [self.zustand(k, v) for k, v in teile.items()]
                return "".join(f"{a} {v} und " for a, v in vorn) + letzt[0], letzt[1]
        fest = {"nacht": ("es Nacht", "ist"), "hungrig": ("ich hungrig", "bin")}
        if fakt in fest:
            return fest[fakt]
        if fakt in ("leben", "hunger"):
            return f"{'mein Leben' if fakt == 'leben' else 'ich'} zu {round(100 * n)} Prozent {'voll' if fakt == 'leben' else 'satt'}", \
                "ist" if fakt == "leben" else "bin"
        self.w.fehlt["wort:" + fakt] += 1
        return f"„{fakt}“ gleich {n}", "ist"

    def wenn(self, fakten):
        hat = [self.w.wort(k[4:]).sag(WEN, n) for k, n in fakten.items() if k.startswith("hat:")]
        rest = [" ".join(self.zustand(k, n)) for k, n in fakten.items() if not k.startswith("hat:")]
        return liste(([f"ich {liste(hat)} habe"] if hat else []) + rest)

    def ist(self, fakt, n=1):
        """Fakt als ganzer Satz: 'Ich habe 3 Holz'"""
        a, v = self.zustand(fakt, n)
        for vorn in ("ich ", "es ", "mein Leben "):
            if a.startswith(vorn):
                return f"{vorn}{v} {a[len(vorn):]}"
        if fakt.startswith("nahe:"):
            return f"in der Nähe {v} {a.removesuffix(' in der Nähe')}"
        return f"gerade gilt: {a} {v}"

    def _ziel(self, fakt, n):
        art, _, x = fakt.partition(":")
        if art == "hat":
            return f"{self.w.wort(x).sag(WEN, n)} haben"
        if art == "besiegt":
            return f"{self.w.wort(x).sag(WEN, n)} besiegen"
        if art == "nahe":
            return f"zu {self.w.wort(x).sag(WEM)}"
        if art == "in":
            return f"{self.w.ort(x)} sein"
        return {"leben": "gesund werden", "hunger": "satt werden"}.get(fakt) or f"erreichen, dass {self.wenn({fakt: n})}"

    # --- Gedankenarten -----------------------------------------------------------

    def _lage(self, g):
        f = g["fakten"]
        hat = [self.w.wort(k[4:]).sag(WEN, n) for k, n in f.items() if k.startswith("hat:")]
        nah = [self.w.wort(k[5:]).sag(WER) for k in f if k.startswith("nahe:")]
        yield from (self.ist(k, n) for k, n in f.items() if not k.startswith(("hat:", "nahe:")))
        if hat:
            yield "ich habe " + liste(hat)
        if nah:
            yield f"in der Nähe {'ist' if len(nah) == 1 else 'sind'} " + liste(nah)

    def _vorhaben(self, g):
        schritte = g.get("schritte") or []      # in der Reihenfolge, in der sie getan werden
        ziel = g.get("ziel")
        if ziel:
            yield f"ich will {self._ziel(ziel, g.get('menge', 1))}"
        if g.get("ausprobieren"):
            yield f"ich will {'meine Vermutung prüfen' if g.get('vermutet') else 'etwas ausprobieren'}: {self.tun(g['ausprobieren'])}"
            schritte = [s for s in schritte if s != g["ausprobieren"]]
        if schritte:
            t = [self.tun(s) for s in schritte]
            yield "dafür muss ich " + ("zuerst " if len(t) > 1 or g.get("ausprobieren") else "") + ", dann ".join(t)

    def _erlebnis(self, g):
        oft = g.get("oft", 1)
        mal = f" (schon {oft}-mal)" if oft > 1 else ""
        if not g["ok"]:
            yield f"ich wollte {self.tun(g['handlung'])}, aber es hat nicht geklappt{mal}"
        else:
            yield f"ich {self.tun(g['handlung'], True)}{mal}"
        d = g.get("aenderung") or {}
        plus = [self.w.wort(k[4:]).sag(WEN, n) for k, n in d.items() if k.startswith("hat:") and n > 0]
        minus = [self.w.wort(k[4:]).sag(WEN, -n) for k, n in d.items() if k.startswith("hat:") and n < 0]
        if plus:
            yield f"dabei habe ich {liste(plus)} bekommen"
        if minus:
            yield f"dabei habe ich {liste(minus)} {'verloren' if g.get('tod') else 'verbraucht'}"
        if g.get("tod"):
            yield "dabei bin ich gestorben"
        elif d.get("leben", 0) <= -0.03:
            yield f"das hat mich {round(-100 * d['leben'])} Prozent Leben gekostet"

    def _regel(self, g):
        s = g.get("sicher", 1)
        yield "" if s >= SICHER else "das glaube ich" if s >= GLAUBT else "das ist nur eine Vermutung"
        h, braucht, bringt = self.tun(g["handlung"]), g.get("braucht") or {}, g.get("bringt") or {}
        if braucht:
            yield f"{h} klappt, wenn {self.wenn(braucht)}"
        if not bringt:
            return
        def dinge(vorsilbe):
            return liste(self.w.wort(k.partition(":")[2]).sag(WEN, n) for k, n in bringt.items() if k.startswith(vorsilbe))
        folgen, uebrig = [], []                 # (Verb, Rest), "ich" kommt nur in den ersten Teil
        if dinge("hat:"):
            etwa = "etwa " if any(n != 1 for k, n in bringt.items() if k.startswith("hat:")) else ""
            folgen.append(("bekomme", etwa + dinge("hat:")))
        if dinge("nahe:"):
            folgen.append(("finde", dinge("nahe:")))
        if dinge("besiegt:"):
            folgen.append(("habe", dinge("besiegt:") + " besiegt"))
        for k, n in bringt.items():
            if k.startswith("in:"):
                folgen.append(("bin", self.w.ort(k[3:])))
            elif k in ("leben", "hunger", "hungrig"):
                folgen.append({"leben": ("werde", "gesünder"), "hunger": ("werde", "satter"), "hungrig": ("werde", "hungrig")}[k])
            elif not k.startswith(("hat:", "nahe:", "besiegt:")):
                uebrig.append(self.wenn({k: n}))
        wenn = f"wenn ich {_nebensatz(self.tun(g['handlung'], True))}, "
        if folgen:
            yield wenn + liste([f"{folgen[0][0]} ich {folgen[0][1]}"] + [f"{v} {r}" for v, r in folgen[1:]])
        if uebrig:
            yield wenn + "gilt danach, dass " + liste(uebrig)

    def _gefahr(self, g):
        yield f"{self.tun(g['handlung'])} ist gefährlich"
        r = g.get("risiko")
        if r:
            yield f"mit meinem jetzigen Leben würde ich dabei in etwa {round(100 * r)} von 100 Fällen sterben"

    def _frage(self, g):
        if g.get("warum"):
            yield f"warum konnte ich nicht {self.tun(g['handlung'])}?"
        else:
            yield f"was passiert wohl, wenn ich {_nebensatz(self.tun(g['handlung'], True))}?"

    # --- Gedankenstrom (../gedankenstrom/kortex/strom.py) ---

    def _jetzt(self, g):
        yield f"ich bin gerade dabei: {self.tun(g['handlung'])}" if g.get("handlung") else "gerade ist nichts los"

    def _wieso(self, g):
        yield f"warum hat das nicht geklappt: {self.tun(g['handlung'])}?"

    def _erinnerung(self, g):
        yield f"das erinnert mich an etwas, das schon geklappt hat: {self.tun(g['an'])}"
        if g.get("braucht"):
            yield f"das ging, wenn {self.wenn(g['braucht'])}"

    def _vermutung(self, g):
        yield f"vielleicht klappt es, wenn {self.wenn(g['braucht'])}: {self.tun(g['handlung'])}"
        yield "das will ich prüfen"

    def _ratlos(self, g):
        if g.get("versuche"):
            yield f"ich habe schon {g['versuche']}-mal versucht: {self.tun(g['handlung'])}"
            yield "es klappt einfach nicht, und mir fällt nichts mehr ein"
            yield "weißt du, woran es liegt?"
            return
        yield f"dazu fällt mir gerade nichts mehr ein: {self.tun(g['handlung'])}"

    def _einfall(self, g):
        ding = self.w.wort(g["ding"].partition(":")[2]).sag(WEN)
        if not g.get("wozu"):
            yield f"ich habe zum ersten Mal {ding}" + (", darüber denke ich später nach" if g.get("spaeter") else "")
            return
        if g.get("nochmal"):
            yield "ich habe neue Dinge, also probiere ich noch einmal, was nie geklappt hat"
        else:
            yield f"was kann ich wohl mit {self.w.wort(g['ding'].partition(':')[2]).sag(WEM)} machen?"
        yield "vielleicht " + liste((self.tun(h) for h in g["wozu"]), "oder")

    def _einsicht(self, g):
        yield f"das wird wohl nie klappen: {self.tun(g['handlung'])}"

    def _bestaetigt(self, g):
        yield f"meine Vermutung hat geholfen, es hat geklappt: {self.tun(g['handlung'])}"

    def _widerlegt(self, g):
        yield f"daran lag es nicht, ich hatte alles Vermutete, und es ging trotzdem nicht: {self.tun(g['handlung'])}"

    def _schreck(self, g):
        yield f"das war schlimm: {self.tun(g['handlung'])}" + (", daran bin ich gestorben" if g.get("tod") else "")

    # --- Post: was er von sich aus schreibt (../post/gedanken.py). ratlos mit Versuchen ist dort eine Frage ---

    def _tod(self, g):
        yield f"ich bin gestorben, als ich {_nebensatz(self.tun(g['handlung'], True))}"

    def _geschafft(self, g):
        n = g.get("versuche", 1)
        yield f"ich {self.tun(g['handlung'], True)}, zum ersten Mal!"
        if n > 1:
            yield f"es hat beim {n}. Versuch geklappt"

    def _person(self, g):
        ding = self.w.wort(g["ding"]).sag(WEN) if g.get("ding") else "etwas"
        yield {"geschenkt": f"{g['wer']} hat mir {ding} geschenkt", "geschlagen": f"{g['wer']} hat mich geschlagen",
               "gegeben": f"ich habe {g['wer']} {ding} gegeben"}[g["was"]]

    def _wissen(self, g):
        yield f"über {g['wer']} weiß ich zum Thema {g['thema']}: {g['wert']}"


def _nebensatz(s):
    """'habe Stein abgebaut' -> 'Stein abgebaut habe'"""
    hilf, _, rest = s.partition(" ")
    return f"{rest} {hilf}"

"""Elternteil (Schalter ELTERN=ja): sagt ihm ab und zu, was er gerade getan hat ("Du baust den Stein ab").

Vorgegeben: die Sätze und die deutschen Namen der Dinge. Gelernt: was die Wörter meinen (kortex/benennen.py).
Die Sätze erscheinen nicht im Spielchat. Sie stehen als Ereignis "eltern" im Tagebuch, damit sie einen Neustart überstehen.
Er sieht nur, was er tut und womit, noch nicht, was bloß in der Nähe ist."""
import random

from uebersetzer.woerterbuch import WEN, WER

OFT = 0.3           # so oft sagt es nach einer gelungenen Handlung etwas
# Je Tat auch ein Satz mit der Grundform: So hört es "abbauen", "essen" oder "laufen" auch am Stück.
SAETZE = {
    "abbauen": ("Du baust {d} ab.", "Jetzt baust du {d} ab.", "Jetzt kannst du {d} abbauen."),
    "angreifen": ("Du greifst {d} an.", "Jetzt greifst du {d} an.", "Jetzt kannst du {d} angreifen."),
    "essen": ("Iss {d}.", "Jetzt iss {d}.", "Jetzt kannst du {d} essen."),     # nie "isst": klingt für ihn wie "ist"
    "herstellen": ("Du stellst {d} her.", "Jetzt stellst du {d} her.", "Jetzt kannst du {d} herstellen."),
    "platzieren": ("Du stellst {d} hin.", "Jetzt stellst du {d} hin.", "Jetzt kannst du {d} hinstellen."),
    "ausruesten": ("Du nimmst {d} in die Hand.", "Jetzt nimmst du {d}."),
    "benutzen": ("Du benutzt {d}.", "Jetzt benutzt du {d}.", "Jetzt kannst du {d} benutzen."),
    "schmelzen": ("Du schmilzt {d}.", "Jetzt kannst du {d} schmelzen."),
    "gehe_zu": ("Du läufst los.", "Jetzt läufst du los.", "Jetzt kannst du loslaufen."),
    "erkunden": ("Du erkundest die Gegend.", "Jetzt erkundest du alles."),
    "schlafen": ("Du schläfst.", "Jetzt kannst du schlafen."),
    "angeln": ("Du angelst.", "Jetzt kannst du angeln."),
    "fliehen": ("Du läufst weg.", "Jetzt läufst du weg.", "Jetzt kannst du weglaufen."),
    "graben": ("Du gräbst nach unten.", "Jetzt kannst du nach unten graben."),
    "warten": ("Du wartest.", "Jetzt kannst du warten."),
}


# Ohne Füllwörter: Was nur das Elternteil sagt, hielte er sonst für den Namen von etwas.
DA = ("Da ist {d}.", "Das ist {d}.", "Du siehst {w}.")


class Elternteil:
    def __init__(self, woerterbuch, saat=None):
        self.wb, self.r = woerterbuch, random.Random(saat)

    def sage(self, handlung, ok):
        """-> Ereignisse, die zu dieser Handlung gehören: meist keine, sonst ein Satz"""
        verb, _, ding = handlung.partition(":")
        saetze = SAETZE.get(verb)
        if not ok or not saetze or self.r.random() >= OFT or ("{d}" in saetze[0] and not ding):
            return []
        d = ""
        if "{d}" in saetze[0]:
            w = self.wb.wort(ding)
            if not w.artikel:           # kein deutscher Name bekannt: lieber schweigen als Englisch
                return []
            d = w.sag(WEN, 1)
        return [{"art": "eltern", "daten": {"text": self.r.choice(saetze).format(d=d)}}]

    def zeige(self, sicht):
        """-> Ereignisse: ab und zu ein Satz über eines der Dinge, die er sieht (sicht: seine Wahrnehmung)"""
        da = sorted({b["name"] for b in sicht.get("bloecke") or ()} | {x["art"] for x in sicht.get("wesen") or () if not x.get("wer")})
        nenne = [x for x in da if self.wb.wort(x).artikel]
        if not nenne:             # anders als bei Taten jedes Mal: Es gibt viel mehr Dinge als Taten
            return []
        x = self.r.choice(nenne)
        w = self.wb.wort(x)
        return [{"art": "eltern_sicht", "daten": {"text": self.r.choice(DA).format(d=w.sag(WER, 1), w=w.sag(WEN, 1)), "da": da, "meint": x}}]

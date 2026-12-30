"""Sammelt den Stand aller Kortexe: Tagebücher (nur lesend), konsole.log und Auslastung."""
import json
import math
import os
import re
import sqlite3
import time
import zlib
from collections import deque

from . import leute

FEINDE = {"zombie", "skeleton", "creeper", "spider", "enderman", "witch", "pillager", "vindicator", "iron_golem", "drowned",
          "husk", "stray", "blaze", "ravager", "phantom", "slime", "cave_spider", "zombie_villager", "silverfish", "guardian",
          "elder_guardian", "warden", "ghast", "magma_cube", "hoglin", "zoglin", "piglin_brute", "wither_skeleton", "evoker",
          "vex", "breeze", "bogged", "ender_dragon"}
WERKZEUG = r"_(pickaxe|axe|sword|shovel|hoe)$"
# Fortschritt: Es zählt nur, was einer selbst abgebaut oder hergestellt hat, nicht was er findet, geschenkt bekommt oder nimmt.
ABGEBAUT = [("holz", re.compile(r"(_log|_stem)$")), ("stein", re.compile(r"^(cobblestone|cobbled_deepslate|blackstone)$")),
            ("kupfer", re.compile(r"^raw_copper$")), ("eisen", re.compile(r"^raw_iron$")), ("diamant", re.compile(r"^diamond$"))]
HERGESTELLT = [("bretter", re.compile(r"_planks$")), ("werkbank", re.compile(r"^crafting_table$")),
               ("holzwerkzeug", re.compile("^wooden" + WERKZEUG)), ("steinwerkzeug", re.compile("^stone" + WERKZEUG)),
               ("ofen", re.compile(r"^furnace$")), ("eisenwerkzeug", re.compile("^iron" + WERKZEUG))]
ENTSCHEIDUNG = re.compile(r"^\s*(\d+) leben ([\d.]+) hunger ([\d.]+) \| (.+?) \| (.*)$")
ERGEBNIS = re.compile(r"^ {7}(\w+)(?: (.+?))?: (ok|nein)(?: \((.*?)\))?(?: bei .*)?$")
NAME = re.compile(r"^\[([A-Za-z0-9_]{1,16})\] ?(.*)$")
TODESMELDUNG = re.compile(r"^\s*Todesmeldung: (.{1,200})$")
SAGT = re.compile(r"^\s*sagt: (.{1,400})$")
ADRESSE = re.compile(r"\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b")      # IP-Adressen gehen niemanden etwas an
GESTEIN = {"stone", "deepslate", "andesite", "diorite", "granite", "tuff", "cobblestone", "cobbled_deepslate", "dirt",
           "grass_block", "gravel", "sand", "sandstone", "netherrack"}
VERLAUF_ALLE = 30       # Sekunden Spielzeit zwischen zwei Punkten im Verlauf
VERLAUF_MAX = 1440
ZEILEN_MAX = 1500
FORMAT = 3
GEDANKEN_MAX = 6


def neu(nr, name):
    return {"nr": nr, "name": name, "letzte": -1, "spielzeit": 0.0, "holz": 0, "besiegt": {}, "tode": 0, "todesliste": [],
            "stufen": {}, "verlauf": [], "spur": [], "ich": None, "inventar": {}, "wesen": [], "zeit": None, "tageszeit": None,
            "anfang": None, "leute": leute.neu()}


def geschafft(e):
    """Welche Stufen dieses Erlebnis selbst erreicht hat."""
    art, _, was = e["handlung"].partition(":")
    vorher, nachher = e["vor"].get("inventar") or {}, e["nach"].get("inventar") or {}
    if art == "herstellen" and e["ergebnis"].get("ok"):
        return [n for n, muster in HERGESTELLT if muster.search(was)]
    if art not in ("abbauen", "graben", "hinaus"):
        return []
    neu_ = [i for i, n in nachher.items() if n > vorher.get(i, 0)]
    spitzhacke = any(i.endswith("_pickaxe") for i in [*vorher, *nachher])       # ohne sie gibt nur Holz etwas her
    return [n for n, muster in ABGEBAUT if any(muster.search(i) for i in neu_)
            and (spitzhacke if n != "holz" else art == "abbauen" and muster.search(was))
            and (n in ("holz", "stein") or was.endswith("_ore"))]


def ursache(e):
    """Woran er wohl gestorben ist. Das Tagebuch sagt es nicht, deshalb nur eine Vermutung. -> (art, wer)"""
    vor = e["vor"]
    pos = next((x["daten"].get("pos") for x in e["ereignisse"] if x["art"] == "tod" and x.get("daten")), None) or vor["ich"]["pos"]
    nah = sorted((math.dist(w["pos"], pos), w["art"]) for w in vor.get("wesen") or [] if w.get("pos"))
    feind = next((a for d, a in nah if a in FEINDE and d <= 10), None)
    if feind:
        return "gegner", feind
    if any(a == "player" and d <= 5 for d, a in nah):
        return "gegner", "player"
    if (vor["ich"].get("hunger") or 0) == 0 and vor["ich"].get("hunger") is not None:
        return "hunger", None
    return "unbekannt", None


class Leser:
    """Folgt einer Protokolldatei, auch wenn sie bei einem Neustart von vorn beginnt."""

    def __init__(self, pfad, rueckblick=300_000, laenge=600):
        self.pfad, self.stelle, self.rest, self.rueckblick, self.laenge = pfad, None, b"", rueckblick, laenge

    def zeilen(self):
        try:
            with open(self.pfad, "rb") as f:
                groesse = f.seek(0, 2)
                if self.stelle is None:
                    self.stelle = max(0, groesse - self.rueckblick)
                    f.seek(self.stelle)
                    if self.stelle:
                        self.stelle += len(f.readline())
                elif groesse < self.stelle:
                    self.stelle, self.rest = 0, b""
                f.seek(self.stelle)
                neu_ = f.read(1_000_000)
                self.stelle = f.tell()
        except OSError:
            return []
        teile = (self.rest + neu_).split(b"\n")
        self.rest = teile.pop()[-10_000:]
        return [t.decode("utf-8", "replace")[:self.laenge] for t in teile]


class Sammler:
    def __init__(self, daten, merkdatei, name="Kortex", anzahl=1):
        self.daten, self.merkdatei, self.grund, self.anzahl = daten, merkdatei, name, anzahl
        self.alle, self.jetzt, self.db, self.frueher = {}, {}, {}, {}
        self.bloecke = {}                       # (name, x, y, z) -> zuletzt gesehen, für die Karte
        self.protokoll, self.zeile_nr = deque(maxlen=ZEILEN_MAX), 0
        self.log = Leser(os.path.join(daten, "konsole.log"))
        self.erster_blick = self.liest_nach = True
        self.last, self.cpu_alt, self.last_ab, self.gesichert = {}, {}, 0.0, time.monotonic()
        try:
            with open(merkdatei, encoding="utf-8") as f:
                m = json.load(f)
            if m["format"] == FORMAT:
                self.alle = {k["nr"]: k for k in m["alle"]}
            else:                               # alles neu lesen, aber die Uhrzeiten der Tode behalten
                self.frueher = {(k["nr"], *self._todeskennung(t)): t for k in m["alle"] for t in k["todesliste"]}
        except (OSError, ValueError, KeyError, TypeError):
            pass

    @staticmethod
    def _todeskennung(t):
        return t["spielzeit"], t["dabei"], tuple(t["pos"] or ())

    def name(self, nr):
        return self.grund if nr == 1 else f"{self.grund[:14]}{nr}"

    def tagebuch(self, nr):
        return os.path.join(self.daten, "leben.db" if nr == 1 else f"leben{nr}.db")

    def runde(self):
        """Einmal alles Neue einlesen. -> True, wenn noch Altes nachzuholen ist"""
        rueckstand = False
        for nr in range(1, 11):
            if nr <= self.anzahl or os.path.exists(self.tagebuch(nr)):
                k = self.alle.setdefault(nr, neu(nr, self.name(nr)))
                k["name"] = self.name(nr)
                rueckstand |= self._tagebuch(k)
        self._konsole()
        self._live()
        if time.monotonic() >= self.last_ab:
            self.last_ab = time.monotonic() + 10
            self._auslastung()
        self.erster_blick, self.liest_nach = self.erster_blick and rueckstand, rueckstand
        if time.monotonic() - self.gesichert > 60:
            self.sichere()
        return rueckstand

    def sichere(self):
        self.gesichert = time.monotonic()
        with open(self.merkdatei + ".neu", "w", encoding="utf-8") as f:
            json.dump({"format": FORMAT, "alle": list(self.alle.values())}, f)
        os.replace(self.merkdatei + ".neu", self.merkdatei)

    # --- Tagebuch ---
    def _tagebuch(self, k):
        nr, pfad = k["nr"], self.tagebuch(k["nr"])
        try:
            kennung = os.stat(pfad).st_ino
            if nr in self.db and self.db[nr][0] != kennung:         # Datei ausgetauscht
                self.db.pop(nr)[1].close()
            if nr not in self.db:
                db = sqlite3.connect(f"file:{pfad}?mode=ro", uri=True, timeout=0.5, check_same_thread=False)
                db.execute("PRAGMA query_only=ON")
                self.db[nr] = (kennung, db)
                erste = db.execute("SELECT daten FROM erlebnis ORDER BY nr LIMIT 1").fetchone()
                anfang = zlib.crc32(erste[0].encode()) if erste else None
                if k["anfang"] is not None and anfang != k["anfang"]:       # ein anderes Leben als beim letzten Mal
                    self.alle[nr] = k = neu(nr, k["name"])
                k["anfang"] = anfang
            db = self.db[nr][1]
            hoechste = db.execute("SELECT max(nr) FROM erlebnis").fetchone()[0]
            if hoechste is None:
                hoechste = -1
            if hoechste < k["letzte"]:                              # ein neues Leben hat begonnen
                self.db.pop(nr)[1].close()                          # nächste Runde von vorn
                self.alle[nr] = neu(nr, k["name"])
                return True
            # fetchall: nie eine Leseansicht offen halten, sonst wächst die Datei des Kortex.
            zeilen = db.execute("SELECT nr, daten FROM erlebnis WHERE nr>? ORDER BY nr LIMIT 100", (k["letzte"],)).fetchall()
        except (OSError, sqlite3.Error):
            alt = self.db.pop(nr, None)
            if alt:
                alt[1].close()
            return False
        for n, d in zeilen:
            k["letzte"] = n
            try:
                self._erlebnis(k, n, json.loads(d))
            except (ValueError, KeyError, TypeError, AttributeError, IndexError):
                continue                                            # ein unlesbares Erlebnis hält nichts auf
        return k["letzte"] < hoechste

    def _erlebnis(self, k, n, e):
        vor, nach, erg = e["vor"], e["nach"], e["ergebnis"]
        jetzt = None if self.erster_blick else time.time()          # Altes hat keine Uhrzeit
        dauer = (nach["t"] - vor["t"]) / 20
        if 0 < dauer < 1200:
            k["spielzeit"] += dauer
        ich = nach["ich"]
        for x in e["ereignisse"]:
            daten = x.get("daten") or {}
            if x["art"] == "gegenstand" and re.search(r"_log$|_stem$", daten.get("name") or ""):
                k["holz"] += daten.get("anzahl") or 1
            elif x["art"] == "besiegt" and daten.get("art"):
                k["besiegt"][daten["art"]] = k["besiegt"].get(daten["art"], 0) + 1
            elif x["art"] == "tod":
                art, wer = ursache(e)
                k["tode"] += 1
                k["todesliste"].append({"spielzeit": round(k["spielzeit"]), "zeit": jetzt, "art": art, "wer": wer,
                                        "pos": daten.get("pos"), "dabei": e["handlung"]})
                alt = self.frueher.get((k["nr"], *self._todeskennung(k["todesliste"][-1])))
                if alt:
                    k["todesliste"][-1] = alt
                k["todesliste"] = k["todesliste"][-50:]
                k["spur"].append(None)                              # nach dem Tod nicht durch die Karte ziehen
        for name in geschafft(e):
            k["stufen"].setdefault(name, round(k["spielzeit"]))
        if "nether" not in k["stufen"] and "nether" in (ich.get("dimension") or ""):
            k["stufen"]["nether"] = round(k["spielzeit"])
        if k["besiegt"].get("ender_dragon"):
            k["stufen"].setdefault("drache", round(k["spielzeit"]))
        self._stand(k, nach, jetzt)
        leute.erlebe(k["leute"], e, jetzt, k["spielzeit"])
        if not k["verlauf"] or k["spielzeit"] - k["verlauf"][-1][0] >= VERLAUF_ALLE:
            k["verlauf"].append([round(k["spielzeit"]), ich.get("leben"), ich.get("hunger"), k["holz"], k["tode"]])
            k["verlauf"] = k["verlauf"][-VERLAUF_MAX:]

    def _stand(self, k, w, zeit):
        k["ich"], k["inventar"], k["zeit"] = w["ich"], w.get("inventar") or {}, zeit
        k["tageszeit"] = w.get("tageszeit")
        k["wesen"] = [{"art": x.get("art"), "pos": x["pos"], "feind": x.get("art") in FEINDE}
                      for x in (w.get("wesen") or []) if x.get("pos") and x.get("art") != "item"][:20]
        p = [round(w["ich"]["pos"][0]), round(w["ich"]["pos"][2])]
        if not k["spur"] or k["spur"][-1] != p:
            k["spur"] = (k["spur"] + [p])[-150:]
        if "overworld" in (w["ich"].get("dimension") or ""):
            for b in w.get("bloecke") or []:
                if b["name"] in GESTEIN:                             # liegt überall und verdrängt sonst das Nützliche
                    continue
                stelle = (b["name"], *b["pos"])
                self.bloecke.pop(stelle, None)                      # neu Gesehenes ans Ende
                self.bloecke[stelle] = True
            while len(self.bloecke) > 3000:
                del self.bloecke[next(iter(self.bloecke))]

    def _live(self):
        """Freiwillig: der Körper schreibt seine Wahrnehmung nach daten/live/NAME.json, dann bewegt sich die Karte
        auch während langer Handlungen."""
        for k in self.alle.values():
            pfad = os.path.join(self.daten, "live", k["name"] + ".json")
            try:
                zeit = os.stat(pfad).st_mtime
                if time.time() - zeit > 15 or zeit <= (k["zeit"] or 0):
                    continue
                with open(pfad, encoding="utf-8") as f:
                    self._stand(k, json.load(f), zeit)
            except (OSError, ValueError, KeyError, TypeError, IndexError, AttributeError):
                continue

    # --- Protokoll ---
    def _konsole(self):
        nach_name = {k["name"]: k["nr"] for k in self.alle.values()}
        zeit = None if self.erster_blick else time.time()
        for z in self.log.zeilen():
            m = NAME.match(z)
            if m and m[1] in nach_name:
                nr, text = nach_name[m[1]], m[2]
            else:
                nr, text = (0 if m else 1), z                       # ohne Namen davor läuft nur einer
            text = ADRESSE.sub("[Adresse]", text)
            self.zeile_nr += 1
            self.protokoll.append([self.zeile_nr, zeit, nr, text])
            if nr:
                self._zeile(nr, text, zeit)
            elif "Kortex läuft" in text:
                self.jetzt.clear()

    def _zeile(self, nr, text, zeit):
        j = self.jetzt.setdefault(nr, {"tut": None, "warum": "", "seit": None, "zuletzt": None, "im_spiel": True, "gleiche": 0,
                                       "wuensche": [], "sagt": deque(maxlen=40)})
        m = ENTSCHEIDUNG.match(text)
        if m:
            j["gleiche"] = j["gleiche"] + 1 if j["tut"] == m[4] else 1
            # Was er wollte: gleiche Wünsche hintereinander zählen als einer.
            wunsch = re.sub(r" \([^()]*\)", "", m[5].split(" über ")[0])
            if not j["wuensche"] or j["wuensche"][-1]["wunsch"] != wunsch:
                j["wuensche"] = [*j["wuensche"], {"wunsch": wunsch, "seit": zeit, "ok": 0, "nein": 0}][-GEDANKEN_MAX:]
            j.update(tut=m[4], warum=m[5], seit=zeit, leben=float(m[2]), hunger=float(m[3]), im_spiel=True)
            return
        m = ERGEBNIS.match(text)
        if m:
            j["zuletzt"] = {"tut": m[1], "ziel": m[2], "ok": m[3] == "ok", "grund": m[4]}
            if j["wuensche"]:
                j["wuensche"][-1]["ok" if m[3] == "ok" else "nein"] += 1
        elif (m := SAGT.match(text)) and zeit:
            j["sagt"].append((zeit, m[1]))
        elif "Verbindung beendet" in text:
            j["im_spiel"] = False
        else:
            m, k = TODESMELDUNG.match(text), self.alle.get(nr)
            if m and k:
                k["meldung"] = [m[1], time.time()]
        # Die Todesmeldung steht im Protokoll, bevor der Tod im Tagebuch steht (oder kurz danach).
        k = self.alle.get(nr)
        if k and k.get("meldung") and k["todesliste"]:
            letzter = k["todesliste"][-1]
            if letzter["zeit"] and "text" not in letzter and abs(letzter["zeit"] - k["meldung"][1]) < 30:
                letzter["text"] = k.pop("meldung")[0]

    # --- Auslastung ---
    def _auslastung(self):
        neu_ = {"kerne": os.cpu_count(), "je": {}}
        try:
            with open("/proc/meminfo") as f:
                m = {z.split(":")[0]: int(z.split()[1]) // 1024 for z in f if z.startswith("Mem")}
            neu_.update(speicher=m["MemTotal"], frei=m["MemAvailable"])
            with open("/proc/loadavg") as f:
                neu_["last"] = float(f.read().split()[0])
        except (OSError, KeyError, ValueError, IndexError):
            pass
        nach_name = {k["name"]: k["nr"] for k in self.alle.values()}
        hier = os.path.realpath(self.daten)
        takt, seite, jetzt, cpu = os.sysconf("SC_CLK_TCK"), os.sysconf("SC_PAGE_SIZE"), time.monotonic(), {}
        for pid in filter(str.isdigit, os.listdir("/proc")):
            try:
                with open(f"/proc/{pid}/cmdline", "rb") as f:
                    befehl = f.read().split(b"\0")
                if b"kortex.steuerung" in befehl:
                    pfad = os.path.join(os.readlink(f"/proc/{pid}/cwd"), befehl[befehl.index(b"--tagebuch") + 1].decode())
                    if os.path.realpath(os.path.dirname(pfad)) != hier:
                        continue                                    # gehört zur anderen Gruppe
                    datei = os.path.basename(pfad)
                    nr, teil = int(re.sub(r"\D", "", datei) or 1), "kern"
                elif b"start.js" in befehl:
                    if os.path.dirname(os.path.realpath(f"/proc/{pid}/cwd")) != os.path.dirname(hier):
                        continue
                    with open(f"/proc/{pid}/environ", "rb") as f:
                        name = next(x[8:] for x in f.read().split(b"\0") if x.startswith(b"MC_NAME="))
                    nr, teil = nach_name[name.decode()], "koerper"
                else:
                    continue
                with open(f"/proc/{pid}/stat") as f:
                    s = f.read().rsplit(")", 1)[1].split()
            except (OSError, ValueError, KeyError, IndexError, StopIteration, UnicodeDecodeError):
                continue
            zeit = (int(s[11]) + int(s[12])) / takt
            cpu[pid] = (zeit, jetzt)
            alt = self.cpu_alt.get(pid)
            j = neu_["je"].setdefault(nr, {"cpu": 0.0, "mb": 0, "teile": []})
            j["teile"].append(teil)
            j["mb"] += int(s[21]) * seite // 2 ** 20
            if alt and jetzt > alt[1]:
                j["cpu"] = round(j["cpu"] + max(0.0, zeit - alt[0]) / (jetzt - alt[1]), 2)
        self.cpu_alt, self.last = cpu, neu_

    # --- für die Seite ---
    def uebersicht(self):
        liste = []
        for nr, k in sorted(self.alle.items()):
            j = self.jetzt.get(nr) or {}
            prozess = self.last.get("je", {}).get(nr, {})
            liste.append({
                "nr": nr, "name": k["name"], "ich": k["ich"], "zeit": k["zeit"], "inventar": k["inventar"], "wesen": k["wesen"],
                "spur": k["spur"][-60:], "tode": k["tode"], "holz": k["holz"], "stufen": k["stufen"], "spielzeit": round(k["spielzeit"]),
                "letzter_tod": k["todesliste"][-1] if k["todesliste"] else None,
                "tut": j.get("tut"), "warum": j.get("warum"), "seit": j.get("seit"), "zuletzt": j.get("zuletzt"),
                "gleiche": j.get("gleiche", 0), "im_spiel": j.get("im_spiel", True),
                "laeuft": {"kern", "koerper"} <= set(prozess.get("teile", [])), "cpu": prozess.get("cpu"), "mb": prozess.get("mb")})
        tageszeit = next((k["tageszeit"] for k in self.alle.values() if k["tageszeit"] is not None), None)
        return {"zeit": time.time(), "tageszeit": tageszeit, "liest_nach": self.liest_nach, "alle": liste,
                "rechner": {n: w for n, w in self.last.items() if n != "je"}}

    def einer_von_uns(self, wer):
        return wer.rstrip("0123456789").lower() == self.grund.rstrip("0123456789").lower()

    def _an_kortex(self, text):
        m = re.match(r"(\w+)[,:]", text)
        return bool(m) and self.einer_von_uns(m[1])

    def karte(self):
        return {"bloecke": [[n, x, z] for n, x, y, z in list(self.bloecke)]}

    def einzeln(self, nr):
        k = self.alle.get(nr)
        if not k:
            return None
        j = self.jetzt.get(nr) or {}
        leute_, gehoert = leute.fuer_seite(k["leute"], self.einer_von_uns)
        for g in gehoert:                       # Das Protokoll sagt nicht, wem er antwortet: Es zählt, was er gleich danach sagt.
            g["sagt"] = next((s for z, s in j.get("sagt", ()) if g["um"] and -1 <= z - g["um"] <= 30 and not self._an_kortex(s)), None)
        return {"nr": nr, "leute": leute_, "gehoert": gehoert, "wuensche": j.get("wuensche", [])[::-1], "besiegt": k["besiegt"], "todesliste": k["todesliste"][::-1], "verlauf": k["verlauf"]}

    def zeilen(self, ab, nr):
        return [z for z in list(self.protokoll) if z[0] > ab and (nr is None or z[2] == nr)][-300:]

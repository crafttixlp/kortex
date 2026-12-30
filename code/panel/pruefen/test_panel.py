"""python -m unittest pruefen.test_panel   (im Ordner code/panel; Python 3.12)"""
import gzip
import http.client
import json
import os
import re
import sqlite3
import subprocess
import tempfile
import threading
import time
import unittest

from panel.__main__ import Fassung, Panel
from panel.sammler import Sammler, geschafft
from panel.zugang import Gesperrt, Zugang

HTTPS = {"X-Forwarded-Proto": "https", "Host": "kortex.example", "X-Real-IP": "198.51.100.7"}


def wahrnehmung(t, leben=1.0, hunger=1.0, inventar=None, wesen=()):
    return {"typ": "wahrnehmung", "t": t, "ich": {"pos": [1, 64, 2], "leben": leben, "hunger": hunger, "dimension": "overworld"},
            "inventar": inventar or {}, "bloecke": [{"name": "oak_log", "pos": [3, 64, 4]}], "wesen": list(wesen), "tageszeit": 0.2}


def erlebnis(t, ereignisse=(), wesen=(), **nach):
    return {"vor": wahrnehmung(t, wesen=wesen), "handlung": "erkunden", "ergebnis": {"ok": True, "grund": None},
            "nach": wahrnehmung(t + 100, **nach), "ereignisse": list(ereignisse), "bisher": None}


class Fall(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.daten = os.path.join(self.tmp.name, "daten")
        self.privat = os.path.join(self.tmp.name, "privat")
        os.makedirs(self.daten)
        self.codedatei = os.path.join(self.privat, "CODE.txt")

    def buch(self, erlebnisse, name="leben.db"):
        db = sqlite3.connect(os.path.join(self.daten, name))
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("CREATE TABLE IF NOT EXISTS erlebnis(nr INTEGER PRIMARY KEY, daten TEXT NOT NULL)")
        ab = db.execute("SELECT count(*) FROM erlebnis").fetchone()[0]
        db.executemany("INSERT INTO erlebnis VALUES(?,?)", [(ab + i, json.dumps(e)) for i, e in enumerate(erlebnisse)])
        db.commit()
        self.addCleanup(db.close)
        return db

    def log(self, text, art="a"):
        with open(os.path.join(self.daten, "konsole.log"), art) as f:
            f.write(text)

    def sammler(self, anzahl=1):
        return Sammler(self.daten, os.path.join(self.tmp.name, "stand.json"), anzahl=anzahl)


class TestSammler(Fall):
    def test_zaehlt_und_merkt_sich(self):
        self.buch([erlebnis(0, [{"art": "gegenstand", "daten": {"name": "oak_log", "anzahl": 2}}], inventar={"oak_log": 2}),
                   erlebnis(100, [{"art": "besiegt", "daten": {"art": "zombie"}}]),
                   erlebnis(200, [{"art": "tod", "daten": {"pos": [1, 64, 2]}}], wesen=[{"art": "zombie", "pos": [2, 64, 2]}])])
        s = self.sammler()
        s.runde()
        k = s.uebersicht()["alle"][0]
        self.assertEqual((k["holz"], k["tode"], k["spielzeit"], list(k["stufen"])), (2, 1, 15, []))
        self.assertEqual((k["letzter_tod"]["art"], k["letzter_tod"]["wer"]), ("gegner", "zombie"))
        s.sichere()
        self.buch([erlebnis(300)])
        s2 = self.sammler()
        s2.runde()
        self.assertEqual((s2.alle[1]["holz"], s2.alle[1]["letzte"]), (2, 3))

    def test_nur_selbst_geschafftes_zaehlt(self):
        def tu(handlung, vor, nach, ok=True):
            e = erlebnis(0, inventar=nach)
            e["handlung"], e["vor"]["inventar"], e["ergebnis"]["ok"] = handlung, vor, ok
            return geschafft(e)
        hacke = {"wooden_pickaxe": 1}
        self.assertEqual(tu("truhe_leeren", {}, {"iron_pickaxe": 1, "diamond": 3}), [])
        self.assertEqual(tu("angreifen:player", hacke, {**hacke, "cobblestone": 5}), [])
        self.assertEqual(tu("hinaus", {}, {"cobblestone": 5}), [])                      # ohne Spitzhacke nur aufgehoben
        self.assertEqual(tu("graben", hacke, {**hacke, "cobblestone": 5}), ["stein"])
        self.assertEqual(tu("abbauen:oak_log", {}, {"oak_log": 1, "stone_axe": 1}), ["holz"])
        self.assertEqual(tu("abbauen:copper_ore", {"stone_pickaxe": 1}, {"stone_pickaxe": 1, "raw_copper": 2}), ["kupfer"])
        self.assertEqual(tu("abbauen:oak_log", hacke, {**hacke, "raw_iron": 2}), [])
        self.assertEqual(tu("herstellen:stone_axe", {}, {"stone_axe": 1}), ["steinwerkzeug"])
        self.assertEqual(tu("herstellen:stone_axe", {}, {}, ok=False), [])

    def test_alter_merkstand_wird_neu_gelesen(self):
        self.buch([erlebnis(0, [{"art": "tod", "daten": {"pos": [1, 64, 2]}}])])
        s = self.sammler()
        s.runde()
        s.alle[1]["todesliste"][0].update(zeit=123.0, text="Kortex drowned")
        s.alle[1]["stufen"] = {"diamant": 1}
        s.sichere()
        with open(s.merkdatei) as f:
            m = json.load(f)
        with open(s.merkdatei, "w") as f:
            json.dump({**m, "format": 1}, f)
        s = self.sammler()
        s.runde()
        k = s.uebersicht()["alle"][0]
        self.assertEqual((k["stufen"], k["tode"], k["letzter_tod"]["zeit"], k["letzter_tod"]["text"]), ({}, 1, 123.0, "Kortex drowned"))

    def test_laengeres_neues_leben_wird_erkannt(self):
        db = self.buch([erlebnis(0)])
        s = self.sammler()
        s.runde()
        s.sichere()
        db.execute("DELETE FROM erlebnis")
        db.commit()
        self.buch([erlebnis(500), erlebnis(600), erlebnis(700)])
        s = self.sammler()
        s.runde()
        self.assertEqual((s.alle[1]["letzte"], s.alle[1]["spielzeit"]), (2, 15))

    def test_kaputtes_und_fehlendes_haelt_nichts_auf(self):
        db = self.buch([erlebnis(0)])
        db.execute("INSERT INTO erlebnis VALUES(1,'{kaputt'),(2,'[]')")
        db.commit()
        self.buch([erlebnis(0)], "leben2.db")
        with open(os.path.join(self.daten, "leben3.db"), "wb") as f:
            f.write(b"keine Datenbank" * 100)
        s = self.sammler(4)
        s.runde()
        self.assertEqual(s.alle[1]["letzte"], 2)
        self.assertEqual(len(s.uebersicht()["alle"]), 4)

    def test_neues_leben_beginnt_bei_null(self):
        db = self.buch([erlebnis(0), erlebnis(100)])
        s = self.sammler()
        s.runde()
        db.execute("DELETE FROM erlebnis WHERE nr>0")
        db.commit()
        self.assertTrue(s.runde())
        s.runde()
        self.assertEqual((s.alle[1]["letzte"], s.alle[1]["spielzeit"]), (0, 5))

    def test_schreiben_wird_nicht_blockiert(self):
        db = self.buch([erlebnis(i * 100) for i in range(300)])
        db.execute("PRAGMA busy_timeout=0")
        s = self.sammler()
        while s.runde():
            db.execute("INSERT INTO erlebnis VALUES((SELECT max(nr)+1 FROM erlebnis),?)", (json.dumps(erlebnis(0)),))
            db.commit()
        self.assertEqual(db.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchone()[0], 0)

    def test_leute_und_chat(self):
        """Schläge verderben es ihm mit jemandem, Geschenke bessern es; Bitten stehen mit seiner Entscheidung da."""
        da = [{"art": "player", "wer": "Mensch", "pos": [2, 64, 2]}]

        def von(was, **d):
            return {"art": "von_person", "daten": {"wer": "Mensch", "was": was, **d}}
        lang = [erlebnis(t, wesen=da) for t in range(0, 5000, 100)]
        lang[1]["ereignisse"] = [von("schaden", menge=0.3)]
        s = self.sammler()
        self.buch(lang)
        s.runde()
        s.erster_blick = False
        a = s.einzeln(1)["leute"][0]
        self.assertTrue(a["mensch"] and a["mag"] < 0 and a["wandel"][-1]["geschah"] == {"schaden": 1}, a)
        jetzt = time.time()
        neu = [erlebnis(t, wesen=da) for t in range(5000, 10000, 100)]
        neu[1]["ereignisse"] = [von("gabe", name="dirt", anzahl=64, wert=1.0), von("text", text="<b>komm</b>", gemeint="ich", um=jetzt * 1000, will="komm", folgt=False, wert=0.0),
                                von("text", text="nicht für ihn", gemeint="andere", um=1, wert=0.0)]
        self.buch(neu)
        self.log("[Kortex]        sagt: Kortex2, greif mich bitte nicht an.\n[Kortex]        sagt: Nein.\n"
                 "[Kortex]      9 leben 1.00 hunger 1.00 | graben | neugier: hat:dirt (0.10) über graben\n[Kortex]        graben: ok\n"
                 "[Kortex]     10 leben 1.00 hunger 1.00 | graben | neugier: hat:dirt (0.20) über graben\n[Kortex]        graben: nein (kein_weg)\n")
        s.runde()
        b = s.einzeln(1)
        self.assertGreater(b["leute"][0]["mag"], a["mag"])
        self.assertEqual([(g["text"], g["folgt"], g["sagt"]) for g in b["gehoert"]], [("<b>komm</b>", False, "Nein.")])
        self.assertEqual([(w["wunsch"], w["ok"], w["nein"]) for w in b["wuensche"]], [("neugier: hat:dirt", 1, 1)])
        s.sichere()
        self.assertEqual(self.sammler().einzeln(1)["leute"], b["leute"])

    def test_protokoll(self):
        self.buch([erlebnis(0)])
        self.buch([erlebnis(0)], "leben2.db")
        self.log("[start] Minecraft-Server 203.0.113.9:25565 ist erreichbar.\n"
                 "[Kortex2]      7 leben 0.50 hunger 0.25 | abbauen:oak_log | neugier: abbauen:oak_log (0.24)\n"
                 "[Kortex2]        abbauen oak_log: nein (haengt_fest) bei 4.7 76.0 -4.6, Fuß air\n[Kortex]  hal")
        s = self.sammler(2)
        s.runde()
        j = s.jetzt[2]
        self.assertEqual((j["tut"], j["zuletzt"]["ok"], j["zuletzt"]["grund"]), ("abbauen:oak_log", False, "haengt_fest"))
        self.assertNotIn("203.0.113.9", json.dumps(s.zeilen(0, None)))
        self.assertEqual(len(s.zeilen(0, None)), 3)
        self.log("neu\n", "w")                  # Neustart: Datei beginnt von vorn
        s.runde()
        self.assertEqual(s.zeilen(3, None)[0][3], "neu")


class TestZugang(Fall):
    def test_ablauf(self):
        uhr = [1000.0]
        z = Zugang(self.privat, self.codedatei, lambda: uhr[0])
        with open(self.codedatei) as f:
            code = f.read().strip()
        self.assertEqual(os.stat(self.codedatei).st_mode & 0o777, 0o600)
        self.assertIsNone(z.einrichten("falsch", "ein langes Passwort", "a"))
        with self.assertRaises(ValueError):
            z.einrichten(code, "kurz", "a")
        sitzung = z.einrichten(code, "ein langes Passwort", "a")
        self.assertTrue(z.gueltig(sitzung))
        self.assertFalse(os.path.exists(self.codedatei))
        self.assertIsNone(z.einrichten(code, "anderes langes Passwort", "a"))
        with open(z.datei) as f, open(z.sitzungsdatei) as g:
            alles = f.read() + g.read()
        self.assertNotIn("langes", alles)
        self.assertNotIn(sitzung, alles)
        self.assertTrue(Zugang(self.privat, self.codedatei, lambda: uhr[0]).gueltig(sitzung))
        uhr[0] += 15 * 86400
        self.assertFalse(z.gueltig(sitzung))
        z.abmelden(sitzung)
        os.remove(z.datei)                      # vergessen: neuer Code, alte Sitzungen gelten nicht mehr
        self.assertFalse(z.eingerichtet())
        self.assertTrue(os.path.exists(self.codedatei))

    def test_bremse(self):
        uhr = [1000.0]
        z = Zugang(self.privat, self.codedatei, lambda: uhr[0])
        with open(self.codedatei) as f:
            z.einrichten(f.read(), "ein langes Passwort", "a")
        for _ in range(5):
            self.assertIsNone(z.anmelden("falsch", "boese"))
        with self.assertRaises(Gesperrt):
            z.anmelden("ein langes Passwort", "boese")
        self.assertTrue(z.anmelden("ein langes Passwort", "gut"))
        uhr[0] += 901
        self.assertTrue(z.anmelden("ein langes Passwort", "boese"))


class MitServer(Fall):
    def starte(self, vertraut):
        self.buch([erlebnis(0)])
        s = self.sammler()
        s.runde()
        z = Zugang(self.privat, self.codedatei)
        self.server = Panel(("127.0.0.1", 0), s, z, vertraut)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def frage(self, art, weg, daten=None, **koepfe):
        v = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        k = {**HTTPS, **{n.replace("_", "-"): w for n, w in koepfe.items()}}
        if daten is not None:
            k["Content-Type"] = "application/json"
            daten = json.dumps(daten)
        v.request(art, weg, daten, k)
        a = v.getresponse()
        a.inhalt = a.read()
        v.close()
        return a


class TestServer(MitServer):
    def test_ohne_anmeldung_nichts(self):
        self.starte({"127.0.0.1"})
        for weg in ("/api/stand", "/api/karte", "/api/kortex?nr=1", "/api/protokoll", "/api/sonstwas"):
            a = self.frage("GET", weg)
            self.assertEqual((a.status, json.loads(a.inhalt)), (401, {"status": "einrichten"}), weg)
        for weg in ("/../start.py", "/daten/leben.db", "/.panel/zugang.json", "/__main__.py", "//etc/passwd", "/%2e%2e/start.py"):
            self.assertEqual(self.frage("GET", weg).status, 404, weg)

    def test_zwei_gruppen(self):
        self.starte({"127.0.0.1"})
        ordner = os.path.join(self.tmp.name, "gruppe2")
        s = self.server
        s.weitere_gruppe(2, ordner, os.path.join(self.tmp.name, "stand2.json"))
        self.assertEqual(list(s.gruppen), [1])
        eins, self.daten = self.daten, os.path.join(ordner, "daten")
        os.makedirs(os.path.join(self.daten, "post"))
        self.buch([erlebnis(0), erlebnis(100)])
        self.log("nur in zwei\n")
        with open(os.path.join(self.daten, "post", "Kortex.jsonl"), "w") as f:
            f.write('{"id": 1, "t": 5, "text": "Hallo"}\n')
        with open(os.path.join(ordner, "einstellungen.txt"), "w") as f:
            f.write("# Anzahl\nANZAHL=2\nMC_NAME=\nMC_HOST=203.0.113.9\n")
        s.weitere_gruppe(2, ordner, os.path.join(self.tmp.name, "stand2.json"))
        for sammler, post in s.gruppen.values():
            sammler.runde()
            post.runde()
        with open(self.codedatei) as f:
            keks = "__Host-sitzung=" + s.zugang.einrichten(f.read(), "ein langes Passwort", "a")

        def hole(weg):
            a = self.frage("GET", weg, Cookie=keks)
            self.assertEqual(a.status, 200, weg)
            return json.loads(gzip.decompress(a.inhalt) if a.getheader("Content-Encoding") else a.inhalt)
        a, b = hole("/api/stand"), hole("/api/stand?g=2")
        self.assertEqual([[k["spielzeit"] for k in x["alle"]] for x in (a, b)], [[5], [10, 0]])
        self.assertEqual([(g["nr"], g["alle"]) for g in b["gruppen"]], [(1, 1), (2, 2)])
        self.assertNotIn("203.0.113.9", json.dumps(b))
        self.assertEqual((len(hole("/api/protokoll")), len(hole("/api/protokoll?g=2"))), (0, 1))
        self.assertEqual(self.frage("POST", "/api/antwort", {"g": 2, "nr": 1, "id": 1, "wert": 1}, Cookie=keks).status, 200)
        self.assertTrue(os.path.exists(os.path.join(self.daten, "post", "Kortex.antworten.jsonl")))
        self.assertFalse(os.path.exists(os.path.join(eins, "post")))
        self.assertEqual(self.frage("POST", "/api/antwort", {"g": 3, "nr": 1, "id": 1, "wert": 1}, Cookie=keks).status, 404)
        self.assertEqual(self.frage("POST", "/api/antwort", {"g": [2], "nr": 1, "id": 1, "wert": 1}, Cookie=keks).status, 400)

    def test_ohne_https_nichts(self):
        self.starte({"127.0.0.1"})
        self.assertEqual(self.frage("GET", "/", X_Forwarded_Proto="http").status, 403)
        self.assertEqual(self.frage("POST", "/api/anmelden", {"passwort": "x"}, X_Forwarded_Proto="http").status, 403)

    def test_direkt_ohne_webserver_nichts(self):
        self.starte({"192.0.2.1"})
        self.assertEqual(self.frage("GET", "/").status, 403)

    def test_anmelden(self):
        self.starte({"127.0.0.1"})
        with open(self.codedatei) as f:
            code = f.read()
        self.assertEqual(self.frage("POST", "/api/einrichten", {"code": code, "passwort": "ein langes Passwort"}, Origin="https://boese.example").status, 403)
        a = self.frage("POST", "/api/einrichten", {"code": code, "passwort": "ein langes Passwort"}, Origin="https://kortex.example")
        self.assertEqual(a.status, 200)
        keks = a.getheader("Set-Cookie")
        for teil in ("__Host-sitzung=", "HttpOnly", "Secure", "SameSite=Strict"):
            self.assertIn(teil, keks)
        keks = keks.split(";")[0]
        for weg in ("/api/stand", "/api/karte", "/api/kortex?nr=1", "/api/protokoll?ab=0&nr=1"):
            self.assertEqual(self.frage("GET", weg, Cookie=keks).status, 200, weg)
        self.assertEqual(self.frage("GET", "/api/kortex?nr=99", Cookie=keks).status, 404)
        for falsch in ({"passwort": 5}, ["x"], {"passwort": "x" * 9000}):
            self.assertEqual(self.frage("POST", "/api/anmelden", falsch).status, 400)
        self.assertEqual([self.frage("POST", "/api/anmelden", {"passwort": "falsch"}).status for _ in range(6)], [403] * 5 + [429])
        self.assertEqual(self.frage("POST", "/api/abmelden", {}, Cookie=keks).status, 200)
        self.assertEqual(self.frage("GET", "/api/stand", Cookie=keks).status, 401)


class TestPost(MitServer):
    def bereite(self):
        self.ordner = os.path.join(self.daten, "post")
        os.makedirs(self.ordner)
        with open(os.path.join(self.ordner, "Kortex.jsonl"), "w", encoding="utf-8") as f:
            f.write('{"id": 1, "t": 5, "text": "Ich bin <b>gestorben</b>."}\nkaputt\n[1]\n{"id": "x", "t": 1, "text": "a"}\n{"id": 3, "t": NaN, "text": "a"}\n{"id": 2, "t": 9, "text": "Hallo"}\n')
        self.starte({"127.0.0.1"})
        self.server.post.runde()
        with open(self.codedatei) as f:
            self.keks = "__Host-sitzung=" + self.server.zugang.einrichten(f.read(), "ein langes Passwort", "a")

    def gespeichert(self):
        try:
            with open(os.path.join(self.ordner, "Kortex.antworten.jsonl"), encoding="utf-8") as f:
                return [json.loads(z) for z in f]
        except FileNotFoundError:
            return []

    def test_antworten_nur_angemeldet(self):
        self.bereite()
        gut = {"nr": 1, "id": 2, "wert": 1}
        self.assertEqual(self.frage("POST", "/api/antwort", gut).status, 401)
        self.assertEqual(self.frage("POST", "/api/antwort", gut, Cookie="__Host-sitzung=falsch").status, 401)
        self.assertEqual(self.frage("POST", "/api/antwort", "kein Objekt").status, 401)     # Sitzung zählt vor dem Inhalt
        self.assertEqual(self.frage("GET", "/api/post").status, 401)
        self.assertEqual(self.frage("POST", "/api/antwort", gut, Cookie=self.keks, Origin="https://boese.example").status, 403)
        self.assertEqual(self.frage("POST", "/api/antwort", gut, Cookie=self.keks, X_Forwarded_Proto="http").status, 403)
        self.assertEqual(self.gespeichert(), [])

    def test_antworten(self):
        self.bereite()
        post = lambda: json.loads(gzip.decompress(self.frage("GET", "/api/post", Cookie=self.keks).inhalt))
        self.assertEqual([(m["name"], m["id"]) for m in post()["alle"]], [("Kortex", 2), ("Kortex", 1)])
        sende = lambda m: self.frage("POST", "/api/antwort", m, Cookie=self.keks).status
        for m in ({"nr": 1, "id": 2, "wert": 5}, {"nr": 1, "id": 2, "wert": True}, {"nr": 1, "id": 2, "wert": 1.0}, {"nr": "1", "id": 2, "wert": 1},
                  {"nr": 1, "id": 2}, {"nr": 1, "id": 2, "text": " \n "}, {"nr": 1, "id": 2, "text": ["x"]}, {"nr": 1, "id": 2, "text": "\ud800"}, [1], None):
            self.assertEqual(sende(m), 400, m)
        for m in ({"nr": 9, "id": 2, "wert": 1}, {"nr": 1, "id": 77, "wert": 1}, {"nr": 1, "id": 2, "wert": 1, "name": "../../x", "nr ": 3} | {"id": 78}):
            self.assertEqual(sende(m), 404, m)
        self.assertEqual(self.gespeichert(), [])
        self.assertEqual([sende({"nr": 1, "id": 2, "wert": 1}), sende({"nr": 1, "id": 2, "wert": 1})], [200, 200])
        self.assertEqual(sende({"nr": 1, "id": 1, "text": "Oh nein!\n{\"id\": 2, \"wert\": -1}\x1b[2J" + "x" * 900}), 200)
        a = self.gespeichert()
        self.assertEqual([(x["id"], x.get("wert")) for x in a], [(2, 1), (1, None)])
        self.assertEqual(len(a[1]["text"]), 500)
        self.assertEqual([(m["wert"], bool(m["antwort"])) for m in post()["alle"]], [(1, False), (0, True)])
        self.assertEqual(sorted(os.listdir(self.ordner)), ["Kortex.antworten.jsonl", "Kortex.jsonl"])
        neu = type(self.server.post)(self.daten, self.server.sammler)       # nach einem Neustart steht alles wieder da
        neu.runde()
        self.assertEqual(neu.liste()["alle"], post()["alle"])

    def test_gleichzeitig(self):
        self.bereite()
        faeden = [threading.Thread(target=self.server.post.antworte, args=({"nr": 1, "id": 1, "text": f"{i} " * 100},)) for i in range(40)]
        for f in faeden:
            f.start()
        for f in faeden:
            f.join()
        self.assertEqual(len(self.gespeichert()), 40)

    def test_schreibfehler_trifft_nur_diese_anfrage(self):
        self.bereite()
        os.mkdir(os.path.join(self.ordner, "Kortex.antworten.jsonl"))
        self.assertEqual(self.frage("POST", "/api/antwort", {"nr": 1, "id": 2, "wert": 1}, Cookie=self.keks).status, 500)
        self.assertEqual(self.frage("GET", "/api/stand", Cookie=self.keks).status, 200)


class TestFassung(unittest.TestCase):
    def test_nur_neuer_fertiger_inhalt_zaehlt(self):
        f, staende = Fassung(), iter([])
        f.jetzt, f.lies = b"alt", lambda: next(staende)
        staende = iter([b"alt", None, b"halb", b"neu", None, b"neu", b"neu"])
        ergebnis = []
        for _ in range(7):
            f.naechste = 0
            ergebnis.append(f.neu())
        self.assertEqual(ergebnis, [False] * 6 + [True])
        self.assertIsNotNone(Fassung.lies())


class TestSeite(unittest.TestCase):
    def test_kein_html_aus_daten_und_nichts_fremdes(self):
        ordner = os.path.join(os.path.dirname(__file__), "..", "panel", "web")
        for name in (n for n in os.listdir(ordner) if not n.endswith(".svg")):     # Bilder tragen nur Namensräume
            with open(os.path.join(ordner, name), encoding="utf-8") as f:
                text = f.read()
            self.assertIsNone(re.search(r"innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(", text), name)
            fremd = set(re.findall(r"https?://[^\"' )]+", text)) - {"http://www.w3.org/2000/svg"}
            self.assertEqual(fremd, set(), name)


if __name__ == "__main__":
    unittest.main()

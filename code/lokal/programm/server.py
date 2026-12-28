"""Chatfenster für Kortex, nur für diesen Computer.   Wird von start.py gestartet: server.py <ordner> <port> [browser]"""
import json
import queue
import random
import re
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from chat import stile
from eigene import Ablage, EigenerVersteher, Lesen, Ueben, numpy_da
from kortex import Umgang
from leben import Leben, jetzt
from sprechen import antworten
from sprechen.plaudern import Plauderer
from sprechen.verstehen import Verstanden

HIER = Path(__file__).resolve().parent
WER, ANFANG, TAKT = "Du", 120, 4.0
TEXT_ZEICHEN = 5_000_000             # so viel liest er insgesamt, etwa zehn Bücher
SEITEN = {"/": ("index.html", "text/html"), "/seite.js": ("seite.js", "text/javascript")}
ARTEN = {"aussage", "freude", "klage", "ausweichen", "frage", "abschied", "gruss", "dank", "beleidigung", "ja", "nein"}
BEZIEHUNGEN = {"mag", "mag_nicht", "macht", "hat", "hat_nicht", "ist", "will", "wohnt", "alter", "heisst", "fühlt"}
THEMEN = {"arbeit", "hobby", "essen", "tier", "sport", "musik", "wohnort", "spiel", "ziel", "urlaub", "serie", "morgen"}


class Zuhause:
    """Alles, was die Seite aufrufen darf, sind die Methoden ohne Unterstrich."""

    def __init__(self, ordner):
        ordner.mkdir(parents=True, exist_ok=True)
        self._datei = ordner / "kortex-gedaechtnis.db"
        self._ablage, self._ueben, self._lesen = Ablage(self._datei), Ueben(), Lesen()
        self._k = Umgang(stile.hallo(), tagebuch=str(self._datei))
        l = self._ablage.lies("leben") or {"saat": random.randrange(1, 10 ** 6), "n": ANFANG}
        self._saat, self._leben = l["saat"], Leben(l["saat"])
        self._leben.lebe(l["n"])
        self._p = Plauderer(self._k, versteher=EigenerVersteher(self._ablage), gehirn=self._leben.g)
        self._sichere()

    def _sichere(self):
        self._ablage.setze("leben", {"saat": self._saat, "n": self._leben.n})

    def _takt(self):
        """Alle paar Sekunden: weiterleben, fertig Geübtes übernehmen"""
        if self._leben.n < Leben.HOECHSTENS:
            self._leben.lebe(1)
            self._sichere()
        if self._ueben.ergebnis:
            for n, d in self._ueben.ergebnis.items():
                self._ablage.setze(n, d)
            self._ueben.ergebnis = None
            self._lade_versteher()
        if s := self._lesen.ergebnis:
            self._lesen.ergebnis = None
            self._ablage.setze("gelesen", s)
            self._p.v.w.gelesen(s)

    def _lade_versteher(self):
        alt, self._p.v = self._p.v, EigenerVersteher(self._ablage)
        self._p.v.w = alt.w                         # dort stehen die Wörter, die du ihm beigebracht hast

    def _zu(self):
        self._ueben.beende()
        self._k.tagebuch.zu()
        self._ablage.zu()

    # --- Reden -------------------------------------------------------------------------

    def schreibe(self, text):
        text = str(text).strip()[:500]
        if not text:
            return None
        a = {"ich": text, "er": self._p.nachricht(WER, text), "gedanken": self._p.gedanken}
        self._ablage.setze("verlauf", [*self._ablage.lies("verlauf", []), a][-60:])
        return a

    def stand(self):
        p, n = self._p, self._leben.n
        return {"fakten": [antworten.ueber((b, x), q, p.w) for b, x, q in p.fakten(WER)],
                "woerter": [f"{antworten.gross(w)} = {antworten.gross(k)}" for w, (k, _) in p.gelernt.items()],
                "jetzt": "" if n >= Leben.HOECHSTENS else jetzt(p.selbst), "datei": str(self._datei),
                "saetze": [{"text": s["text"], "sinn": self._sinn(s)} for s in self._ablage.saetze().values()][::-1],
                "ueben": {"laeuft": self._ueben.laeuft, "text": self._ueben.text, "geht": numpy_da()},
                "texte": [{"name": a, "zahl": b} for a, b in self._ablage.texte()][::-1], "lesen": self._lese_stand()}

    def _lese_stand(self):
        s = self._ablage.lies("gelesen")
        if self._lesen.laeuft or self._lesen.ergebnis:
            return "Er liest."
        if self._lesen.fehler or not s or not self._ablage.texte():
            return self._lesen.fehler
        return f"Von {len(s['art'])} Wörtern weiß er jetzt, ob es der, die oder das heißt. Bei {len(s['kat'])} unbekannten vermutet er, was sie sind."

    def vergiss(self):
        """Löscht wirklich alles, was du ihm im Gespräch erzählt hast. Eigene Beispielsätze bleiben."""
        self._k.vergiss(WER)
        self._ablage.setze("verlauf", [])
        self._p = Plauderer(self._k, versteher=EigenerVersteher(self._ablage), gehirn=self._leben.g)

    def verlauf(self):
        return self._ablage.lies("verlauf", [])

    # --- Üben --------------------------------------------------------------------------

    def _sinn(self, s):
        f = [antworten.ueber(tuple(x), "", None) if x[0] != "ist_ein" else f"{antworten.gross(x[1])} ist {antworten.gross(x[2])}." for x in s["fakten"]]
        return " ".join(f) or "Nichts über dich."

    def deute(self, text):
        """Wie versteht er diesen Satz? Ändert nichts."""
        v = self._p.v.verstehe(str(text).strip()[:300])
        s = {"text": text, "art": v.art, "thema": v.thema, "fakten": [list(f) for f in v.fakten]}
        return {**s, "sinn": self._sinn(s)}

    def lehre(self, text, art, thema, fakten):
        """Ein eigener Beispielsatz"""
        text = str(text).strip()[:300]
        fakten = [[str(b), " ".join(str(w).lower().split())[:60]] for b, w in ((f[0], f[1]) for f in fakten[:4]) if b in BEZIEHUNGEN and str(w).strip()]
        if not text or art not in ARTEN or thema is not None and thema not in THEMEN:
            raise ValueError("Der Satz ist unvollständig.")
        Verstanden(art, fakten, thema)
        self._ablage.merke_satz({"text": text, "art": art, "thema": thema, "fakten": fakten})
        self._p.v.eigene = self._ablage.saetze()

    def loesche(self, text):
        self._ablage.loesche_satz(str(text))
        self._p.v.eigene = self._ablage.saetze()

    def lies_text(self, name, text):
        """Ein fertiger Text. Daraus lernt er Wörter, aber nichts über dich und keine Erlebnisse."""
        name, text = str(name).strip()[:120] or "Text", str(text).replace("\0", "")
        if len(re.findall(r"[^\W\d_]{2,}", text)) < 50:
            raise ValueError("Der Text ist zu kurz oder keine Textdatei. Er braucht eine txt-Datei mit mindestens 50 Wörtern.")
        if sum(map(len, self._ablage.inhalte())) + len(text) > TEXT_ZEICHEN:
            raise ValueError("Das ist zu viel auf einmal. Insgesamt schafft er etwa 5 Millionen Zeichen. Lösche einen anderen Text oder teile diesen.")
        self._ablage.merke_text(name, text)
        self._lesen.beginne(self._ablage.inhalte())

    def loesche_text(self, name):
        self._ablage.loesche_text(str(name))
        self._lesen.beginne(self._ablage.inhalte())

    def uebe(self):
        if numpy_da() and self._ablage.saetze():
            self._ueben.beginne(list(self._ablage.saetze().values()), {n: self._ablage.lies(n) for n in ("netz", "finder")})


class Arbeiter(threading.Thread):
    """Kortex lebt in genau einem Faden, die Anfragen der Seite stellen sich an."""

    def __init__(self, ordner):
        super().__init__(daemon=True)
        self.schlange, self.bereit, self.fehler, self.ordner = queue.Queue(), threading.Event(), None, ordner

    def run(self):
        try:
            z = Zuhause(self.ordner)
        except Exception as e:
            self.fehler = e
            return
        finally:
            self.bereit.set()
        takt = time.monotonic() + TAKT
        while True:
            if (rest := takt - time.monotonic()) <= 0:
                z._takt()
                takt = time.monotonic() + TAKT
                continue
            try:
                name, werte, antwort = self.schlange.get(timeout=rest)
            except queue.Empty:
                continue
            if name is None:
                z._zu()
                antwort.put(None)
                return
            try:
                f = None if name.startswith("_") else getattr(z, name, None)
                antwort.put((200, f(*werte)) if callable(f) else (404, None))
            except (ValueError, TypeError, IndexError) as e:
                antwort.put((400, str(e)))
            except Exception as e:
                print(f"Fehler bei {name}: {type(e).__name__}: {e}")
                antwort.put((500, None))

    def rufe(self, name, *werte):
        a = queue.Queue()
        self.schlange.put((name, werte, a))
        return a.get()


def behandler(arbeiter, port, ende):
    erlaubt = {f"127.0.0.1:{port}", f"localhost:{port}"}

    class Behandler(BaseHTTPRequestHandler):
        timeout = 30

        def _sende(self, code, inhalt, art="application/json"):
            self.send_response(code)
            self.send_header("Content-Type", art + "; charset=utf-8")
            self.send_header("Content-Length", str(len(inhalt)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'")
            self.end_headers()
            self.wfile.write(inhalt)

        def do_GET(self):
            if self.headers.get("Host") not in erlaubt:
                return self._sende(403, b"")
            if self.path == "/kortex":
                return self._sende(200, b"kortex", "text/plain")
            if self.path not in SEITEN:
                return self._sende(404, b"")
            datei, art = SEITEN[self.path]
            self._sende(200, (HIER / "web" / datei).read_bytes(), art)

        def do_POST(self):
            """Nur die eigene Seite darf etwas aufrufen, keine fremde Webseite im selben Browser."""
            laenge = int(self.headers.get("Content-Length") or 0)
            if self.headers.get("Host") not in erlaubt or self.headers.get("Origin") not in {"http://" + h for h in erlaubt} or \
                    self.headers.get("Content-Type") != "application/json" or laenge > (4 * TEXT_ZEICHEN if self.path == "/lies_text" else 20000):
                return self._sende(403, b"")
            try:
                werte = json.loads(self.rfile.read(laenge))
                assert isinstance(werte, list)
            except (ValueError, AssertionError):
                return self._sende(400, b"null")
            if self.path == "/beende":
                self._sende(200, b"null")
                return ende.set()
            code, r = arbeiter.rufe(self.path[1:], *werte)
            self._sende(code, json.dumps(r, ensure_ascii=False).encode())

        def log_message(self, *a):
            pass

    return Behandler


def main():
    ordner, port = Path(sys.argv[1]).expanduser(), int(sys.argv[2])
    print("Kortex wacht auf ...", flush=True)
    ende = threading.Event()
    for versuch in range(port, port + 20):
        try:
            s = ThreadingHTTPServer(("127.0.0.1", versuch), BaseHTTPRequestHandler)
            break
        except OSError:
            continue
    else:
        print("Es ist kein Platz für das Chatfenster frei. Bitte starte den Computer neu.")
        return 1
    arbeiter = Arbeiter(ordner)
    arbeiter.start()
    arbeiter.bereit.wait()
    if arbeiter.fehler:
        print(f"Kortex konnte nicht starten: {arbeiter.fehler}\nSein Gedächtnis liegt in {ordner}")
        return 1
    s.RequestHandlerClass, s.daemon_threads = behandler(arbeiter, versuch, ende), True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    adresse = f"http://127.0.0.1:{versuch}/"
    print(f"Kortex ist wach: {adresse}\nSein Gedächtnis: {ordner / 'kortex-gedaechtnis.db'}\nZum Beenden dieses Fenster schließen oder Strg+C drücken.", flush=True)
    if len(sys.argv) > 3 and sys.argv[3]:
        webbrowser.open(adresse)
    try:
        while not ende.wait(0.5):
            pass
    except KeyboardInterrupt:
        pass
    arbeiter.rufe(None)
    s.shutdown()
    print("Kortex schläft. Alles ist gespeichert.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Webserver des Panels. Start: python -m panel (aus start.py heraus). Nur Standardbibliothek.

Anmelden geht nur über die eigene Domain mit HTTPS: Ein Webserver davor nimmt HTTPS an und reicht hierher weiter.
"""
import gzip
import hashlib
import json
import os
import re
import resource
import signal
import socket
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from .post import Post, Unbekannt, Voll
from .sammler import Sammler
from .zugang import SITZUNG_TAGE, Gesperrt, Zugang

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
SEITE = {"/": ("index.html", "text/html"), "/panel.js": ("panel.js", "text/javascript"),
         "/worte.js": ("worte.js", "text/javascript"), "/panel.css": ("panel.css", "text/css"),
         "/symbol.svg": ("symbol.svg", "image/svg+xml")}
GLEICHZEITIG = 40
HINWEIS = "Dieses Panel gibt es nur über seine Domain mit HTTPS.\n"


def sag(text):
    print(f"[panel] {text}", flush=True)


def gateway():
    """Der Rechner, auf dem der Container läuft: von dort kommt der Webserver davor."""
    try:
        with open("/proc/net/route") as f:
            for zeile in f:
                t = zeile.split()
                if t[1] == "00000000":
                    return socket.inet_ntoa(bytes.fromhex(t[2])[::-1])
    except (OSError, IndexError, ValueError):
        pass
    return None


def einstellungen(pfad):
    try:
        with open(pfad, encoding="utf-8-sig") as f:
            teile = [z.strip().partition("=") for z in f if not z.startswith("#")]
        return {n.strip(): w.strip() for n, gleich, w in teile if gleich}
    except (OSError, ValueError):
        return {}


def zahl_bis_10(text):
    return max(1, min(10, int(text))) if (text or "").isdecimal() else 1


class Panel(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 32

    def __init__(self, adresse, sammler, zugang, vertraut, ohne_https=False):
        self.sammler, self.zugang, self.vertraut, self.ohne_https = sammler, zugang, vertraut, ohne_https
        self.post = Post(sammler.daten, sammler)
        self.gruppen = {1: (sammler, self.post)}
        self.plaetze = threading.BoundedSemaphore(GLEICHZEITIG)
        self.schloss = threading.Lock()
        self.fertig, self.fremde = {}, set()
        self.gefragt = {}                       # Gruppe -> wann ihr zuletzt jemand zugesehen hat
        self.seite = {}
        for weg, (datei, art) in SEITE.items():
            with open(os.path.join(HIER, "web", datei), "rb") as f:
                self.seite[weg] = (f.read(), art)
        super().__init__(adresse, Anfrage)

    def process_request(self, request, client_address):
        # Fremde, die am Webserver vorbei direkt kommen, kosten weder Faden noch Rechenzeit.
        if client_address[0] not in self.vertraut:
            if client_address[0] not in self.fremde and len(self.fremde) < 20:
                self.fremde.add(client_address[0])
                sag(f"Direkter Zugriff von {client_address[0]} abgelehnt (nur über die Domain).")
            text = HINWEIS.encode()
            try:
                request.settimeout(1)
                request.recv(4096)
                request.sendall(b"HTTP/1.0 403 Forbidden\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: "
                                + str(len(text)).encode() + b"\r\nConnection: close\r\n\r\n" + text)
            except OSError:
                pass
            return self.shutdown_request(request)
        if not self.plaetze.acquire(blocking=False):
            return self.shutdown_request(request)
        try:
            super().process_request(request, client_address)
        except BaseException:
            self.plaetze.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.plaetze.release()

    def handle_error(self, request, client_address):
        fehler = sys.exc_info()[1]
        if not isinstance(fehler, OSError):     # abgerissene Verbindungen sind normal
            sag(f"Fehler bei einer Anfrage: {type(fehler).__name__}: {fehler}")

    def weitere_gruppe(self, nr, ordner, merkdatei):
        """Liegt im Ordner gruppe2 bis gruppe4 ein weiteres Paket, zeigt das Panel es mit. Darf auch später dazukommen."""
        daten = os.path.join(ordner, "daten")
        if not os.path.isdir(daten):
            return
        if nr not in self.gruppen:
            sammler = Sammler(daten, merkdatei)
            self.gruppen[nr] = (sammler, Post(daten, sammler))
        e = einstellungen(os.path.join(ordner, "einstellungen.txt"))
        sammler = self.gruppen[nr][0]
        sammler.grund, sammler.anzahl = e.get("MC_NAME") or "Kortex", zahl_bis_10(e.get("ANZAHL"))

    def stand(self, g):
        alle = {n: s.uebersicht() for n, (s, _) in sorted(self.gruppen.items())}
        return {**alle[g], "gruppe": g,
                "gruppen": [{"nr": n, "alle": len(u["alle"]), "laufen": sum(k["laeuft"] and k["im_spiel"] for k in u["alle"])}
                            for n, u in alle.items()],
                "cpu": round(sum(k["cpu"] or 0 for u in alle.values() for k in u["alle"]), 2)}

    def antwort(self, name, bauen, hoechstens=1.5):
        """Alle Zuschauer teilen sich dieselbe fertige Antwort."""
        with self.schloss:
            da = self.fertig.get(name)
            if not da or time.monotonic() - da[0] > hoechstens:
                roh = json.dumps(bauen(), ensure_ascii=False, separators=(",", ":")).encode()
                if len(self.fertig) > 50:
                    self.fertig.clear()
                da = self.fertig[name] = (time.monotonic(), gzip.compress(roh, 5))
            return da[1]


class Anfrage(BaseHTTPRequestHandler):
    server_version, sys_version = "Kortex", ""
    timeout = 10

    def log_message(self, *a):
        pass

    # --- Hilfen ---
    def schicke(self, daten, art="application/json", status=200, gepackt=False, koepfe=()):
        if not gepackt and len(daten) > 1000:
            daten, gepackt = gzip.compress(daten, 5), True
        self.send_response(status)
        self.send_header("Content-Type", art + "; charset=utf-8")
        self.send_header("Content-Length", str(len(daten)))
        if gepackt:
            self.send_header("Content-Encoding", "gzip")
        for name, wert in (
                ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"), ("X-Frame-Options", "DENY"),
                ("Referrer-Policy", "no-referrer"), ("X-Robots-Tag", "noindex, nofollow"),
                ("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; "
                                            "connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"),
                *koepfe):
            self.send_header(name, wert)
        if not self.server.ohne_https:
            self.send_header("Strict-Transport-Security", "max-age=31536000")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(daten)

    def melde(self, zahl, **m):
        self.schicke(json.dumps(m).encode(), status=zahl)

    def sicher(self):
        return self.server.ohne_https or self.headers.get("X-Forwarded-Proto") == "https"

    def adresse(self):
        return self.headers.get("X-Real-IP") or self.client_address[0]

    @property
    def keks(self):
        return "sitzung" if self.server.ohne_https else "__Host-sitzung"

    def sitzung(self):
        for teil in (self.headers.get("Cookie") or "").split(";"):
            name, _, wert = teil.strip().partition("=")
            if name == self.keks:
                return wert[:100]
        return ""

    def setze_keks(self, wert, dauer):
        return "Set-Cookie", (f"{self.keks}={wert}; Path=/; Max-Age={dauer}; HttpOnly; SameSite=Strict"
                              + ("" if self.server.ohne_https else "; Secure"))

    # --- Lesen ---
    def do_GET(self):
        s, u = self.server, urlsplit(self.path)
        if not self.sicher():
            return self.schicke(HINWEIS.encode(), "text/plain", 403)
        if u.path in s.seite:
            inhalt, art = s.seite[u.path]
            return self.schicke(inhalt, art)
        if not u.path.startswith("/api/"):
            return self.melde(404, fehler="gibt es nicht")
        if not s.zugang.gueltig(self.sitzung()):
            return self.melde(401, status="anmelden" if s.zugang.eingerichtet() else "einrichten")
        f = {k: v[0] for k, v in parse_qs(u.query).items()}
        nr = int(f["nr"]) if re.fullmatch(r"\d{1,2}", f.get("nr", "")) else None
        ab = int(f["ab"]) if re.fullmatch(r"\d{1,12}", f.get("ab", "")) else 0
        g = int(f["g"]) if re.fullmatch(r"[1-9]", f.get("g", "")) else 1
        if g not in s.gruppen:
            return self.melde(404, fehler="Diese Gruppe gibt es nicht.")
        s.gefragt[g] = time.monotonic()
        sammler, post = s.gruppen[g]
        if u.path == "/api/stand":
            return self.schicke(s.antwort(f"stand{g}", lambda: s.stand(g)), gepackt=True)
        if u.path == "/api/karte":
            return self.schicke(s.antwort(f"karte{g}", sammler.karte, 10), gepackt=True)
        if u.path == "/api/kortex" and nr in sammler.alle:
            return self.schicke(s.antwort(f"kortex{g}/{nr}", lambda: sammler.einzeln(nr), 5), gepackt=True)
        if u.path == "/api/post":
            return self.schicke(s.antwort(f"post{g}", post.liste), gepackt=True)
        if u.path == "/api/protokoll":
            return self.schicke(json.dumps(sammler.zeilen(ab, nr), ensure_ascii=False).encode())
        self.melde(404, fehler="gibt es nicht")

    do_HEAD = do_GET

    # --- Anmelden und Antworten ---
    def do_POST(self):
        z, weg = self.server.zugang, urlsplit(self.path).path
        if not self.sicher():
            return self.melde(403, fehler="nur mit HTTPS")
        herkunft = self.headers.get("Origin")
        if herkunft and urlsplit(herkunft).netloc != self.headers.get("Host"):
            return self.melde(403, fehler="fremde Seite")
        laenge = self.headers.get("Content-Length") or ""
        if not laenge.isdigit() or int(laenge) > 4000 or self.headers.get("Content-Type") != "application/json":
            return self.melde(400, fehler="ungültig")
        rumpf = self.rfile.read(int(laenge))
        if weg == "/api/antwort":
            if not z.gueltig(self.sitzung()):
                return self.melde(401, status="anmelden" if z.eingerichtet() else "einrichten")
            return self.antworte(rumpf)
        try:
            m = json.loads(rumpf)
            passwort, code = m.get("passwort", ""), m.get("code", "")
            if not isinstance(passwort, str) or not isinstance(code, str):
                raise ValueError
        except (ValueError, AttributeError):
            return self.melde(400, fehler="ungültig")
        if weg == "/api/abmelden":
            z.abmelden(self.sitzung())
            return self.schicke(b"{}", koepfe=[self.setze_keks("", 0)])
        try:
            if weg == "/api/anmelden":
                sitzung, falsch = z.anmelden(passwort, self.adresse()), "Das Passwort stimmt nicht."
            elif weg == "/api/einrichten":
                sitzung, falsch = z.einrichten(code, passwort, self.adresse()), "Der Code stimmt nicht."
            else:
                return self.melde(404, fehler="gibt es nicht")
        except Gesperrt:
            return self.melde(429, fehler="Zu viele Fehlversuche. Warte 15 Minuten.")
        except ValueError:
            return self.melde(400, fehler="Das Passwort braucht mindestens 12 Zeichen.")
        if not sitzung:
            return self.melde(403, fehler=falsch)
        self.schicke(b"{}", koepfe=[self.setze_keks(sitzung, SITZUNG_TAGE * 86400)])

    def antworte(self, rumpf):
        """Antwort auf eine Nachricht von Kortex. Wird nur gespeichert, steuert nichts."""
        s = self.server
        try:
            m = json.loads(rumpf)
            g = m.get("g", 1) if isinstance(m, dict) else 1
            if type(g) is not int:
                raise ValueError
            if g not in s.gruppen:
                raise Unbekannt
            s.gruppen[g][1].antworte(m)
        except (ValueError, RecursionError):
            return self.melde(400, fehler="ungültig")
        except Unbekannt:
            return self.melde(404, fehler="Diese Nachricht gibt es nicht mehr.")
        except Voll:
            return self.melde(507, fehler="Es sind zu viele Antworten gespeichert.")
        except OSError as e:
            sag(f"Antwort nicht gespeichert: {e.strerror or e}")
            return self.melde(500, fehler="Das ließ sich nicht speichern.")
        with s.schloss:
            s.fertig.pop(f"post{g}", None)
        self.melde(200)


class Fassung:
    """Merkt, wenn neue Panel-Dateien eingespielt sind. Zählt nur der Inhalt, nicht die Uhrzeit der Datei."""

    def __init__(self):
        self.jetzt, self.gesehen, self.naechste = self.lies(), None, 0.0

    @staticmethod
    def lies():
        """-> Prüfwert über alle Dateien, None bei unlesbaren oder halb kopierten"""
        summe = hashlib.sha256()
        try:
            for ordner in (HIER, os.path.join(HIER, "web")):
                for name in sorted(n for n in os.listdir(ordner) if n.endswith((".py", ".js", ".css", ".html", ".svg"))):
                    with open(os.path.join(ordner, name), "rb") as f:
                        inhalt = f.read()
                    if name.endswith(".py"):
                        compile(inhalt, name, "exec")
                    summe.update(name.encode() + b"\0" + hashlib.sha256(inhalt).digest())
        except (OSError, SyntaxError, ValueError):
            return None
        return summe.digest()

    def neu(self):
        """Einmal je Minute nachsehen; erst wenn der neue Stand zweimal gleich ist, ist er fertig kopiert."""
        if time.monotonic() < self.naechste:
            return False
        self.naechste = time.monotonic() + 60
        da, vorher = self.lies(), self.gesehen
        self.gesehen = da
        return da is not None and da != self.jetzt and da == vorher


def sammle(server, weitere=()):
    """Liest die Gruppe, der jemand zusieht, alle 2 Sekunden, die anderen nur alle 15."""
    letzter_fehler = {}

    def versuche(was, tu):                      # Lesen darf die Seite nie beenden, und keine Gruppe die andere stören
        try:
            return tu()
        except Exception as e:
            if repr(e) != letzter_fehler.get(was):
                letzter_fehler[was] = repr(e)
                sag(f"Lesefehler ({was}): {type(e).__name__}: {e}")

    fassung, dran = Fassung(), {}
    while True:
        if fassung.neu():                       # beenden, start.py startet das Panel dann neu
            sag("Neue Fassung gefunden, das Panel startet neu.")
            return server.shutdown()
        for nr, ordner, merkdatei in weitere:
            versuche(f"Suche nach Gruppe {nr}", lambda: server.weitere_gruppe(nr, ordner, merkdatei))
        rueckstand = False
        for g, (sammler, post) in list(server.gruppen.items()):
            jetzt = time.monotonic()
            if jetzt < dran.get(g, 0) and jetzt - server.gefragt.get(g, -99) > 20:
                continue
            mehr = bool(versuche(f"Gruppe {g}", sammler.runde))
            versuche(f"Post {g}", post.runde)
            dran[g] = 0 if mehr else time.monotonic() + 15
            rueckstand |= mehr
        time.sleep(0.2 if rueckstand else 2)


def main():
    env = os.environ
    threading.stack_size(512 * 1024)
    resource.setrlimit(resource.RLIMIT_AS, (2 ** 30, 2 ** 30))      # läuft eher selbst voll als den Kortexen den Speicher weg
    try:
        os.nice(19)
    except OSError:
        pass
    daten = env.get("PANEL_DATEN") or os.path.join(WURZEL, "daten")
    privat = env.get("PANEL_PRIVAT") or os.path.join(WURZEL, ".panel")
    zugang = Zugang(privat, os.path.join(privat, "EINRICHTUNGSCODE.txt"))
    sammler = Sammler(daten, os.path.join(privat, "stand.json"), env.get("MC_NAME") or "Kortex",
                      zahl_bis_10(env.get("ANZAHL")))
    # Nur diesen Absendern glauben wir, was sie über HTTPS und die Adresse des Besuchers sagen.
    vertraut = {"127.0.0.1", gateway(), env.get("SERVER_IP"), *re.split(r"[ ,]+", env.get("PANEL_PROXY") or "")} - {None, "", "0.0.0.0"}
    port = int(env.get("PANEL_PORT") or 14684)
    server = Panel(("0.0.0.0", port), sammler, zugang, vertraut, env.get("PANEL_OHNE_HTTPS") == "ja")
    wurzel = os.path.dirname(os.path.abspath(daten))
    weitere = [(nr, os.path.join(wurzel, f"gruppe{nr}"), os.path.join(privat, f"stand{nr}.json")) for nr in (2, 3, 4)]
    signal.signal(signal.SIGTERM, lambda *_: threading.Thread(target=server.shutdown, daemon=True).start())
    signal.signal(signal.SIGINT, signal.SIG_IGN)
    threading.Thread(target=sammle, args=(server, weitere), daemon=True).start()
    sag(f"Live-Panel läuft auf Port {port}.")
    if not zugang.eingerichtet():
        sag("Noch kein Passwort gesetzt. Der Code dafür steht in .panel/EINRICHTUNGSCODE.txt.")
    server.serve_forever()
    for sammler, _ in list(server.gruppen.values()):
        sammler.sichere()


if __name__ == "__main__":
    main()

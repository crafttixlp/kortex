"""Zugang zum Panel: Passwort (nur als scrypt-Prüfwert), Bremse gegen Durchprobieren, Sitzungen."""
import hashlib
import hmac
import json
import os
import secrets
import threading
import time

MINDESTLAENGE = 12
HOECHSTLAENGE = 200
SITZUNG_TAGE = 14
JE_ADRESSE = 5          # Fehlversuche je Adresse und Fenster
INSGESAMT = 40          # Fehlversuche von allen zusammen
FENSTER = 900           # Sekunden


def schreibe_privat(pfad, text):
    """Ganz oder gar nicht schreiben, nur für den eigenen Benutzer lesbar."""
    neu = pfad + ".neu"
    with open(os.open(neu, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(neu, pfad)


def pruefwert(passwort, salz):
    return hashlib.scrypt(passwort.encode(), salt=salz, n=2 ** 15, r=8, p=1, maxmem=2 ** 26)


class Gesperrt(Exception):
    pass


class Zugang:
    """Der Einrichtungscode liegt in einer Datei, die nur sieht, wer an den Server kommt.
    Passwort vergessen: zugang.json löschen, dann gibt es einen neuen Code."""

    def __init__(self, ordner, codedatei, uhr=time.time):
        os.makedirs(ordner, mode=0o700, exist_ok=True)
        self.datei = os.path.join(ordner, "zugang.json")
        self.sitzungsdatei = os.path.join(ordner, "sitzungen.json")
        self.codedatei = codedatei
        self.uhr = uhr
        self.schloss = threading.Lock()         # auch: nur eine teure Passwortprüfung zugleich
        self.fehler = []                        # (Zeit, Adresse)
        self.code = None
        try:
            with open(self.sitzungsdatei, encoding="utf-8") as f:
                self.sitzungen = json.load(f)
        except (OSError, ValueError):
            self.sitzungen = {}
        self.eingerichtet()

    def eingerichtet(self):
        if os.path.exists(self.datei):
            return True
        with self.schloss:
            if self.code is None and not os.path.exists(self.datei):
                self.sitzungen = {}
                self._sitzungen_sichern()
                self.code = "-".join(secrets.token_hex(2) for _ in range(4))
                schreibe_privat(self.codedatei, self.code + "\n")
        return False

    def _bremse(self, adresse):
        jetzt = self.uhr()
        self.fehler = [f for f in self.fehler if jetzt - f[0] < FENSTER]
        if len(self.fehler) >= INSGESAMT or sum(a == adresse for _, a in self.fehler) >= JE_ADRESSE:
            raise Gesperrt

    def einrichten(self, code, passwort, adresse):
        """-> Sitzung oder None (falscher Code)"""
        if self.eingerichtet():
            return None
        with self.schloss:
            self._bremse(adresse)
            if self.code is None:
                return None
            if not hmac.compare_digest(code.strip().lower().encode(), self.code.encode()):
                self.fehler.append((self.uhr(), adresse))
                return None
            if not MINDESTLAENGE <= len(passwort) <= HOECHSTLAENGE:
                raise ValueError("laenge")
            salz = secrets.token_bytes(16)
            schreibe_privat(self.datei, json.dumps({"salz": salz.hex(), "wert": pruefwert(passwort, salz).hex()}))
            self.code = None
            try:
                os.remove(self.codedatei)
            except OSError:
                pass
            return self._neue_sitzung()

    def anmelden(self, passwort, adresse):
        """-> Sitzung oder None (falsches Passwort)"""
        with self.schloss:
            self._bremse(adresse)
            try:
                with open(self.datei, encoding="utf-8") as f:
                    z = json.load(f)
            except OSError:
                return None
            stimmt = len(passwort) <= HOECHSTLAENGE and hmac.compare_digest(
                pruefwert(passwort, bytes.fromhex(z["salz"])), bytes.fromhex(z["wert"]))
            if not stimmt:
                self.fehler.append((self.uhr(), adresse))
                return None
            self.fehler = [f for f in self.fehler if f[1] != adresse]
            return self._neue_sitzung()

    @staticmethod
    def _merk(sitzung):
        return hashlib.sha256(sitzung.encode()).hexdigest()

    def _neue_sitzung(self):
        sitzung = secrets.token_urlsafe(32)
        jetzt = self.uhr()
        self.sitzungen = {k: v for k, v in self.sitzungen.items() if v > jetzt}
        self.sitzungen[self._merk(sitzung)] = jetzt + SITZUNG_TAGE * 86400
        self._sitzungen_sichern()
        return sitzung

    def _sitzungen_sichern(self):
        schreibe_privat(self.sitzungsdatei, json.dumps(self.sitzungen))

    def gueltig(self, sitzung):
        return bool(sitzung) and self.eingerichtet() and self.sitzungen.get(self._merk(sitzung), 0) > self.uhr()

    def abmelden(self, sitzung):
        with self.schloss:
            if self.sitzungen.pop(self._merk(sitzung), None):
                self._sitzungen_sichern()

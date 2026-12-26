extends Node
## Verbindung zum Simulationskern (npm run bruecke) per WebSocket.
## Empfängt JSON-Nachrichten, meldet sie als Signale, und bietet Methoden zum Senden.
## Fällt die Verbindung weg, wird alle 2 Sekunden neu versucht.

signal verbunden
signal getrennt
signal hallo_erhalten(daten: Dictionary)      # Karte, Orte, Häuser, Absichten (einmal pro Verbindung)
signal stand_erhalten(daten: Dictionary)      # Zeit, Wetter, Spieler, Bewohner (10-mal pro Sekunde)
signal ereignis(daten: Dictionary)            # ein einzelnes neues Ereignis
signal gespraech_erhalten(daten: Dictionary)  # Ergebnis von ansprechen/sagen
signal nachricht_erhalten(daten: Dictionary)  # alles andere: bewohner, gespeichert, geladen, fehler, tempo, rolle

@export var adresse: String = "ws://127.0.0.1:8765"
## Nur für einen Kern auf einem Server: derselbe Schlüssel wie BRUECKE_TOKEN dort (docs/SERVER.md).
## Adresse dann z. B. "wss://kleinfeld.example.de". Leer lassen für den Kern auf diesem Rechner.
@export var schluessel: String = ""
@export var neuversuch_sekunden: float = 2.0

var ist_verbunden: bool = false
var _ws: WebSocketPeer = null
var _warte: float = 0.0


func _ready() -> void:
	_verbinde()


func _verbinde() -> void:
	_ws = WebSocketPeer.new()
	var ziel: String = adresse
	if schluessel != "":
		ziel += ("&" if "?" in adresse else "?") + "token=" + schluessel.uri_encode()
	var fehler: int = _ws.connect_to_url(ziel)
	if fehler != OK:
		push_warning("Kern: Verbindungsversuch nicht möglich (Fehler %d)" % fehler)
		_ws = null
		_warte = neuversuch_sekunden


func _process(delta: float) -> void:
	if _ws == null:
		_warte -= delta
		if _warte <= 0.0:
			_verbinde()
		return
	_ws.poll()
	var zustand: int = _ws.get_ready_state()
	if zustand == WebSocketPeer.STATE_OPEN:
		if not ist_verbunden:
			ist_verbunden = true
			verbunden.emit()
		while _ws.get_available_packet_count() > 0:
			var text: String = _ws.get_packet().get_string_from_utf8()
			_verarbeite(text)
	elif zustand == WebSocketPeer.STATE_CLOSED:
		if ist_verbunden:
			ist_verbunden = false
			getrennt.emit()
		_ws = null
		_warte = neuversuch_sekunden


func _verarbeite(text: String) -> void:
	var daten: Variant = JSON.parse_string(text)
	if typeof(daten) != TYPE_DICTIONARY:
		return
	var d: Dictionary = daten
	var typ: String = str(d.get("typ", ""))
	match typ:
		"hallo":
			hallo_erhalten.emit(d)
		"stand":
			stand_erhalten.emit(d)
		"ereignisse":
			for eintrag in d.get("liste", []):
				if typeof(eintrag) == TYPE_DICTIONARY:
					ereignis.emit(eintrag)
		"gespraech":
			gespraech_erhalten.emit(d)
		"geladen":
			# Neue oder geladene Welt: Karte und Stand neu aufbauen.
			if d.has("hallo") and typeof(d["hallo"]) == TYPE_DICTIONARY:
				hallo_erhalten.emit(d["hallo"])
			nachricht_erhalten.emit(d)
		_:
			nachricht_erhalten.emit(d)


func _sende(daten: Dictionary) -> void:
	if _ws != null and _ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
		_ws.send_text(JSON.stringify(daten))


## Spieler in eine Richtung laufen lassen (dx, dy je -1 bis 1; 0/0 = stehen bleiben).
func bewege(dx: float, dy: float) -> void:
	_sende({"typ": "bewege", "dx": clampf(dx, -1.0, 1.0), "dy": clampf(dy, -1.0, 1.0)})


## Spieler zu einem Punkt der Karte laufen lassen (Kern-Koordinaten).
func bewege_zu(x: float, y: float) -> void:
	_sende({"typ": "bewege", "x": x, "y": y})


## Den nächsten Bewohner grüßen (oder den mit dieser id, wenn id >= 0).
func ansprechen(id: int = -1) -> void:
	var m: Dictionary = {"typ": "ansprechen"}
	if id >= 0:
		m["id"] = id
	_sende(m)


## Etwas sagen. absicht: gruss, plaudern, kompliment, frage, entschuldigung oder spott. text ist optional.
func sagen(absicht: String, id: int = -1, text: String = "") -> void:
	var m: Dictionary = {"typ": "sagen", "absicht": absicht}
	if id >= 0:
		m["id"] = id
	if text != "":
		m["text"] = text
	_sende(m)


## Tempo: 0 = Pause, 1, 4, 12 oder 60.
func tempo(wert: int) -> void:
	_sende({"typ": "tempo", "tempo": wert})


## Einzelheiten zu einem Bewohner anfordern (Antwort kommt als nachricht_erhalten mit typ "bewohner").
func bewohner_info(id: int) -> void:
	_sende({"typ": "bewohner", "id": id})


func speichern() -> void:
	_sende({"typ": "speichern"})


func laden() -> void:
	_sende({"typ": "laden"})


func neu(startzahl: int = 1) -> void:
	_sende({"typ": "neu", "startzahl": startzahl})

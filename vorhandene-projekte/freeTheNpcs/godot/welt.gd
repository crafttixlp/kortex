extends Node3D
## Die 3D-Welt von Kleinfeld. Alles wird hier im Skript aufgebaut: Boden, Orte, Bewohner, Spieler, Kamera, Anzeige.
## Achsen: Kern-x wird Godot-x, Kern-y wird Godot-z, Höhe ist Godot-y.
## Maßstab: 1 Kern-Einheit = MASSSTAB Meter (die Karte 960 x 600 wird 48 x 30 Meter groß).

const MASSSTAB: float = 0.05
const STAND_INTERVALL: float = 0.1       # so oft kommt ein Stand vom Kern (Sekunden), darüber wird weich geglättet
const KAMERA_VERSATZ: Vector3 = Vector3(0.0, 15.0, 12.0)
const WUERFEL_GROESSE: float = 0.8
const SENDE_ABSTAND: float = 0.15        # solange eine Richtungstaste gehalten wird, alle 0,15 s erneut melden
const TEMPI: Array[int] = [0, 1, 4, 12, 60]

@onready var kern = $KernVerbindung  # bewusst ohne Typ: das Skript kern_verbindung.gd bringt die Signale und Methoden mit

var _karte: Vector2 = Vector2(960.0, 600.0)
var _absichten: Array = []                # [{id, label}]
var _absicht_nr: int = 0
var _orte_wurzel: Node3D = null
var _bewohner: Dictionary = {}            # id (int) -> {knoten, name, blase, von, nach, farbe}
var _spieler: Node3D = null
var _spieler_von: Vector3 = Vector3.ZERO
var _spieler_nach: Vector3 = Vector3.ZERO
var _seit_stand: float = 0.0
var _kamera: Camera3D = null
var _sonne: DirectionalLight3D = null
var _info: Label = null
var _gespraech: Label = null
var _naechster: int = -1
var _tempo_nr: int = 1
var _tempo: int = 1
var _zeit_text: String = "--"
var _wetter_text: String = ""
var _letztes_ereignis: String = ""
var _meldung: String = ""
var _status: String = "keine Verbindung"
var _steuert: bool = true
var _richtung: Vector2 = Vector2.ZERO
var _sende_zeit: float = 0.0


## Rechnet Kern-Koordinaten in einen Punkt der Godot-Welt um.
func kern_zu_welt(x: float, y: float, hoehe: float = 0.0) -> Vector3:
	return Vector3(x * MASSSTAB, hoehe, y * MASSSTAB)


func _ready() -> void:
	_baue_umgebung()
	_baue_anzeige()
	_spieler = _baue_figur(Color(0.95, 0.95, 0.95), true)
	_spieler.position = kern_zu_welt(470.0, 300.0, 0.0)
	_spieler_von = _spieler.position
	_spieler_nach = _spieler.position
	kern.verbunden.connect(_bei_verbunden)
	kern.getrennt.connect(_bei_getrennt)
	kern.hallo_erhalten.connect(_bei_hallo)
	kern.stand_erhalten.connect(_bei_stand)
	kern.ereignis.connect(_bei_ereignis)
	kern.gespraech_erhalten.connect(_bei_gespraech)
	kern.nachricht_erhalten.connect(_bei_nachricht)
	_aktualisiere_anzeige()


# ---------- Aufbau ----------

func _baue_umgebung() -> void:
	var umgebung: Environment = Environment.new()
	umgebung.background_mode = Environment.BG_COLOR
	umgebung.background_color = Color(0.55, 0.72, 0.9)
	umgebung.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	umgebung.ambient_light_color = Color(0.8, 0.85, 0.95)
	umgebung.ambient_light_energy = 0.6
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = umgebung
	add_child(we)

	_sonne = DirectionalLight3D.new()
	_sonne.rotation_degrees = Vector3(-55.0, -30.0, 0.0)
	_sonne.shadow_enabled = true
	add_child(_sonne)

	# Boden: eine große grüne Fläche
	var boden: MeshInstance3D = MeshInstance3D.new()
	var flaeche: PlaneMesh = PlaneMesh.new()
	flaeche.size = Vector2(_karte.x * MASSSTAB, _karte.y * MASSSTAB)
	boden.mesh = flaeche
	boden.material_override = _farbe(Color(0.36, 0.55, 0.32))
	boden.position = kern_zu_welt(_karte.x / 2.0, _karte.y / 2.0, 0.0)
	boden.name = "Boden"
	add_child(boden)

	_kamera = Camera3D.new()
	_kamera.position = _spieler_ziel_position() + KAMERA_VERSATZ
	_kamera.fov = 60.0
	add_child(_kamera)
	_kamera.look_at(_spieler_ziel_position(), Vector3.UP)


func _baue_anzeige() -> void:
	var ebene: CanvasLayer = CanvasLayer.new()
	add_child(ebene)
	_info = _neues_label()
	_info.position = Vector2(12.0, 8.0)
	ebene.add_child(_info)
	_gespraech = _neues_label()
	_gespraech.anchor_left = 0.0
	_gespraech.anchor_right = 1.0
	_gespraech.anchor_top = 1.0
	_gespraech.anchor_bottom = 1.0
	_gespraech.offset_left = 12.0
	_gespraech.offset_right = -12.0
	_gespraech.offset_top = -140.0
	_gespraech.offset_bottom = -10.0
	_gespraech.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	_gespraech.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	ebene.add_child(_gespraech)


func _neues_label() -> Label:
	var l: Label = Label.new()
	l.add_theme_font_size_override("font_size", 18)
	l.add_theme_color_override("font_color", Color.WHITE)
	l.add_theme_color_override("font_outline_color", Color.BLACK)
	l.add_theme_constant_override("outline_size", 6)
	return l


func _farbe(farbe: Color) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = farbe
	return m


func _neues_label3d(text: String, groesse: int, hoehe: float) -> Label3D:
	var l: Label3D = Label3D.new()
	l.text = text
	l.font_size = groesse
	l.pixel_size = 0.01
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.outline_size = 10
	l.position = Vector3(0.0, hoehe, 0.0)
	return l


## Baut eine Figur (Würfel für Bewohner, Kapsel für den Spieler). Hier kann man später ein eigenes 3D-Modell einsetzen.
func _baue_figur(farbe: Color, kapsel: bool) -> Node3D:
	var wurzel: Node3D = Node3D.new()
	var form: MeshInstance3D = MeshInstance3D.new()
	if kapsel:
		var k: CapsuleMesh = CapsuleMesh.new()
		k.radius = 0.4
		k.height = 1.8
		form.mesh = k
		form.position = Vector3(0.0, 0.9, 0.0)
	else:
		var w: BoxMesh = BoxMesh.new()
		w.size = Vector3(WUERFEL_GROESSE, WUERFEL_GROESSE, WUERFEL_GROESSE)
		form.mesh = w
		form.position = Vector3(0.0, WUERFEL_GROESSE / 2.0, 0.0)
	form.material_override = _farbe(farbe)
	form.name = "Form"
	wurzel.add_child(form)
	add_child(wurzel)
	return wurzel


# ---------- Signale vom Kern ----------

func _bei_verbunden() -> void:
	_status = "verbunden"
	_aktualisiere_anzeige()


func _bei_getrennt() -> void:
	_status = "keine Verbindung, neuer Versuch alle 2 Sekunden (läuft npm run bruecke?)"
	_aktualisiere_anzeige()


func _bei_hallo(d: Dictionary) -> void:
	var karte: Dictionary = d.get("karte", {})
	_karte = Vector2(float(karte.get("breite", 960.0)), float(karte.get("hoehe", 600.0)))
	_absichten = d.get("absichten", [])
	_absicht_nr = clampi(_absicht_nr, 0, maxi(_absichten.size() - 1, 0))
	var boden: MeshInstance3D = get_node_or_null("Boden")
	if boden != null:
		(boden.mesh as PlaneMesh).size = Vector2(_karte.x * MASSSTAB, _karte.y * MASSSTAB)
		boden.position = kern_zu_welt(_karte.x / 2.0, _karte.y / 2.0, 0.0)
	_baue_orte(d)
	for id in _bewohner.keys():
		(_bewohner[id]["knoten"] as Node3D).queue_free()
	_bewohner.clear()
	_aktualisiere_anzeige()


func _baue_orte(d: Dictionary) -> void:
	if _orte_wurzel != null:
		_orte_wurzel.queue_free()
	_orte_wurzel = Node3D.new()
	_orte_wurzel.name = "Orte"
	add_child(_orte_wurzel)
	for eintrag in d.get("orte", []):
		var o: Dictionary = eintrag
		var flach: bool = bool(o.get("flaeche", false))
		_baue_kasten(o, Color.html(str(o.get("col", "#888888"))), 0.05 if flach else 3.0, str(o.get("name", "")), 2.0 if flach else 4.0)
	for eintrag in d.get("haeuser", []):
		var h: Dictionary = eintrag
		_baue_kasten(h, Color(0.78, 0.7, 0.62), 2.0, "", 0.0)


func _baue_kasten(o: Dictionary, farbe: Color, hoehe: float, beschriftung: String, label_hoehe: float) -> void:
	var kasten: MeshInstance3D = MeshInstance3D.new()
	var form: BoxMesh = BoxMesh.new()
	var br: float = float(o.get("w", 10.0)) * MASSSTAB
	var tf: float = float(o.get("h", 10.0)) * MASSSTAB
	form.size = Vector3(br, hoehe, tf)
	kasten.mesh = form
	kasten.material_override = _farbe(farbe)
	kasten.position = kern_zu_welt(float(o.get("mitteX", 0.0)), float(o.get("mitteY", 0.0)), hoehe / 2.0)
	if beschriftung != "":
		kasten.add_child(_neues_label3d(beschriftung, 64, label_hoehe - hoehe / 2.0))
	_orte_wurzel.add_child(kasten)


func _neuer_bewohner(b: Dictionary) -> Dictionary:
	var farbe: Color = Color.html(str(b.get("col", "#cccccc")))
	var knoten: Node3D = _baue_figur(farbe, false)
	var name_label: Label3D = _neues_label3d(str(b.get("name", "?")), 48, WUERFEL_GROESSE + 0.6)
	var blase: Label3D = _neues_label3d("", 36, WUERFEL_GROESSE + 1.4)
	blase.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	blase.width = 450.0
	blase.modulate = Color(1.0, 1.0, 0.85)
	knoten.add_child(name_label)
	knoten.add_child(blase)
	knoten.position = kern_zu_welt(float(b.get("x", 0.0)), float(b.get("y", 0.0)))
	return {"knoten": knoten, "name": name_label, "blase": blase, "von": knoten.position, "nach": knoten.position}


func _bei_stand(d: Dictionary) -> void:
	_zeit_text = str(d.get("zeit", "--"))
	_wetter_text = str(d.get("wetter", ""))
	_tempo = int(d.get("tempo", 1))
	var sp: Dictionary = d.get("spieler", {})
	_spieler_von = _spieler.position
	_spieler_nach = kern_zu_welt(float(sp.get("x", 0.0)), float(sp.get("y", 0.0)))
	var nah: Variant = sp.get("naechster", null)
	_naechster = int(nah) if nah != null else -1

	var gesehen: Dictionary = {}
	for eintrag in d.get("bewohner", []):
		var b: Dictionary = eintrag
		var id: int = int(b.get("id", -1))
		gesehen[id] = true
		if not _bewohner.has(id):
			_bewohner[id] = _neuer_bewohner(b)
		var e: Dictionary = _bewohner[id]
		var knoten: Node3D = e["knoten"]
		e["von"] = knoten.position
		e["nach"] = kern_zu_welt(float(b.get("x", 0.0)), float(b.get("y", 0.0)))
		var blasentext: Variant = b.get("bubble", null)
		(e["blase"] as Label3D).text = str(blasentext) if blasentext != null else ""
		var anzeige: String = str(b.get("name", "?"))
		if bool(b.get("schlaeft", false)):
			anzeige += " (schläft)"
		if id == _naechster:
			anzeige = "> " + anzeige
		(e["name"] as Label3D).text = anzeige
	for id in _bewohner.keys():  # wer nicht mehr vorkommt (zum Beispiel verstorben), verschwindet
		if not gesehen.has(id):
			(_bewohner[id]["knoten"] as Node3D).queue_free()
			_bewohner.erase(id)
	_seit_stand = 0.0
	_sonne.light_energy = 1.0 if (float(d.get("stunde", 12.0)) >= 6.0 and float(d.get("stunde", 12.0)) < 21.0) else 0.3
	_aktualisiere_anzeige()


func _bei_ereignis(d: Dictionary) -> void:
	_letztes_ereignis = str(d.get("text", ""))
	_aktualisiere_anzeige()


func _bei_gespraech(d: Dictionary) -> void:
	var zeilen: PackedStringArray = PackedStringArray()
	for eintrag in d.get("zeilen", []):
		var z: Dictionary = eintrag
		zeilen.append("%s: %s" % [str(z.get("sprecher", "?")), str(z.get("text", ""))])
	_gespraech.text = "\n".join(zeilen)


func _bei_nachricht(d: Dictionary) -> void:
	var typ: String = str(d.get("typ", ""))
	match typ:
		"fehler":
			_meldung = str(d.get("grund", "Fehler"))
		"rolle":
			_steuert = bool(d.get("steuert", true))
			_meldung = "" if _steuert else "Ein anderer Client steuert, du schaust nur zu."
		"gespeichert":
			_meldung = "Gespeichert (%s)" % str(d.get("zeit", ""))
		"geladen":
			_meldung = "Welt geladen (%s)" % str(d.get("zeit", ""))
		"bewohner":
			_gespraech.text = "%s (%s), Gedanke: %s" % [str(d.get("name", "?")), str(d.get("wesen", "")), str(d.get("gedanke", ""))]
	_aktualisiere_anzeige()


# ---------- Eingabe ----------

func _unhandled_key_input(event: InputEvent) -> void:
	var k: InputEventKey = event as InputEventKey
	if k == null or not k.pressed or k.echo:
		return
	var ziffer: int = k.keycode - KEY_1
	if ziffer >= 0 and ziffer < _absichten.size():
		_absicht_nr = ziffer
		_aktualisiere_anzeige()
		return
	match k.keycode:
		KEY_E:
			_ansprechen()
		KEY_T:
			_tempo_nr = (TEMPI.find(_tempo) + 1) % TEMPI.size()
			kern.tempo(TEMPI[_tempo_nr])
		KEY_F5:
			kern.speichern()
		KEY_F9:
			kern.laden()
		KEY_I:
			if _naechster >= 0:
				kern.bewohner_info(_naechster)


func _ansprechen() -> void:
	if _naechster < 0:
		_meldung = "Niemand in der Nähe."
		_aktualisiere_anzeige()
		return
	var absicht: String = "gruss"
	if _absicht_nr < _absichten.size():
		absicht = str((_absichten[_absicht_nr] as Dictionary).get("id", "gruss"))
	kern.sagen(absicht, _naechster)


func _lies_richtung() -> Vector2:
	var r: Vector2 = Vector2.ZERO
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		r.x += 1.0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		r.x -= 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		r.y += 1.0  # nach unten auf dem Bildschirm = größeres Kern-y = größeres Godot-z
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		r.y -= 1.0
	return r


# ---------- Jedes Bild ----------

func _spieler_ziel_position() -> Vector3:
	return _spieler.position if _spieler != null else kern_zu_welt(470.0, 300.0)


func _process(delta: float) -> void:
	# Richtungstasten: bei Änderung sofort melden, sonst solange gehalten regelmäßig
	var r: Vector2 = _lies_richtung()
	_sende_zeit += delta
	if r != _richtung or (r != Vector2.ZERO and _sende_zeit >= SENDE_ABSTAND):
		_richtung = r
		_sende_zeit = 0.0
		kern.bewege(r.x, r.y)

	# Weich zwischen zwei Ständen gleiten
	_seit_stand += delta
	var f: float = clampf(_seit_stand / STAND_INTERVALL, 0.0, 1.0)
	_spieler.position = _spieler_von.lerp(_spieler_nach, f)
	for id in _bewohner.keys():
		var e: Dictionary = _bewohner[id]
		(e["knoten"] as Node3D).position = (e["von"] as Vector3).lerp(e["nach"] as Vector3, f)

	# Kamera folgt schräg von oben
	var ziel: Vector3 = _spieler.position + KAMERA_VERSATZ
	_kamera.position = _kamera.position.lerp(ziel, 1.0 - exp(-6.0 * delta))
	_kamera.look_at(_spieler.position, Vector3.UP)


func _aktualisiere_anzeige() -> void:
	if _info == null:
		return
	var absicht_text: String = ""
	if _absicht_nr < _absichten.size():
		absicht_text = "[%d] %s" % [_absicht_nr + 1, str((_absichten[_absicht_nr] as Dictionary).get("label", ""))]
	var tempo_text: String = "Pause" if _tempo == 0 else "%dx" % _tempo
	var zeilen: PackedStringArray = PackedStringArray()
	zeilen.append("%s  |  %s  |  Tempo %s  |  Kern: %s" % [_zeit_text, _wetter_text, tempo_text, _status])
	zeilen.append("WASD/Pfeile: laufen   E: ansprechen   1-%d: Absicht (jetzt %s)   T: Tempo   I: Info   F5/F9: speichern/laden" % [maxi(_absichten.size(), 1), absicht_text])
	if _letztes_ereignis != "":
		zeilen.append("Zuletzt: " + _letztes_ereignis)
	if _meldung != "":
		zeilen.append(_meldung)
	_info.text = "\n".join(zeilen)

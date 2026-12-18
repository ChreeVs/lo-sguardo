extends Node3D
## L'occhio ricorda — roguelite 2.5D.
## Un'unica arena, cinque fasi (cinque espressioni dell'occhio), un potenziamento
## fra una fase e l'altra. Fra una run e l'altra è l'occhio a migliorare:
## si ricorda le tue abitudini e le usa contro di te.

const EyeBoss = preload("res://scripts/eye_boss.gd")
const Player = preload("res://scripts/player.gd")
const Memoria = preload("res://scripts/memoria.gd")

const PHASE_ORDER := ["fissa", "nervoso", "arrabbiato", "piange", "furia"]

const UPGRADES := {
	"lente":     {"name": "Lente",          "desc": "+50% danno",                               "once": false},
	"ciglia":    {"name": "Ciglia rapide",  "desc": "+35% cadenza di tiro",                     "once": false},
	"doppia":    {"name": "Doppia visione", "desc": "+1 colpo a ventaglio",                     "once": false},
	"palpebra":  {"name": "Palpebra spessa","desc": "+1 vita massima, cura completa",           "once": false},
	"lacrima":   {"name": "Lacrima",        "desc": "Recupera 2 vite",                          "once": false},
	"scatto":    {"name": "Scatto nervoso", "desc": "Lo scatto si ricarica il 35% prima",       "once": false},
	"passo":     {"name": "Passo leggero",  "desc": "+15% velocità",                            "once": false},
	"rifrazione":{"name": "Rifrazione",     "desc": "I tuoi colpi cancellano quelli dell'occhio","once": true},
	"fisso":     {"name": "Sguardo fisso",  "desc": "Fermo per 0,6 s: danno doppio",            "once": true},
	"battito":   {"name": "Battito",        "desc": "Colpirlo mentre sbatte le palpebre: danno x3", "once": true},
}

var mem: Memoria
var player: Player
var eye: EyeBoss
var cam: Camera3D
var cam_base := Vector3(0, 15.5, 13.0)
var reticle: MeshInstance3D
var _bullet_mesh := {}
var _bullet_mat := {}

var state := "intro"
var phase_i := 0
var taken := {}
var bullets: Array = []
var _shake := 0.0
var _pick_ids: Array = []
var _run_time := 0.0
var _hits_taken := 0

var ui: CanvasLayer
var top_label: Label
var hp_label: Label
var boss_bar: ProgressBar
var dash_bar: ProgressBar
var mem_label: Label
var overlay: ColorRect
var ov_title: Label
var ov_body: Label
var ov_buttons: HBoxContainer


func _ready() -> void:
	randomize()

	mem = Memoria.new()
	mem.load_mem()
	mem.compute_ricordi()

	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color(0.02, 0.015, 0.03)
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.35, 0.3, 0.45)
	e.ambient_light_energy = 0.6
	env.environment = e
	add_child(env)

	var sun := DirectionalLight3D.new()
	sun.rotation = Vector3(-1.0, 0.4, 0)
	sun.light_color = Color(0.85, 0.8, 1.0)
	sun.light_energy = 0.9
	add_child(sun)
	var glow := OmniLight3D.new()
	glow.position = Vector3(0, 6, -4)
	glow.light_color = Color(0.6, 0.4, 1.0)
	glow.light_energy = 1.4
	glow.omni_range = 16
	add_child(glow)

	cam = Camera3D.new()
	cam.fov = 50
	add_child(cam)
	cam.position = cam_base
	cam.look_at(Vector3(0, 0.6, -0.6), Vector3.UP)

	_build_floor()

	player = Player.new()
	add_child(player)
	player.reset_stats()

	eye = EyeBoss.new()
	eye.game = self
	add_child(eye)
	player.dashed.connect(_on_dash)

	reticle = MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.22
	tm.outer_radius = 0.3
	reticle.mesh = tm
	reticle.material_override = _unshaded(Color(0.35, 1.0, 0.9, 0.85))
	add_child(reticle)

	_build_ui()
	_show_intro()


# ------------------------------------------------------------------ scena

func _unshaded(c: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = c
	if c.a < 1.0:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	return m


func _build_floor() -> void:
	# Pavimento scuro con una griglia sottile e muretti bassi sui bordi
	var floor_mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(21, 15)
	floor_mi.mesh = pm
	var fm := StandardMaterial3D.new()
	fm.albedo_color = Color(0.09, 0.075, 0.12)
	fm.roughness = 0.9
	floor_mi.material_override = fm
	add_child(floor_mi)
	var line_mat := _unshaded(Color(0.4, 0.3, 0.6, 0.18))
	for ix in range(-10, 11, 2):
		var l := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(0.03, 0.005, 14.0)
		l.mesh = bm
		l.material_override = line_mat
		l.position = Vector3(ix, 0.01, 0)
		add_child(l)
	for iz in range(-6, 7, 2):
		var l := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(20.0, 0.005, 0.03)
		l.mesh = bm
		l.material_override = line_mat
		l.position = Vector3(0, 0.01, iz)
		add_child(l)
	var wall_mat := StandardMaterial3D.new()
	wall_mat.albedo_color = Color(0.25, 0.18, 0.38)
	wall_mat.emission_enabled = true
	wall_mat.emission = Color(0.35, 0.2, 0.6)
	wall_mat.emission_energy_multiplier = 0.5
	for w in [[Vector3(0, 0.2, -7.25), Vector3(21, 0.4, 0.3)], [Vector3(0, 0.2, 7.25), Vector3(21, 0.4, 0.3)],
			[Vector3(-10.35, 0.2, 0), Vector3(0.3, 0.4, 14.8)], [Vector3(10.35, 0.2, 0), Vector3(0.3, 0.4, 14.8)]]:
		var mi := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = w[1]
		mi.mesh = bm
		mi.material_override = wall_mat
		mi.position = w[0]
		add_child(mi)


func _build_ui() -> void:
	ui = CanvasLayer.new()
	add_child(ui)
	top_label = _mk_label(22, HORIZONTAL_ALIGNMENT_CENTER)
	top_label.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top_label.offset_top = 14
	ui.add_child(top_label)
	boss_bar = _mk_bar(Color(0.85, 0.25, 0.45), Color(0.15, 0.08, 0.15))
	boss_bar.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	boss_bar.custom_minimum_size = Vector2(520, 16)
	boss_bar.offset_left = -260
	boss_bar.offset_right = 260
	boss_bar.offset_top = 50
	boss_bar.offset_bottom = 66
	ui.add_child(boss_bar)
	dash_bar = _mk_bar(Color(0.3, 0.95, 0.85), Color(0.08, 0.12, 0.14))
	dash_bar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	dash_bar.offset_left = 22
	dash_bar.offset_right = 182
	dash_bar.offset_top = -22
	dash_bar.offset_bottom = -12
	ui.add_child(dash_bar)
	hp_label = _mk_label(22, HORIZONTAL_ALIGNMENT_LEFT)
	hp_label.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	hp_label.offset_left = 20
	hp_label.offset_top = -64
	hp_label.modulate = Color(1, 0.4, 0.5)
	ui.add_child(hp_label)
	mem_label = _mk_label(16, HORIZONTAL_ALIGNMENT_LEFT)
	mem_label.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
	mem_label.offset_left = 20
	mem_label.offset_top = 90
	mem_label.modulate = Color(1, 0.45, 0.85)
	ui.add_child(mem_label)

	overlay = ColorRect.new()
	overlay.color = Color(0, 0, 0, 0.72)
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.add_child(overlay)
	var box := VBoxContainer.new()
	box.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	box.grow_vertical = Control.GROW_DIRECTION_BOTH
	box.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_theme_constant_override("separation", 22)
	overlay.add_child(box)
	ov_title = _mk_label(44, HORIZONTAL_ALIGNMENT_CENTER)
	ov_title.modulate = Color(0.75, 0.6, 1.0)
	box.add_child(ov_title)
	ov_body = _mk_label(19, HORIZONTAL_ALIGNMENT_CENTER)
	box.add_child(ov_body)
	ov_buttons = HBoxContainer.new()
	ov_buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	ov_buttons.add_theme_constant_override("separation", 18)
	box.add_child(ov_buttons)


func _mk_bar(fill: Color, bg: Color) -> ProgressBar:
	var b := ProgressBar.new()
	b.show_percentage = false
	b.max_value = 1.0
	b.step = 0.0
	var f := StyleBoxFlat.new()
	f.bg_color = fill
	f.set_corner_radius_all(4)
	var g := StyleBoxFlat.new()
	g.bg_color = bg
	g.set_corner_radius_all(4)
	b.add_theme_stylebox_override("fill", f)
	b.add_theme_stylebox_override("background", g)
	b.visible = false
	return b


func _mk_label(size: int, align: HorizontalAlignment) -> Label:
	var l := Label.new()
	l.add_theme_font_size_override("font_size", size)
	l.horizontal_alignment = align
	return l


func _set_buttons(items: Array) -> void:
	# items: [[testo, Callable], ...]
	for c in ov_buttons.get_children():
		c.queue_free()
	for i in items.size():
		var b := Button.new()
		b.text = items[i][0]
		b.add_theme_font_size_override("font_size", 18)
		b.custom_minimum_size = Vector2(260, 90)
		b.pressed.connect(items[i][1])
		ov_buttons.add_child(b)


# ------------------------------------------------------------------ stati

func _show_intro() -> void:
	state = "intro"
	overlay.visible = true
	ov_title.text = "L'OCCHIO RICORDA"
	var head := "Run %d · vittorie %d\n\n" % [mem.runs + 1, mem.wins]
	var what := "L'OCCHIO RICORDA DI TE:\n" if mem.runs > 0 else ""
	ov_body.text = head + what + mem.ricordi_text() + \
		"\n\nWASD muovi · mouse mira · clic sinistro spara · SPAZIO scatta\n" + \
		"[INVIO] inizia   [R] fagli dimenticare tutto"
	_set_buttons([["Inizia", _start_run]])
	eye.set_expr("fissa" if mem.runs > 0 else "neutro")
	eye.active = false
	mem_label.text = ""
	top_label.text = ""
	hp_label.text = ""
	boss_bar.visible = false
	dash_bar.visible = false


func _start_run() -> void:
	mem.begin_run()
	player.reset_stats()
	taken.clear()
	_clear_bullets()
	var total := 0.0
	for p in PHASE_ORDER:
		total += float(EyeBoss.PHASES[p]["hp"])
	eye.reset_run(total)
	phase_i = 0
	_run_time = 0.0
	_hits_taken = 0
	overlay.visible = false
	mem_label.text = ("L'OCCHIO RICORDA\n" + mem.short_list()) if not mem.ricordi.is_empty() else ""
	_begin_phase()


func _begin_phase() -> void:
	state = "fight"
	overlay.visible = false
	eye.start_phase(PHASE_ORDER[phase_i])


func _phase_cleared() -> void:
	eye.active = false
	eye.clear_hazards()
	_clear_bullets()
	if phase_i >= PHASE_ORDER.size() - 1:
		_end_run(true)
		return
	state = "pick"
	eye.set_expr("paura")
	var pool := []
	for id in UPGRADES.keys():
		if UPGRADES[id]["once"] and taken.has(id):
			continue
		if id == "lacrima" and player.hp >= player.max_hp:
			continue
		pool.append(id)
	pool.shuffle()
	_pick_ids = pool.slice(0, 3)
	overlay.visible = true
	ov_title.text = "%s HA CEDUTO" % ["L'OCCHIO"]
	ov_body.text = "Fase %d di %d superata. Scegli una lente:" % [phase_i + 1, PHASE_ORDER.size()]
	var items := []
	for i in _pick_ids.size():
		var u: Dictionary = UPGRADES[_pick_ids[i]]
		items.append(["[%d] %s\n%s" % [i + 1, u["name"], u["desc"]], _choose.bind(i)])
	_set_buttons(items)


func _choose(i: int) -> void:
	if state != "pick" or i >= _pick_ids.size():
		return
	var id: String = _pick_ids[i]
	taken[id] = int(taken.get(id, 0)) + 1
	match id:
		"lente": player.dmg *= 1.5
		"ciglia": player.fire_rate *= 1.35
		"doppia": player.shots += 1
		"palpebra":
			player.max_hp += 1
			player.hp = player.max_hp
		"lacrima": player.hp = mini(player.max_hp, player.hp + 2)
		"scatto": player.dash_cd *= 0.65
		"passo": player.speed *= 1.15
		"fisso": player.focus = true
	phase_i += 1
	_begin_phase()


func _end_run(won: bool) -> void:
	state = "end"
	eye.active = false
	eye.clear_hazards()
	_clear_bullets()
	var phase_label := eye.label()
	mem.end_run(won)
	mem.compute_ricordi()
	eye.set_expr("crollo" if won else "ride")
	overlay.visible = true
	if won:
		ov_title.text = "L'OCCHIO È CROLLATO"
		ov_body.text = "Ce l'hai fatta in %d s, colpito %d volte.\n\nMa si è ricordato di te. La prossima volta saprà:\n%s" % [int(_run_time), _hits_taken, mem.ricordi_text()]
	else:
		ov_title.text = "L'OCCHIO RIDE DI TE"
		ov_body.text = "Sei caduto alla fase %d (%s).\n\nQuesto è quello che ha imparato:\n%s" % [phase_i + 1, phase_label, mem.ricordi_text()]
	_set_buttons([["Ancora", _show_intro]])


# ------------------------------------------------------------------ input

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k: int = event.physical_keycode
		match state:
			"intro":
				if k == KEY_ENTER or k == KEY_KP_ENTER:
					_start_run()
				elif k == KEY_R:
					mem.forget()
					_show_intro()
			"pick":
				if k >= KEY_1 and k <= KEY_3:
					_choose(k - KEY_1)
			"end":
				if k == KEY_ENTER or k == KEY_KP_ENTER:
					_show_intro()


func _aim_point() -> Vector3:
	var mp := get_viewport().get_mouse_position()
	var o := cam.project_ray_origin(mp)
	var n := cam.project_ray_normal(mp)
	if absf(n.y) < 0.001:
		return player.position + player.aim
	var t := -o.y / n.y
	return o + n * t


# ------------------------------------------------------------------ ciclo

func _process(delta: float) -> void:
	var aim := _aim_point()
	reticle.position = Vector3(aim.x, 0.05, aim.z)
	reticle.visible = state == "fight"

	if state == "fight":
		_run_time += delta
		if player.tick(delta, aim):
			_fire()
		mem.observe(delta, player.position, player.vel, eye.ground)
		eye.tick(delta)
		_update_bullets(delta)
		if eye.hp <= 0.0 and state == "fight":
			_phase_cleared()
		_update_hud()

	eye.visual(delta, cam.position)

	_shake = maxf(0.0, _shake - delta * 2.5)
	cam.position = cam_base + Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * _shake * 0.35


func _update_hud() -> void:
	boss_bar.visible = true
	dash_bar.visible = true
	boss_bar.value = clampf(eye.hp / eye.hp_max, 0.0, 1.0)
	top_label.text = "%s  ·  fase %d di %d" % [eye.label(), phase_i + 1, PHASE_ORDER.size()]
	var hearts := ""
	for i in player.max_hp:
		hearts += "♥ " if i < player.hp else "♡ "
	hp_label.text = hearts
	dash_bar.value = 1.0 - clampf(player.dash_cool / player.dash_cd, 0.0, 1.0)


func shake(a: float) -> void:
	_shake = maxf(_shake, a)


func _on_dash(dir: Vector3) -> void:
	if state != "fight":
		return
	mem.observe_dash(dir)
	eye.on_player_dash(dir)


# ------------------------------------------------------------------ proiettili

func spawn_bullet(pos: Vector3, vel: Vector3, from_eye: bool, kind: String, col: Color, r: float) -> void:
	# kind resta per distinguere i tipi di colpo: cambia solo la grandezza della sfera
	var size := r * (0.75 if from_eye else 0.55)
	if kind == "o" and from_eye:
		size *= 1.25
	elif kind == ".":
		size *= 0.7
	var mk := snappedf(size, 0.01)
	if not _bullet_mesh.has(mk):
		var sm := SphereMesh.new()
		sm.radius = mk
		sm.height = mk * 2.0
		sm.radial_segments = 12
		sm.rings = 6
		_bullet_mesh[mk] = sm
	var ck := col.to_html()
	if not _bullet_mat.has(ck):
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = col.lerp(Color.WHITE, 0.25)
		_bullet_mat[ck] = m
	var mi := MeshInstance3D.new()
	mi.mesh = _bullet_mesh[mk]
	mi.material_override = _bullet_mat[ck]
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	mi.position = pos
	bullets.append({"node": mi, "vel": vel, "eye": from_eye, "r": r, "life": 4.0})


func _fire() -> void:
	var o := player.position + Vector3(0, 0.5, 0)
	var n := player.shots
	for i in n:
		var a := (i - (n - 1) / 2.0) * 0.12
		var d := player.aim.rotated(Vector3.UP, a)
		spawn_bullet(o + d * 0.4, d * 19.0, false, "o", Color(0.5, 1.0, 0.95), 0.3)


func _eye_hit_test(p: Vector3) -> bool:
	# L'occhio fluttua: lo si colpisce sulla sua ombra e un po' dietro
	var dx := p.x - eye.ground.x
	var dz := p.z - (eye.ground.z - 0.8)
	return (dx * dx) / (2.7 * 2.7) + (dz * dz) / (2.6 * 2.6) < 1.0


func _update_bullets(delta: float) -> void:
	var dead := []
	for b in bullets:
		var l: Node3D = b["node"]
		l.position += (b["vel"] as Vector3) * delta
		b["life"] -= delta
		var p := l.position
		if b["life"] <= 0.0 or absf(p.x) > 11.5 or absf(p.z) > 8.5:
			dead.append(b)
			continue
		if b["eye"]:
			var d := Vector2(p.x - player.position.x, p.z - player.position.z)
			if d.length() < b["r"] + 0.3:
				if player_hit():
					dead.append(b)
		else:
			if eye.is_vulnerable() and _eye_hit_test(p):
				var dmg := player.dmg
				if player.is_focused():
					dmg *= 2.0
				if taken.has("battito") and eye.eye.blink > 0.4:
					dmg *= 3.0
				eye.take_hit(dmg)
				dead.append(b)
	if taken.has("rifrazione"):
		for b in bullets:
			if b["eye"] or dead.has(b):
				continue
			var pb: Vector3 = b["node"].position
			for e in bullets:
				if not e["eye"] or dead.has(e):
					continue
				if pb.distance_to(e["node"].position) < 0.5:
					dead.append(e)
					dead.append(b)
					break
	for b in dead:
		if bullets.has(b):
			bullets.erase(b)
			b["node"].queue_free()


func _clear_bullets() -> void:
	for b in bullets:
		b["node"].queue_free()
	bullets.clear()


## Colpisce il giocatore se è dentro l'area (schianto, lacrime).
func area_hit(at: Vector3, r: float) -> void:
	var d := Vector2(at.x - player.position.x, at.z - player.position.z)
	if d.length() < r:
		player_hit()


func player_hit() -> bool:
	if state != "fight":
		return false
	if not player.hurt():
		return false
	_hits_taken += 1
	shake(0.4)
	if player.hp <= 0:
		_end_run(false)
	return true

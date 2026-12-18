extends Node3D
## Il boss: l'occhio ASCII su un piano che si muove, ruota e si inclina nell'arena.
## Ogni fase è un'espressione con i suoi attacchi. Le abitudini del giocatore
## ricordate dalla memoria cambiano dove e come attacca.

const EyeAscii = preload("res://scripts/eye_ascii.gd")
const Memoria = preload("res://scripts/memoria.gd")

const PHASES := {
	"fissa":      {"hp": 45.0, "iris": Color(0.62, 0.45, 1.0), "speed": 1.6, "cool": 1.5, "attacks": ["beam", "aimed", "aimed"]},
	"nervoso":    {"hp": 55.0, "iris": Color(1.0, 0.85, 0.3),  "speed": 4.0, "cool": 1.1, "attacks": ["burst", "aimed", "burst", "beam"]},
	"arrabbiato": {"hp": 60.0, "iris": Color(1.0, 0.5, 0.2),   "speed": 2.5, "cool": 1.3, "attacks": ["slam", "aimed", "burst"]},
	"piange":     {"hp": 60.0, "iris": Color(0.4, 0.85, 1.0),  "speed": 1.4, "cool": 1.2, "attacks": ["tears", "tears", "burst", "aimed"]},
	"furia":      {"hp": 80.0, "iris": Color(1.0, 0.2, 0.25),  "speed": 3.2, "cool": 0.9, "attacks": ["spiral", "slam", "beam", "tears", "burst"]},
}

var game: Node              # main.gd
var phase := "fissa"
var hp := 45.0
var hp_max := 45.0
var hit_radius := 2.4
var height := 3.2
var ground := Vector3(0, 0, -4)
var target := Vector3(0, 0, -4)
var active := false

var eye: Node2D
var quad: MeshInstance3D
var shade: MeshInstance3D
var popup: Label3D
var vp: SubViewport

var _clock := 0.0
var _cool := 2.0
var _events: Array = []
var _hazards: Array = []
var _wander_t := 0.0
var _slam := {}
var _memory_cool := 0.0
var _edge_cool := 6.0
var _near_cool := 0.0
var _still_cool := 0.0
var _popup_t := 0.0
var _hurt_t := 0.0
var _total_hp := 300.0
var _lost_hp := 0.0


func _ready() -> void:
	vp = SubViewport.new()
	vp.size = Vector2i(int(EyeAscii.COLS * EyeAscii.CELL_W), int(EyeAscii.ROWS * EyeAscii.CELL_H))
	vp.transparent_bg = true
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	vp.disable_3d = true
	add_child(vp)
	eye = EyeAscii.new()
	vp.add_child(eye)

	quad = MeshInstance3D.new()
	var qm := QuadMesh.new()
	var w := 13.0
	qm.size = Vector2(w, w * vp.size.y / float(vp.size.x))
	quad.mesh = qm
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.albedo_texture = vp.get_texture()
	quad.material_override = mat
	add_child(quad)

	shade = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 2.4
	cm.bottom_radius = 2.4
	cm.height = 0.02
	shade.mesh = cm
	shade.material_override = _flat_mat(Color(0.0, 0.0, 0.0, 0.55))
	add_child(shade)

	popup = Label3D.new()
	popup.font = _mono()
	popup.font_size = 72
	popup.pixel_size = 0.012
	popup.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	popup.modulate = Color(1, 0.3, 0.35)
	popup.outline_size = 16
	popup.outline_modulate = Color(0, 0, 0)
	popup.no_depth_test = true
	popup.visible = false
	add_child(popup)


static func _mono() -> Font:
	var sf := SystemFont.new()
	sf.font_names = PackedStringArray(["DejaVu Sans Mono", "Consolas", "Menlo", "Courier New", "monospace"])
	return sf


static func _flat_mat(c: Color, emissive := false) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = c
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if emissive:
		m.emission_enabled = true
		m.emission = c
	return m


func reset_run(total_hp: float) -> void:
	_total_hp = total_hp
	_lost_hp = 0.0
	eye.damage = 0.0
	ground = Vector3(0, 0, -4)
	target = ground
	height = 3.2
	clear_hazards()


func start_phase(name: String) -> void:
	phase = name
	var cfg: Dictionary = PHASES[name]
	hp_max = cfg["hp"]
	hp = hp_max
	eye.set_expr(name)
	eye.iris_color = cfg["iris"]
	_cool = 1.6
	_events.clear()
	_slam = {}
	active = true
	# All'inizio di ogni fase usa un ricordo, se ne ha
	var mem = game.mem
	if mem.strength("zona") > 0.0:
		_after(0.8, _memory_zone_sweep)


func set_expr(name: String) -> void:
	eye.set_expr(name)


func label() -> String:
	return eye.label()


func is_vulnerable() -> bool:
	return active and hp > 0.0


func take_hit(amount: float) -> void:
	hp -= amount
	_lost_hp += amount
	eye.flash = 0.12
	eye.damage = clampf(_lost_hp / _total_hp, 0.0, 1.0)
	_hurt_t = 0.15


func clear_hazards() -> void:
	for h in _hazards:
		for key in ["node", "node2"]:
			if h.has(key) and is_instance_valid(h[key]):
				h[key].queue_free()
	_hazards.clear()
	_events.clear()
	if not _slam.is_empty() and is_instance_valid(_slam.get("marker")):
		_slam["marker"].queue_free()
	_slam = {}


func say(text: String) -> void:
	popup.text = text
	popup.visible = true
	_popup_t = 1.4


func _after(delay: float, f: Callable) -> void:
	_events.append([_clock + delay, f])


# ------------------------------------------------------------------ visivo

func visual(delta: float, cam_pos: Vector3) -> void:
	var t := Time.get_ticks_msec() / 1000.0
	var p: Vector3 = game.player.position
	var d := p - ground
	eye.gaze_target = Vector2(clampf(d.x / 7.0, -1.0, 1.0), clampf(-d.z / 8.0, -1.0, 1.0) * 0.9 - 0.15)

	var bob := sin(t * 1.7) * 0.18
	var jitter := Vector3.ZERO
	if phase == "nervoso" and active:
		jitter = Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * 0.05
	if phase == "furia" and active:
		jitter = Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * 0.09
	if _hurt_t > 0.0:
		_hurt_t -= delta
		jitter += Vector3(randf_range(-1, 1), 0, 0) * 0.12
	quad.position = ground + Vector3(0, height + bob, 0) + jitter

	# 2.5D: il piano dell'occhio si inclina verso la camera, ruota verso il giocatore
	var pitch := -0.5
	var yaw := clampf(d.x * 0.035, -0.3, 0.3)
	var roll := sin(t * 1.3) * 0.07 - clampf(d.x * 0.02, -0.12, 0.12)
	if eye.expr == "piange":
		roll += 0.12
	elif eye.expr == "furia":
		roll += sin(t * 9.0) * 0.06
	elif eye.expr == "crollo":
		roll = lerpf(quad.rotation.z, 0.5, 0.02)
	if not _slam.is_empty():
		pitch = lerpf(-0.5, -1.25, float(_slam.get("dive", 0.0)))
	quad.rotation = Vector3(pitch, yaw, roll)

	shade.position = ground + Vector3(0, 0.03, 0)
	var s := clampf(1.3 - height * 0.12, 0.5, 1.2)
	shade.scale = Vector3(s, 1, s * 0.7)

	popup.position = quad.position + Vector3(0, 3.0, 0)
	if _popup_t > 0.0:
		_popup_t -= delta
		popup.visible = int(_popup_t * 10.0) % 3 != 0 or _popup_t > 1.0
		if _popup_t <= 0.0:
			popup.visible = false


# ------------------------------------------------------------------ logica

func tick(delta: float) -> void:
	_clock += delta
	var mem = game.mem
	var player = game.player

	# eventi programmati
	var due := []
	for ev in _events:
		if ev[0] <= _clock:
			due.append(ev)
	for ev in due:
		_events.erase(ev)
		(ev[1] as Callable).call()

	# movimento: vaga nella metà alta dell'arena (salvo durante lo schianto)
	if _slam.is_empty():
		_wander_t -= delta
		if _wander_t <= 0.0:
			_wander_t = randf_range(1.5, 3.0)
			target = Vector3(randf_range(-6.5, 6.5), 0, randf_range(-4.5, -0.5))
			# se ricorda che stai lontano, si avvicina di più
			if mem.strength("lontano") > 0.0:
				target.z += 2.0 * mem.strength("lontano")
		var spd: float = PHASES[phase]["speed"]
		ground = ground.move_toward(target, spd * delta)
		height = lerpf(height, 3.2, 1.0 - exp(-3.0 * delta))
	else:
		_tick_slam(delta)

	# attacchi
	if _slam.is_empty():
		_cool -= delta
		if _cool <= 0.0:
			var list: Array = PHASES[phase]["attacks"]
			var a: String = list[randi() % list.size()]
			_attack(a)
			_cool = PHASES[phase]["cool"] + randf_range(0.0, 0.5)

	# ricordi continui
	_memory_cool -= delta
	_edge_cool -= delta
	_near_cool -= delta
	_still_cool -= delta
	if mem.strength("lontano") > 0.0 and _edge_cool <= 0.0:
		_edge_cool = lerpf(8.0, 4.0, mem.strength("lontano"))
		_memory_edges()
	if mem.strength("vicino") > 0.0 and _near_cool <= 0.0:
		var dd: Vector3 = player.position - ground
		if dd.length() < 4.8:
			_near_cool = lerpf(4.0, 2.2, mem.strength("vicino"))
			say("TI SENTO")
			_ring(14, 5.5, "o", Color(1, 0.4, 0.6), 0.0)
	if mem.strength("fermo") > 0.0 and _still_cool <= 0.0 and player.still_time > 0.5:
		_still_cool = lerpf(2.4, 1.2, mem.strength("fermo"))
		say("FERMO, DI NUOVO")
		_fan(player.position, 3, 0.18, 11.0, "*", Color(1, 0.9, 0.4))

	_tick_hazards(delta)


func on_player_dash(dir: Vector3) -> void:
	var mem = game.mem
	var s: float = mem.strength("scatto")
	if not active or s <= 0.0 or _memory_cool > 0.0:
		return
	if randf() > 0.35 + 0.6 * s:
		return
	_memory_cool = 1.2
	# Prevede dove finirai se scatti come al solito
	var guess: Vector3 = game.player.position + Memoria.dir_vec(mem.fav_dir) * 4.2
	say("TI ASPETTAVO")
	_fan(guess, 5, 0.12, 15.0, "+", Color(1, 0.35, 0.9))


func _pick_target() -> Vector3:
	var mem = game.mem
	var p: Vector3 = game.player.position
	var s: float = mem.strength("zona")
	if s > 0.0 and randf() < 0.45 * s:
		var c := Memoria.zone_center(mem.fav_zone)
		return c + Vector3(randf_range(-2.5, 2.5), 0, randf_range(-2, 2))
	# anticipa il giro intorno a lui
	var g: float = mem.strength("giro")
	if g > 0.0:
		var rel := p - ground
		var sgn := 1.0 if mem.cw > 0.5 else -1.0
		rel = rel.rotated(Vector3.UP, -sgn * 0.35 * g)
		return ground + rel
	return p


# ------------------------------------------------------------------ attacchi

func _attack(a: String) -> void:
	match a:
		"aimed":
			_fan(_pick_target(), 3, 0.2, 10.0, "*", Color(1, 0.35, 0.35))
		"burst":
			var n := 16 if phase != "nervoso" else 12
			var off := randf() * TAU
			_ring(n, 6.5, "*", Color(1, 0.8, 0.3), off)
			if phase == "nervoso":
				_after(0.35, _ring.bind(n, 7.5, "*", Color(1, 0.8, 0.3), off + PI / n))
		"spiral":
			for i in 14:
				_after(i * 0.09, _ring.bind(5, 7.0, "x", Color(1, 0.2, 0.25), i * 0.32))
		"beam":
			_beam(_pick_target())
		"slam":
			_start_slam(_pick_target())
		"tears":
			var n := 5 if phase == "piange" else 3
			for i in n:
				_after(i * 0.18, _tear_drop)


func _origin() -> Vector3:
	return Vector3(ground.x, 0.5, ground.z + 0.6)


func _fan(at: Vector3, n: int, spread: float, spd: float, ch: String, col: Color) -> void:
	var o := _origin()
	var d := at - o
	d.y = 0
	if d.length() < 0.01:
		d = Vector3(0, 0, 1)
	d = d.normalized()
	for i in n:
		var a := (i - (n - 1) / 2.0) * spread
		game.spawn_bullet(o, d.rotated(Vector3.UP, a) * spd, true, ch, col, 0.35)


func _ring(n: int, spd: float, ch: String, col: Color, off: float) -> void:
	var o := _origin()
	for i in n:
		var a := off + i * TAU / n
		game.spawn_bullet(o, Vector3(cos(a), 0, sin(a)) * spd, true, ch, col, 0.35)


func _beam(at: Vector3) -> void:
	var o := _origin()
	var d := at - o
	d.y = 0
	d = d.normalized() if d.length() > 0.01 else Vector3(0, 0, 1)
	var length := 30.0
	var pivot := Node3D.new()
	var box := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.12, 0.05, length)
	box.mesh = bm
	box.position = Vector3(0, 0, -length / 2.0)
	box.material_override = _flat_mat(Color(1, 0.2, 0.3, 0.25))
	pivot.add_child(box)
	game.add_child(pivot)
	pivot.global_position = Vector3(o.x, 0.15, o.z)
	pivot.look_at(pivot.global_position + d, Vector3.UP)
	var warn := 0.85
	var player = game.player
	if game.mem.strength("fermo") > 0.0 and player.still_time > 0.4:
		warn = lerpf(0.85, 0.5, game.mem.strength("fermo"))
	eye.trigger_blink()
	_hazards.append({"type": "beam", "node": pivot, "box": box, "o": o, "d": d, "t": 0.0, "warn": warn, "len": length})


func _start_slam(at: Vector3) -> void:
	at.x = clampf(at.x, -8.0, 8.0)
	at.z = clampf(at.z, -6.0, 6.0)
	var marker := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 2.3
	cm.bottom_radius = 2.3
	cm.height = 0.02
	marker.mesh = cm
	marker.material_override = _flat_mat(Color(1, 0.25, 0.2, 0.3))
	game.add_child(marker)
	marker.global_position = Vector3(at.x, 0.04, at.z)
	_slam = {"t": 0.0, "from": ground, "to": at, "marker": marker, "hit": false, "dive": 0.0}
	say("!")


func _tick_slam(delta: float) -> void:
	_slam["t"] += delta
	var t: float = _slam["t"]
	var marker: MeshInstance3D = _slam["marker"]
	if t < 1.0:
		ground = (_slam["from"] as Vector3).lerp(_slam["to"], smoothstep(0.0, 1.0, t))
		height = lerpf(3.2, 5.0, t)
		_slam["dive"] = t * 0.3
		(marker.material_override as StandardMaterial3D).albedo_color.a = 0.2 + 0.3 * (int(t * 12.0) % 2)
	elif t < 1.15:
		height = lerpf(5.0, 0.9, (t - 1.0) / 0.15)
		_slam["dive"] = 1.0
	elif not _slam["hit"]:
		_slam["hit"] = true
		height = 0.9
		game.shake(0.6)
		game.area_hit(ground, 2.3)
		_ring(18, 6.0, "o", Color(1, 0.55, 0.3), randf() * TAU)
		marker.queue_free()
	elif t < 1.7:
		pass
	elif t < 2.3:
		height = lerpf(0.9, 3.2, (t - 1.7) / 0.6)
		_slam["dive"] = 1.0 - (t - 1.7) / 0.6
	else:
		_slam = {}
		_cool = 0.6


func _tear_drop() -> void:
	var at := _pick_target() + Vector3(randf_range(-1.6, 1.6), 0, randf_range(-1.6, 1.6))
	at.x = clampf(at.x, -9.0, 9.0)
	at.z = clampf(at.z, -6.5, 6.5)
	var mark := Label3D.new()
	mark.text = "X"
	mark.font = _mono()
	mark.font_size = 96
	mark.pixel_size = 0.012
	mark.rotation = Vector3(-PI / 2, 0, 0)
	mark.modulate = Color(0.4, 0.85, 1.0, 0.7)
	game.add_child(mark)
	mark.global_position = Vector3(at.x, 0.05, at.z)
	var drop := Label3D.new()
	drop.text = "o"
	drop.font = _mono()
	drop.font_size = 90
	drop.pixel_size = 0.012
	drop.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	drop.modulate = Color(0.5, 0.9, 1.0)
	game.add_child(drop)
	drop.global_position = Vector3(at.x, 9.0, at.z)
	_hazards.append({"type": "tear", "node": mark, "node2": drop, "at": at, "t": 0.0})


func _memory_zone_sweep() -> void:
	var mem = game.mem
	var c := Memoria.zone_center(mem.fav_zone)
	say("TI RICORDO")
	for i in 3:
		_after(i * 0.25, _fan.bind(c, 7, 0.13, 9.0, "#", Color(1, 0.35, 0.9)))


func _memory_edges() -> void:
	say("NON SCAPPI")
	var side := randi() % 3
	for i in 10:
		var p: Vector3
		var v: Vector3
		match side:
			0:
				p = Vector3(-9.8, 0.5, -6.0 + i * 1.35)
				v = Vector3(6, 0, 0)
			1:
				p = Vector3(9.8, 0.5, -6.0 + i * 1.35)
				v = Vector3(-6, 0, 0)
			_:
				p = Vector3(-9.0 + i * 2.0, 0.5, 7.0)
				v = Vector3(0, 0, -6)
		if i % 4 != side:   # un varco
			game.spawn_bullet(p, v, true, "#", Color(1, 0.35, 0.9), 0.35)


func _tick_hazards(delta: float) -> void:
	var done := []
	for h in _hazards:
		h["t"] += delta
		var t: float = h["t"]
		match h["type"]:
			"beam":
				var box: MeshInstance3D = h["box"]
				var mat := box.material_override as StandardMaterial3D
				var bm := box.mesh as BoxMesh
				if t < h["warn"]:
					mat.albedo_color = Color(1, 0.2, 0.3, 0.15 + 0.2 * (int(t * 14.0) % 2))
				elif t < h["warn"] + 0.45:
					bm.size = Vector3(0.6, 0.1, h["len"])
					mat.albedo_color = Color(1, 0.35, 0.45, 0.7 + 0.2 * sin(t * 60.0))
					var p: Vector3 = game.player.position
					var rel: Vector3 = p - (h["o"] as Vector3)
					rel.y = 0
					var along: float = rel.dot(h["d"])
					if along > 0.0 and along < h["len"]:
						var perp: float = (rel - (h["d"] as Vector3) * along).length()
						if perp < 0.75:
							game.player_hit()
				else:
					done.append(h)
			"tear":
				var drop: Label3D = h["node2"]
				var at: Vector3 = h["at"]
				drop.global_position = Vector3(at.x, lerpf(9.0, 0.3, clampf(t / 1.1, 0.0, 1.0) ** 2), at.z)
				if t >= 1.1:
					game.area_hit(at, 1.0)
					for i in 4:
						var a := i * TAU / 4.0 + PI / 4.0
						game.spawn_bullet(Vector3(at.x, 0.5, at.z), Vector3(cos(a), 0, sin(a)) * 4.5, true, ".", Color(0.5, 0.9, 1.0), 0.3)
					done.append(h)
	for h in done:
		_hazards.erase(h)
		for key in ["node", "node2"]:
			if h.has(key) and is_instance_valid(h[key]):
				h[key].queue_free()

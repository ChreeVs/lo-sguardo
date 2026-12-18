extends Node3D
## Il giocatore: una "@" che corre sul pavimento dell'arena.

signal dashed(dir: Vector3)

const ARENA := Vector2(9.5, 6.8)

var speed := 7.0
var dmg := 1.0
var fire_rate := 5.0
var shots := 1
var pierce := false
var dash_cd := 0.9
var max_hp := 5
var hp := 5
var focus := false        # Sguardo fisso: fermo per 0.6 s = colpi doppi
var lens := false         # Lente: proiettili più veloci e grandi

var vel := Vector3.ZERO
var aim := Vector3(0, 0, -1)
var invuln := 0.0
var dash_t := 0.0
var dash_cool := 0.0
var dash_dir := Vector3.ZERO
var fire_cool := 0.0
var still_time := 0.0
var _dash_was := false

var label: Label3D
var shadow: Label3D


func _ready() -> void:
	label = Label3D.new()
	label.text = "@"
	label.font_size = 96
	label.pixel_size = 0.011
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.modulate = Color(0.45, 1.0, 0.9)
	label.outline_size = 18
	label.outline_modulate = Color(0, 0.15, 0.15)
	label.position = Vector3(0, 0.6, 0)
	label.font = _mono()
	add_child(label)
	shadow = Label3D.new()
	shadow.text = "( )"
	shadow.font_size = 64
	shadow.pixel_size = 0.01
	shadow.rotation = Vector3(-PI / 2, 0, 0)
	shadow.modulate = Color(0.2, 0.5, 0.5, 0.6)
	shadow.position = Vector3(0, 0.02, 0)
	shadow.font = _mono()
	add_child(shadow)


static func _mono() -> Font:
	var sf := SystemFont.new()
	sf.font_names = PackedStringArray(["DejaVu Sans Mono", "Consolas", "Menlo", "Courier New", "monospace"])
	return sf


func reset_stats() -> void:
	speed = 7.0
	dmg = 1.0
	fire_rate = 5.0
	shots = 1
	pierce = false
	dash_cd = 0.9
	max_hp = 5
	hp = 5
	focus = false
	lens = false
	invuln = 0.0
	dash_t = 0.0
	dash_cool = 0.0
	position = Vector3(0, 0, 4.5)
	vel = Vector3.ZERO


func can_be_hit() -> bool:
	return invuln <= 0.0 and dash_t <= 0.0


func hurt() -> bool:
	if not can_be_hit():
		return false
	hp -= 1
	invuln = 1.1
	return true


func is_focused() -> bool:
	return focus and still_time > 0.6


## Restituisce true se in questo frame vuole sparare.
func tick(delta: float, aim_point: Vector3) -> bool:
	var dir := Vector3.ZERO
	if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT):
		dir.x -= 1
	if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT):
		dir.x += 1
	if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP):
		dir.z -= 1
	if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN):
		dir.z += 1
	dir = dir.normalized()

	var dash_now := Input.is_physical_key_pressed(KEY_SPACE) or Input.is_physical_key_pressed(KEY_SHIFT) or Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT)
	if dash_now and not _dash_was and dash_cool <= 0.0:
		dash_dir = dir if dir.length() > 0.1 else (aim_point - position).normalized()
		dash_dir.y = 0
		dash_dir = dash_dir.normalized()
		dash_t = 0.17
		dash_cool = dash_cd
		dashed.emit(dash_dir)
	_dash_was = dash_now

	if dash_t > 0.0:
		dash_t -= delta
		vel = dash_dir * 24.0
	else:
		vel = vel.lerp(dir * speed, 1.0 - exp(-18.0 * delta))
	position += vel * delta
	position.x = clampf(position.x, -ARENA.x, ARENA.x)
	position.z = clampf(position.z, -ARENA.y, ARENA.y)
	position.y = 0

	dash_cool = max(0.0, dash_cool - delta)
	invuln = max(0.0, invuln - delta)
	if vel.length() < 0.5:
		still_time += delta
	else:
		still_time = 0.0

	var a := aim_point - position
	a.y = 0
	if a.length() > 0.1:
		aim = a.normalized()

	# lampeggio quando invulnerabile, scia durante lo scatto
	label.visible = invuln <= 0.0 or int(invuln * 14.0) % 2 == 0
	label.modulate = Color(1.0, 1.0, 0.6) if is_focused() else (Color(1, 1, 1) if dash_t > 0.0 else Color(0.45, 1.0, 0.9))

	fire_cool -= delta
	var want := Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) or Input.is_physical_key_pressed(KEY_J)
	if want and fire_cool <= 0.0:
		fire_cool = 1.0 / fire_rate
		return true
	return false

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

var body: MeshInstance3D
var visor: MeshInstance3D
var shadow: MeshInstance3D
var _mat: StandardMaterial3D

const COL_NORMAL := Color(0.25, 0.95, 0.85)
const COL_DASH := Color(1, 1, 1)
const COL_FOCUS := Color(1.0, 0.9, 0.35)


func _ready() -> void:
	# Il giocatore: una piccola capsula luminosa con una "visiera" che indica la mira
	body = MeshInstance3D.new()
	var cap := CapsuleMesh.new()
	cap.radius = 0.32
	cap.height = 1.1
	body.mesh = cap
	_mat = StandardMaterial3D.new()
	_mat.albedo_color = COL_NORMAL
	_mat.emission_enabled = true
	_mat.emission = COL_NORMAL
	_mat.emission_energy_multiplier = 0.6
	_mat.roughness = 0.4
	body.material_override = _mat
	body.position = Vector3(0, 0.55, 0)
	add_child(body)

	visor = MeshInstance3D.new()
	var vb := BoxMesh.new()
	vb.size = Vector3(0.36, 0.12, 0.18)
	visor.mesh = vb
	var vm := StandardMaterial3D.new()
	vm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	vm.albedo_color = Color(0.05, 0.1, 0.12)
	visor.material_override = vm
	add_child(visor)

	shadow = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.45
	cm.bottom_radius = 0.45
	cm.height = 0.01
	shadow.mesh = cm
	var sm := StandardMaterial3D.new()
	sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sm.albedo_color = Color(0, 0, 0, 0.5)
	shadow.material_override = sm
	shadow.position = Vector3(0, 0.02, 0)
	add_child(shadow)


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
	body.visible = invuln <= 0.0 or int(invuln * 14.0) % 2 == 0
	visor.visible = body.visible
	var c := COL_FOCUS if is_focused() else (COL_DASH if dash_t > 0.0 else COL_NORMAL)
	_mat.albedo_color = c
	_mat.emission = c
	visor.position = Vector3(0, 0.8, 0) + aim * 0.28
	visor.rotation.y = atan2(aim.x, aim.z)
	body.scale = Vector3(1.0, 0.8, 1.0) if dash_t > 0.0 else Vector3.ONE

	fire_cool -= delta
	var want := Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) or Input.is_physical_key_pressed(KEY_J)
	if want and fire_cool <= 0.0:
		fire_cool = 1.0 / fire_rate
		return true
	return false

extends RefCounted
## La memoria dell'occhio: osserva come giochi e se lo ricorda nella run dopo.
## La progressione fra le run è sua, non tua.

const PATH := "user://occhio_memoria.json"
const ZONE_NAMES := ["in alto a sinistra", "in alto a destra", "in basso a sinistra", "in basso a destra"]
const DIR_NAMES := ["destra", "in basso a destra", "in basso", "in basso a sinistra", "sinistra", "in alto a sinistra", "in alto", "in alto a destra"]

# Dati salvati (proporzioni 0..1, mescolate fra le run)
var runs := 0
var wins := 0
var zone := [0.25, 0.25, 0.25, 0.25]
var dash := [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125]
var far := 0.5
var cw := 0.5
var still := 0.2

# Osservazioni della run in corso
var _zone_t := [0.0, 0.0, 0.0, 0.0]
var _dash_n := [0, 0, 0, 0, 0, 0, 0, 0]
var _far_t := 0.0
var _near_t := 0.0
var _cw_t := 0.0
var _ccw_t := 0.0
var _still_t := 0.0
var _move_t := 0.0

# Ricordi attivi in questa run: id -> forza 0..1
var ricordi := {}
var fav_zone := 0
var fav_dir := 0


func load_mem() -> void:
	if not FileAccess.file_exists(PATH):
		return
	var f := FileAccess.open(PATH, FileAccess.READ)
	if f == null:
		return
	var d = JSON.parse_string(f.get_as_text())
	if typeof(d) != TYPE_DICTIONARY:
		return
	runs = int(d.get("runs", 0))
	wins = int(d.get("wins", 0))
	zone = d.get("zone", zone)
	dash = d.get("dash", dash)
	far = float(d.get("far", far))
	cw = float(d.get("cw", cw))
	still = float(d.get("still", still))


func save_mem() -> void:
	var f := FileAccess.open(PATH, FileAccess.WRITE)
	if f == null:
		return
	f.store_string(JSON.stringify({
		"runs": runs, "wins": wins, "zone": zone, "dash": dash,
		"far": far, "cw": cw, "still": still,
	}, "  "))


func forget() -> void:
	runs = 0
	wins = 0
	zone = [0.25, 0.25, 0.25, 0.25]
	dash = [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125]
	far = 0.5
	cw = 0.5
	still = 0.2
	save_mem()
	compute_ricordi()


func _argmax(a: Array) -> int:
	var best := 0
	for i in a.size():
		if float(a[i]) > float(a[best]):
			best = i
	return best


## Calcola cosa l'occhio ricorda all'inizio di una run.
func compute_ricordi() -> void:
	ricordi.clear()
	if runs == 0:
		return
	fav_zone = _argmax(zone)
	var pz := float(zone[fav_zone])
	var s := clampf((pz - 0.3) / 0.3, 0.0, 1.0)
	if s > 0.05:
		ricordi["zona"] = s
	fav_dir = _argmax(dash)
	var pd := float(dash[fav_dir])
	s = clampf((pd - 0.2) / 0.35, 0.0, 1.0)
	if s > 0.05:
		ricordi["scatto"] = s
	if far > 0.6:
		ricordi["lontano"] = clampf((far - 0.6) / 0.3, 0.15, 1.0)
	elif far < 0.4:
		ricordi["vicino"] = clampf((0.4 - far) / 0.3, 0.15, 1.0)
	s = clampf((absf(cw - 0.5) * 2.0 - 0.2) / 0.6, 0.0, 1.0)
	if s > 0.05:
		ricordi["giro"] = s
	if still > 0.35:
		ricordi["fermo"] = clampf((still - 0.35) / 0.35, 0.15, 1.0)


func strength(id: String) -> float:
	return float(ricordi.get(id, 0.0))


func ricordi_text() -> String:
	if runs == 0:
		return "Non ti ha mai visto.\nOgni tua abitudine sarà ricordata."
	var lines := []
	if ricordi.has("zona"):
		lines.append("· stai spesso %s (%d%%)" % [ZONE_NAMES[fav_zone], int(float(zone[fav_zone]) * 100)])
	if ricordi.has("scatto"):
		lines.append("· scatti verso %s (%d%%)" % [DIR_NAMES[fav_dir], int(float(dash[fav_dir]) * 100)])
	if ricordi.has("lontano"):
		lines.append("· resti lontano da lui")
	if ricordi.has("vicino"):
		lines.append("· gli stai addosso")
	if ricordi.has("giro"):
		lines.append("· gli giri intorno in senso %s" % ("orario" if cw > 0.5 else "antiorario"))
	if ricordi.has("fermo"):
		lines.append("· ti fermi per sparare")
	if lines.is_empty():
		return "Non ha trovato abitudini. Per ora."
	return "\n".join(lines)


func short_list() -> String:
	var names := {"zona": "zona", "scatto": "scatto", "lontano": "distanza", "vicino": "vicinanza", "giro": "giro", "fermo": "immobilità"}
	var out := []
	for k in ricordi.keys():
		out.append("%s %s" % [names[k], "█".repeat(1 + int(float(ricordi[k]) * 4.0))])
	return "\n".join(out)


func begin_run() -> void:
	_zone_t = [0.0, 0.0, 0.0, 0.0]
	_dash_n = [0, 0, 0, 0, 0, 0, 0, 0]
	_far_t = 0.0
	_near_t = 0.0
	_cw_t = 0.0
	_ccw_t = 0.0
	_still_t = 0.0
	_move_t = 0.0
	compute_ricordi()


static func zone_of(p: Vector3) -> int:
	# 0 alto-sx, 1 alto-dx, 2 basso-sx, 3 basso-dx (sullo schermo: z>0 è in basso)
	var zi := 0
	if p.x > 0.0:
		zi += 1
	if p.z > 0.0:
		zi += 2
	return zi


static func zone_center(zi: int) -> Vector3:
	var x := -5.0 if zi % 2 == 0 else 5.0
	var z := -3.0 if zi < 2 else 3.5
	return Vector3(x, 0, z)


static func dir_of(v: Vector3) -> int:
	var a := atan2(v.z, v.x)
	return posmod(int(round(a / (TAU / 8.0))), 8)


static func dir_vec(i: int) -> Vector3:
	var a := i * TAU / 8.0
	return Vector3(cos(a), 0, sin(a))


func observe(delta: float, player_pos: Vector3, player_vel: Vector3, eye_pos: Vector3) -> void:
	_zone_t[zone_of(player_pos)] += delta
	var to_p := player_pos - eye_pos
	to_p.y = 0
	if to_p.length() > 7.0:
		_far_t += delta
	else:
		_near_t += delta
	if player_vel.length() < 0.5:
		_still_t += delta
	else:
		_move_t += delta
		var cross := to_p.x * player_vel.z - to_p.z * player_vel.x
		if absf(cross) > 1.0:
			if cross > 0.0:
				_cw_t += delta
			else:
				_ccw_t += delta


func observe_dash(dir: Vector3) -> void:
	_dash_n[dir_of(dir)] += 1


func end_run(won: bool) -> void:
	runs += 1
	if won:
		wins += 1
	var mixk := 0.6
	var tz := 0.0
	for v in _zone_t:
		tz += v
	if tz > 1.0:
		for i in 4:
			zone[i] = lerpf(float(zone[i]), _zone_t[i] / tz, mixk)
	var td := 0
	for v in _dash_n:
		td += v
	if td >= 3:
		for i in 8:
			dash[i] = lerpf(float(dash[i]), float(_dash_n[i]) / td, mixk)
	if _far_t + _near_t > 1.0:
		far = lerpf(far, _far_t / (_far_t + _near_t), mixk)
	if _cw_t + _ccw_t > 1.0:
		cw = lerpf(cw, _cw_t / (_cw_t + _ccw_t), mixk)
	if _still_t + _move_t > 1.0:
		still = lerpf(still, _still_t / (_still_t + _move_t), mixk)
	save_mem()

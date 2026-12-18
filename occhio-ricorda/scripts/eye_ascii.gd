extends Node2D
## L'occhio ASCII, ridisegnato a caratteri dentro una SubViewport.
## Versione semplificata di EyeScene + Expressive di Lo Sguardo:
## palpebre, sopracciglio, iride, pupilla, capillari, lacrime, crepe.

const COLS := 50
const ROWS := 27
const CELL_W := 16.0
const CELL_H := 24.0
const X_MIN := -1.15
const X_MAX := 1.15
const Y_TOP := 0.92
const Y_BOT := -0.82
const RAMP := " .:-=+*#%@"
const FONT_SIZE := 24

# open: apertura · droop: palpebra sup. bassa · tilt: + triste / - arrabbiato
# men: occhio lucido · raise: palpebra inf. che sorride · red: capillari
const EXPR := {
	"neutro":     {"open": 1.0,  "droop": 0.0,   "tilt": 0.0,   "men": 0.0, "raise": 0.0,  "red": 0.0,  "pupil": 0.40, "label": "TI OSSERVA"},
	"fissa":      {"open": 1.08, "droop": 0.04,  "tilt": -0.06, "men": 0.2, "raise": 0.05, "red": 0.0,  "pupil": 0.26, "label": "TI FISSA"},
	"nervoso":    {"open": 1.26, "droop": -0.08, "tilt": -0.04, "men": 0.0, "raise": 0.0,  "red": 0.15, "pupil": 0.30, "label": "È NERVOSO"},
	"arrabbiato": {"open": 0.74, "droop": 0.14,  "tilt": -0.2,  "men": 0.0, "raise": 0.08, "red": 0.45, "pupil": 0.22, "label": "È ARRABBIATO"},
	"piange":     {"open": 0.82, "droop": 0.09,  "tilt": 0.18,  "men": 1.0, "raise": 0.04, "red": 0.4,  "pupil": 0.48, "label": "PIANGE"},
	"furia":      {"open": 0.62, "droop": 0.17,  "tilt": -0.25, "men": 0.0, "raise": 0.1,  "red": 0.8,  "pupil": 0.17, "label": "È FURIOSO"},
	"paura":      {"open": 1.32, "droop": -0.1,  "tilt": 0.12,  "men": 0.6, "raise": 0.0,  "red": 0.2,  "pupil": 0.16, "label": "HA PAURA"},
	"ride":       {"open": 0.52, "droop": 0.08,  "tilt": 0.04,  "men": 0.4, "raise": 0.3,  "red": 0.05, "pupil": 0.55, "label": "RIDE DI TE"},
	"crollo":     {"open": 0.14, "droop": 0.22,  "tilt": 0.12,  "men": 1.0, "raise": 0.0,  "red": 0.5,  "pupil": 0.50, "label": "È CROLLATO"},
}

const BROW := {
	"neutro":     {"lift": 0.0,   "arch": 0.06,  "tilt": 0.0},
	"fissa":      {"lift": -0.03, "arch": 0.03,  "tilt": -0.05},
	"nervoso":    {"lift": 0.11,  "arch": 0.05,  "tilt": 0.03},
	"arrabbiato": {"lift": -0.07, "arch": 0.0,   "tilt": -0.13},
	"piange":     {"lift": 0.03,  "arch": -0.03, "tilt": 0.1},
	"furia":      {"lift": -0.11, "arch": -0.02, "tilt": -0.18},
	"paura":      {"lift": 0.15,  "arch": 0.02,  "tilt": 0.1},
	"ride":       {"lift": 0.03,  "arch": 0.13,  "tilt": -0.02},
	"crollo":     {"lift": -0.12, "arch": 0.02,  "tilt": 0.06},
}

const PAL := [
	Color(0.0, 0.0, 0.0, 0.0),     # 0 vuoto
	Color(0.93, 0.90, 0.84),       # 1 sclera
	Color(0.62, 0.45, 1.0),        # 2 iride (cambia con la fase)
	Color(0.95, 0.18, 0.24),       # 3 capillari
	Color(1.0, 1.0, 1.0),          # 4 riflesso
	Color(0.62, 0.56, 0.70),       # 5 palpebre e sopracciglio
	Color(0.45, 0.85, 1.0),        # 6 lacrime
	Color(1.0, 0.32, 0.22),        # 7 crepe
	Color(0.36, 0.30, 0.44),       # 8 pelle
	Color(0.30, 0.12, 0.45),       # 9 bordo pupilla
]

var expr := "neutro"
var mix := {"open": 1.0, "droop": 0.0, "tilt": 0.0, "men": 0.0, "raise": 0.0, "red": 0.0, "pupil": 0.4}
var brow := {"lift": 0.0, "arch": 0.06, "tilt": 0.0}
var gaze := Vector2.ZERO          # -1..1, dove guarda la pupilla
var gaze_target := Vector2.ZERO
var blink := 0.0                  # 0 aperto, 1 chiuso
var blink_phase := -1.0
var next_blink := 2.5
var flash := 0.0                  # lampo bianco quando viene colpito
var damage := 0.0                 # 0..1, quante crepe mostrare
var iris_color := Color(0.62, 0.45, 1.0)
var t := 0.0

var _chars := PackedStringArray()
var _cols := PackedColorArray()
var _cracks: Array = []           # [ [col,row,char], ... ] ordinate per comparsa
var _tears: Array = []            # {x, y, vy}
var _font: Font
var _redraw_acc := 0.0


func _ready() -> void:
	var sf := SystemFont.new()
	sf.font_names = PackedStringArray(["DejaVu Sans Mono", "Consolas", "Menlo", "Courier New", "Liberation Mono", "monospace"])
	_font = sf
	_chars.resize(COLS * ROWS)
	_cols.resize(COLS * ROWS)
	_build_cracks()


func set_expr(name: String) -> void:
	if EXPR.has(name):
		expr = name


func label() -> String:
	return EXPR[expr]["label"]


func trigger_blink() -> void:
	blink_phase = 0.0


func _build_cracks() -> void:
	# Crepe: passeggiate casuali che partono dal bordo dell'occhio verso il centro.
	var rng := RandomNumberGenerator.new()
	rng.seed = 7741
	_cracks.clear()
	for k in 9:
		var ang := rng.randf() * TAU
		var c := COLS * 0.5 + cos(ang) * COLS * 0.34
		var r := ROWS * 0.5 + sin(ang) * ROWS * 0.22
		for s in 9:
			var dc := -cos(ang) + rng.randf_range(-0.9, 0.9)
			var dr := -sin(ang) * 0.5 + rng.randf_range(-0.6, 0.6)
			var ch := "|"
			if abs(dc) > abs(dr) * 2.0:
				ch = "_"
			elif dc * dr > 0:
				ch = "\\"
			else:
				ch = "/"
			_cracks.append([int(c), int(r), ch])
			c += sign(dc) if abs(dc) > 0.3 else 0.0
			r += sign(dr) if abs(dr) > 0.3 else 0.0
	# ordine di comparsa misto tra le crepe
	_cracks.shuffle()


func _process(delta: float) -> void:
	t += delta
	var e: Dictionary = EXPR[expr]
	var k := 1.0 - exp(-6.0 * delta)
	for key in mix.keys():
		mix[key] = lerp(float(mix[key]), float(e[key]), k)
	var bt: Dictionary = BROW[expr]
	var kb := 1.0 - exp(-9.0 * delta)
	for key in brow.keys():
		brow[key] = lerp(float(brow[key]), float(bt[key]), kb)
	gaze = gaze.lerp(gaze_target, 1.0 - exp(-10.0 * delta))
	flash = max(0.0, flash - delta)

	# palpebre
	if blink_phase < 0.0 and t > next_blink and expr != "crollo":
		blink_phase = 0.0
	if blink_phase >= 0.0:
		blink_phase += delta / 0.24
		blink = sin(clamp(blink_phase, 0.0, 1.0) * PI)
		if blink_phase >= 1.0:
			blink_phase = -1.0
			blink = 0.0
			next_blink = t + randf_range(2.2, 5.0)
	if expr == "crollo":
		blink = lerp(blink, 0.7, 1.0 - exp(-2.0 * delta))

	# lacrime che scendono dalla palpebra inferiore
	if mix["men"] > 0.5 and _tears.size() < 4 and randf() < delta * 1.6:
		_tears.append({"x": randf_range(-0.5, 0.3), "y": -0.3, "vy": 0.0})
	for tr in _tears:
		tr["vy"] += delta * 1.4
		tr["y"] -= tr["vy"] * delta
	_tears = _tears.filter(func(tr): return tr["y"] > Y_BOT)

	_redraw_acc += delta
	if _redraw_acc >= 1.0 / 40.0:
		_redraw_acc = 0.0
		_compute()
		queue_redraw()


func _put(idx: int, lum: float, pal: int) -> void:
	if lum <= 0.02 or pal == 0:
		_chars[idx] = ""
		return
	var i := clampi(int(pow(lum, 0.75) * (RAMP.length() - 1) + 0.5), 0, RAMP.length() - 1)
	_chars[idx] = RAMP[i]
	var c: Color = iris_color if pal == 2 else PAL[pal]
	_cols[idx] = c


func _compute() -> void:
	var gx := gaze.x * 0.55
	var gy := gaze.y * 0.45
	var b := blink
	var open: float = mix["open"]
	var droop: float = mix["droop"]
	var tilt: float = mix["tilt"]
	var raise: float = mix["raise"]
	var red: float = mix["red"]
	var r_iris := 0.40
	var r_pupil := r_iris * float(mix["pupil"])
	var eye_half_w := 0.96
	var cx := 0.035 + gx * 0.42
	var cy := gy * 0.30

	for row in ROWS:
		var ys := lerpf(Y_TOP, Y_BOT, (row + 0.5) / ROWS)
		for col in COLS:
			var idx := row * COLS + col
			var us := lerpf(X_MIN, X_MAX, (col + 0.5) / COLS)
			var x := us / eye_half_w
			var ax: float = abs(x)
			var orbit := Vector2(us * 0.78, (ys - 0.03) * 1.26).length()
			if orbit > 1.22:
				_put(idx, 0.0, 0)
				continue
			var cxl: float = clamp(x, -1.08, 1.08)
			var dome: float = max(0.0, 1.0 - cxl * cxl)
			var sad := tilt * (-cxl * 0.65 + 0.25)
			var y_up := 0.0
			var y_lo := 0.0
			if ax < 1.0:
				var y_up_open := 0.435 * pow(dome, 0.76) * open - droop * pow(dome, 0.5) - 0.025 * x + gy * 0.23 + sad
				var y_lo_open := -0.345 * pow(dome, 0.86) * (0.85 + 0.15 * open) + raise * pow(dome, 0.9) + 0.034 * x + gy * 0.11
				var y_closed := -0.105 * pow(dome, 0.8) + 0.015 * x + gy * 0.08
				y_up = lerp(y_closed, y_up_open, 1.0 - b)
				y_lo = lerp(y_closed, y_lo_open, 1.0 - b * 0.84)
			var inside := ax < 0.995 and (y_up - y_lo) > 0.012 and ys > y_lo and ys < y_up
			if inside:
				var d := Vector2((us - cx) * 1.0, (ys - cy) * 1.05).length()
				var lid_ao := smoothstep(0.0, 0.14, y_up - ys)
				if d < r_pupil:
					var ruff := smoothstep(0.78, 1.0, d / maxf(0.02, r_pupil))
					if ruff > 0.3:
						_put(idx, 0.35 * ruff, 9)
					else:
						_chars[idx] = "." if (row + col) % 3 == 0 else ""
						_cols[idx] = Color(0.25, 0.12, 0.35)
				elif d < r_iris:
					var tr: float = (d - r_pupil) / maxf(0.04, r_iris - r_pupil)
					var th := atan2(ys - cy, us - cx)
					var f1 := sin(th * 28.0 + 0.4 * sin(th * 6.0 + tr * 2.8))
					var f2 := cos(th * 11.0 + tr * 6.0 + t * 0.6)
					var lum: float = 0.42 + 0.22 * f1 + 0.12 * f2 + 0.25 * (1.0 - tr)
					lum *= 0.55 + 0.45 * lid_ao
					var limbal := smoothstep(0.82, 1.0, tr)
					lum = lerp(lum, 0.25, limbal)
					_put(idx, clamp(lum, 0.1, 0.98), 2)
				else:
					var sph: float = 1.0 - clampf(Vector2(us, ys).length() / 0.95, 0.0, 1.0)
					var lum: float = 0.32 + 0.45 * sph
					lum *= 0.45 + 0.55 * lid_ao * smoothstep(0.0, 0.2, 1.0 - ax)
					# capillari: onde che partono dagli angoli
					var vein: float = abs(sin(ys * 26.0 + sin(us * 9.0) * 2.2 + ax * 7.0)) * smoothstep(0.35, 0.95, ax)
					if red > 0.05 and vein > 1.0 - red * 0.22:
						_put(idx, 0.7, 3)
					else:
						_put(idx, clampf(lum * 1.25, 0.3, 0.95), 1)
				# riflesso sulla cornea
				var gl := Vector2(us - (cx - 0.13), ys - (cy + 0.12)).length()
				if gl < 0.055 and b < 0.5:
					_put(idx, 1.0, 4)
				continue

			# bordo delle palpebre (ciglia)
			if ax < 1.0 and ys >= y_up and ys < y_up + 0.06:
				_chars[idx] = "=" if b < 0.5 else "-"
				_cols[idx] = PAL[5]
				continue
			if ax < 1.0 and ys <= y_lo and ys > y_lo - 0.05:
				_chars[idx] = "-"
				_cols[idx] = PAL[5]
				continue
			# pelle dell'orbita
			var skin := 0.0
			if ax < 1.0 and ((ys > y_up and ys - y_up < 0.1) or (ys < y_lo and y_lo - ys < 0.07)):
				skin = 0.18
			_put(idx, skin, 8)

	# sopracciglio: una riga sola, un carattere per colonna
	var prev_row := -1
	for col in COLS:
		var us := lerpf(X_MIN, X_MAX, (col + 0.5) / COLS)
		var x := us / eye_half_w
		if absf(x) > 0.92:
			prev_row = -1
			continue
		var by := 0.5 + float(brow["lift"]) + float(brow["arch"]) * (1.0 - x * x) - float(brow["tilt"]) * x * 0.5 + gy * 0.1
		var row := int(inverse_lerp(Y_TOP, Y_BOT, by) * ROWS)
		if row < 0 or row >= ROWS:
			continue
		var bch := "~"
		if prev_row >= 0 and row < prev_row:
			bch = "/"
		elif prev_row >= 0 and row > prev_row:
			bch = "\\"
		_chars[row * COLS + col] = bch
		_cols[row * COLS + col] = PAL[5]
		prev_row = row

	# lacrime
	for tr in _tears:
		var col := int(inverse_lerp(X_MIN, X_MAX, tr["x"]) * COLS)
		var row := int(inverse_lerp(Y_TOP, Y_BOT, tr["y"]) * ROWS)
		if col >= 0 and col < COLS and row >= 0 and row < ROWS:
			_chars[row * COLS + col] = "'" if tr["vy"] < 0.6 else "|"
			_cols[row * COLS + col] = PAL[6]

	# crepe (danni)
	var n := int(damage * _cracks.size())
	for i in n:
		var c: Array = _cracks[i]
		var cc: int = c[0]
		var rr: int = c[1]
		if cc >= 0 and cc < COLS and rr >= 0 and rr < ROWS:
			var j := rr * COLS + cc
			if _chars[j] != "":
				_chars[j] = c[2]
				_cols[j] = PAL[7]


func _draw() -> void:
	var fl := clampf(flash / 0.12, 0.0, 1.0)
	for row in ROWS:
		var py := (row + 0.8) * CELL_H
		for col in COLS:
			var idx := row * COLS + col
			var ch := _chars[idx]
			if ch == "" or ch == " ":
				continue
			var c := _cols[idx]
			if fl > 0.0:
				c = c.lerp(Color.WHITE, fl * 0.8)
			draw_char(_font, Vector2(col * CELL_W, py), ch, FONT_SIZE, c)

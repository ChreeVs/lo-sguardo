extends Node
## Prova automatica: avvia il gioco, simula una run, scatta screenshot.
## xvfb-run godot --path . res://tests/auto.tscn -- <cartella_output>

var main: Node
var out := "user://"
var t := 0.0
var step := 0

func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		out = args[0]
	main = load("res://main.tscn").instantiate()
	add_child(main)
	main.mem.forget()
	main._show_intro()

func _key(k: int, down: bool) -> void:
	var e := InputEventKey.new()
	e.physical_keycode = k
	e.keycode = k
	e.pressed = down
	Input.parse_input_event(e)

func shot(name: String) -> void:
	var img := get_viewport().get_texture().get_image()
	img.save_png(out.path_join(name + ".png"))
	print("shot ", name)

func _process(delta: float) -> void:
	t += delta
	match step:
		0:
			if t > 1.0:
				shot("01_intro"); main._start_run(); step = 1; t = 0
		1:
			# muoviti verso sinistra-basso e scatta a sinistra, come un'abitudine
			_key(KEY_A, true); _key(KEY_S, t > 1.0)
			if int(t * 2) % 3 == 0: _key(KEY_SPACE, true)
			else: _key(KEY_SPACE, false)
			if t > 2.5:
				shot("02_fissa"); step = 2; t = 0
		2:
			main.eye.hp = 0  # chiude la fase
			step = 3; t = 0
		3:
			if t > 0.5:
				shot("03_pick"); main._choose(0); step = 4; t = 0
		4:
			if t > 2.0: shot("04_nervoso"); main.eye.hp = 0; step = 5; t = 0
		5:
			if t > 0.3: main._choose(1); step = 6; t = 0
		6:
			if t > 2.2: shot("05_arrabbiato"); main.eye.hp = 0; step = 7; t = 0
		7:
			if t > 0.3: main._choose(0); step = 8; t = 0
		8:
			if t > 2.5: shot("06_piange"); main.eye.hp = 0; step = 9; t = 0
		9:
			if t > 0.3: main._choose(0); step = 10; t = 0
		10:
			if t > 2.5: shot("07_furia"); main.player.hp = 1; main.player.invuln = 0; main.player.dash_t = 0; main.player_hit(); step = 11; t = 0
		11:
			_key(KEY_A, false); _key(KEY_S, false); _key(KEY_SPACE, false)
			if t > 1.0:
				shot("08_end"); print("STATE ", main.state, " runs ", main.mem.runs, " ricordi ", main.mem.ricordi)
				main._show_intro(); step = 12; t = 0
		12:
			if t > 0.8:
				shot("09_intro2"); main._start_run(); step = 13; t = 0
		13:
			if t > 4.0:
				shot("10_run2"); get_tree().quit()

extends Node2D
## Mostra l'occhio ASCII in 2D, in tutte le espressioni, per controllarne l'aspetto.
var e
var out := "/tmp"
var names := ["fissa", "nervoso", "arrabbiato", "piange", "furia", "crollo"]
var i := 0
var t := 0.0
func _ready() -> void:
	if OS.get_cmdline_user_args().size() > 0:
		out = OS.get_cmdline_user_args()[0]
	e = load("res://scripts/eye_ascii.gd").new()
	add_child(e)
	e.set_expr(names[0])
	e.gaze_target = Vector2(0.3, -0.2)
	RenderingServer.set_default_clear_color(Color(0.02, 0.015, 0.03))
func _process(d: float) -> void:
	t += d
	if t > 1.2:
		t = 0
		e.damage = i / 5.0
		get_viewport().get_texture().get_image().save_png(out.path_join("eye_%s.png" % names[i]))
		i += 1
		if i >= names.size():
			get_tree().quit()
			return
		e.set_expr(names[i])

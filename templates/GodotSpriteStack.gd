# pixel-stack-skill v1.1 · Godot 4 精灵堆叠节点（只用 Sprite2D，不用任何 3D 节点）
# 用法：新建 Node2D 挂上这个脚本 → meta_path 选 *_meta.json（切片条、层数、帧数、光向都从里面读）→ 改 facing 就能转
@tool
class_name SpriteStack2D
extends Node2D

@export_file("*_meta.json") var meta_path := "":
	set(v): meta_path = v; _load()
@export_range(0.0, 6.2832) var facing := 0.0          ## 朝向（弧度），0 = 车头朝屏幕上方
@export_range(1.0, 16.0) var voxel_px := 4.0          ## 一个体素占几像素
@export_range(0.2, 1.0) var tilt := 0.56              ## 俯视角，1 = 正上方
@export_range(1.0, 8.0) var layer_step := 1.0         ## 层距，3 以上就是拆开的纸片
@export_range(-0.5, 0.5) var pitch := 0.0             ## 低头为正
@export_range(-0.5, 0.5) var roll := 0.0              ## 向右压为正
@export_range(1, 4) var fill := 3                     ## 每层往下补几道，竖墙不漏缝
@export var hover := 0.0                              ## 离地多高（像素），影子会跟着错开
@export var frame := 0
@export var autoplay := false                         ## 多帧动作自己播

var meta := {}
var _layers: Array[Sprite2D] = []
var _shadow: Sprite2D
var _time := 0.0

func _ready() -> void:
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_load()

func _load() -> void:
	if not is_node_ready() or meta_path == "":
		return
	for s in _layers: s.queue_free()
	_layers.clear()
	if _shadow: _shadow.queue_free(); _shadow = null
	meta = JSON.parse_string(FileAccess.get_file_as_string(meta_path))
	var dir := meta_path.get_base_dir()
	_shadow = Sprite2D.new()
	_shadow.texture = load(dir.path_join(meta.shadowImage))
	_shadow.modulate.a = 0.34
	add_child(_shadow)
	var tex: Texture2D = load(dir.path_join(meta.stripImage))
	for z in int(meta.layers):
		for k in fill:
			var s := Sprite2D.new()
			s.texture = tex
			s.region_enabled = true
			add_child(s)
			_layers.append(s)

func _process(delta: float) -> void:
	if _layers.is_empty():
		return
	if autoplay and int(meta.frames) > 1:
		_time += delta
		frame = int(_time * float(meta.fps))
	var w := int(meta.sliceWidth)
	var h := int(meta.sliceHeight)
	var lights := int(meta.get("lights", 1))
	var frames := int(meta.frames)
	var row := (posmod(roundi(facing / TAU * lights), lights) * frames + posmod(frame, frames)) * h
	var step := voxel_px * layer_step * sqrt(1.0 - tilt * tilt)
	var s := sin(facing)
	var c := cos(facing)
	var lean := Vector2(s * pitch + c * roll, (-c * pitch + s * roll) * tilt) * voxel_px * 0.95
	# 先转再压扁。Sprite2D 自带的 rotation + scale 是反过来的，斜着会变形，所以直接写矩阵
	var bx := Vector2(c, s * tilt) * voxel_px
	var by := Vector2(-s, c * tilt) * voxel_px
	_shadow.transform = Transform2D(bx, by, Vector2(hover * 0.38, hover * 0.68))
	for i in _layers.size():
		var z := i / fill
		var down := (fill - 1 - i % fill) * step / fill if layer_step < 1.45 else 0.0
		_layers[i].region_rect = Rect2(z * w, row, w, h)
		_layers[i].transform = Transform2D(bx, by, Vector2(0, -hover - z * step + down) + lean * z)

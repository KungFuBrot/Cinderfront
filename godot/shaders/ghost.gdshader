// See-through: plans of buildings and cloaked units. Comes after ghost_depth, so only the side that faces the eye is drawn
shader_type spatial;
render_mode skip_vertex_transform, blend_mix, depth_draw_never, shadows_disabled;
#define GHOST
#define LEAN

#include "res://shaders/unit.gdshaderinc"

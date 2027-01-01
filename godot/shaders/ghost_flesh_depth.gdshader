// Only the depth of something see-through, so that its inside does not shine through its outside
shader_type spatial;
render_mode skip_vertex_transform, blend_mix, depth_draw_always, unshaded, shadows_disabled;
#define GHOST
#define DEPTH
#define LEAN
#define FLESH
#include "res://shaders/unit.gdshaderinc"

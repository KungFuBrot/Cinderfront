// Light that fire and lamps throw on the ground
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled, cull_disabled;
#include "res://shaders/flat.gdshaderinc"
varying vec2 u;
varying flat vec3 tone;
void vertex() { u = VERTEX.xz; tone = COLOR.rgb * INSTANCE_CUSTOM.x; near_ground(PROJECTION_MATRIX, MODELVIEW_MATRIX, VERTEX, POSITION); }
void fragment() { float a = max(0., 1. - length(u)); ALBEDO = mix(tone * tone, tone, a * a + .2) * a * a; }

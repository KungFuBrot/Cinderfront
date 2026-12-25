// Pressure waves: a sharp front, torn dust behind it
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled, cull_disabled;
#include "res://shaders/common.gdshaderinc"
#include "res://shaders/flat.gdshaderinc"
varying vec2 u;
varying flat vec3 tone;
void vertex() { u = VERTEX.xz; tone = COLOR.rgb * INSTANCE_CUSTOM.x; near_ground(PROJECTION_MATRIX, MODELVIEW_MATRIX, VERTEX, POSITION); }
void fragment() {
	float r = length(u);
	vec2 d = u / r;
	float n = vn2(d * 2.6 + tone.rb * 3.), t = vn2(d * 9. + r * 1.2), f = .93 + .05 * n,
		i = smoothstep(f + .05, f, r) * (smoothstep(f - .1, f, r) * .75 + smoothstep(.3, f, r) * .4 * smoothstep(.35, .75, t));
	ALBEDO = mix(tone * tone, tone, i) * i * .75;
}

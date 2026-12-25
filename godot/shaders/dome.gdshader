// Domes of energy: light only where the edge turns away from the eye, with a pattern of cells
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://shaders/common.gdshaderinc"
varying vec3 at;
varying flat vec3 tone;
void vertex() { at = VERTEX; tone = COLOR.rgb * INSTANCE_CUSTOM.x; }
void fragment() {
	float f = pow(max(0., 1. - abs(dot(normalize(NORMAL), VIEW))), 2.4), g = atan(at.z, at.x);
	vec2 q = vec2(g * 5.5, at.y * 7.);
	q.x += .5 * mod(floor(q.y), 2.);
	vec2 c = abs(fract(q) - .5);
	float h = smoothstep(.42, .5, max(c.x, c.y * .9 + .05)) * .16, w = smoothstep(.5, .7, vn2(vec2(g * 1.5, at.y * 3. - time * .6)));
	ALBEDO = tone * (f * .42 + h * (.25 + w) * (.4 + f) + .012 + smoothstep(.06, 0., at.y) * .35);
}

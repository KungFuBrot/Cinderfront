// Domes of energy: a calm skin of light, strongest where the edge turns away from the eye, with faint hexagons there. Nothing in it jumps
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://shaders/common.gdshaderinc"
varying vec3 at;
varying flat vec3 tone;
void vertex() { at = VERTEX; tone = COLOR.rgb * INSTANCE_CUSTOM.x; }
void fragment() {
	float f = pow(max(0., 1. - abs(dot(normalize(NORMAL), VIEW))), 2.4);
	// hexagons, seen from above, so that they neither shrink towards the top nor break at a seam
	vec2 q = at.xz * 7., s = vec2(1., 1.732), a = mod(q, s) - s * .5, b = mod(q - s * .5, s) - s * .5, c = abs(dot(a, a) < dot(b, b) ? a : b);
	float e = .5 - max(c.x, dot(c, vec2(.5, .866))), h = smoothstep(.05 + fwidth(q.x) * .7, .0, e), breath = .8 + .2 * sin(time * 1.2 - at.y * 3.);
	ALBEDO = tone * (f * .42 + h * .1 * smoothstep(.02, .5, f) * breath + .012 + smoothstep(.06, 0., at.y) * .3);
}

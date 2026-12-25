// Burns, craters and puddles. Custom: age in seconds, seed, kind (0 burnt, 1 acid), strength
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, shadows_disabled, fog_disabled, cull_disabled;
#include "res://shaders/common.gdshaderinc"
#include "res://shaders/flat.gdshaderinc"
varying vec2 u;
varying flat vec4 k;
void vertex() { u = VERTEX.xz; k = INSTANCE_CUSTOM; near_ground(PROJECTION_MATRIX, MODELVIEW_MATRIX, VERTEX, POSITION); }
void fragment() {
	float r = length(u), g = atan(u.y, u.x), n = vn2(u * 3.1 + k.y * 30.), f = vn2(u * 8. + k.y * 20.), ray = vn2(vec2(cos(g), sin(g)) * 4. + k.y * 9.),
		e = 1. - r / (.62 + .38 * ray);
	if (k.z > .5) { // a puddle that eats itself into the ground
		float a = smoothstep(0., .14, e + (n - .5) * .5) * k.w, b = smoothstep(.64, .74, vn2(u * 6. + vec2(time * .35, -time * .2) + k.y * 9.));
		ALBEDO = (vec3(.018, .036, .004) + vec3(.13, .32, .02) * (smoothstep(.2, .02, e + (n - .5) * .5) * .8 + b * .7 + .12 + n * .3)) * a;
		ALPHA = a * .8;
	} else {
		float a = smoothstep(0., .5, e + (n - .5) * .55) * .86 * k.w, hot = exp(-k.x * .75);
		vec3 glow = vec3(1., .2, .03) * smoothstep(.07, 0., abs(f - .5)) * smoothstep(.1, .6, e) * hot * 1.3 + vec3(1., .28, .05) * exp(-k.x * 4.) * smoothstep(.2, .9, e) * .8;
		ALBEDO = vec3(.016, .012, .01) * (.6 + f) * a + glow * k.w;
		ALPHA = a;
	}
	// the colour already contains the strength, so that fire can also just shine
	ALPHA = max(ALPHA, .004);
	ALBEDO /= ALPHA;
}

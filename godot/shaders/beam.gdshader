// Beams, lightning and cones of light. Instance: ends in the first two columns, half width, kind, seed and strength in the third, colour in COLOR
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, skip_vertex_transform, fog_disabled, cull_disabled;
#include "res://shaders/common.gdshaderinc"
varying flat vec4 o; // width, kind, seed, strength
varying flat vec3 tone;
varying flat float len;
varying vec2 u;
varying vec2 cone; // half the width there, and how far from the middle
void vertex() {
	vec3 a = MODEL_MATRIX[0].xyz, b = MODEL_MATRIX[1].xyz, h = MODEL_MATRIX[2].xyz, eye = INV_VIEW_MATRIX[3].xyz;
	tone = COLOR.rgb * INSTANCE_CUSTOM.y;
	float kind = h.y, x = VERTEX.x;
	vec3 d = b - a, e = eye - (a + b) * .5;
	len = length(d);
	d /= max(len, .001);
	vec3 s = normalize(cross(d, e));
	float w = kind > 1.5 && kind < 2.5 ? .08 + h.x * .5 + min(len, 9.) * .24 : h.x * (kind > 4.5 ? mix(.14, 1., x) : kind > 3.5 ? 1. : 2.6);
	vec3 p = mix(a, b, x) + d * (x * 2. - 1.) * (kind > 3.5 || (kind > 1.5 && kind < 2.5) ? 0. : w * .5) + s * VERTEX.y * w;
	u = vec2(x, VERTEX.y);
	cone = vec2(w, VERTEX.y * w);
	o = vec4(w, kind, h.z, INSTANCE_CUSTOM.x);
	VERTEX = (VIEW_MATRIX * vec4(p, 1.)).xyz;
}
float rnd(float a, float b) { return fract(sin(a * 127.1 + b * 311.7) * 43758.547); }
// a line that breaks off at every corner: first in great steps, then in smaller and smaller ones. x: how many corners from the start
float jag(float x, float s) { float i = floor(x); return mix(rnd(i, s), rnd(i + 1., s), smoothstep(.12, .88, x - i)) - .5; }
float path(float x, float s) { return jag(x, s) * 1.15 + jag(x * 2.3 + 7., s + 3.) * .62 + jag(x * 5.1 + 3., s + 5.) * .34 + jag(x * 11.7, s + 9.) * .17; }
void fragment() {
	float y = abs(u.y), e = min(u.x, 1. - u.x) * len, cap = smoothstep(0., o.x * .9, e), i = 0.;
	vec3 c = tone;
	if (o.y < .5) { // laser: white in the middle, trembling at the edge
		float n = .8 + .4 * vn2(vec2(u.x * len * 2. - time * 30., o.z * 9.));
		i = exp(-y * y * 9.) * .8 * n + exp(-y * y * 2.6) * .24;
		c = mix(tone, vec3(dot(tone, vec3(.5))) + tone * .5, exp(-y * y * 60.) * .8) * (1. + exp(-y * y * 70.) * 1.6);
		i *= cap;
	} else if (o.y < 1.5) { // a shot, brighter at the front
		float x = u.x * u.x;
		i = exp(-y * y * (26. - 18. * x)) * x * smoothstep(1., .97, u.x) * 1.9;
		c = mix(tone, vec3(1., .93, .8), x * .5);
	} else if (o.y < 2.5) { // lightning: a jagged path that jumps, and twigs that leave it and die away
		float s = floor(o.z * 97.) + floor(time * 17. + o.z * 9.) * 13., n = 2.2 + min(len, 14.) * .55, x = u.x * n, k = min(1., e / (.12 * len + .05)), p = path(x, s) * k * .8,
			steep = length(vec2(1., (path(x + .01, s) - path(x - .01, s)) * .8 * k * o.x * n / (.02 * len))), t = .011 + o.x * .012 + o.w * .002, v = abs(u.y - p) * o.x, d = v / (steep * t);
		i = exp(-d * d) * 1.5 + exp(-d * d * .09) * exp(-v * v * 30.) * .4 + exp(-v * v * 16.) * .1;
		for (float b = 0.; b < 3.; b++) {
			float a = .08 + .62 * rnd(b, s + 21.), f = (u.x - a) / (.14 + .3 * rnd(b, s + 22.));
			if (f < 0. || f > 1.) continue;
			float g = path(a * n, s) * k * .8 + f * (rnd(b, s + 23.) - .5) * 2.1 + path(x * 1.9 + b * 9., s + 31. + b) * .5 * f, m = abs(u.y - g) * o.x / t;
			i += (exp(-m * m * 1.6) + exp(-m * m * .1) * .16) * (1. - f * f) * .75;
		}
		i *= smoothstep(1., .75, y) * (.55 + .9 * rnd(3., s)) * cap;
		c = tone * (1. + smoothstep(1.2, 0., d) * 2.4);
	} else if (o.y < 3.5) { // light that streams from start to end
		float n = vn2(vec2(u.x * len * 1.6 - time * 7. + o.z * 20., u.y * 1.3 + o.z * 5.));
		i = exp(-y * y * 4.) * (.25 + 1.5 * smoothstep(.42, .72, n)) * cap;
	} else if (o.y > 4.5) { // the light of a lamp in dusty air: fainter where it gets wider
		float r = cone.y / cone.x;
		y = abs(r);
		i = exp(-y * y * 2.6) * smoothstep(1., .55, y) * pow(1. - u.x * .8, 1.5) * smoothstep(1., .86, u.x) * (.5 + .9 * vn2(vec2(u.x * len * .8 - time * .25, r * .9 * u.x + time * .12)));
	} else i = smoothstep(1., .4, y);
	ALBEDO = c * i * o.w;
}

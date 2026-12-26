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
	float w = kind > 1.5 && kind < 2.5 ? max(h.x * 3., .34) : h.x * (kind > 4.5 ? mix(.14, 1., x) : kind > 3.5 ? 1. : 2.6);
	vec3 p = mix(a, b, x) + d * (x * 2. - 1.) * (kind > 3.5 || (kind > 1.5 && kind < 2.5) ? 0. : w * .5) + s * VERTEX.y * w;
	u = vec2(x, VERTEX.y);
	cone = vec2(w, VERTEX.y * w);
	o = vec4(w, kind, h.z, INSTANCE_CUSTOM.x);
	VERTEX = (VIEW_MATRIX * vec4(p, 1.)).xyz;
}
float path(float x, float s) { return (vn2(vec2(x * 1.7 + s * 31., s * 9.)) - .5) * 1.9 + (vn2(vec2(x * 6.1 + s * 17., s * 5. + 3.)) - .5) * .9; }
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
	} else if (o.y < 2.5) { // lightning: a path of noise that jumps, and one that branches off
		float s = o.z + floor(time * 22.) * .137, k = sin(min(1., e / max(.3, len * .25)) * 1.5708), x = u.x * len, p = path(x, s) * k,
			q = p + path(x * 1.6 + 5., s + .4) * k * smoothstep(.15, .7, fract(u.x * 1.7 + s)), r = .055 + .02 * vn2(vec2(x * 3., s * 7.));
		i = r / (abs(u.y - p) + .018) * .5 + r * .45 / (abs(u.y - q) + .03) * .4;
		i *= smoothstep(1., .7, y);
		c = tone * (1. + smoothstep(.06, 0., abs(u.y - p)) * 2.4);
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

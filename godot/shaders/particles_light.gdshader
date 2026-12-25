// Particles that are light: glow, streak, muzzle flash, ring, cut. Instance: place and size in the transform, see Particles.cs
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, skip_vertex_transform, fog_disabled, cull_disabled;
varying flat vec4 color;
varying flat vec4 k; // k: kind, seed, thickness of a streak, age from 0 to 1
varying flat vec2 dir;
varying vec2 at;
void vertex() {
	color = COLOR;
	k = INSTANCE_CUSTOM;
	vec3 place = MODEL_MATRIX[3].xyz, speed = MODEL_MATRIX[1].xyz;
	float s = MODEL_MATRIX[0].x, turn = MODEL_MATRIX[0].y;
	dir = vec2(cos(turn), sin(turn));
	vec4 m = VIEW_MATRIX * vec4(place, 1.);
	float d = s * .5;
	if (k.x > 2.5 && k.x < 3.5) { // a streak is as long as the way it flies in a short moment
		vec2 f = (VIEW_MATRIX * vec4(speed, 0.)).xy * .025;
		float l = length(f), t = max(s * .25, -m.z * .0008);
		d = l + t;
		dir = l > .001 ? f / l : vec2(1., 0.);
		k.z = t / d;
	}
	at = VERTEX.xy;
	m.xy += VERTEX.xy * d;
	VERTEX = m.xyz;
	// compared a little closer to the eye, so that clouds do not end in a straight line where they touch the ground
	vec4 p = PROJECTION_MATRIX * m, q = PROJECTION_MATRIX * (m + vec4(0., 0., min(s * .4, 1.6), 0.));
	POSITION = vec4(p.xy, q.z / q.w * p.w, p.w);
}
void fragment() {
	vec2 q = at, r = vec2(q.x * dir.x + q.y * dir.y, q.y * dir.x - q.x * dir.y);
	float l = length(q), a;
	vec3 c = color.rgb;
	if (k.x < .5) {
		a = max(0., 1. - l);
		a *= a;
		c *= .8 + a;
	} else if (k.x < 3.5) { // bright at the head, thin at the tail
		float x = r.x * .5 + .5;
		a = max(0., 1. - abs(r.y) / (k.z * (.35 + .65 * x))) * smoothstep(0., .85, x) * smoothstep(1., 1. - k.z, x);
		c = mix(c, vec3(1., .95, .85), a * a * .55) * 1.7;
	} else if (k.x < 4.5) { // muzzle flash: a hot core and uneven rays
		float g = atan(r.y, r.x), n = .5 + .5 * sin(g * 5. + k.y * 40.) * sin(g * 3. - k.y * 17.), e = max(0., 1. - l / (.35 + .65 * n * n));
		a = min(1., e * e + pow(max(0., 1. - l * 1.8), 2.) * 1.4 + max(0., 1. - abs(r.y) * 16.) * pow(max(0., 1. - abs(r.x)), 2.) * .7);
		c = mix(c, vec3(1., .94, .84), clamp(a * a * .7, 0., .8)) * 1.4;
	} else if (k.x < 6.5) {
		a = smoothstep(.16 * (1. - k.w) + .02, 0., abs(l - .84)) + .12 * smoothstep(.9, .5, l) * l;
		c *= 1.4;
	} else { // a cut: a sickle that runs along its own edge
		float o = length(r + vec2(.42, 0.)), i = length(r + vec2(.78, 0.)), g = atan(r.y, r.x + .42), e = smoothstep(1.32, 1.2, o) * smoothstep(1.34, 1.6, i + .08);
		a = e * smoothstep(1., .2, abs(g) / 1.25) * smoothstep(.0, .25, 1.25 - g - (1. - k.w) * 1.6) * step(l, 1.);
		c = mix(c, vec3(1.), a * .6) * 2.;
	}
	ALBEDO = c;
	ALPHA = clamp(a * color.a, 0., 1.);
}

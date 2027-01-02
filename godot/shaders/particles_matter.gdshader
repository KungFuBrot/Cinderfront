// Particles that are matter and cover what lies behind: fire, smoke, pieces, drops, flames
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, shadows_disabled, skip_vertex_transform, fog_disabled, cull_disabled;
uniform sampler2D atlas : filter_linear_mipmap, repeat_enable; // slope, heat, height; 8 x 8 pictures
varying flat vec4 color;
varying flat vec4 k;
varying flat vec2 dir;
varying vec2 at;
void vertex() {
	color = COLOR;
	k = INSTANCE_CUSTOM;
	vec3 place = MODEL_MATRIX[3].xyz;
	float s = MODEL_MATRIX[0].x, turn = MODEL_MATRIX[0].y;
	dir = vec2(cos(turn), sin(turn));
	vec4 m = VIEW_MATRIX * vec4(place, 1.);
	at = VERTEX.xy;
	m.xy += VERTEX.xy * s * .5;
	VERTEX = m.xyz;
	vec4 p = PROJECTION_MATRIX * m, q = PROJECTION_MATRIX * (m + vec4(0., 0., min(s * .4, 1.6), 0.));
	POSITION = vec4(p.xy, q.z / q.w * p.w, p.w);
}
void fragment() {
	vec2 q = at, r = vec2(q.x * dir.x + q.y * dir.y, q.y * dir.x - q.x * dir.y);
	float l = length(q);
	if (max(abs(r.x), abs(r.y)) > 1.) discard;
	vec4 o;
	if (k.x > 4.5 && k.x < 5.5) { // a piece of something
		float g = atan(r.y, r.x), e = .62 + .2 * sin(g * 3. + k.y * 30.) + .16 * sin(g * 5. - k.y * 50.);
		if (l > e) discard;
		o = vec4(color.rgb * (.55 + .75 * dot(normalize(vec3(q, .8)), normalize(vec3(-.4, .7, .6)))) * color.a, color.a);
	} else if (k.x > 6.5 && k.x < 7.5) { // a drop
		float e = smoothstep(1., .82, l);
		vec3 n = vec3(q, sqrt(max(0., 1. - l * l)));
		float h = dot(n, normalize(vec3(-.45, .75, .5)));
		o = vec4((color.rgb * (.55 + .6 * h) + pow(max(0., h), 18.) * vec3(.9, 1., .8) + color.rgb * pow(l, 4.) * .7) * e * color.a, e * color.a);
	} else {
		float tile = k.x < 1.5 ? floor(k.w * 31.99) : k.x < 2.5 ? 32. + floor(k.y * 15.99) : 48. + floor(k.y * 15.99);
		vec4 t = texture(atlas, (vec2(mod(tile, 8.), floor(tile / 8.)) + .5 + (k.x > 8. ? q : r) * .485) / 8.);
		vec2 n = t.rg * 2. - 1.;
		n = vec2(n.x * dir.x - n.y * dir.y, n.x * dir.y + n.y * dir.x);
		float sh = clamp(.82 + dot(n, vec2(-.55, .85)) * .8, .3, 1.6);
		vec3 c = color.rgb;
		if (k.x < 1.5) { // a fireball: glowing inside, sooty where it has cooled down
			float a = smoothstep(.03, .24, t.a) * color.a, h = t.b;
			// folds are darker and redder, the core goes towards yellow and white
			h *= .45 + .75 * smoothstep(.3, .95, t.a) * min(1., sh);
			vec3 f = mix(c * c * c, c, smoothstep(.35, .9, h)) * (h * h * 2.7 + h * .2) + mix(c, vec3(1., .8, .5), .6) * pow(h, 6.) * 1.5;
			o = vec4((mix(vec3(.045, .038, .034), c * .1, .25) * sh * (1. - h) + f) * a, a * min(1., .5 + (1. - h)));
		} else if (k.x < 2.5) {
			float w = k.w * .45 - .04, a = smoothstep(w, w + .55, t.a) * color.a;
			o = vec4(c * sh * a, a);
		} else { // a tongue of flame
			float w = k.w * .55, a = smoothstep(w, w + .22, t.a) * color.a, h = clamp(t.b * 1.25 - k.w * .5, 0., 1.);
			o = vec4((mix(c * c * c, c, h) * h * 1.9 + vec3(1., .75, .4) * pow(h, 5.) * .9) * a, a * .35);
		}
	}
	if (max(o.a, max(o.r, max(o.g, o.b))) < .004) discard; // many empty layers on top of each other would leave a dark halo
	ALBEDO = o.rgb;
	ALPHA = o.a;
	// the colour already contains the strength, so that fire can also just shine
	ALPHA = max(ALPHA, .004);
	ALBEDO /= ALPHA;
}

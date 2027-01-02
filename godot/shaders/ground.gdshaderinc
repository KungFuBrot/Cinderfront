// The ground of a map. Before the include: LEAN for plain surfaces
#include "res://shaders/common.gdshaderinc"

uniform sampler2D tile_a : filter_linear_mipmap, repeat_enable; // slope, brightness, height
uniform sampler2D tile_b : filter_linear_mipmap, repeat_enable;
uniform sampler2D tile_c : filter_linear_mipmap, repeat_enable;
uniform sampler2D tile_g : filter_linear_mipmap, repeat_enable;
uniform vec3 dark;
uniform vec3 bright;
uniform vec3 second;
uniform vec3 cliff;
uniform vec3 abyss; // darkest and brightest ground, second surface, walls, glow from below
uniform vec3 sky_color : source_color = vec3(.5);
uniform vec3 ground_color : source_color = vec3(.2);
uniform vec3 sun_color : source_color = vec3(1.);
uniform vec3 sun_dir = vec3(0., 1., 0.);
uniform float hemisphere = .48;
uniform float wet = 0.; // rain: the ground darkens, and water stands in the hollows
uniform float clouds = 0.; // shadows that drift over the country
uniform float drift = 0.;
varying vec3 world_pos;
varying vec3 normal0;

void vertex() {
	world_pos = VERTEX;
	normal0 = NORMAL;
}

void fragment() {
	vec4 fw = texture(fow, world_pos.xz / map_size);
	vec3 N0 = normalize(normal0);
	float st = smoothstep(.9, .7, N0.y);
#ifdef LEAN
	float n0 = .5, n1 = texture(tile_a, world_pos.xz * .017).b * .8 + .1, n2 = texture(tile_a, world_pos.zx * .071).a * .8 + .1;
#else
	float n0 = vn(world_pos * .11 + 3.), n1 = vn(world_pos * .35), n2 = vn(world_pos * 1.7);
#endif
	vec2 q = world_pos.xz / 6.5;
	// two shifted copies of the tile, chosen by a slow noise: no repetition catches the eye. One moves on while only the other is seen
	float l = n1 * 7., li = floor(l), odd = mod(li, 2.), lf = smoothstep(.35, .65, l - li);
	vec2 dx = dFdx(q), dy = dFdy(q);
#ifdef LEAN
	vec4 A = texture(tile_a, q);
#else
	vec4 A = mix(textureGrad(tile_a, q + sin(vec2(3., 7.) * (li + odd)), dx, dy), textureGrad(tile_a, q + sin(vec2(3., 7.) * (li + 1. - odd)), dx, dy), mix(lf, 1. - lf, odd));
#endif
	vec3 c = mix(dark, bright, A.b * (.72 + .56 * n1));
#ifndef LEAN
	// the second surface comes through where its height wins, that keeps the border sharp
	vec4 B = texture(tile_b, q.yx * vec2(1.23, -1.23) + .37);
	float w2 = smoothstep(.55, .62, n0 * .7 + n2 * .3 + (B.a - A.a) * .22);
	c = mix(c, mix(dark, second, B.b * (.8 + .4 * n2)), w2);
	A = mix(A, vec4(1. - B.g, B.r, B.b, B.a), w2);
#endif
	c *= (.5 + .5 * smoothstep(.0, .4, A.a)) * (.8 + .1 * world_pos.y);
	vec2 sl = A.rg * 2. - 1.;
	vec3 bumpy = vec3(sl.x, 0., sl.y);
	float gloss = 0.;
	if (st > 0.) {
		bool side = abs(N0.x) > abs(N0.z);
		vec3 gx = dFdx(world_pos) / 5., gy = dFdy(world_pos) / 5.;
		vec4 C = side ? textureGrad(tile_c, world_pos.zy / 5., gx.zy, gy.zy) : textureGrad(tile_c, world_pos.xy / 5., gx.xy, gy.xy);
		vec2 cs = C.rg * 2. - 1.;
		float k = smoothstep(.25, .6, st + (C.a - .5) * .5);
		c = mix(c, mix(dark, cliff, C.b * (.75 + .5 * n1)) * (.45 + .55 * smoothstep(.05, .5, C.a)), k);
		bumpy = mix(bumpy, (side ? vec3(0., cs.y, cs.x) : vec3(cs.x, cs.y, 0.)) * 1.25, k);
	}
	// trodden earth around buildings: flat, oily, with a hard edge of dust
	if (fw.b > .01) {
		float tr = smoothstep(.3, .62, fw.b + (A.a - .5) * .5 + (n2 - .5) * .35) * (1. - st);
		c = mix(c, mix(dark, bright, .12 + .3 * A.b + .25 * n1) * .8, tr * .85);
		bumpy *= 1. - tr * .55;
		gloss = tr * smoothstep(.55, .8, n1 + (n2 - .5) * .4) * .35;
	}
	float grown = 0.;
	if (fw.g > .01) {
		vec4 G = textureGrad(tile_g, q * 1.35, dx * 1.35, dy * 1.35);
		grown = smoothstep(.42, .56, fw.g + (G.a - A.a) * .45 + (n2 - .5) * .3) * (1. - st);
		// a meadow: deep green, lighter moss in patches, and here and there a small flower
		vec3 cc = mix(vec3(.012, .03, .006), mix(vec3(.09, .25, .045), vec3(.16, .31, .06), smoothstep(.4, .7, n1)), G.b) * (.8 + .4 * n2);
		cc = mix(cc, vec3(.1, .2, .035) * (.5 + .9 * G.a), smoothstep(.62, .72, n0 * .6 + n2 * .4) * .7);
#ifndef LEAN
		vec2 fq = world_pos.xz * 2.6, fi = floor(fq);
		vec3 fh = fract(sin(vec3(dot(fi, vec2(12.9, 78.2)), dot(fi, vec2(39.3, 11.1)), dot(fi, vec2(73.1, 52.7)))) * 4375.5);
		float fd = length(fract(fq) - .25 - fh.xy * .5), fk = step(.955, fh.z) * smoothstep(.42, .5, n1 + fh.x * .2);
		vec3 fc = fh.x < .4 ? vec3(.8, .74, .6) : fh.x < .7 ? vec3(.78, .32, .5) : vec3(.5, .36, .8);
		cc = mix(cc, mix(fc, vec3(.9, .6, .1), smoothstep(.045, .02, fd)), fk * smoothstep(.13, .1, fd));
#endif
		c = mix(c, cc, grown);
		bumpy = mix(bumpy, vec3(G.r * 2. - 1., 0., G.g * 2. - 1.) * 1.2, grown);
	}
	float ash = 0.;
	if (fw.a > .004) {
		ash = smoothstep(.12, .45, fw.a + (A.a - .35) * .4 + (n2 - .5) * .3) * (1. - st);
		c = mix(c, vec3(.012, .011, .012) + vec3(.07, .066, .066) * A.b * A.b, ash * .94);
	}
	vec2 b = min(world_pos.xz, map_size - world_pos.xz);
	c *= smoothstep(0., 4., min(b.x, b.y));
	float puddle = 0.;
	if (wet > .01) {
		puddle = smoothstep(.62, .73, n1 * .62 + (1. - A.a) * .3 + (n2 - .5) * .25) * smoothstep(.95, .995, N0.y) * smoothstep(.3, 1., wet) * (1. - .75 * grown);
		c *= 1. - wet * (.3 + .32 * puddle);
		bumpy *= 1. - .9 * puddle;
	}
	vec3 n = normalize(N0 + bumpy);
	NORMAL = normalize(mat3(VIEW_MATRIX) * n);
	vec3 glow = c * (mix(ground_color, sky_color, n.y * .5 + .5) + rim_color * max(0., dot(n, rim_dir))) * hemisphere;
	if (grown > 0.) glow += vec3(.35, .6, .12) * pow(max(0., n2 - .5) * 2., 3.) * grown * .12 * (.5 + .5 * sin(time * 1.1 + n1 * 14.)); // dew
	// embers, brightest along the edge of the burnt ground
	if (ash > 0.) {
		float hot = smoothstep(.05, .3, fw.a) * smoothstep(.95, .45, fw.a);
		glow += vec3(1., .27, .05) * smoothstep(.07, .0, abs(vn(world_pos * 2.1 + vec3(0., time * .05, 0.)) - .5)) * (hot * 1.3 + ash * .12)
			* smoothstep(.36, .62, n2 * .6 + n1 * .4) * (.6 + .4 * sin(time * 2.3 + n1 * 20.));
	}
	glow += abyss * smoothstep(-.6, -3.4, world_pos.y) * (.35 + n2 * .5);
	if (gloss > 0.) glow += sun_color * gloss * .16 * pow(max(0., dot(NORMAL, normalize(mat3(VIEW_MATRIX) * sun_dir + VIEW))), 42.);
	if (wet > .01) { // the sky in the water, and rings where drops strike
		vec2 rp = world_pos.xz * 2.3, ri = floor(rp), rf = fract(rp) - .5;
		float rh = fract(sin(dot(ri, vec2(12.9, 78.2))) * 4375.5), rt = fract(time * .9 + rh), rd = length(rf);
		float ring = sin((rd - rt * .5) * 42.) * smoothstep(.1, 0., abs(rd - rt * .5)) * (1. - rt) * wet;
		vec3 wn = normalize(mat3(VIEW_MATRIX) * normalize(mix(n, vec3(rf.x * ring * 1.6, 1., rf.y * ring * 1.6), puddle)));
		float fr = pow(1. - clamp(dot(wn, VIEW), 0., 1.), 2.);
		float shine = pow(max(0., dot(wn, normalize(mat3(VIEW_MATRIX) * sun_dir + VIEW))), 50.);
		glow += (sky_color * (.05 + .55 * fr) * hemisphere * 2. + sun_color * shine * .55) * (puddle + .12 * wet) + sky_color * ring * puddle * .12;
	}
	float shade = clouds > .01 ? 1. - .6 * clouds * smoothstep(.4, .62, vn2(world_pos.xz * .085 + vec2(-drift, -drift * .3))) : 1.;
	float s = fow_on ? fw.r : 1.;
	ALBEDO = c * s * shade;
	EMISSION = glow * s * (.45 + .55 * shade);
	ROUGHNESS = 1.;
	SPECULAR = 0.;
}

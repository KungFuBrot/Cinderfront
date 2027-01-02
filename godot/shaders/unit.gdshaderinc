// Units, buildings, plants and stones. One mesh per model, all joints of all instances lie in one texture, three texels per joint.
// Before the include: FLESH for living skin, LEAN for plain surfaces.
#include "res://shaders/common.gdshaderinc"

#include "res://shaders/bones.gdshaderinc"
uniform float rain_wet = 0.; // rain runs down on everybody
uniform sampler2D wear_tex : filter_linear_mipmap, repeat_enable; // red scratches, green dirt, blue cloth, alpha pores
const vec4 AVERAGE = vec4(.513, .464, .404, .588); // of wear_tex
uniform vec4 fires[6]; // the strongest fires nearby: place and reach
uniform vec3 fire_colors[6];
const int LAMPS = 3;
uniform vec4 lamps[LAMPS]; // searchlights: where they hang, how long their light is
uniform vec4 lamp_rays[LAMPS]; // where they point, how wide the light is at its end
uniform vec3 lamp_colors[LAMPS];
uniform vec3 sky_color : source_color = vec3(.5);
uniform vec3 ground_color : source_color = vec3(.2);
uniform float hemisphere = .48;
// Matches between people: bands on the body and everything that carries the colour of its side shine in it. A band is a box around the
// resting body, the side counted from the middle: x from and to, y from and to; z from and to for both
uniform bool signals = false;
instance uniform vec4 band_a;
instance uniform vec4 band_b;
instance uniform vec4 band_z;

varying flat vec4 fx; // height above which it is cut off, flash, mode, seed
varying flat vec3 team;
varying vec4 mat; // metal, or below zero cloth and skin; roughness; glow; team tint, or below zero a kind of light
varying vec3 tint;
varying vec3 world_pos;
varying vec3 local_pos;
varying vec3 local_normal;
varying vec3 fire_light;

void vertex() {
	// the instance transform does not hold a transform, but eight numbers, see Batch.Put
	int base = int(MODEL_MATRIX[0].x + .5);
	fx = vec4(MODEL_MATRIX[0].yz, MODEL_MATRIX[1].xy);
	team = vec3(MODEL_MATRIX[1].z, MODEL_MATRIX[2].xy);
	ivec4 b = ivec4(CUSTOM1 * 255. + .5);
	mat = vec4(CUSTOM0.x * 2. - 1., CUSTOM0.y, CUSTOM0.z * 2.5, CUSTOM0.w * 6. - 5.);
	tint = COLOR.rgb * COLOR.rgb;
	local_pos = VERTEX;
	local_normal = NORMAL;
	mat4 S;
	vec3 p = VERTEX;
#ifdef FLESH
	float wob = MODEL_MATRIX[2].z, w = max(wob, 1e-5);
	S = joint(base + b.x) * CUSTOM2.x;
	if (CUSTOM2.y > 0.) S += joint(base + b.y) * CUSTOM2.y;
	if (CUSTOM2.z > 0.) S += joint(base + b.z) * CUSTOM2.z;
	if (CUSTOM2.w > 0.) S += joint(base + b.w) * CUSTOM2.w;
	S /= CUSTOM2.x + CUSTOM2.y + CUSTOM2.z + CUSTOM2.w;
	// living skin is never still
	p += NORMAL * (sin(time * 2.1 + fx.w * 40. + p.x * 3.1 / w * .03) + .6 * sin(time * 3.7 + p.y * 4.3 / w * .03 + fx.w * 17.)
		+ .4 * sin(time * 5.3 + p.z * 5.1 / w * .03)) * wob * .5;
#else
	S = joint(base + b.x);
#endif
	world_pos = (S * vec4(p, 1.)).xyz;
	vec3 n = normalize(mat3(S) * NORMAL);
	fire_light = vec3(0.);
	for (int i = 0; i < 6; i++) {
		vec3 d = fires[i].xyz - world_pos;
		float l = length(d), a = max(0., 1. - l / max(fires[i].w, .01));
		fire_light += fire_colors[i] * a * a * (.3 + .7 * max(0., dot(n, d / max(l, .01))));
	}
	// whoever stands in the cone of a searchlight is lit by it, on the side that faces the lamp
	for (int i = 0; i < LAMPS; i++) {
		if (lamps[i].w <= 0.) continue;
		vec3 d = world_pos - lamps[i].xyz, ray = lamp_rays[i].xyz;
		float along = dot(d, ray), k = along / lamps[i].w;
		if (k < .02 || k > 1.3) continue;
		float off = length(d - ray * along) / (lamp_rays[i].w * mix(.14, 1., min(k, 1.)));
		fire_light += lamp_colors[i] * smoothstep(1.25, .55, off) * smoothstep(1.3, 1., k) * (.3 + .7 * max(0., dot(n, -normalize(d))));
	}
	VERTEX = (VIEW_MATRIX * vec4(world_pos, 1.)).xyz;
	NORMAL = mat3(VIEW_MATRIX) * n;
}

// The pattern is laid on from the side the surface faces, so it never smears along a wall
vec2 face(vec3 v, vec3 a) { return a.y > max(a.x, a.z) ? v.xz : a.x > a.z ? v.zy : v.xy; }

#ifdef FLESH
const float DENT = .35; // bodies have many small triangles, on which deep dents would look like grit
#else
const float DENT = .8;
#endif

void fragment() {
	float edge = fx.x - world_pos.y;
	// what is being built comes plate by plate, not as if a curtain was lifted
	if (fx.x < 900. && fx.z < .2) edge -= .75 * fract(sin(dot(floor(local_pos * vec3(3.3, 3.7, 3.3) + .5), vec3(12.9, 78.2, 37.7))) * 4375.5);
	if (edge < 0.) discard;
	bool frame = fx.z > 6.5;
	if (frame) { // only the frame: beams along the lines of a grid, above the height that is finished
		vec3 q = abs(fract(local_pos * 1.5 + .5) - .5) + step(vec3(.62), abs(local_normal)) * 9.;
		if (world_pos.y < fx.y || min(q.x, min(q.y, q.z)) > .06) discard;
	}
#ifdef DEPTH
	ALBEDO = vec3(0.);
	ALPHA = 0.;
#else
	// plans of light are only half there: in fine stripes that lie in the world, not in the pixels
	if (fx.z > 5.5 && !frame && fract(world_pos.y * 8. - time * .7) > .3) discard;
	vec3 c = tint, lx = dFdx(local_pos), ly = dFdy(local_pos), la = abs(local_normal);
	float track = 0.;
	if (mat.w < -4.5) { // links of a track: forward on top, back below, down at the front
		float q = (la.x > .72 ? -sign(local_normal.x) * local_pos.y : sign(local_normal.y) * local_pos.x) - fx.w;
		q = fract(q * 6.5);
		track = smoothstep(0., .1, q) * smoothstep(.62, .52, q);
		c *= .45 + track * 1.5;
	}
#ifdef LEAN
	vec4 w1 = vec4(.3, .5, .5, .5), w2 = vec4(.3, .5, .5, .5);
#else
	vec2 f0 = face(local_pos, la), fx0 = face(lx, la), fy0 = face(ly, la);
	float fine = mat.x < -.9 ? 4.6 : 1.7; // cloth is woven finely
	vec4 w1 = textureGrad(wear_tex, f0 * .42, fx0 * .42, fy0 * .42), w2 = textureGrad(wear_tex, f0 * fine, fx0 * fine, fy0 * fine);
	// a pattern finer than the pixels would only sparkle: from further away its average remains
	float grain = max(length(lx), length(ly));
	w1 = mix(w1, AVERAGE, smoothstep(.007, .02, grain));
	w2 = mix(w2, AVERAGE, smoothstep(.0016, .0046, grain * fine / 1.7));
#endif
	// nobody at work: the lights go down
	float nap = fx.z < .5 ? fx.z * 2.2 : 0.;
	c *= mat.z > .9 ? 1. - .8 * nap : 1. - .12 * nap;
	float grime = w1.y * .6 + w2.y * .4, kind = -mat.x, clean = smoothstep(.2, .4, kind), worn = smoothstep(.84, .95, kind), metal = step(.3, mat.x);
	// what is polished also stays clean
	w1.y = mix(.5, w1.y, smoothstep(.3, .62, mat.y));
	w1.x = mix(.5, w1.x, smoothstep(.3, .42, mat.y));
	grime = mix(.5, grime, smoothstep(.25, .6, mat.y));
	if (mat.z < 1.) c *= mix(mix(.66 + grime * .6, .86 + w2.w * .14 + grime * .2, 1. - metal), mix(.93 + w2.w * .12, .74 + grime * .3 + w2.z * .16, worn), clean);
#ifdef FLESH
	c *= mix(vec3(1.), team, smoothstep(.12, .6, mat.w));
	float wet = mix(grime, .55, clean), vein = 0.;
#ifndef LEAN
	if (mat.z < 1. && metal < .5 && clean < 1.) {
		vein = smoothstep(.05, .0, abs(vn(local_pos * 3.4 + local_pos.yzx * 1.3 + wet * .25) - .5)) * smoothstep(.42, .62, vn(local_pos.yzx * 2.3 + 7.)) * (1. - clean);
		float red = smoothstep(-.02, .03, c.r - c.g); // no blood in what is green
		vein *= red;
		c = mix(c, c * vec3(.55, .12, .16), vein * .85);
		c *= mix(mix(vec3(.6, .66, .5), vec3(.62, .5, .48), red), vec3(1.12, 1., .92), mix(wet, .75, clean));
	}
#endif
#else
	c *= mix(vec3(1.), team, max(0., mat.w));
#endif
	float sign_on = 0.;
	if (signals) {
		vec3 q = vec3(local_pos.xy, abs(local_pos.z));
		vec4 a = step(vec4(band_a.xz, band_z.x, 0.), vec4(q, 0.)) * step(vec4(q, 0.), vec4(band_a.yw, band_z.y, 0.));
		vec4 b = step(vec4(band_b.xz, band_z.z, 0.), vec4(q, 0.)) * step(vec4(q, 0.), vec4(band_b.yw, band_z.w, 0.));
		sign_on = max(a.x * a.y * a.z, b.x * b.y * b.z);
		c = mix(c, team, sign_on);
		sign_on = max(sign_on, max(0., mat.w) * .55);
	}
	// seams between plates, scratches down to the bare metal
	float seam = 0.;
#ifndef LEAN
	if (metal > .5 && mat.z < .9) {
		vec3 cq = local_pos * vec3(5.2, 6.4, 5.2) + .31, cf = abs(fract(cq) - .5), ci = floor(cq);
		float pw = fwidth(cq.x) + fwidth(cq.y) + fwidth(cq.z);
		seam = (smoothstep(.47 - pw * .3, .5, cf.x) * step(.45, fract(sin(dot(ci.yz, vec2(12.9, 78.2))) * 437.5))
			+ smoothstep(.47 - pw * .3, .5, cf.y) * step(.5, fract(sin(dot(ci.xz, vec2(39.3, 11.1))) * 437.5))) * smoothstep(.5, .12, pw);
		seam = min(seam, 1.);
		c = c * (1. - seam * .42) + smoothstep(.55, .85, w1.x) * vec3(.045, .045, .05);
	}
	{ // small dents, seams and pores: the surface is bent by the slope of the pattern, so it costs no geometry
		float vein_h = 0.;
#ifdef FLESH
		vein_h = -vein * .3;
#endif
		float h = track * 1.6 + (metal > .5 ? w1.y * .2 + w2.x * .18 - w1.x * .15 - seam * .55
			: mix(w2.w * .5 + w1.w * .5 + vein_h, mix(w2.w * .22, w2.z * .22 + w1.w * .6, worn), clean));
		// 64: phones and some drivers calculate with 16 bits here, and the square of the size of a pixel would be nothing at all
		vec3 qx = dFdx(VERTEX) * 64., qy = dFdy(VERTEX) * 64., r1 = cross(qy, NORMAL), r2 = cross(NORMAL, qx);
		float dt = dot(qx, r1);
		// the closer the pixels, the more of it is to be seen; what lies between them would only be noise
		vec3 gd = sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2) * DENT * smoothstep(.014, .003, grain);
		float gl = length(gd), gm = abs(dt) * .5;
		if (gl > gm) gd *= gm / gl;
		// at the edge of a triangle all this can end in nothing: such a pixel would be black, so it keeps its smooth surface
		vec3 bent = NORMAL - gd / max(gm * 2., 1e-6);
		float bq = dot(bent, bent);
		if (mat.z < 1. && bq > .2 && bq < 4.) NORMAL = bent * inversesqrt(bq);
	}
#endif
	ROUGHNESS = clamp(mat.y + mix((.55 - w2.w) * .5 + (grime - .5) * .2 * clean, (w1.y - .5) * .4 - smoothstep(.55, .85, w1.x) * .2, metal), .16, 1.);
#ifdef LEAN
	METALLIC = 0.; // nothing is mirrored here, so metal has to live on plain light: the purer it is, the darker it looks
	c *= mix(1., mix(1.3, .6, mat.x), metal);
#else
	METALLIC = max(0., mat.x) * (1. - .75 * w1.y * w2.y);
#endif
	if (rain_wet > .01) {
		ROUGHNESS = max(.14, ROUGHNESS * (1. - .42 * rain_wet));
		c *= 1. - .16 * rain_wet * (1. - metal) * step(mat.z, .9);
	}
	float lit = .85 + .15 * sin(time * 3. + fx.w * 6.), how = -mat.w;
	if (how > .5) { // lights that live: blinking, flickering, running upwards, a bad screen
		float ph = time + fx.w * 7.;
		lit = how < 1.5 ? .05 + 1.5 * pow(max(0., sin(ph * 2.6 + floor(dot(local_pos, vec3(1.7, .9, 2.3)) * 1.2))), 10.)
			: how < 2.5 ? .45 + 1.1 * vn(vec3(local_pos.x * 3. + ph * 2., ph * 5., local_pos.z * 3.))
			: how < 3.5 ? .18 + 1.3 * pow(.5 + .5 * sin(local_pos.y * 4.5 - ph * 4.), 5.)
			: (.35 + .9 * step(.35, fract(local_pos.y * 9. - ph * .6))) * (.55 + .6 * step(.5, vn(vec3(floor(ph * 7.) * 3.7, 1., floor(local_pos.x * 5.)))));
	}
	vec3 glow = c * mat.z * lit * (mat.z > .9 ? 1. - .7 * nap : 1.);
	if (frame) c = team * (.7 + .5 * w1.y);
	glow += (c * 3.5 + vec3(.12, .08, .05)) * (frame ? 0. : fx.y) + (c + .015) * fire_light + team * sign_on * .8;
	if (fx.x < 900. && fx.z < .2) glow += team * 3. * smoothstep(.22, 0., edge);
	// burnt out, ghost of a building, cloaked, not switched on yet
	if (fx.z > .5 && fx.z < 1.5) {
		glow *= 0.;
		c = mix(vec3(dot(c, vec3(.33))), c, .4) * vec3(.17, .14, .12);
	}
	if (fx.z > 1.5 && fx.z < 3.5) { // a plan: its own shape and shading, in the colour of yes or no
		vec3 tone = fx.z < 2.5 ? vec3(.12, .85, .3) : vec3(1., .12, .06);
		c = mix(vec3(dot(c, vec3(.33))), c, .35) * (.6 + tone);
		glow = tone * (.1 + .9 * pow(1. - clamp(dot(NORMAL, VIEW), 0., 1.), 2.));
	}
	if (fx.z > 3.5 && fx.z < 4.5) {
		c *= .2;
		glow = vec3(.13, .46, .75) * (.45 + .55 * smoothstep(.45, .6, vn(vec3(local_pos.xy * 6., time * 1.3 + local_pos.z * 6.))));
	}
	float facing = min(abs(dot(NORMAL, VIEW)), 1.); // leaves and locks of fur are seen from behind as well
	if (fx.z > 5.5 && !frame) { // only light: a plan of what is going to be there
		c *= .02;
		glow = team * (.12 + 1.5 * pow(1. - facing, 1.6) + 1.6 * smoothstep(.05, 0., abs(fract(world_pos.y * .3 - time * .4) - .5)));
	}
	// light along the silhouette, and through living skin
	float rim = pow(1. - facing, 3.);
	glow += (c * 1.1 + vec3(.02, .022, .03)) * rim * step(mat.z, 1.);
#ifdef FLESH
	glow += c * vec3(1., .3, .2) * pow(rim, .5) * .35 * (1. - smoothstep(.65, .9, -mat.x)) * step(mat.x, .3);
#endif
	// light from the sky above and the ground below
	vec3 up = (INV_VIEW_MATRIX * vec4(NORMAL, 0.)).xyz;
	glow += c * (1. - METALLIC) * mix(ground_color, sky_color, up.y * .5 + .5) * hemisphere;
	float s = seen(world_pos.xz);
	ALBEDO = c * s;
	SPECULAR = .5 * s;
	EMISSION = glow * s;
#ifdef GHOST
	ALPHA = fx.z < 3.5 ? .5 + .45 * rim : .2 + .7 * sqrt(rim);
#endif
#endif
}

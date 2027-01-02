// Plants and stones: plain light, no reflections. There are thousands of them
shader_type spatial;
render_mode ambient_light_disabled, specular_disabled, diffuse_lambert;
#include "res://shaders/common.gdshaderinc"
uniform sampler2D wear_tex : filter_linear_mipmap, repeat_enable;
uniform bool leafy = true;
uniform vec3 sky_color : source_color = vec3(.5);
uniform vec3 ground_color : source_color = vec3(.2);
uniform float hemisphere = .48;
uniform float gust = 0.; // wind, and how far it has blown
uniform float blow = 0.;
uniform float wet = 0.;
varying vec3 world_pos;
varying vec3 local_pos;
varying vec3 local_normal;
varying vec3 tint;
varying vec3 up;
varying float glow;
uniform vec4 fires[6]; // the same as in unit.gdshaderinc
uniform vec3 fire_colors[6];
varying vec3 fire_light;
void vertex() {
	tint = COLOR.rgb * COLOR.rgb;
	glow = CUSTOM0.z * 2.5;
	local_pos = VERTEX;
	local_normal = NORMAL;
	if (leafy) {
		vec3 o = MODEL_MATRIX[3].xyz;
		float w = sin(time * 1.4 + o.x * .6 + o.z * .9) + .5 * sin(time * 3.1 + o.x);
		w *= min(VERTEX.y, 1. + VERTEX.y * .2);
		float b = min(VERTEX.y, 1. + VERTEX.y * .2) * gust * (.16 + .1 * sin(blow * 5. + o.x * .35 + o.z * .2) + .04 * sin(blow * 17. + o.z));
		VERTEX.x += w * .07 + b;
		VERTEX.z += w * .04 + b * .25;
	}
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	up = normalize(mat3(MODEL_MATRIX) * NORMAL);
	fire_light = vec3(0.);
	for (int i = 0; i < 6; i++) {
		float a = max(0., 1. - length(fires[i].xyz - world_pos) / max(fires[i].w, .01));
		fire_light += fire_colors[i] * a * a * .6;
	}
}
void fragment() {
	vec3 c = tint;
	if (leafy) c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, .72) * 2.1 + .022;
	else {
		vec3 a = abs(local_normal);
		vec4 w = texture(wear_tex, (a.y > max(a.x, a.z) ? local_pos.xz : a.x > a.z ? local_pos.zy : local_pos.xy) * .55);
		c = c * (.85 + w.y * .8 + w.w * .5) + .012;
	}
	c *= 1. - .22 * wet;
	float s = seen(world_pos.xz);
	ALBEDO = c * s;
	EMISSION = (c * glow + c * fire_light + c * (mix(ground_color, sky_color, normalize(up).y * .5 + .5) + rim_color * max(0., dot(normalize(up), rim_dir))) * hemisphere) * s;
	ROUGHNESS = 1.;
	SPECULAR = 0.;
}

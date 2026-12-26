// Plants and stones: plain light, no reflections. There are thousands of them
shader_type spatial;
render_mode ambient_light_disabled, specular_disabled, diffuse_lambert;
#include "res://shaders/common.gdshaderinc"
uniform sampler2D wear_tex : filter_linear_mipmap, repeat_enable;
uniform bool leafy = true;
uniform vec3 sky_color : source_color = vec3(.5);
uniform vec3 ground_color : source_color = vec3(.2);
uniform float hemisphere = .48;
varying vec3 world_pos;
varying vec3 local_pos;
varying vec3 local_normal;
varying vec3 tint;
varying vec3 up;
varying float glow;
void vertex() {
	tint = COLOR.rgb * COLOR.rgb;
	glow = CUSTOM0.z * 2.5;
	local_pos = VERTEX;
	local_normal = NORMAL;
	if (leafy) {
		vec3 o = MODEL_MATRIX[3].xyz;
		float w = sin(time * 1.4 + o.x * .6 + o.z * .9) + .5 * sin(time * 3.1 + o.x);
		w *= min(VERTEX.y, 1. + VERTEX.y * .2);
		VERTEX.x += w * .07;
		VERTEX.z += w * .04;
	}
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
	up = normalize(mat3(MODEL_MATRIX) * NORMAL);
}
void fragment() {
	vec3 c = tint;
	if (leafy) c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, .72) * 2.1 + .022;
	else {
		vec3 a = abs(local_normal);
		vec4 w = texture(wear_tex, (a.y > max(a.x, a.z) ? local_pos.xz : a.x > a.z ? local_pos.zy : local_pos.xy) * .55);
		c = c * (.85 + w.y * .8 + w.w * .5) + .012;
	}
	float s = seen(world_pos.xz);
	ALBEDO = c * s;
	EMISSION = (c * glow + c * (mix(ground_color, sky_color, normalize(up).y * .5 + .5) + rim_color * max(0., dot(normalize(up), rim_dir))) * hemisphere) * s;
	ROUGHNESS = 1.;
	SPECULAR = 0.;
}

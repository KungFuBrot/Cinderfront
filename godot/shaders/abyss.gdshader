// The abyss: a glowing flood under a crust that drifts and breaks
shader_type spatial;
render_mode unshaded, shadows_disabled;
#include "res://shaders/common.gdshaderinc"
uniform sampler2D crust : filter_linear_mipmap, repeat_enable;
uniform vec3 abyss;
varying vec3 world_pos;
void vertex() { world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }
void fragment() {
	float a = vn(vec3(world_pos.xz * .5, time * .1)), b = vn(vec3(world_pos.xz * 1.6 + a * 2., time * .16));
	vec2 q = world_pos.xz / 7. + vec2(time * .006, a * .12);
	float h = texture(crust, q).a * .6 + texture(crust, q * 2.3 + .4).a * .4, hot = smoothstep(.62, .18, h + (a - .5) * .9);
	ALBEDO = (abyss * (.02 + hot * hot * (1.1 + b * 2.2)) + vec3(.012) * h) * seen(world_pos.xz);
}

// Sparks and seeds in the air around the camera
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, skip_vertex_transform, fog_disabled, cull_disabled;
uniform float time;
uniform vec3 around;
uniform vec3 tone : source_color;
varying flat float a;
varying vec2 at;
void vertex() {
	vec3 p = MODEL_MATRIX[3].xyz, b = vec3(46., 13., 40.);
	vec3 q = p * b + vec3(time * (.8 + p.y), -time * .35 * (p.x - .6), sin(time * .4 + p.x * 30.) * 1.2), w = mod(q - around, b) - b * .5 + around;
	w.y = mod(q.y, b.y) + .5;
	vec4 m = VIEW_MATRIX * vec4(w, 1.);
	m.xy += VERTEX.xy * (.02 + .04 * p.z);
	at = VERTEX.xy;
	VERTEX = m.xyz;
	a = .35 + .35 * sin(time * 2. + p.x * 60.);
}
void fragment() { ALBEDO = tone * a * smoothstep(1., 0., length(at)) * .7; }

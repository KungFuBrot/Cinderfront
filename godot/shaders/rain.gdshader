// Rain around the camera: every drop falls through a box that goes with the picture, and comes in again at the top
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, shadows_disabled, skip_vertex_transform, fog_disabled, cull_disabled;
uniform float time;
uniform vec3 around;
uniform float amount = 0.;
uniform vec2 slant = vec2(2., 1.);
uniform float size = 1.;
uniform float bright = 1.;
varying flat float a;
varying vec2 at;
void vertex() {
	vec3 p = MODEL_MATRIX[3].xyz, b = vec3(42., 13., 36.) * size;
	float speed = 24. + 10. * p.x;
	vec3 way = vec3(slant.x, -speed, slant.y), q = p * b + way * time, w = mod(q - around, b) - b * .5 + around;
	w.y = mod(q.y, b.y);
	float len = (.45 + .4 * p.z) * sqrt(size);
	vec4 m = VIEW_MATRIX * vec4(w, 1.);
	vec2 d = (VIEW_MATRIX * vec4(normalize(way), 0.)).xy;
	vec2 n = normalize(vec2(-d.y, d.x));
	// fewer drops: the others have no size
	float on = step(fract(p.x * 7.13 + p.z * 3.7), amount) * step(13. * size, -m.z); // none right in front of the eye
	m.xy += (d * VERTEX.y * len * .5 + n * VERTEX.x * max(.011 * size, -m.z * .0008)) * on;
	at = VERTEX.xy;
	VERTEX = m.xyz;
	a = .3 + .3 * p.y;
}
void fragment() {
	ALBEDO = vec3(.66, .76, .9) * bright;
	ALPHA = a * (1. - at.x * at.x) * smoothstep(1., -.2, at.y) * smoothstep(-1., -.8, at.y);
}

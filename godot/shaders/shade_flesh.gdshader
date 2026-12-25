// Only the shadow of units and buildings: moves the joints and nothing else
shader_type spatial;
render_mode skip_vertex_transform, unshaded;
#define FLESH
uniform highp sampler2D bones : filter_nearest, repeat_disable;
varying flat float cut;
varying float height;
mat4 joint(int i) {
	ivec2 p = ivec2((i * 3) % 1024, (i * 3) / 1024);
	vec4 a = texelFetch(bones, p, 0), b = texelFetch(bones, p + ivec2(1, 0), 0), c = texelFetch(bones, p + ivec2(2, 0), 0);
	return mat4(vec4(a.x, b.x, c.x, 0.), vec4(a.y, b.y, c.y, 0.), vec4(a.z, b.z, c.z, 0.), vec4(a.w, b.w, c.w, 1.));
}
void vertex() {
	int base = int(MODEL_MATRIX[0].x + .5);
	cut = MODEL_MATRIX[0].y;
	ivec4 b = ivec4(CUSTOM1 * 255. + .5);
#ifdef FLESH
	int k = CUSTOM2.y > CUSTOM2.x ? b.y : b.x; // the strongest joint is enough for a shadow
#else
	int k = b.x;
#endif
	vec3 p = (joint(base + k) * vec4(VERTEX, 1.)).xyz;
	height = p.y;
	VERTEX = (VIEW_MATRIX * vec4(p, 1.)).xyz;
	NORMAL = vec3(0., 1., 0.);
}
void fragment() {
	if (height > cut) discard;
	ALBEDO = vec3(0.);
}

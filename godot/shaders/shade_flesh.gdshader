// Only the shadow of units and buildings: moves the joints and nothing else
shader_type spatial;
render_mode skip_vertex_transform, unshaded;
#define FLESH
#include "res://shaders/bones.gdshaderinc"
varying flat float cut;
varying float height;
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

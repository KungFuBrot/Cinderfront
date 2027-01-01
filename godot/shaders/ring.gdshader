// Circles on the ground: selection, targets. A thin line of the same width for every size, with a faint glow towards the inside
shader_type spatial;
render_mode unshaded, depth_draw_never, shadows_disabled, fog_disabled, cull_disabled;
varying vec2 at;
varying flat float radius;
void vertex() {
	at = VERTEX.xz;
	radius = length(MODEL_MATRIX[0].xyz);
}
void fragment() {
	float d = (1. - length(at)) * radius, px = fwidth(d), w = max(.04, px * 1.5); // never thinner than one and a half pixels
	float line = smoothstep(0., px, d) * smoothstep(w + px, w, d);
	ALBEDO = COLOR.rgb;
	ALPHA = max(line * .9, .16 * smoothstep(.22, 0., d) * step(0., d));
}

// Circles on the ground: selection, targets
shader_type spatial;
render_mode unshaded, depth_draw_never, shadows_disabled, fog_disabled, cull_disabled;
void vertex() { COLOR = COLOR; }
void fragment() { ALBEDO = COLOR.rgb; ALPHA = .85; }

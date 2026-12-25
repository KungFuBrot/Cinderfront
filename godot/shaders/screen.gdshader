// Last pass over the finished picture: pressure waves bend the air, and a little sharpening brings out detail
shader_type canvas_item;
uniform sampler2D screen : hint_screen_texture, filter_linear, repeat_disable;
uniform vec4 waves[3]; // middle, radius, strength
uniform int count = 0;
uniform float sharp = .35;
void fragment() {
	vec2 p = SCREEN_UV;
	float aspect = SCREEN_PIXEL_SIZE.y / SCREEN_PIXEL_SIZE.x;
	for (int i = 0; i < count; i++) {
		vec2 w = (SCREEN_UV - waves[i].xy) * vec2(aspect, 1.);
		float l = length(w), x = (l - waves[i].z) / (.012 + waves[i].z * .16);
		if (abs(x) < 2.5) p -= w / max(l, .001) * vec2(1. / aspect, 1.) * exp(-x * x * 1.4) * waves[i].w * .022;
	}
	vec3 c = texture(screen, p).rgb;
	vec2 e = SCREEN_PIXEL_SIZE;
	vec3 around = (texture(screen, p + e * vec2(-.5, -.5)).rgb + texture(screen, p + e * vec2(.5, -.5)).rgb + texture(screen, p + e * vec2(-.5, .5)).rgb + texture(screen, p + e * vec2(.5, .5)).rgb) * .25;
	COLOR = vec4(clamp(c + (c - around) * sharp, 0., 1.), 1.);
}

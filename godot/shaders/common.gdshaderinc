// Shared by everything that lies in the fog of war
uniform sampler2D fow : filter_linear, repeat_disable; // red: how clearly it is seen, green: overgrown, blue: trodden, alpha: burnt
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
uniform float map_size = 100.0;
uniform float time = 0.0;
uniform bool fow_on = true;

float vn(vec3 x) { return texture(noise_tex, (x.xz + x.y * .371) / 32.).r; }
float vn2(vec2 p) { return texture(noise_tex, p / 32.).r; }
float seen(vec2 p) { return fow_on ? texture(fow, p / map_size).r : 1.; }

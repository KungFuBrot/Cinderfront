// All joints of everything that is drawn, three texels each: the rows of a matrix. A row of the texture holds 341 whole joints, see Bones.
// A joint must never run over the edge: what lies outside is read differently by every graphics chip.
uniform highp sampler2D bones : filter_nearest, repeat_disable;
mat4 joint(int i) {
	ivec2 p = ivec2(i % 341 * 3, i / 341);
	vec4 a = texelFetch(bones, p, 0), b = texelFetch(bones, p + ivec2(1, 0), 0), c = texelFetch(bones, p + ivec2(2, 0), 0);
	return mat4(vec4(a.x, b.x, c.x, 0.), vec4(a.y, b.y, c.y, 0.), vec4(a.z, b.z, c.z, 0.), vec4(a.w, b.w, c.w, 1.));
}

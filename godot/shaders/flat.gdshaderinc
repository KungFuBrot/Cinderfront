// Things that lie flat on the ground: moved a little towards the eye, so that they do not flicker in the earth
void near_ground(mat4 projection, mat4 modelview, inout vec3 vertex, out vec4 position) {
	vec4 m = modelview * vec4(vertex, 1.), p = projection * m, q = projection * (m + vec4(0., 0., .45, 0.));
	position = vec4(p.xy, q.z / q.w * p.w, p.w);
}

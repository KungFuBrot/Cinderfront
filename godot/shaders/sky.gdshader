// A small light studio, so that metal has something to reflect. It is never seen itself
shader_type sky;
bool box(vec3 d, vec3 p, vec3 s, inout float best) { // does a ray from the middle hit this lamp first?
	vec3 a = (p - s * .5) / d, b = (p + s * .5) / d, lo = min(a, b), hi = max(a, b);
	float n = max(lo.x, max(lo.y, lo.z)), f = min(hi.x, min(hi.y, hi.z));
	if (n > f || f < 0. || n > best) return false;
	best = n;
	return true;
}
void sky() {
	vec3 d = EYEDIR + 1e-5, c = vec3(.0116, .0103, .0144);
	float t = 1e9;
	if (box(d, vec3(0., 9., 0.), vec3(7., .1, 5.), t)) c = vec3(1., .578, .279) * 9.;
	if (box(d, vec3(9., 2., 2.), vec3(.1, 3., 7.), t)) c = vec3(1., .254, .042) * 5.;
	if (box(d, vec3(-9., 3., -3.), vec3(.1, 4., 6.), t)) c = vec3(.102, .262, 1.) * 5.;
	if (box(d, vec3(0., 3., -9.), vec3(9., 2., .1), t)) c = vec3(.246, .279, .352) * 2.;
	if (box(d, vec3(0., -6., 0.), vec3(20., .1, 20.), t)) c = vec3(.042, .023, .0144);
	COLOR = c;
}

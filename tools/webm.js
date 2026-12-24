// Puts finished video and audio chunks into a WebM file, with an index so that the player can jump.
const num = n => {
  const b = [];
  do { b.unshift(n % 256); n = Math.floor(n / 256); } while (n);
  return b;
};
const size = n => { // length of an element, as short as possible
  let l = 1;
  while (n >= 2 ** (7 * l) - 1) l++;
  const b = num(n + 2 ** (7 * l));
  while (b.length < l) b.unshift(0);
  return b;
};
const float = v => [...new Uint8Array(new Float64Array([v]).buffer)].reverse();
const join = l => {
  const parts = l.map(x => (x instanceof Uint8Array ? x : Uint8Array.from(x))), o = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { o.set(p, at); at += p.length; }
  return o;
};
const el = (id, ...body) => {
  const b = join(body.map(x => (typeof x === 'string' ? new TextEncoder().encode(x) : typeof x === 'number' ? num(x) : x)));
  return join([num(id), size(b.length), b]);
};

// video, audio: [{ t: ms, key, data }], sorted. o: { w, h, d: ms, head: codec data of the audio }
export function webm(video, audio, o) {
  const info = el(0x1549a966, el(0x2ad7b1, 1000000), el(0x4d80, 'Cinderfront'), el(0x5741, 'Cinderfront'), el(0x4489, float(o.d))),
    tracks = el(
      0x1654ae6b,
      el(0xae, el(0xd7, 1), el(0x73c5, 1), el(0x83, 1), el(0x86, 'V_VP9'), el(0xe0, el(0xb0, o.w), el(0xba, o.h))),
      el(
        0xae, el(0xd7, 2), el(0x73c5, 2), el(0x83, 2), el(0x86, 'A_OPUS'), el(0x63a2, o.head), el(0x56aa, 6500000), el(0x56bb, 80000000),
        el(0xe1, el(0xb5, float(48000)), el(0x9f, 2))
      )
    );
  const all = [...video.map(c => ({ ...c, n: 1 })), ...audio.map(c => ({ ...c, n: 2, key: true }))].sort((a, b) => a.t - b.t || a.n - b.n),
    clusters = [];
  for (const c of all) {
    if (!clusters.length || (c.n === 1 && c.key) || c.t - clusters.at(-1).t > 30000) clusters.push({ t: Math.round(c.t), l: [] });
    const C = clusters.at(-1), d = Math.round(c.t) - C.t;
    C.l.push(el(0xa3, [0x80 + c.n, (d >> 8) & 255, d & 255, c.key ? 0x80 : 0], c.data));
  }
  const bodies = clusters.map(c => el(0x1f43b675, el(0xe7, c.t), ...c.l));
  const head = el(0x1a45dfa3, el(0x4286, 1), el(0x42f7, 1), el(0x42f2, 4), el(0x42f3, 8), el(0x4282, 'webm'), el(0x4287, 4), el(0x4285, 2)),
    // the player looks here for the index
    seek = p => el(0x114d9b74, el(0x4dbb, el(0x53ab, [0x1c, 0x53, 0xbb, 0x6b]), el(0x53ac, [0, 0, 0, 0].map((_, i) =>
      (p >> (24 - i * 8)) & 255))));
  const cues = [];
  let at = seek(0).length + info.length + tracks.length;
  clusters.forEach((c, i) => { cues.push(el(0xbb, el(0xb3, c.t), el(0xb7, el(0xf7, 1), el(0xf1, at)))); at += bodies[i].length; });
  const body = join([seek(at), info, tracks, ...bodies, el(0x1c53bb6b, ...cues)]);
  return join([head, num(0x18538067), size(body.length), body]);
}

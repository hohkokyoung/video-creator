// The real sums behind the CNN pictures. The cat is described once as shapes; its pixels are sampled from
// those shapes, and every map on screen (convolution, ReLU, pooling, the learned kernel, softmax) is worked
// out from those pixels. Nothing shown is typed in by hand.

export const N = 24; // the cat picture is N × N pixels
export const C = N - 2; // a 3 × 3 kernel gives a C × C feature map
export const P = C / 2; // 2 × 2 pooling halves it

// Brightness of each part of the picture, 0 (black) to 255 (white).
const V = { back: 120, fur: 200, inner: 160, stripe: 150, muzzle: 235, eye: 30, nose: 80 };

const inTri = (x: number, y: number, t: number[][]) => {
  const side = (a: number[], b: number[]) => (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (y - b[1]);
  const s = [side(t[0], t[1]), side(t[1], t[2]), side(t[2], t[0])];
  return s.every((v) => v >= 0) || s.every((v) => v <= 0);
};
const inEll = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// The cat's shapes, in pixel units. CatPicture (Cnn.tsx) draws the same ones smoothly.
export const CAT = {
  head: { x: 5, y: 8, w: 14, h: 12, r: 3.5 },
  ear: [[5, 12], [6, 3], [11.5, 8.5]],
  earIn: [[6.4, 9], [6.8, 5.2], [9.4, 8.3]],
  eye: { cx: 9, cy: 13.2, rx: 1.35, ry: 1.75 },
  muzzle: { cx: 12, cy: 17.2, rx: 3.2, ry: 2.1 },
  nose: [[11, 15.4], [13, 15.4], [12, 16.8]],
  body: { cx: 12, cy: 26, rx: 7.5, ry: 7.5 },
  stripes: [[10, 8, 1, 2.4], [11.6, 8, 0.8, 3.2], [13, 8, 1, 2.4]],
};
export const mirror = (t: number[][]) => t.map(([x, y]) => [N - x, y]);

const catValue = (x: number, y: number) => {
  const { head: h, eye: e, muzzle: m, body: b } = CAT;
  if (inTri(x, y, CAT.nose)) return V.nose;
  if (inEll(x, y, e.cx, e.cy, e.rx, e.ry) || inEll(x, y, N - e.cx, e.cy, e.rx, e.ry)) return V.eye;
  if (inEll(x, y, m.cx, m.cy, m.rx, m.ry)) return V.muzzle;
  if (CAT.stripes.some(([sx, sy, sw, sh]) => x >= sx && x <= sx + sw && y >= sy && y <= sy + sh)) return V.stripe;
  if (inTri(x, y, CAT.earIn) || inTri(x, y, mirror(CAT.earIn))) return V.inner;
  // Head: a rounded square, so the cheeks are truly vertical edges.
  const dx = Math.max(Math.abs(x - (h.x + h.w / 2)) - (h.w / 2 - h.r), 0);
  const dy = Math.max(Math.abs(y - (h.y + h.h / 2)) - (h.h / 2 - h.r), 0);
  if (Math.hypot(dx, dy) <= h.r) return V.fur;
  if (inTri(x, y, CAT.ear) || inTri(x, y, mirror(CAT.ear))) return V.fur;
  if (inEll(x, y, b.cx, b.cy, b.rx, b.ry)) return V.fur;
  return V.back;
};

export type Grid = number[][]; // [row][col]
const make = (n: number, f: (r: number, c: number) => number): Grid =>
  Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => f(r, c)));

// The cat moved `shift` pixels to the right.
export const pixels = (shift = 0) => make(N, (r, c) => catValue(c + 0.5 - shift, r + 0.5));

export const KERNEL = [-1, 0, 1, -1, 0, 1, -1, 0, 1]; // finds vertical edges, dark on the left
export const at3 = (g: Grid, r: number, c: number) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => g[r + i][c + j]));
export const conv = (g: Grid, k = KERNEL) => make(C, (r, c) => at3(g, r, c).reduce((s, v, i) => s + v * k[i], 0));
export const relu = (g: Grid) => g.map((row) => row.map((v) => Math.max(0, v)));
export const at2 = (g: Grid, r: number, c: number) => [g[r][c], g[r][c + 1], g[r + 1][c], g[r + 1][c + 1]];
export const pool = (g: Grid) => make(P, (r, c) => Math.max(...at2(g, r * 2, c * 2)));

export const softmax = (scores: number[]) => {
  const e = scores.map(Math.exp);
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
};

// A kernel really being learned: it starts random, and gradient descent nudges its nine weights until its
// map matches the vertical-edge map. (In a full network the error comes from the final guess instead.)
export const TRAINING = (() => {
  const g = pixels();
  const want = conv(g);
  const rows: { x: number[]; y: number }[] = [];
  for (let r = 0; r < C; r++) for (let c = 0; c < C; c++) rows.push({ x: at3(g, r, c).map((v) => (v - 150) / 100), y: want[r][c] / 100 });
  let k = [0.7, -0.9, 0.4, 0.8, 0.5, -0.6, -0.3, 0.9, -0.8];
  const steps: { k: number[]; loss: number }[] = [];
  for (let s = 0; s <= 1500; s++) {
    const grad = new Array(9).fill(0);
    let loss = 0;
    rows.forEach(({ x, y }) => {
      const err = x.reduce((sum, v, i) => sum + v * k[i], 0) - y;
      loss += (err * err) / rows.length;
      x.forEach((v, i) => (grad[i] += (2 * err * v) / rows.length));
    });
    steps.push({ k, loss });
    k = k.map((v, i) => v - 0.15 * grad[i]);
  }
  return steps;
})();

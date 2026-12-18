// Cut a logo free from its black background: outside black and big enclosed black areas become see-through.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const [src, out, W, H] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]];
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'in.raw']);
const p = readFileSync('in.raw'), n = W * H, v = new Uint8Array(n), lab = new Int32Array(n), T = 16, BIG = 500;
for (let i = 0; i < n; i++) v[i] = Math.max(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
const bg = new Uint8Array(n), stack = new Int32Array(n); let id = 0, cut = 0;
for (let s = 0; s < n; s++) {
  if (lab[s] || v[s] >= T) continue; id++; let top = 0, edge = false; const cells = []; stack[top++] = s; lab[s] = id;
  while (top) { const i = stack[--top], x = i % W, y = (i / W) | 0; cells.push(i); if (!x || !y || x === W - 1 || y === H - 1) edge = true;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !lab[j] && v[j] < T) { lab[j] = id; stack[top++] = j; } }
  if (edge || cells.length > BIG) { for (const i of cells) bg[i] = 1; cut++; }
}
// distance to the background, up to 3 pixels, to soften the rim
const d = new Uint8Array(n).fill(9); for (let i = 0; i < n; i++) if (bg[i]) d[i] = 0;
for (let k = 1; k <= 3; k++) for (let i = 0; i < n; i++) if (d[i] > k) { const x = i % W; if ((x > 0 && d[i - 1] === k - 1) || (x < W - 1 && d[i + 1] === k - 1) || (i >= W && d[i - W] === k - 1) || (i < n - W && d[i + W] === k - 1)) d[i] = k; }
const o = Buffer.alloc(n * 4); let x0 = W, x1 = 0, y0 = H, y1 = 0;
for (let i = 0; i < n; i++) {
  let a = bg[i] ? 0 : d[i] <= 3 ? Math.min(1, Math.max(0.25 * d[i], (v[i] - 10) / 45)) : 1;
  o[i * 4] = p[i * 3]; o[i * 4 + 1] = p[i * 3 + 1]; o[i * 4 + 2] = p[i * 3 + 2]; o[i * 4 + 3] = Math.round(a * 255);
  if (a > 0.5) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
}
writeFileSync('out.raw', o); const m = 12, cx = Math.max(0, x0 - m), cy = Math.max(0, y0 - m), cw = Math.min(W, x1 + m) - cx, ch = Math.min(H, y1 + m) - cy;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', 'out.raw', '-vf', `crop=${cw}:${ch}:${cx}:${cy}`, '-c:v', 'libwebp', '-quality', '88', out]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', 'out.raw', '-f', 'lavfi', '-i', `color=0x1f6fd0:s=${W}x${H}`, '-filter_complex', `[1][0]overlay,crop=${cw}:${ch}:${cx}:${cy}`, '-frames:v', '1', 'check.png']);
console.log({ areasCut: cut, size: `${cw}x${ch}` });

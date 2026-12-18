// Weather for hard surfaces: rust, chipped paint, scratches, uneven fading and a bumpy skin, all from the one noise texture.
// It is laid on from three sides in the model's own space, so it sticks to the thing as it moves and never smears.
import { Fn, texture, positionLocal, normalLocal, positionView, normalViewGeometry, vec3, float, abs, pow, mix, smoothstep, cross, dot, normalize, sign, dFdx, dFdy } from 'three/tsl';
import { noiseTexture } from './noise.js';

const tri = (scale) => { const p = positionLocal.mul(scale), w = pow(abs(normalLocal), vec3(4)), t = noiseTexture(); return texture(t, p.yz).mul(w.x).add(texture(t, p.xz).mul(w.y)).add(texture(t, p.xy).mul(w.z)).div(w.x.add(w.y).add(w.z)); };
/** Tilt the surface by a height that only exists in the shader. scale is how deep the relief is, in world units. */
const relief = Fn(([h, scale]) => {
  const dx = dFdx(positionView), dy = dFdy(positionView), n = normalViewGeometry, r1 = cross(dy, n), r2 = cross(n, dx), det = dot(dx, r1);
  return normalize(n.mul(abs(det)).sub(r1.mul(dFdx(h)).add(r2.mul(dFdy(h))).mul(sign(det)).mul(scale)));
});

/**
 * Give a material its age. paint, rough and metal are what it is when new; glow marks lights, which stay clean.
 * rust: 0 none, 1 a machine left out in the rain. bump: depth of the relief. groove: extra height to cut in (panel lines and the like).
 */
export function weather(mat, { paint, rough = float(0.5), metal = float(0.4), glow = float(0), rust = 1, bump = 1, groove = null, size = 1 }) {
  const big = tri(0.13 / size).toVar(), fine = tri(0.37 / size).toVar(), clean = smoothstep(0, 0.05, glow).oneMinus();
  const patch = smoothstep(0.575, 0.69, big.r.mul(0.72).add(fine.r.mul(0.28)).add((rust - 1) * 0.09)).mul(Math.min(1, rust * 2)).mul(clean).toVar();
  const chip = smoothstep(0.6, 0.8, fine.b).mul(smoothstep(0.35, 0.6, big.g)).mul(patch.oneMinus()).mul(clean).mul(Math.min(1, rust * 1.5 + 0.25));
  const scratch = smoothstep(0.88, 0.97, fine.g).mul(smoothstep(0.45, 0.7, big.b)).mul(clean).mul(0.5);   // a few light scuffs, only here and there
  const rustCol = mix(vec3(0.085, 0.035, 0.018), vec3(0.3, 0.115, 0.035), fine.a.mul(0.7).add(big.a.mul(0.3)));
  const faded = paint.mul(mix(0.86, 1.1, big.r).mul(mix(0.95, 1.05, fine.a)));                 // paint that has seen sun and soot
  const bare = mix(mix(faded, faded.mul(1.35).add(0.04), scratch), vec3(0.36, 0.38, 0.41), chip.mul(0.5));
  mat.colorNode = mix(bare, rustCol, patch.mul(0.72));
  mat.roughnessNode = mix(mix(rough, 0.28, chip.add(scratch).min(1)), 0.94, patch);
  mat.metalnessNode = mix(mix(metal, 0.7, chip.mul(0.7)), 0.1, patch);
  let h = fine.r.mul(0.45).add(fine.a.mul(0.25)).add(patch.mul(fine.b.mul(0.6).add(0.25))).sub(chip.mul(0.35)); if (groove) h = h.add(groove);
  mat.normalNode = relief(h.mul(clean), 0.02 * bump * size);     // kept shallow: it should catch the light, not shout
  return mat;
}

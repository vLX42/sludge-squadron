// Sunlight on the river bed, bent by the same waves you see on the surface.
// Adapted from caustics.js in Sierra Water by Rehan (MIT, see CREDITS.md): WebGL to TSL, our wave fields,
// and the wake and blast ripples added.
//
// Follow the sunbeam from a point on the bed back to where it entered the water, then measure how much the
// waves there squeeze or spread a small patch of light. A squeezed patch is a bright line.
import { Fn, If, vec2, float, texture, dot, inverseSqrt, smoothstep } from 'three/tsl';
import { SIM_SIZE, CELL } from './simulation.js';

const AIR_TO_WATER = 0.7502;

export function createCaustics({ sim, sunDir }) {
  const cosT = Math.sqrt(1 - AIR_TO_WATER ** 2 * (1 - sunDir.y ** 2));
  const r = vec2(sunDir.x * AIR_TO_WATER / cosT, sunDir.z * AIR_TO_WATER / cosT);   // sideways travel per metre of depth
  const BEND = 1 - AIR_TO_WATER * sunDir.y / cosT;                                  // extra travel per unit of wave slope
  const project = (n) => n.add(r.mul(dot(n, r)));
  const waves = (q) => texture(sim.broad.tex, q.div(sim.broad.size)).level(0).yz.add(texture(sim.fine.tex, q.div(sim.fine.size)).level(0).yz);
  const height = (q) => texture(sim.tex, q.sub(sim.origin).div(SIM_SIZE)).level(0).x;

  /** Brightness of direct sun at bed point p, depth metres down. 1 = flat water. */
  return Fn(([p, depth]) => {
    const light = float(1).toVar();
    If(depth.greaterThan(0.03), () => {
      const travel = depth.min(1.9).mul(BEND).toVar();
      const q = p.add(r.mul(depth)).toVar();
      q.subAssign(project(waves(q)).mul(travel));

      const span = depth.mul(0.05).add(0.07).toVar(), ex = vec2(span, 0), ez = vec2(0, span);
      const x = waves(q.add(ex)).sub(waves(q.sub(ex))).div(span.mul(2)).toVar();
      const z = waves(q.add(ez)).sub(waves(q.sub(ez))).div(span.mul(2)).toVar();

      const e = CELL * 1.5, c = height(q).mul(2).toVar();
      const hxx = height(q.add(vec2(e, 0))).add(height(q.sub(vec2(e, 0)))).sub(c).div(e * e);
      const hzz = height(q.add(vec2(0, e))).add(height(q.sub(vec2(0, e)))).sub(c).div(e * e);
      x.addAssign(vec2(hxx, 0)); z.addAssign(vec2(0, hzz));

      const a = project(x).mul(travel).toVar(), b = project(z).mul(travel).toVar();  // patch = I + [a, b]
      const trace = a.x.add(b.y), strain = dot(a, a).add(dot(b, b)).toVar();
      const J = trace.add(1).add(a.x.mul(b.y)).sub(a.y.mul(b.x)).toVar();
      const sigma = travel.mul(0.12).add(0.26), v = sigma.mul(sigma).toVar();        // blur from waves too small to follow
      const opening = v.add(1).mul(inverseSqrt(J.mul(J).add(v.mul(trace.mul(2).add(2).add(v).add(strain.mul(1.35))))));
      light.assign(opening.sub(1).mul(smoothstep(0.03, 0.4, depth)).mul(smoothstep(5.5, 1.5, depth)).add(1));
    });
    return light;
  });
}

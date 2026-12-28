import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import type { Oyster } from './oysters';

const { sin, cos, atan2, hypot, max, PI } = Math;
const mix = THREE.MathUtils.lerp;
/** Like the one in three.js, but it can also go down, from a high `a` to a low `b`. */
const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const perlin = new ImprovedNoise();

type Point = [x: number, y: number, z: number];

/** A round grid of points, from the middle (d = 0) to the edge (d = 1). */
function grid(
  rings: number,
  sides: number,
  up: boolean,
  at: (d: number, angle: number) => { point: Point; color: THREE.Color },
) {
  const points: number[] = [];
  const colors: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j <= sides; j++) {
      const { point, color } = at(i / rings, ((j % sides) / sides) * 2 * PI);
      points.push(...point);
      colors.push(color.r, color.g, color.b);
      if (i === rings || j === sides) continue;
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      if (up) faces.push(a, b, b + 1, a, b + 1, a + 1);
      else faces.push(a, b + 1, b, a, a + 1, b + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(points, 3),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  // The first and the last side are the same line, so they share their normals.
  const normals = geometry.attributes.normal;
  for (let i = 0; i <= rings; i++) {
    const a = i * (sides + 1);
    const b = a + sides;
    const sum = new THREE.Vector3(
      normals.getX(a) + normals.getX(b),
      normals.getY(a) + normals.getY(b),
      normals.getZ(a) + normals.getZ(b),
    ).normalize();
    normals.setXYZ(a, sum.x, sum.y, sum.z);
    normals.setXYZ(b, sum.x, sum.y, sum.z);
  }
  return geometry;
}

/**
 * The parts of one oyster, about two units long. The hinge is at -z and the
 * edges of the two shells meet around y = 0.
 */
export function shell(oyster: Oyster, seed: number) {
  const { width, depth, folds, fold, rough } = oyster;
  const noise = (x: number, z: number, scale: number) =>
    perlin.noise(x * scale + seed * 7.3, seed * 3.1, z * scale - seed * 5.7);

  const reach = (angle: number) => {
    const side = width * (1 + 0.2 * cos(angle));
    const round = 1 / hypot(cos(angle), sin(angle) / side);
    return round * (1 + 0.13 * noise(sin(angle), cos(angle), 1.4));
  };
  const hinge = -reach(PI);

  /** How old this place on the shell is: 0 at the hinge, 1 at the edge. */
  const age = (x: number, z: number) => {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 11; i++) {
      const s = (low + high) / 2;
      const u = x / s;
      const v = (z - hinge) / s + hinge;
      if (hypot(u, v) <= reach(atan2(u, v))) high = s;
      else low = s;
    }
    return high;
  };

  /** The folds run from the hinge to the edge and get deeper on the way. */
  const wave = (x: number, z: number, s: number) =>
    fold *
    s *
    s *
    sin(atan2(x, z - hinge + 0.15) * folds + 2.5 * noise(x, z, 1.1));

  const tint = new THREE.Color(oyster.tint);
  const dark = tint.clone().multiplyScalar(0.22);
  const pale = tint.clone().lerp(new THREE.Color(0xf3ecdc), 0.65);
  const plum = new THREE.Color(0x40303f);

  const outside = (top: boolean) =>
    grid(110, 200, top, (d, angle) => {
      const far = d * reach(angle);
      const x = sin(angle) * far;
      const z = cos(angle) * far;
      const s = age(x, z);
      // Every year adds a layer that ends in a thin, broken lip
      const layer = s * 9 + 1.5 * noise(x, z, 2.2) + 0.5 * noise(x, z, 7);
      const lip = layer - Math.floor(layer);
      const edge = lip ** 2 * smooth(lip, 1, 0.68);
      const bumps = 0.35 * noise(x, z, 9) + 0.2 * noise(x, z, 23);
      const out = rough * (edge * (0.5 + s) + bumps) * smooth(d, 1.15, 0.88);
      const high = top ? 0.2 * (1 - d ** 2.2) : -depth * (1 - d ** 2.6);
      const wide = 1 + 0.05 * d * edge;
      const ray =
        0.5 +
        0.5 *
          sin(atan2(x, z - hinge + 0.15) * folds * 1.7 + 4 * noise(x, z, 1.5));
      const color = dark
        .clone()
        .lerp(
          tint,
          smooth(lip + 0.5 * noise(x, z, 5), 0, 0.55) * smooth(lip, 1, 0.85),
        )
        .lerp(pale, smooth(lip, 0.5, 0.75) * smooth(lip, 1, 0.8) * 0.8)
        .lerp(plum, smooth(ray + noise(x, z, 3), 0.75, 1.3) * 0.6);
      return {
        point: [
          x * wide,
          high + wave(x, z, s) + (top ? out + 0.02 : -out - 0.035),
          z * wide,
        ],
        color,
      };
    });

  const floor = (d: number) => -(depth - 0.05) * (1 - d ** 3);
  const pearl = new THREE.Color(0xe9ebe6);
  const inside = (top: boolean) =>
    grid(80, 160, !top, (d, angle) => {
      const far = d * reach(angle);
      const x = sin(angle) * far;
      const z = cos(angle) * far;
      const s = age(x, z);
      const scar = smooth(
        hypot((x - 0.16) / 0.17, (z - 0.02) / 0.2),
        1.15,
        0.9,
      );
      return {
        point: [
          x,
          (top ? 0.13 * (1 - d * d) : floor(d)) +
            wave(x, z, s) +
            0.01 * smooth(d, 0.8, 0.95) * sin(s * 95 + 5 * noise(x, z, 4)),
          z,
        ],
        color: pearl
          .clone()
          .lerp(
            plum,
            max(
              scar * 0.55,
              smooth(d + 0.35 * noise(x, z, 2.6), 0.86, 1.06) * 0.7,
            ),
          ),
      };
    });

  const cream = new THREE.Color(0xd9c9a4);
  const grey = new THREE.Color(0x8f8a78);
  const black = new THREE.Color(0x191816);
  const muscle = new THREE.Color(0xf1e6cd);
  const size = 0.87;
  const flesh = grid(64, 240, true, (d, angle) => {
    const far = d * size * reach(angle) * (1 + 0.03 * sin(angle * 9 + seed));
    const x = sin(angle) * far;
    const z = cos(angle) * far;
    const belly = smooth(hypot(x / (width * 0.62), (z + 0.2) / 0.62), 1, 0.25);
    const knob = smooth(hypot((x - 0.16) / 0.17, (z - 0.02) / 0.2), 1.1, 0.75);
    const frill = smooth(d, 0.66, 0.8) * smooth(d, 1.01, 0.93);
    const ruffle =
      sin(angle * 46 + 9 * noise(x, z, 2.4)) * 0.6 + noise(x, z, 14);
    const gills =
      smooth(d, 0.42, 0.55) *
      smooth(d, 0.76, 0.66) *
      sin(angle * 90 + 4 * noise(x, z, 4));
    const body =
      -depth * 0.5 +
      belly * (0.17 + 0.05 * noise(x, z, 3.5)) +
      knob * 0.05 +
      frill * (0.07 + 0.035 * ruffle) +
      gills * 0.008 +
      0.05 * noise(x, z, 2);
    const rest = floor(d * size) - 0.01;
    return {
      point: [x, mix(body, rest, smooth(d, 0.94, 1)), z],
      color: grey
        .clone()
        .lerp(cream, belly * 0.85 + 0.25 * noise(x, z, 5))
        .lerp(muscle, knob * 0.8)
        .lerp(black, smooth(d + 0.05 * ruffle, 0.72, 0.86) * 0.94),
    };
  });

  const water = grid(8, 96, true, (d, angle) => {
    const far = d * 0.93 * reach(angle);
    return {
      point: [sin(angle) * far, -depth * 0.2, cos(angle) * far],
      color: pearl,
    };
  });

  return {
    hinge,
    cup: outside(false),
    lid: outside(true),
    bowl: inside(false),
    ceiling: inside(true),
    flesh,
    water,
  };
}

/** Numbers that look random and are the same on every visit. */
export const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

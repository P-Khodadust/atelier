import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  type Curve,
  Float32BufferAttribute,
  MathUtils,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Style } from "@/config/options";
import { crownHeightAt, type GemCut } from "./gem-cuts";

/**
 * All sizes are millimetres. The ring stands upright: its axis is z and the stone sits at the top.
 * Vertex colours hold contact shading: metal gets darker where other parts block the light.
 */

/** Width along the finger, thickness, and how square the outside is (2 is a smooth dome). */
export const BANDS: Record<
  Style,
  { top: number; bottom: number; thickness: number; square: number }
> = {
  solitaire: { top: 1.7, bottom: 2.1, thickness: 1.4, square: 2.3 },
  pave: { top: 1.9, bottom: 1.9, thickness: 1.5, square: 3 },
  "three-stone": { top: 1.8, bottom: 2.2, thickness: 1.45, square: 2.3 },
};
/** The inside is almost flat with rounded edges, so that the ring slides over the finger. */
const INSIDE_SQUARE = 3;
/** The widest line of the band, as a share of its thickness from the inside. */
const WAIST = 0.36;

/** Small stones along the upper half of the band. Angles are measured from the top. */
const PAVE = { stone: 1.3, spacing: 1.36, from: 0.14, to: 1.5, rail: 0.24, depth: 0.32 };

/** EU sizes are the inner circumference. */
export const innerRadius = (size: number) => size / (2 * Math.PI);
export const outerRadius = (size: number, style: Style) =>
  innerRadius(size) + BANDS[style].thickness;

export function paveLayout(radius: number) {
  const step = PAVE.spacing / radius;
  const perSide = Math.floor((PAVE.to - PAVE.from) / step);
  const angles = Array.from({ length: perSide }, (_, index) => PAVE.from + (index + 0.5) * step);
  return { stone: PAVE.stone, step, angles, end: PAVE.from + perSide * step };
}

/** Joins rings of points into a tube. Each ring lists its points in the same turning direction. */
function skin(rings: Vector3[][], shades: number[][], closed: boolean): BufferGeometry {
  const across = rings[0].length;
  const gaps = rings.length - (closed ? 0 : 1);
  const positions = new Float32Array(rings.length * across * 3);
  const colors = new Float32Array(positions.length);
  const indices = new Uint32Array(gaps * across * 6);
  for (const [i, ring] of rings.entries()) {
    const next = ((i + 1) % rings.length) * across;
    for (const [j, point] of ring.entries()) {
      const a = i * across + j;
      point.toArray(positions, a * 3);
      colors.fill(shades[i][j], a * 3, a * 3 + 3);
      if (i === gaps) continue;
      const b = next + j;
      const c = next + ((j + 1) % across);
      const d = i * across + ((j + 1) % across);
      indices.set([a, b, d, b, c, d], a * 6);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeVertexNormals();
  return geometry;
}

export function bandGeometry(size: number, style: Style): BufferGeometry {
  const { top, bottom, thickness, square } = BANDS[style];
  const around = style === "pave" ? 512 : 256;
  const across = style === "pave" ? 128 : 64;
  const inner = innerRadius(size);
  const radius = outerRadius(size, style);
  const pave = style === "pave" ? paveLayout(radius) : undefined;

  const rings: Vector3[][] = [];
  const shades: number[][] = [];
  for (let i = 0; i < around; i++) {
    const angle = (i / around) * Math.PI * 2;
    const fromTop = Math.min(angle, Math.PI * 2 - angle);
    const width = bottom + (top - bottom) * ((1 + Math.cos(angle)) / 2) ** 2;
    // The small stones sit in a channel between two thin rails.
    const channel = pave
      ? MathUtils.smoothstep(fromTop, PAVE.from - 0.03, PAVE.from + 0.03) *
        (1 - MathUtils.smoothstep(fromTop, pave.end - 0.03, pave.end + 0.03))
      : 0;

    const ring: Vector3[] = [];
    const shade: number[] = [];
    for (let j = 0; j < across; j++) {
      const turn = (j / across) * Math.PI * 2;
      const outward = Math.sin(turn);
      const power = 2 / (outward > 0 ? square : INSIDE_SQUARE);
      const curve = (value: number) => Math.sign(value) * Math.abs(value) ** power;
      const z = (width / 2) * curve(Math.cos(turn));
      const wall = width / 2 - PAVE.rail;
      const sunk =
        outward > 0 ? channel * (1 - MathUtils.smoothstep(Math.abs(z), wall - 0.05, wall + 0.05)) : 0;
      const distance =
        inner +
        thickness * (WAIST + (outward > 0 ? 1 - WAIST : WAIST) * curve(outward)) -
        PAVE.depth * sunk;
      ring.push(new Vector3(distance * Math.sin(angle), distance * Math.cos(angle), z));
      shade.push(1 - 0.75 * sunk);
    }
    rings.push(ring);
    shades.push(shade);
  }
  return skin(rings, shades, true);
}

/** A wire whose thickness and shading change along its path. */
function wire(
  path: Curve<Vector3>,
  segments: number,
  radius: (t: number) => number,
  shade: (point: Vector3) => number,
  closed = false,
): BufferGeometry {
  const sides = 16;
  const { normals, binormals } = path.computeFrenetFrames(segments, closed);
  const rings: Vector3[][] = [];
  const shades: number[][] = [];
  for (let i = 0; i < segments + (closed ? 0 : 1); i++) {
    const t = i / segments;
    const centre = path.getPointAt(t);
    const size = radius(t);
    rings.push(
      Array.from({ length: sides }, (_, j) => {
        const turn = (j / sides) * Math.PI * 2;
        return centre
          .clone()
          .addScaledVector(normals[i], -Math.cos(turn) * size)
          .addScaledVector(binormals[i], Math.sin(turn) * size);
      }),
    );
    shades.push(Array.from({ length: sides }, () => shade(centre)));
  }
  return skin(rings, shades, closed);
}

/** Distance from the outside of the band up to the girdle of a 1 ct stone. */
export const seatHeight = (cut: GemCut) => cut.pavilionDepth + 0.25;

/** Start and end of the straight parts of each claw, measured from the girdle, for reflections. */
export const clawLines = (cut: GemCut): Vector3[] =>
  cut.prongs.flatMap(([x, z]) => {
    const edge = 1 + 0.18 / Math.hypot(x, z);
    const tip = crownHeightAt(cut, x * 0.79, z * 0.79) + 0.07;
    return [
      new Vector3(x * 0.17, 0.2 - seatHeight(cut), z * 0.17),
      new Vector3(x * edge, -0.3, z * edge),
      new Vector3(x * edge, -0.3, z * edge),
      new Vector3(x * 0.79, tip, z * 0.79),
    ];
  });

export const SIDE_STONE_SCALE = 0.62;

/** Angle from the top of the band at which a side stone sits right next to the centre stone. */
export function sideStoneAngle(cut: GemCut, radius: number, scale: number): number {
  const sideScale = scale * SIDE_STONE_SCALE;
  const reach = cut.halfWidth * (scale + sideScale) * 0.9;
  return Math.asin(Math.min(0.9, reach / (radius + seatHeight(cut) * sideScale)));
}

/** Claws and gallery rail for a 1 ct stone. The origin is on the outside of the band. */
export function headGeometry(cut: GemCut): BufferGeometry {
  const girdleY = seatHeight(cut);
  const at = ([x, z]: readonly [number, number], share: number, y: number, outward = 0) => {
    const scale = share + outward / Math.hypot(x, z);
    return new Vector3(x * scale, y, z * scale);
  };
  // Metal below the stone sits in its shadow.
  const shade = ({ y }: Vector3) => MathUtils.mapLinear(MathUtils.clamp(y, 0, girdleY), 0, girdleY, 0.7, 1);

  const claws = cut.prongs.map((point) => {
    const onCrown = (share: number, lift: number) =>
      at(point, share, girdleY + crownHeightAt(cut, point[0] * share, point[1] * share) + lift);
    const path = new CatmullRomCurve3([
      at(point, 0.05, -0.6),
      at(point, 0.17, 0.2),
      at(point, 0.6, girdleY * 0.52, 0.16),
      at(point, 1, girdleY - 0.35, 0.16),
      at(point, 1, girdleY + 0.12, 0.2),
      onCrown(0.91, 0.17),
      onCrown(0.79, 0.07),
    ]);
    // Slim at the base, strongest where it holds the edge, then a fine rounded point.
    const radius = (t: number) => {
      const body = 0.23 + 0.08 * MathUtils.smoothstep(t, 0.3, 0.72);
      const taper = 1 - 0.42 * MathUtils.smoothstep(t, 0.76, 0.97);
      const end = Math.sqrt(1 - MathUtils.clamp((t - 0.94) / 0.06, 0, 1) ** 2);
      return body * taper * end;
    };
    return wire(path, 72, radius, shade);
  });

  const rail = new CatmullRomCurve3(
    cut.girdle.map((point) => at(point, 0.66, girdleY - cut.pavilionDepth * 0.5)),
    true,
    "catmullrom",
    0.2,
  );
  return mergeGeometries([...claws, wire(rail, 120, () => 0.2, shade, true)]);
}

/** One of the tiny beads that hold the pavé stones. */
export function beadGeometry(): BufferGeometry {
  const bead = new SphereGeometry(0.17, 20, 14);
  const white = new Float32Array(bead.getAttribute("position").count * 3).fill(1);
  return bead.setAttribute("color", new Float32BufferAttribute(white, 3));
}

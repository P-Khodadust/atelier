import {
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

/** Width along the finger, thickness, and how square the cross-section is (2 is an ellipse). */
const BANDS: Record<Style, { top: number; bottom: number; thickness: number; square: number }> = {
  solitaire: { top: 1.55, bottom: 2.1, thickness: 1.45, square: 2.2 },
  pave: { top: 1.75, bottom: 1.75, thickness: 1.55, square: 2.9 },
  "three-stone": { top: 1.7, bottom: 2.2, thickness: 1.5, square: 2.2 },
};

/** Small stones along the upper half of the band. Angles are measured from the top. */
const PAVE = { stone: 1.3, spacing: 1.39, from: 0.14, to: 1.5, scallop: 0.08 };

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
  const indices: number[] = [];
  for (let i = 0; i < rings.length - (closed ? 0 : 1); i++) {
    for (let j = 0; j < across; j++) {
      const next = ((i + 1) % rings.length) * across;
      const a = i * across + j;
      const b = next + j;
      const c = next + ((j + 1) % across);
      const d = i * across + ((j + 1) % across);
      indices.push(a, b, d, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  const positions = rings.flat().flatMap((point) => point.toArray());
  const colors = shades.flat().flatMap((shade) => [shade, shade, shade]);
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function bandGeometry(size: number, style: Style): BufferGeometry {
  const { top, bottom, thickness, square } = BANDS[style];
  const around = style === "pave" ? 720 : 256;
  const across = 48;
  const centre = innerRadius(size) + thickness / 2;
  const radius = outerRadius(size, style);
  const pave = style === "pave" ? paveLayout(radius) : undefined;
  const curve = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / square);

  const rings: Vector3[][] = [];
  const shades: number[][] = [];
  for (let i = 0; i < around; i++) {
    const angle = (i / around) * Math.PI * 2;
    const fromTop = Math.min(angle, Math.PI * 2 - angle);
    const width = bottom + (top - bottom) * ((1 + Math.cos(angle)) / 2) ** 2;
    // 0 beside a stone, 1 between two stones: the edge curves in and the metal is shaded there.
    let gap = 0;
    if (pave) {
      const inRow =
        MathUtils.smoothstep(fromTop, PAVE.from, PAVE.from + pave.step) *
        (1 - MathUtils.smoothstep(fromTop, pave.end - pave.step, pave.end));
      gap = (inRow * (1 + Math.cos(((fromTop - PAVE.from) / pave.step) * Math.PI * 2))) / 2;
    }
    const underStone = Math.exp(-(((fromTop * radius) / 2.2) ** 2));

    const ring: Vector3[] = [];
    const shade: number[] = [];
    for (let j = 0; j < across; j++) {
      const turn = (j / across) * Math.PI * 2;
      const outward = Math.sin(turn);
      const distance = centre + (thickness / 2) * curve(outward);
      const outside = MathUtils.smoothstep(outward, 0.2, 0.9);
      const inside = MathUtils.smoothstep(-outward, 0.1, 0.9);
      const scallop = PAVE.scallop * gap * MathUtils.smoothstep(outward, -0.3, 0.7);
      ring.push(
        new Vector3(
          distance * Math.sin(angle),
          distance * Math.cos(angle),
          ((width - scallop) / 2) * curve(Math.cos(turn)),
        ),
      );
      shade.push(1 - 0.5 * underStone * outside - 0.55 * gap * outside - 0.22 * inside);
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

/** Claws and gallery rail for a 1 ct stone. The origin is on the outside of the band. */
export function headGeometry(cut: GemCut): BufferGeometry {
  const girdleY = seatHeight(cut);
  const at = ([x, z]: readonly [number, number], share: number, y: number, outward = 0) => {
    const scale = share + outward / Math.hypot(x, z);
    return new Vector3(x * scale, y, z * scale);
  };
  // Metal below the stone sits in its shadow.
  const shade = ({ y }: Vector3) => MathUtils.mapLinear(MathUtils.clamp(y, 0, girdleY), 0, girdleY, 0.62, 1);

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
      const body = 0.25 + 0.1 * MathUtils.smoothstep(t, 0.3, 0.72);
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
  return mergeGeometries([...claws, wire(rail, 120, () => 0.24, shade, true)]);
}

/** One of the tiny beads that hold the pavé stones. */
export function beadGeometry(): BufferGeometry {
  const bead = new SphereGeometry(0.17, 14, 10);
  const white = new Float32Array(bead.getAttribute("position").count * 3).fill(1);
  return bead.setAttribute("color", new Float32BufferAttribute(white, 3));
}

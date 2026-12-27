import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Style } from "@/config/options";
import type { GemCut } from "./gem-cuts";

/** All sizes are millimetres. The ring stands upright: its axis is z and the stone sits at the top. */

/** Width along the finger, thickness, and how square the cross-section is (2 is an ellipse). */
const BANDS: Record<Style, { top: number; bottom: number; thickness: number; square: number }> = {
  solitaire: { top: 1.7, bottom: 2.3, thickness: 1.7, square: 2.6 },
  pave: { top: 1.9, bottom: 1.9, thickness: 1.7, square: 4 },
  "three-stone": { top: 1.9, bottom: 2.4, thickness: 1.8, square: 2.6 },
};

/** EU sizes are the inner circumference. */
export const innerRadius = (size: number) => size / (2 * Math.PI);
export const outerRadius = (size: number, style: Style) =>
  innerRadius(size) + BANDS[style].thickness;

export function bandGeometry(size: number, style: Style): BufferGeometry {
  const { top, bottom, thickness, square } = BANDS[style];
  const around = 256;
  const across = 40;
  const centre = innerRadius(size) + thickness / 2;
  const curve = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / square);

  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < around; i++) {
    const angle = (i / around) * Math.PI * 2;
    const width = bottom + (top - bottom) * ((1 + Math.cos(angle)) / 2) ** 2;
    for (let j = 0; j < across; j++) {
      const turn = (j / across) * Math.PI * 2;
      const radius = centre + (thickness / 2) * curve(Math.sin(turn));
      positions.push(
        radius * Math.sin(angle),
        radius * Math.cos(angle),
        (width / 2) * curve(Math.cos(turn)),
      );
      const nextI = ((i + 1) % around) * across;
      const nextJ = (j + 1) % across;
      const a = i * across + j;
      const b = nextI + j;
      const c = nextI + nextJ;
      const d = i * across + nextJ;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Distance from the outside of the band up to the girdle of a 1 ct stone. */
export const seatHeight = (cut: GemCut) => cut.pavilionDepth + 0.35;

/** Prongs and gallery rail for a 1 ct stone. The origin is on the outside of the band. */
export function headGeometry(cut: GemCut): BufferGeometry {
  const girdleY = seatHeight(cut);
  const wire = 0.32;
  const at = ([x, z]: readonly [number, number], share: number, y: number, outward = 0) => {
    const length = Math.hypot(x, z);
    const scale = share + outward / length;
    return new Vector3(x * scale, y, z * scale);
  };

  const prongs = cut.prongs.flatMap((point) => {
    const tip = at(point, 0.84, girdleY + cut.crownHeight * 0.72);
    const path = new CatmullRomCurve3([
      at(point, 0.04, -0.6),
      at(point, 0.16, 0.25),
      at(point, 0.62, girdleY * 0.5, wire * 0.5),
      at(point, 1, girdleY - 0.1, wire * 0.75),
      at(point, 0.98, girdleY + cut.crownHeight * 0.4, wire * 0.45),
      tip,
    ]);
    return [
      new TubeGeometry(path, 40, wire, 12),
      new SphereGeometry(wire * 1.08, 16, 12).translate(tip.x, tip.y, tip.z),
    ];
  });

  const railShare = 0.66;
  const rail = new CatmullRomCurve3(
    cut.girdle.map((point) => at(point, railShare, girdleY - cut.pavilionDepth * 0.52)),
    true,
    "catmullrom",
    0.2,
  );
  return mergeGeometries([...prongs, new TubeGeometry(rail, 96, wire * 0.8, 10, true)]);
}

import { type BufferGeometry, Vector3 } from "three";
import { expect, it } from "vitest";
import { crownHeightAt, GEM_CUTS } from "@/components/viewer/geometry/gem-cuts";
import {
  bandGeometry,
  headGeometry,
  innerRadius,
  outerRadius,
  paveLayout,
} from "@/components/viewer/geometry/setting";
import { RING_SIZE, SHAPES, STYLES } from "@/config/options";

/** Positive only when the triangles of a closed surface face outwards. */
function volume(geometry: BufferGeometry): number {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  if (!index) throw new Error("Expected shared vertices.");
  const corner = (i: number) => new Vector3().fromBufferAttribute(position, index.getX(i));
  let sum = 0;
  for (let i = 0; i < index.count; i += 3) {
    sum += corner(i).dot(corner(i + 1).cross(corner(i + 2))) / 6;
  }
  return sum;
}

it.each(STYLES)("builds a %s band that fits the finger", (style) => {
  const band = bandGeometry(54, style);
  const position = band.getAttribute("position");
  const radii = Array.from({ length: position.count }, (_, i) =>
    Math.hypot(position.getX(i), position.getY(i)),
  );
  expect(Math.min(...radii) * 2 * Math.PI).toBeCloseTo(54, 1);
  expect(innerRadius(54) * 2 * Math.PI).toBeCloseTo(54);
  expect(Math.max(...radii)).toBeCloseTo(outerRadius(54, style), 2);
  expect(volume(band)).toBeGreaterThan(0);
});

it.each(SHAPES)("builds a solid setting for the %s cut", (shape) => {
  expect(volume(headGeometry(GEM_CUTS[shape]))).toBeGreaterThan(0);
});

it.each(SHAPES)("rests the claws on the surface of the %s cut", (shape) => {
  const cut = GEM_CUTS[shape];
  expect(crownHeightAt(cut, 0, 0)).toBeCloseTo(cut.crownHeight);
  for (const [x, z] of cut.prongs) {
    const height = crownHeightAt(cut, x * 0.79, z * 0.79);
    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThanOrEqual(cut.crownHeight);
  }
});

it.each([RING_SIZE.min, RING_SIZE.max])("fits pavé stones side by side on size %i", (size) => {
  const radius = outerRadius(size, "pave");
  const { angles, step, stone, end } = paveLayout(radius);
  expect(angles.length).toBeGreaterThan(5);
  expect(2 * radius * Math.sin(step / 2)).toBeGreaterThan(stone);
  expect(Math.max(...angles)).toBeLessThan(end);
});

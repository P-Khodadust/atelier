import { Plane, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { GEM_CUTS, type Facet } from "@/components/viewer/geometry/gem-cuts";
import { SHAPES } from "@/config/options";

const planeOf = ([a, b, c]: Facet) => new Plane().setFromCoplanarPoints(a, b, c);
const isGirdle = (facet: Facet) => Math.abs(planeOf(facet).normal.y) < 0.01;

/** Adds up the area vectors of all facets. They cancel out only if the surface has no gaps. */
function openArea(facets: Facet[]): number {
  const sum = new Vector3();
  for (const facet of facets) {
    for (let i = 2; i < facet.length; i++) {
      sum.add(facet[i - 1].clone().sub(facet[0]).cross(facet[i].clone().sub(facet[0])));
    }
  }
  return sum.length();
}

it("cuts the round brilliant with its 57 facets", () => {
  expect(GEM_CUTS.round.facets.filter((facet) => !isGirdle(facet))).toHaveLength(57);
});

describe.each(SHAPES)("%s cut", (shape) => {
  const { facets, prongs, girdle, crownHeight, pavilionDepth, halfWidth } = GEM_CUTS[shape];
  const points = facets.flat();

  it("is closed", () => {
    expect(openArea(facets)).toBeLessThan(0.01);
  });

  it("is convex with every facet facing outwards", () => {
    for (const facet of facets) {
      const plane = planeOf(facet);
      expect(Math.max(...points.map((point) => plane.distanceToPoint(point)))).toBeLessThan(0.01);
    }
  });

  it("has the size that the setting relies on", () => {
    expect(Math.max(...points.map(({ y }) => y))).toBeCloseTo(crownHeight, 2);
    expect(Math.min(...points.map(({ y }) => y))).toBeCloseTo(-pavilionDepth, 1);
    expect(Math.max(...points.map(({ x }) => x))).toBeCloseTo(halfWidth, 1);
    for (const [x, z] of [...prongs, ...girdle]) {
      const nearest = Math.min(...points.map((point) => Math.hypot(point.x - x, point.z - z)));
      expect(nearest).toBeLessThan(0.6);
    }
  });
});

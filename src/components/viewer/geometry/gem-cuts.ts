import { BufferGeometry, Float32BufferAttribute, Plane, Vector3 } from "three";
import type { Shape } from "@/config/options";

/**
 * Gems are made the way a cutter works: every facet is a plane that slices a block.
 * Sizes are millimetres for a 1 ct stone, seen from above with its length along z.
 * The girdle (the widest line) is at y = 0 and the flat table faces up.
 */

type Point = readonly [x: number, z: number];
export type Facet = Vector3[];

export type GemCut = {
  facets: Facet[];
  /** The cutting planes, for tracing light inside the stone. */
  planes: Plane[];
  /** Points along the girdle for the setting to follow. */
  girdle: Point[];
  /** Where the prongs hold the stone. */
  prongs: Point[];
  halfWidth: number;
  crownHeight: number;
  pavilionDepth: number;
};

const TURN = Math.PI * 2;
/** Half the thickness of the girdle, in millimetres. */
const GIRDLE = 0.06;

const spread = (count: number, offset = 0) =>
  Array.from({ length: count }, (_, index) => ((index + offset) * TURN) / count);

const cutter = (normal: Vector3, through: Vector3) =>
  new Plane().setFromNormalAndCoplanarPoint(normal.normalize(), through);

const table = (height: number) => cutter(new Vector3(0, 1, 0), new Vector3(0, height, 0));

/**
 * A sloping facet that faces along `outward`. It passes `distance` from the axis at `height`,
 * and climbs (or, if negative, drops) by `slope` for every millimetre towards the axis.
 */
function slopingFacet(outward: Vector3, distance: number, height: number, slope: number): Plane {
  const normal = outward.clone().multiplyScalar(Math.abs(slope)).setY(Math.sign(slope));
  return cutter(normal, outward.clone().multiplyScalar(distance).setY(height));
}

/** Keeps the part of a facet that lies behind the cutting plane. */
function slice(facet: Facet, plane: Plane): Facet {
  return facet.flatMap((point, index) => {
    const next = facet[(index + 1) % facet.length];
    const a = plane.distanceToPoint(point);
    const b = plane.distanceToPoint(next);
    const kept = a <= 0 ? [point] : [];
    if ((a <= 0) !== (b <= 0)) kept.push(point.clone().lerp(next, a / (a - b)));
    return kept;
  });
}

function cutFacets(planes: Plane[]): Facet[] {
  return planes
    .map((own) => {
      const isFlat = Math.abs(own.normal.y) > 0.9;
      const side = new Vector3(isFlat ? 1 : 0, isFlat ? 0 : 1, 0).cross(own.normal).setLength(50);
      const up = own.normal.clone().cross(side);
      const middle = own.coplanarPoint(new Vector3());
      const block = [
        middle.clone().sub(side).sub(up),
        middle.clone().add(side).sub(up),
        middle.clone().add(side).add(up),
        middle.clone().sub(side).add(up),
      ];
      return planes
        .filter((plane) => plane !== own)
        .reduce(slice, block)
        .filter((point, index, facet) => point.distanceTo(facet[(index + 1) % facet.length]) > 1e-4);
    })
    .filter((facet) => facet.length > 2);
}

/** The 57-facet brilliant cut, fitted to any smooth outline around the axis. */
function brilliant(outline: (angle: number) => Point, halfWidth: number, prongs: number[]): GemCut {
  const tableShare = 0.56;
  const crownHeight = 0.3 * halfWidth;
  const pavilionDepth = 0.86 * halfWidth;

  const edgeAt = (angle: number) => {
    const [x, z] = outline(angle);
    const [x1, z1] = outline(angle - 1e-3);
    const [x2, z2] = outline(angle + 1e-3);
    const outward = new Vector3(z1 - z2, 0, x2 - x1).normalize();
    return { outward, point: new Vector3(x, 0, z), distance: outward.x * x + outward.z * z };
  };
  // Slopes are relative to the stone's width in that direction, so long stones keep one height.
  const facet = (angle: number, height: number, slope: number, share = 1) => {
    const { outward, distance } = edgeAt(angle);
    // Below the girdle, the ends of long stones stay steep: light falls through shallow facets.
    const run = slope < 0 ? Math.min(distance, 1.12 * halfWidth) : distance;
    return slopingFacet(outward, distance * share, height, slope / run);
  };

  const mains = spread(8);
  const halves = spread(16, 0.5);
  const slopes = [
    table(GIRDLE + crownHeight),
    ...mains.map((angle) => facet(angle, GIRDLE, crownHeight / (1 - tableShare))),
    ...spread(8, 0.5).map((angle) =>
      facet(angle, GIRDLE + crownHeight, 0.4 * halfWidth, tableShare * Math.cos(TURN / 16)),
    ),
    ...halves.map((angle) => facet(angle, GIRDLE, 0.86 * halfWidth)),
    ...mains.map((angle) => facet(angle, -GIRDLE, -pavilionDepth)),
    ...halves.map((angle) => facet(angle, -GIRDLE, -1.04 * pavilionDepth)),
  ];
  const sides = spread(48).map((angle) => {
    const { outward, point } = edgeAt(angle);
    return cutter(outward, point);
  });

  return {
    facets: cutFacets([...slopes, ...sides]),
    // Every sixth side is enough for light, and keeps the shader fast on phones.
    planes: [...slopes, ...sides.filter((_, index) => index % 6 === 0)],
    girdle: spread(48).map(outline),
    prongs: prongs.map((degrees) => outline((degrees * TURN) / 360)),
    halfWidth,
    crownHeight: GIRDLE + crownHeight,
    pavilionDepth: GIRDLE + pavilionDepth,
  };
}

/** The emerald cut: a rectangle with cut corners and three steps above and below the girdle. */
function emerald(): GemCut {
  const halfWidth = 2.5;
  const halfLength = 3.45;
  const corner = 0.8;
  // Each step starts `inset` millimetres in from the edge.
  const crown = [
    { inset: 0, height: GIRDLE, slope: 1 },
    { inset: 0.35, height: GIRDLE + 0.35, slope: 0.7 },
    { inset: 0.7, height: GIRDLE + 0.595, slope: 0.42 },
  ];
  const crownHeight = GIRDLE + 0.7;
  const pavilion = [
    { inset: 0, height: -GIRDLE, slope: -1.25 },
    { inset: 0.7, height: -GIRDLE - 0.875, slope: -0.95 },
    { inset: 1.5, height: -GIRDLE - 1.635, slope: -0.65 },
  ];
  const sides = spread(8).map((angle, index) => ({
    outward: new Vector3(Math.sin(angle), 0, Math.cos(angle)),
    distance:
      index % 2 === 1
        ? (halfWidth + halfLength - corner) / Math.SQRT2
        : index % 4 === 0
          ? halfLength
          : halfWidth,
  }));
  const planes = [
    table(crownHeight),
    ...sides.flatMap(({ outward, distance }) => [
      cutter(outward.clone(), outward.clone().multiplyScalar(distance)),
      ...[...crown, ...pavilion].map(({ inset, height, slope }) =>
        slopingFacet(outward, distance - inset, height, slope),
      ),
    ]),
  ];

  const quarter: Point[] = [
    [halfWidth - corner, halfLength],
    [halfWidth, halfLength - corner],
  ];
  const mirrored: Point[] = [...quarter, ...quarter.map(([x, z]) => [x, -z] as const).reverse()];
  const middle = corner / 2;
  return {
    facets: cutFacets(planes),
    planes,
    girdle: [...mirrored, ...mirrored.map(([x, z]) => [-x, z] as const).reverse()],
    prongs: [1, -1].flatMap((x) =>
      [1, -1].map((z) => [x * (halfWidth - middle), z * (halfLength - middle)] as const),
    ),
    halfWidth,
    crownHeight,
    pavilionDepth: GIRDLE + 1.635 + 0.65 * (halfWidth - 1.5),
  };
}

const ellipse = (halfWidth: number, halfLength: number) => (angle: number) =>
  [halfWidth * Math.sin(angle), halfLength * Math.cos(angle)] as const;

function cushionOutline(angle: number): Point {
  const soften = (value: number) => Math.sign(value) * Math.abs(value) ** 0.62;
  return [2.75 * soften(Math.sin(angle)), 2.95 * soften(Math.cos(angle))];
}

/** A teardrop with its point at angle 0. The axis runs through the widest part. */
function pearOutline(angle: number): Point {
  const halfLength = 4.2;
  return [
    3.6 * Math.sin(angle) * Math.abs(Math.sin(angle / 2)),
    halfLength * (Math.cos(angle) + 1 / 3),
  ];
}

const CUTTERS: Record<Shape, () => GemCut> = {
  round: () => brilliant(ellipse(3.25, 3.25), 3.25, [45, 135, 225, 315]),
  oval: () => brilliant(ellipse(2.85, 3.9), 2.85, [38, 142, 218, 322]),
  emerald,
  pear: () => brilliant(pearOutline, 2.77, [0, 80, 145, 215, 280]),
  cushion: () => brilliant(cushionOutline, 2.75, [45, 135, 225, 315]),
};
const finished: Partial<Record<Shape, GemCut>> = {};

/** Cuts a shape when it is first needed, because all of them at once would hold up the page. */
export const gemCut = (shape: Shape): GemCut => (finished[shape] ??= CUTTERS[shape]());

/** Height of the stone's upper surface above the girdle at a point seen from above. */
export function crownHeightAt({ planes }: GemCut, x: number, z: number): number {
  const heights = planes
    .filter(({ normal }) => normal.y > 0.01)
    .map(({ normal, constant }) => (-constant - normal.x * x - normal.z * z) / normal.y);
  return Math.min(...heights);
}

/** Flat-shaded triangles, so that every facet reflects as one plane. */
export function facetGeometry(facets: Facet[]): BufferGeometry {
  const triangles = facets.flatMap((facet) =>
    facet.slice(2).flatMap((point, index) => [facet[0], facet[index + 1], point]),
  );
  const positions = triangles.flatMap((point) => point.toArray());
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

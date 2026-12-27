"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Color,
  type Group,
  type InstancedMesh,
  MathUtils,
  Object3D,
  type ShaderMaterial,
  type Texture,
} from "three";
import type { Metal, Shape } from "@/config/options";
import type { Design } from "@/lib/design";
import { diamondMaterial } from "./diamond-material";
import { Engraving } from "./engraving";
import { facetGeometry, GEM_CUTS } from "./geometry/gem-cuts";
import {
  BANDS,
  bandGeometry,
  beadGeometry,
  headGeometry,
  innerRadius,
  outerRadius,
  paveLayout,
  seatHeight,
  SIDE_STONE_SCALE,
  sideStoneAngle,
} from "./geometry/setting";
import { metalMaterial } from "./metal-material";
import { createSurroundings, type Surroundings } from "./surroundings";

const METAL_COLORS: Record<Metal, string> = {
  "yellow-gold": "#fdce86",
  "white-gold": "#eae7e0",
  "rose-gold": "#f3bca4",
  platinum: "#dadde0",
};

/** How quickly the ring follows a change: higher is faster. */
const EASE = 6;
const INSTANT = 1000;

type PartProps = { surroundings: Surroundings; metal: ShaderMaterial };

function Head({ shape, surroundings, metal }: PartProps & { shape: Shape }) {
  const cut = GEM_CUTS[shape];
  const claws = useMemo(() => headGeometry(cut), [cut]);
  const stone = useMemo(() => facetGeometry(cut.facets), [cut]);
  const diamond = useMemo(
    () => diamondMaterial(cut, surroundings, { bounces: 6, paths: 2, claws: true }),
    [cut, surroundings],
  );
  return (
    <>
      <mesh geometry={claws} material={metal} />
      <mesh geometry={stone} material={diamond} position-y={seatHeight(cut)} />
    </>
  );
}

function Pave({ radius, surroundings, metal }: PartProps & { radius: number }) {
  const stones = useRef<InstancedMesh>(null);
  const beads = useRef<InstancedMesh>(null);
  const stone = useMemo(() => facetGeometry(GEM_CUTS.round.facets), []);
  const sparkle = useMemo(
    () => diamondMaterial(GEM_CUTS.round, surroundings, { bounces: 3, paths: 1, claws: false }),
    [surroundings],
  );
  const bead = useMemo(() => beadGeometry(), []);
  const layout = useMemo(() => paveLayout(radius), [radius]);
  const count = layout.angles.length;

  useLayoutEffect(() => {
    if (!stones.current || !beads.current) return;
    const marker = new Object3D();
    const stoneScale = layout.stone / 2 / GEM_CUTS.round.halfWidth;
    const place = (mesh: InstancedMesh, index: number, angle: number, height: number, z: number) => {
      marker.position.set(Math.sin(angle) * height, Math.cos(angle) * height, z);
      marker.rotation.z = -angle;
      marker.scale.setScalar(mesh === stones.current ? stoneScale : 1);
      marker.updateMatrix();
      mesh.setMatrixAt(index, marker.matrix);
    };
    for (const [i, angle] of layout.angles.entries()) {
      for (const [side, sign] of [1, -1].entries()) {
        place(stones.current, i * 2 + side, sign * angle, radius - 0.04, 0);
        for (const [edge, z] of [0.47, -0.47].entries()) {
          const between = sign * (angle + layout.step / 2);
          place(beads.current, i * 4 + side * 2 + edge, between, radius - 0.02, z);
        }
      }
    }
    stones.current.instanceMatrix.needsUpdate = true;
    beads.current.instanceMatrix.needsUpdate = true;
  }, [layout, radius]);

  return (
    <group key={count}>
      <instancedMesh ref={stones} args={[stone, sparkle, count * 2]} frustumCulled={false} />
      <instancedMesh ref={beads} args={[bead, metal, count * 4]} frustumCulled={false} />
    </group>
  );
}

type RingProps = { design: Design; studio: Texture; reducedMotion: boolean };

export function Ring({ design, studio, reducedMotion }: RingProps) {
  const { metal, style, shape, carat, size, engraving } = design;
  const ring = useRef<Group>(null);
  const centre = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const canvas = useThree((state) => state.gl.domElement);
  // The floor has the colour of the page area behind the ring, in light and dark mode.
  const backdrop = useMemo(() => canvas.closest(".bg-lining"), [canvas]);

  const surroundings = useMemo(() => createSurroundings(studio), [studio]);
  const material = useMemo(() => metalMaterial(surroundings), [surroundings]);
  const target = useMemo(() => new Color(METAL_COLORS[metal]), [metal]);
  const band = useMemo(() => bandGeometry(size, style), [size, style]);
  useEffect(() => () => band.dispose(), [band]);

  const inner = innerRadius(size);
  const radius = outerRadius(size, style);
  const cut = GEM_CUTS[shape];
  const coloured = useRef(false);

  // A new kind of stone grows into its place.
  useLayoutEffect(() => {
    if (coloured.current && !reducedMotion) centre.current?.scale.multiplyScalar(0.7);
  }, [shape, style, reducedMotion]);

  useFrame((_, delta) => {
    if (!ring.current || !centre.current) return;
    const { toRing, fromRing, metal: tint, stage, stones, stoneSize } = surroundings;
    const ease = reducedMotion || !coloured.current ? INSTANT : EASE;
    coloured.current = true;
    tint.value.lerp(target, 1 - Math.exp(-ease * delta));
    if (backdrop) stage.value.setStyle(getComputedStyle(backdrop).backgroundColor);
    fromRing.value.setFromMatrix4(ring.current.matrixWorld);
    toRing.value.copy(ring.current.matrixWorld).invert();
    surroundings.band.value.set(inner, radius, BANDS[style].top, BANDS[style].bottom);

    const scale = MathUtils.damp(centre.current.scale.x, Math.cbrt(carat), ease, delta);
    centre.current.scale.setScalar(scale);
    const middle = seatHeight(cut) + (cut.crownHeight - cut.pavilionDepth) / 2;
    const length = Math.max(...cut.girdle.map(([, z]) => Math.abs(z)));
    stoneSize.value.set(cut.halfWidth, (cut.crownHeight + cut.pavilionDepth) / 2.2, length);
    stones.value[0].set(0, radius + middle * scale, 0, scale);

    // Side stones slide along the band so that they always sit right next to the centre stone.
    const sideScale = scale * SIDE_STONE_SCALE;
    const angle = sideStoneAngle(cut, radius, scale);
    for (const [side, sign, stone] of [
      [left.current, -1, stones.value[1]],
      [right.current, 1, stones.value[2]],
    ] as const) {
      const height = radius + middle * sideScale;
      stone.set(sign * Math.sin(angle) * height, Math.cos(angle) * height, 0, side ? sideScale : 0);
      side?.position.set(sign * Math.sin(angle) * radius, Math.cos(angle) * radius, 0);
      side?.rotation.set(0, 0, -sign * angle);
      side?.scale.setScalar(sideScale);
    }
  });

  const parts = { surroundings, metal: material };
  return (
    <group ref={ring}>
      <mesh geometry={band} material={material} />
      {/* The band's image in the glossy floor. */}
      <mesh geometry={band} material={material} scale-y={-1} position-y={-2 * radius} />
      <group ref={centre} position-y={radius}>
        <Head shape={shape} {...parts} />
      </group>
      {style === "three-stone" && (
        <>
          <group ref={left}>
            <Head shape={shape} {...parts} />
          </group>
          <group ref={right}>
            <Head shape={shape} {...parts} />
          </group>
        </>
      )}
      {style === "pave" && <Pave radius={radius} {...parts} />}
      {engraving && <Engraving text={engraving} metal={METAL_COLORS[metal]} radius={inner} />}
    </group>
  );
}

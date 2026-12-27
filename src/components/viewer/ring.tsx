"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Color,
  type Group,
  type InstancedMesh,
  MathUtils,
  MeshPhysicalMaterial,
  Object3D,
  type Texture,
} from "three";
import type { Metal, Shape } from "@/config/options";
import type { Design } from "@/lib/design";
import { diamondMaterial } from "./diamond-material";
import { Engraving } from "./engraving";
import { facetGeometry, GEM_CUTS } from "./geometry/gem-cuts";
import {
  bandGeometry,
  beadGeometry,
  headGeometry,
  innerRadius,
  outerRadius,
  paveLayout,
  seatHeight,
} from "./geometry/setting";

const METAL_COLORS: Record<Metal, string> = {
  "yellow-gold": "#fcd392",
  "white-gold": "#eae7e0",
  "rose-gold": "#f3bca4",
  platinum: "#dadde0",
};

/** Speed of every change to the ring: about 700 ms until it looks settled, or at once. */
const EASE = 6;
const INSTANT = 1000;
const SIDE_STONE_SCALE = 0.62;

type StoneProps = { shape: Shape; light: Texture; metal: MeshPhysicalMaterial };

function Stone({ shape, light, metal }: StoneProps) {
  const geometry = useMemo(() => facetGeometry(GEM_CUTS[shape].facets), [shape]);
  const material = useMemo(
    () => diamondMaterial(GEM_CUTS[shape], light, metal.color, 6),
    [shape, light, metal],
  );
  return <mesh geometry={geometry} material={material} />;
}

function Head({ shape, light, metal }: StoneProps) {
  const cut = GEM_CUTS[shape];
  const geometry = useMemo(() => headGeometry(cut), [cut]);
  return (
    <>
      <mesh geometry={geometry} material={metal} />
      <group position-y={seatHeight(cut)}>
        <Stone shape={shape} light={light} metal={metal} />
      </group>
    </>
  );
}

function Pave({ radius, light, metal }: { radius: number; light: Texture; metal: MeshPhysicalMaterial }) {
  const stones = useRef<InstancedMesh>(null);
  const beads = useRef<InstancedMesh>(null);
  const stone = useMemo(() => facetGeometry(GEM_CUTS.round.facets), []);
  const sparkle = useMemo(
    () => diamondMaterial(GEM_CUTS.round, light, metal.color, 3),
    [light, metal],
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
        place(stones.current, i * 2 + side, sign * angle, radius + 0.06, 0);
        for (const [edge, z] of [0.43, -0.43].entries()) {
          const between = sign * (angle + layout.step / 2);
          place(beads.current, i * 4 + side * 2 + edge, between, radius + 0.09, z);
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

type RingProps = { design: Design; light: Texture; reducedMotion: boolean };

export function Ring({ design, light, reducedMotion }: RingProps) {
  const { metal, style, shape, carat, size, engraving } = design;
  const centre = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);

  const material = useMemo(
    () =>
      new MeshPhysicalMaterial({
        metalness: 1,
        roughness: 0.055,
        vertexColors: true,
        color: METAL_COLORS[metal],
      }),
    // The colour is only the starting point: useFrame blends to later choices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const target = useMemo(() => new Color(METAL_COLORS[metal]), [metal]);
  const band = useMemo(() => bandGeometry(size, style), [size, style]);
  useEffect(() => () => band.dispose(), [band]);

  const radius = outerRadius(size, style);
  const cut = GEM_CUTS[shape];

  useFrame((_, delta) => {
    const ease = reducedMotion ? INSTANT : EASE;
    material.color.lerp(target, 1 - Math.exp(-ease * delta));
    if (!centre.current) return;
    const scale = MathUtils.damp(centre.current.scale.x, Math.cbrt(carat), ease, delta);
    centre.current.scale.setScalar(scale);

    // Side stones slide along the band so that they always sit right next to the centre stone.
    const sideScale = scale * SIDE_STONE_SCALE;
    const reach = cut.halfWidth * (scale + sideScale) * 0.9;
    const angle = Math.asin(Math.min(0.9, reach / (radius + seatHeight(cut) * sideScale)));
    for (const [side, sign] of [[left.current, -1], [right.current, 1]] as const) {
      side?.position.set(sign * Math.sin(angle) * radius, Math.cos(angle) * radius, 0);
      side?.rotation.set(0, 0, -sign * angle);
      side?.scale.setScalar(sideScale);
    }
  });

  return (
    <>
      <mesh geometry={band} material={material} />
      <group ref={centre} position-y={radius}>
        <Head shape={shape} light={light} metal={material} />
      </group>
      {style === "three-stone" && (
        <>
          <group ref={left}>
            <Head shape={shape} light={light} metal={material} />
          </group>
          <group ref={right}>
            <Head shape={shape} light={light} metal={material} />
          </group>
        </>
      )}
      {style === "pave" && <Pave radius={radius} light={light} metal={material} />}
      {engraving && <Engraving text={engraving} radius={innerRadius(size)} />}
    </>
  );
}

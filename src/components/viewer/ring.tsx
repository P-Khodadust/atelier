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
  SphereGeometry,
  type Texture,
} from "three";
import type { Metal, Shape } from "@/config/options";
import type { Design } from "@/lib/design";
import { diamondMaterial } from "./diamond-material";
import { Engraving } from "./engraving";
import { facetGeometry, GEM_CUTS } from "./geometry/gem-cuts";
import { bandGeometry, headGeometry, innerRadius, outerRadius, seatHeight } from "./geometry/setting";

const METAL_COLORS: Record<Metal, string> = {
  "yellow-gold": "#f7d596",
  "white-gold": "#eae7e0",
  "rose-gold": "#f3bca4",
  platinum: "#dadde0",
};

/** Speed of every change to the ring: about 700 ms until it looks settled, or at once. */
const EASE = 6;
const INSTANT = 1000;
const SIDE_STONE_SCALE = 0.62;
/** Small stones along the upper half of the band. `from` and `to` are angles from the top. */
const PAVE = { diameter: 1.35, spacing: 1.5, from: 0.16, to: 1.5 };
const STONE_SCALE = PAVE.diameter / 2 / GEM_CUTS.round.halfWidth;

type StoneProps = { shape: Shape; light: Texture };

function Stone({ shape, light }: StoneProps) {
  const geometry = useMemo(() => facetGeometry(GEM_CUTS[shape].facets), [shape]);
  const material = useMemo(() => diamondMaterial(GEM_CUTS[shape], light, 6), [shape, light]);
  return <mesh geometry={geometry} material={material} />;
}

function Head({ shape, light, metal }: StoneProps & { metal: MeshPhysicalMaterial }) {
  const cut = GEM_CUTS[shape];
  const geometry = useMemo(() => headGeometry(cut), [cut]);
  return (
    <>
      <mesh geometry={geometry} material={metal} />
      <group position-y={seatHeight(cut)}>
        <Stone shape={shape} light={light} />
      </group>
    </>
  );
}

function Pave({ radius, light, metal }: { radius: number; light: Texture; metal: MeshPhysicalMaterial }) {
  const stones = useRef<InstancedMesh>(null);
  const beads = useRef<InstancedMesh>(null);
  const stone = useMemo(() => facetGeometry(GEM_CUTS.round.facets), []);
  const sparkle = useMemo(() => diamondMaterial(GEM_CUTS.round, light, 3), [light]);
  const bead = useMemo(() => new SphereGeometry(0.2, 10, 8), []);
  const perSide = Math.floor(((PAVE.to - PAVE.from) * radius) / PAVE.spacing);

  useLayoutEffect(() => {
    if (!stones.current || !beads.current) return;
    const marker = new Object3D();
    const place = (mesh: InstancedMesh, index: number, angle: number, height: number, z: number) => {
      marker.position.set(Math.sin(angle) * height, Math.cos(angle) * height, z);
      marker.rotation.z = -angle;
      marker.scale.setScalar(mesh === stones.current ? STONE_SCALE : 1);
      marker.updateMatrix();
      mesh.setMatrixAt(index, marker.matrix);
    };
    const step = PAVE.spacing / radius;
    for (let i = 0; i < perSide; i++) {
      for (const [side, sign] of [1, -1].entries()) {
        const angle = PAVE.from + (i + 0.5) * step;
        place(stones.current, i * 2 + side, sign * angle, radius + 0.08, 0);
        for (const [edge, z] of [0.62, -0.62].entries()) {
          place(beads.current, i * 4 + side * 2 + edge, sign * (angle + step / 2), radius + 0.05, z);
        }
      }
    }
    stones.current.instanceMatrix.needsUpdate = true;
    beads.current.instanceMatrix.needsUpdate = true;
  }, [perSide, radius]);

  return (
    <group key={perSide}>
      <instancedMesh ref={stones} args={[stone, sparkle, perSide * 2]} frustumCulled={false} />
      <instancedMesh ref={beads} args={[bead, metal, perSide * 4]} frustumCulled={false} />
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
    () => new MeshPhysicalMaterial({ metalness: 1, roughness: 0.1, color: METAL_COLORS[metal] }),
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
    const reach = cut.halfWidth * (scale + sideScale) * 0.94;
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

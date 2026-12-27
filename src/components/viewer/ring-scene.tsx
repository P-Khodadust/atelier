"use client";

import { CameraControls, ContactShadows, Environment } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type Group, MathUtils, NeutralToneMapping, PerspectiveCamera } from "three";
import { useDesignStore } from "@/store/design-store";
import { outerRadius } from "./geometry/setting";
import { Ring } from "./ring";
import { gemStudio, metalStudio } from "./studio";

export type View = "ring" | "diamond" | "engraving";

/** Camera position and the point it looks at, in millimetres. The ring's centre is the origin. */
const VIEWS: Record<View, { from: [number, number, number]; at: [number, number, number] }> = {
  ring: { from: [18, 34, 54], at: [0, 2.8, 0] },
  diamond: { from: [8, 34, 24], at: [0, 11, 0] },
  engraving: { from: [0, 20, 25], at: [0, -6.5, 0] },
};
const SECONDS_PER_TURN = 40;
const FIELD_OF_VIEW = 26;
/** Narrower screens than this see a wider angle, so that the whole ring still fits. */
const FULL_RING_ASPECT = 0.95;

type TurntableProps = { motion: "turn" | "hold" | "face-camera"; children: ReactNode };

function Turntable({ motion, children }: TurntableProps) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!group.current || motion === "hold") return;
    if (motion === "turn") group.current.rotation.y += (delta / SECONDS_PER_TURN) * Math.PI * 2;
    else {
      const home = Math.round(group.current.rotation.y / (Math.PI * 2)) * Math.PI * 2;
      group.current.rotation.y = MathUtils.damp(group.current.rotation.y, home, 4, delta);
    }
  });
  return <group ref={group}>{children}</group>;
}

function Camera({ view, reducedMotion }: { view: View; reducedMotion: boolean }) {
  const controls = useRef<CameraControls>(null);
  const started = useRef(false);

  useEffect(() => {
    const { from, at } = VIEWS[view];
    void controls.current?.setLookAt(...from, ...at, started.current && !reducedMotion);
    started.current = true;
  }, [view, reducedMotion]);

  useFrame(({ camera, size }) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const widen = Math.max(1, FULL_RING_ASPECT / (size.width / size.height));
    const half = Math.atan(Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) * widen);
    const fov = MathUtils.radToDeg(half * 2);
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  });

  return (
    <CameraControls
      ref={controls}
      smoothTime={0.35}
      minDistance={26}
      maxDistance={90}
      maxPolarAngle={Math.PI / 2}
      truckSpeed={0}
    />
  );
}

export default function RingScene({ view }: { view: View }) {
  const design = useDesignStore((state) => state.design);
  const [touched, setTouched] = useState(false);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const lights = useMemo(() => ({ metal: metalStudio(), gem: gemStudio() }), []);

  return (
    <Canvas
      camera={{ fov: FIELD_OF_VIEW, near: 1, far: 400 }}
      dpr={[1, 2]}
      gl={{ toneMapping: NeutralToneMapping }}
      onPointerDown={() => setTouched(true)}
    >
      <Environment map={lights.metal} />
      <Turntable motion={view !== "ring" ? "face-camera" : touched || reducedMotion ? "hold" : "turn"}>
        <Ring design={design} light={lights.gem} reducedMotion={reducedMotion} />
        {/* Drawn once per band. `far` must reach the ring's centre or the shadow stays empty. */}
        <ContactShadows
          key={`${design.size}-${design.style}`}
          frames={1}
          position-y={-outerRadius(design.size, design.style) - 0.3}
          scale={40}
          far={14}
          blur={2}
          opacity={0.5}
          color="#17293a"
        />
      </Turntable>
      <Camera view={view} reducedMotion={reducedMotion} />
    </Canvas>
  );
}

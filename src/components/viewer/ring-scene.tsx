"use client";

import { CameraControls } from "@react-three/drei";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ACESFilmicToneMapping,
  type Group,
  LinearMipmapLinearFilter,
  MathUtils,
  PerspectiveCamera,
  RepeatWrapping,
} from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { useTexts } from "@/components/builder/use-texts";
import { Button } from "@/components/ui/button";
import type { Design } from "@/lib/design";
import { useDesignStore } from "@/store/design-store";
import { outerRadius } from "./geometry/setting";
import { GroundShadow } from "./ground-shadow";
import { Photographer } from "./photographer";
import { Ring } from "./ring";

export type View = "ring" | "diamond" | "engraving";

/** Camera position and the point it looks at, in millimetres. The ring's centre is the origin. */
const VIEWS: Record<View, { from: [number, number, number]; at: [number, number, number] }> = {
  ring: { from: [18, 34, 54], at: [0, 2.8, 0] },
  diamond: { from: [8, 34, 24], at: [0, 11, 0] },
  engraving: { from: [0, 20, 25], at: [0, -6.5, 0] },
};
const SECONDS_PER_TURN = 40;
/** The ring appears turning this fast, in radians per second, so that the light sweeps across it. */
const OPENING_SPEED = 3;
const OPENING_SLOWDOWN = 2.4;
const FIELD_OF_VIEW = 26;
/** The page header covers this many pixels at the top, so the ring is centred in the rest. */
const HEADER_HEIGHT = 56;
/** Narrower screens than this see a wider angle, so that the whole ring still fits. */
const FULL_RING_ASPECT = 0.95;

type TurntableProps = {
  motion: "turn" | "hold" | "face-camera";
  reducedMotion: boolean;
  onReady: () => void;
  children: ReactNode;
};

function Turntable({ motion, reducedMotion, onReady, children }: TurntableProps) {
  const { gl, scene, camera } = useThree();
  const [prepared, setPrepared] = useState(false);
  useEffect(() => {
    // Drawing at once would freeze the page until the graphics card has read all materials.
    void gl.compileAsync(scene, camera).then(() => setPrepared(true));
  }, [gl, scene, camera]);

  const frames = useRef(0);
  const group = useRef<Group>(null);
  const opening = useRef(reducedMotion ? 0 : OPENING_SPEED);
  useFrame((_, elapsed) => {
    if (!group.current || !prepared) return;
    // By the second frame, the first one is on screen.
    if (++frames.current === 2) onReady();
    // The first frames take long while the graphics card gets ready.
    const delta = Math.min(elapsed, 0.05);
    group.current.rotation.y += opening.current * delta;
    opening.current = MathUtils.damp(opening.current, 0, OPENING_SLOWDOWN, delta);
    if (motion === "hold") return;
    if (motion === "turn") group.current.rotation.y += (delta / SECONDS_PER_TURN) * Math.PI * 2;
    else {
      const home = Math.round(group.current.rotation.y / (Math.PI * 2)) * Math.PI * 2;
      group.current.rotation.y = MathUtils.damp(group.current.rotation.y, home, 4, delta);
    }
  });
  // The opening turn ends with the ring facing the front.
  return (
    <group
      ref={group}
      visible={prepared}
      rotation-y={reducedMotion ? 0 : -OPENING_SPEED / OPENING_SLOWDOWN}
    >
      {children}
    </group>
  );
}

function Camera({ view, reducedMotion }: { view: View; reducedMotion: boolean }) {
  const controls = useRef<CameraControls>(null);
  const started = useRef(false);

  useEffect(() => {
    const { from, at } = VIEWS[view];
    void controls.current?.setLookAt(...from, ...at, started.current && !reducedMotion);
    started.current = true;
  }, [view, reducedMotion]);

  useFrame(({ camera, size: { width, height } }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    let widen = 1;
    if (view === "ring") {
      const open = Math.max(1, height - HEADER_HEIGHT);
      widen = Math.max(1, FULL_RING_ASPECT / (width / open)) * (height / open);
    }
    const half = Math.atan(Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) * widen);
    const fov = MathUtils.radToDeg(half * 2);
    const ease = reducedMotion || !camera.view ? 1000 : 6;
    camera.fov = MathUtils.damp(camera.fov, fov, ease, delta);
    camera.setViewOffset(width, height, 0, -HEADER_HEIGHT / 2, width, height);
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

type LitRingProps = { design: Design; reducedMotion: boolean };

/**
 * Waits for the photographed studio, because polished metal is nothing without its reflections.
 * The photo is "Brown Photostudio 02" from Poly Haven (CC0), scaled down to 512 × 256.
 */
function LitRing(props: LitRingProps) {
  const photo = useLoader(HDRLoader, "/studio.hdr");
  const studio = useMemo(() => {
    const texture = photo.clone();
    texture.wrapS = RepeatWrapping;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }, [photo]);
  return (
    <>
      <Ring studio={studio} {...props} />
      <Photographer fieldOfView={FIELD_OF_VIEW} wholeRing={VIEWS.ring} />
    </>
  );
}

/** Slower devices get fewer pixels, down to this many per CSS pixel. */
const LOWEST_DPR = 1.25;
const SLOW = 50;
/** Only screens faster than 60 Hz can show that there is speed to spare. */
const FAST = 90;

/**
 * Lowers the sharpness (0 to 1) while frames come too slowly. drei's PerformanceMonitor does the
 * same job, but went silent after its first report here.
 */
function KeepSmooth({ onChange }: { onChange: Dispatch<SetStateAction<number>> }) {
  const sample = useRef({ start: 0, frames: 0, slowBefore: false });
  useFrame(() => {
    const now = performance.now();
    const { start, frames, slowBefore } = sample.current;
    const seconds = (now - start) / 1000;
    sample.current.frames++;
    if (seconds < 1.5) return;
    const rate = frames / seconds;
    // A very long sample means that the page was hidden, not that the device is slow.
    const slow = rate < SLOW && seconds < 4;
    if (slow && slowBefore) onChange((sharpness) => Math.max(0, sharpness - 0.5));
    if (rate > FAST) onChange((sharpness) => Math.min(1, sharpness + 0.5));
    sample.current = { start: now, frames: 0, slowBefore: slow && !slowBefore };
  });
  return null;
}

export default function RingScene({ view, onReady }: { view: View; onReady: () => void }) {
  const t = useTranslations();
  const texts = useTexts();
  const design = useDesignStore((state) => state.design);
  const [sharpness, setSharpness] = useState(1);
  const highestDpr = Math.min(window.devicePixelRatio, 2);
  const dpr = MathUtils.lerp(Math.min(LOWEST_DPR, highestDpr), highestDpr, sharpness);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const [turning, setTurning] = useState(!reducedMotion);

  return (
    <>
      <Canvas
        role="img"
        aria-label={t("builder.preview", {
          metal: t(`metal.${design.metal}`),
          style: t(`style.${design.style}`),
          stone: texts.stone(design),
        })}
        camera={{ fov: FIELD_OF_VIEW, near: 1, far: 400 }}
        dpr={dpr}
        gl={{ toneMapping: ACESFilmicToneMapping }}
        onPointerDown={() => setTurning(false)}
      >
        <KeepSmooth onChange={setSharpness} />
        <Turntable
          motion={view !== "ring" ? "face-camera" : turning ? "turn" : "hold"}
          reducedMotion={reducedMotion}
          onReady={onReady}
        >
          <LitRing design={design} reducedMotion={reducedMotion} />
          <GroundShadow radius={outerRadius(design.size, design.style)} />
        </Turntable>
        <Camera view={view} reducedMotion={reducedMotion} />
      </Canvas>
      {view === "ring" && (
        <Button
          variant="icon"
          className="absolute right-4 bottom-4"
          aria-label={t(turning ? "builder.stopTurning" : "builder.startTurning")}
          onClick={() => setTurning(!turning)}
        >
          {turning ? <Pause aria-hidden /> : <Play aria-hidden />}
        </Button>
      )}
    </>
  );
}

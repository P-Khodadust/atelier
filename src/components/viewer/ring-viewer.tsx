"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode, useCallback, useState, useSyncExternalStore } from "react";
import type { Shape, Style } from "@/config/options";
import { type Step, useDesignStore } from "@/store/design-store";
import { FlatRing } from "./flat-ring";
import type { View } from "./ring-scene";

const RingScene = dynamic(() => import("./ring-scene"), { ssr: false });

const VIEWS: Record<Step, View> = {
  setting: "ring",
  diamond: "diamond",
  fit: "engraving",
  review: "ring",
};

/** Kept, because the page freezes for a moment when a browser throws a 3D canvas away. */
let probe: WebGL2RenderingContext | null | undefined;

/** Without a graphics card, browsers may still draw 3D, but far too slowly for this ring. */
function hasFast3d() {
  if (probe === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    probe = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  }
  return probe !== null;
}
const neverChanges = () => () => {};

type BoundaryProps = { fallback: ReactNode; children: ReactNode };

/** Keeps the rest of the page working when the 3D part cannot load or start. */
class SceneBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

type RingViewerProps = { rings: Record<Style, ReactNode>; shapes: Record<Shape, ReactNode> };

/** Shows a line drawing until the 3D ring is ready, or instead of it where 3D does not work. */
export function RingViewer({ rings, shapes }: RingViewerProps) {
  const step = useDesignStore((state) => state.step);
  const style = useDesignStore((state) => state.design.style);
  const engraved = useDesignStore((state) => state.design.engraving !== "");
  const fast3d = useSyncExternalStore(neverChanges, hasFast3d, () => undefined);
  const [ready, setReady] = useState(false);
  const showRing = useCallback(() => setReady(true), []);
  const flat = <FlatRing rings={rings} shapes={shapes} />;
  const placeholder = (
    <div className="absolute inset-0 grid place-items-center text-control *:h-3/5">
      {rings[style]}
    </div>
  );

  return (
    <div className="relative h-full bg-lining">
      {fast3d === undefined && placeholder}
      {fast3d === false && flat}
      {fast3d && (
        <SceneBoundary fallback={flat}>
          <div
            className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${ready ? "opacity-0" : ""}`}
          >
            {placeholder}
          </div>
          <div
            className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${ready ? "" : "opacity-0"}`}
          >
            <RingScene view={step === "fit" && !engraved ? "ring" : VIEWS[step]} onReady={showRing} />
          </div>
        </SceneBoundary>
      )}
    </div>
  );
}

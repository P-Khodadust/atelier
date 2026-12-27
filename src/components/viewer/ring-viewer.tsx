"use client";

import dynamic from "next/dynamic";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { designFromParams } from "@/lib/design";
import { type Step, useDesignStore } from "@/store/design-store";
import type { View } from "./ring-scene";

const RingScene = dynamic(() => import("./ring-scene"), { ssr: false });

const VIEWS: Record<Step, View> = {
  setting: "ring",
  diamond: "diamond",
  fit: "engraving",
  review: "ring",
};

/** Shows a line drawing until the 3D ring is ready. */
export function RingViewer({ placeholder }: { placeholder: ReactNode }) {
  const update = useDesignStore((state) => state.update);
  const step = useDesignStore((state) => state.step);
  const engraved = useDesignStore((state) => state.design.engraving !== "");
  const [ready, setReady] = useState(false);
  const showRing = useCallback(() => setReady(true), []);

  useEffect(() => {
    update(designFromParams(new URLSearchParams(window.location.search)));
  }, [update]);

  return (
    <div className="relative h-full bg-lining">
      <div
        className={`absolute inset-0 grid place-items-center transition-opacity duration-700 motion-reduce:transition-none ${ready ? "opacity-0" : ""}`}
      >
        {placeholder}
      </div>
      <div
        className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${ready ? "" : "opacity-0"}`}
      >
        <RingScene view={step === "fit" && !engraved ? "ring" : VIEWS[step]} onReady={showRing} />
      </div>
    </div>
  );
}

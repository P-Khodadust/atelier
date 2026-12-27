"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { designFromParams } from "@/lib/design";
import { useDesignStore } from "@/store/design-store";

const RingScene = dynamic(() => import("./ring-scene"), { ssr: false });

export function RingViewer({ label }: { label: string }) {
  const update = useDesignStore((state) => state.update);

  useEffect(() => {
    update(designFromParams(new URLSearchParams(window.location.search)));
  }, [update]);

  return (
    <div role="img" aria-label={label} className="h-full bg-lining">
      <RingScene view="ring" />
    </div>
  );
}

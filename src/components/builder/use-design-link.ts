import { useEffect } from "react";
import { designFromParams, designToParams } from "@/lib/design";
import { useDesignStore } from "@/store/design-store";

/** Safari allows 100 address changes in 30 seconds, and one drag of the slider can make dozens. */
const PAUSE_MS = 400;

/** Opens the design in the address bar, then keeps the address up to date. */
export function useDesignLink() {
  useEffect(() => {
    useDesignStore.getState().update(designFromParams(new URLSearchParams(window.location.search)));

    let timer: ReturnType<typeof setTimeout>;
    const stop = useDesignStore.subscribe(({ design }, before) => {
      if (design === before.design) return;
      clearTimeout(timer);
      timer = setTimeout(
        () => window.history.replaceState(null, "", `?${designToParams(design)}`),
        PAUSE_MS,
      );
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, []);
}

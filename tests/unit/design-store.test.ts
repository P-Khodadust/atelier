import { expect, it } from "vitest";
import { useDesignStore } from "@/store/design-store";

it("knows whether the visitor moved forward or back", () => {
  const { goTo } = useDesignStore.getState();
  expect(useDesignStore.getState().direction).toBe(0);
  goTo("review");
  expect(useDesignStore.getState()).toMatchObject({ step: "review", direction: 1 });
  goTo("diamond");
  expect(useDesignStore.getState()).toMatchObject({ step: "diamond", direction: -1 });
});

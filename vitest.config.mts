import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    // next-intl imports "next/navigation" without a file ending, which only Vite resolves.
    server: { deps: { inline: ["next-intl"] } },
  },
});

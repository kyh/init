import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist",
    rolldownOptions: {
      output: {
        banner: "#!/usr/bin/env node",
        entryFileNames: "init.js",
        codeSplitting: false,
      },
    },
    ssr: "src/main.ts",
    target: "node22",
  },
  ssr: { noExternal: true },
});

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Whether the optional song exists when the build (or dev server) starts.
// Knowing this up front means a deploy without public/music.mp3 never probes
// for it, so the console stays free of 404s while the pad plays instead.
const hasMusicFile = existsSync(
  fileURLToPath(new URL("./public/music.mp3", import.meta.url)),
);

export default defineConfig({
  base: "/",
  define: {
    __MUSIC_FILE__: JSON.stringify(hasMusicFile),
  },
  build: {
    target: "es2020",
    outDir: "dist",
    assetsInlineLimit: 4096,
  },
});

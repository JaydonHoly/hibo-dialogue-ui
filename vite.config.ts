import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8")) as {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};
const externalPackages = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "src"),
    },
  },
  build: {
    assetsInlineLimit: 0,
    lib: {
      entry: {
        index: path.resolve(rootDir, "src/index.ts"),
        hibo: path.resolve(rootDir, "src/entries/hibo.ts"),
        composer: path.resolve(rootDir, "src/entries/composer.ts"),
      },
      formats: ["es"],
      cssFileName: "hibo-dialogue-ui",
    },
    rollupOptions: {
      external: (id) =>
        id === "react" ||
        id.startsWith("react/") ||
        id === "react-dom" ||
        id.startsWith("react-dom/") ||
        externalPackages.some((name) => id === name || id.startsWith(`${name}/`)),
    },
  },
});

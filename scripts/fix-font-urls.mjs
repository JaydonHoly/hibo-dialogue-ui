import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve(process.cwd(), "dist");

const cssFile = path.join(distDir, "hibo-dialogue-ui.css");
const css = fs
  .readFileSync(cssFile, "utf8")
  .replace(/url\((["']?)\/fonts\//g, "url($1./fonts/");
fs.writeFileSync(cssFile, css);

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!entry.name.endsWith(".d.ts")) continue;
    const text = fs
      .readFileSync(full, "utf8")
      .replace(/^import\s+["'][^"']+\.css["'];\r?\n/gm, "")
      .replace(/((?:from|import\()\s*["'][^"']+)\.(?:ts|tsx)(["'])/g, "$1.js$2");
    fs.writeFileSync(full, text);
  }
}

walk(distDir);

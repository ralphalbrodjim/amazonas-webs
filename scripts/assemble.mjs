import { copyFileSync, cpSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

mkdirSync("dist", { recursive: true });
copyFileSync("index.html", "dist/index.html");

mkdirSync("dist/ingles", { recursive: true });
for (const name of readdirSync("ingles")) {
  if (name.endsWith(".test.mjs")) continue;
  const from = join("ingles", name);
  if (!statSync(from).isFile()) continue;
  copyFileSync(from, join("dist/ingles", name));
}

cpSync("gym", "dist/gym", { recursive: true });
cpSync("juego", "dist/juego", { recursive: true });
mkdirSync("dist/shared", { recursive: true });
copyFileSync("shared/highlights.css", "dist/shared/highlights.css");


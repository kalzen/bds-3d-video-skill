// node scripts/stills.mjs <CompId> <outDir> <sec,sec,...>
import {bundle} from "@remotion/bundler";
import {renderStill, selectComposition} from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";
const [id, outDir, secs] = process.argv.slice(2);
fs.mkdirSync(outDir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve("src/index.ts")});
const inputProps = {muteSfx: true};
const composition = await selectComposition({serveUrl, id, inputProps});
for (const s of secs.split(",").map(Number)) {
  const frame = Math.min(Math.round(s * composition.fps), composition.durationInFrames - 1);
  const output = path.join(outDir, `f-${String(s).padStart(5, "0")}.png`);
  await renderStill({serveUrl, composition, frame, output, inputProps, scale: 0.5, timeoutInMilliseconds: 180000, chromiumOptions: process.env.GL ? {gl: process.env.GL} : {}});
  console.log("ok", output);
}

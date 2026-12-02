import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  "design.md", "public/design-system/design.md", "docs/design-system.md", "src/app/globals.css",
  "src/app/design-system/page.tsx", "src/lib/utils.ts", "src/lib/fonts.ts", "src/lib/data/design-kit.ts", "src/lib/data/design-kit-validation.mjs",
  "src/components/shared-kit/controls.tsx", "src/components/shared-kit/gallery.tsx", "src/components/shared-kit/shared-kit.css",
  "src/lib/data/design-kit-motion.mjs", "src/components/shared-kit/motion.tsx", "src/components/shared-kit/motion-surface.tsx",
  "src/components/shared-kit/motion-features.ts", "src/components/shared-kit/motion-layout-features.ts", "src/components/shared-kit/motion-specimens.tsx",
  ...["accordion", "badge", "button", "card", "input", "label", "marquee", "price", "separator", "table"].map(name => `src/components/ui/${name}.tsx`),
  "scripts/check-shared-kit.mjs", "scripts/check-shared-kit.test.mjs",
];
const digest = async (base, file) => createHash("sha256").update(await readFile(resolve(base, file))).digest("hex");
const hashes = Object.fromEntries(await Promise.all(files.map(async file => [file, await digest(root, file)])));
if (hashes["design.md"] !== hashes["public/design-system/design.md"]) {
  throw new Error("Design contract copies differ: synchronize design.md and public/design-system/design.md before verifying or regenerating the manifest.");
}
if (process.argv.includes("--write")) {
  await writeFile(resolve(root, "shared-kit.manifest.json"), JSON.stringify({ version: 1, files: hashes }, null, 2) + "\n");
  console.log(`Recorded ${files.length} shared kit files. Copy them and this manifest to the peer app.`);
} else {
  const manifest = JSON.parse(await readFile(resolve(root, "shared-kit.manifest.json"), "utf8"));
  const failures = files.filter(file => manifest.files[file] !== hashes[file]);
  const peerIndex = process.argv.indexOf("--peer");
  if (peerIndex >= 0) {
    const peerPath = process.argv[peerIndex + 1];
    if (!peerPath) throw new Error("--peer requires the other repository path");
    const peer = resolve(root, peerPath);
    for (const file of files) if (await digest(peer, file) !== hashes[file]) failures.push(`Peer differs: ${file}`);
  }
  if (failures.length) throw new Error(`Shared kit drift detected:\n${failures.join("\n")}\nSynchronize both apps and regenerate the manifest intentionally with --write.`);
  console.log(`Shared kit verified: ${files.length} matching, versioned source files${peerIndex >= 0 ? " in both apps" : ""}.`);
}

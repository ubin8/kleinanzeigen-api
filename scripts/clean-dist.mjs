import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectories = {
  library: "dist",
  server: "packages/rest-server/dist"
};
const target = outputDirectories[process.argv[2]];

if (target === undefined) {
  throw new Error("Specify either library or server as the build output to clean.");
}

await rm(path.join(root, target), { recursive: true, force: true });

/**
 * Starts Vitest from the project root with an upper-case drive letter.
 * VS Code terminals on Windows can open in "d:\..."; Vitest then loads itself
 * twice ("d:" and "D:") and every file fails with "failed to find the runner".
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..").replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const cli = path.join(root, "node_modules", "vitest", "vitest.mjs");
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd: root, stdio: "inherit" });
process.exit(result.status ?? 1);

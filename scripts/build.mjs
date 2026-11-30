import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const astro = fileURLToPath(new URL("../node_modules/astro/bin/astro.mjs", import.meta.url));
const r = spawnSync(process.execPath, [astro, "build", ...process.argv.slice(2)], {
    stdio: "inherit",
});
rmSync("dist/server/.dev.vars", { force: true });
process.exit(r.status ?? 1);

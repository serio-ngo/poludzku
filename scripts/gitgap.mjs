import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const checkout = fileURLToPath(new URL("../.gitgap/", import.meta.url));
const repository = "https://github.com/serio-ngo/gitgap.git";
const branch = "refs/heads/main";

function git(...args) {
    return execFileSync("git", args, {
        cwd: checkout,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
    }).trim();
}

mkdirSync(checkout, { recursive: true });
if (!existsSync(new URL("../.gitgap/.git", import.meta.url))) git("init", "--quiet");
git("fetch", "--quiet", "--depth=1", "--no-tags", repository, branch);
const revision = git("rev-parse", "FETCH_HEAD^{commit}");
git("checkout", "--quiet", "--detach", "--force", revision);
assert.equal(git("rev-parse", "HEAD"), revision);
console.log(`GitGap main ${revision}`);

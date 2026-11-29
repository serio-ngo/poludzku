import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "e2e",
    use: { baseURL: "http://localhost:4321" },
    webServer: {
        command:
            "npx astro build --mode development && node -e \"require('fs').rmSync('dist/server/.dev.vars',{force:true})\" && npx wrangler dev --local -c dist/server/wrangler.json --port 4321 --var GITHUB_UPSTREAM:synthetic",
        env: { NODE_ENV: "development" },
        url: "http://localhost:4321/terms",
        reuseExistingServer: false,
        timeout: 240_000,
    },
});

import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "e2e",
    use: { baseURL: "http://localhost:4321" },
    webServer: {
        command: "npm run gitgap:sync && npm run e2e:serve",
        env: { NODE_ENV: "development" },
        url: "http://localhost:4321/terms",
        reuseExistingServer: false,
        timeout: 240_000,
    },
});

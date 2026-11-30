import gitgap from "./.gitgap/playwright.config.ts";

export default {
    ...gitgap,
    testDir: ".gitgap/tests/e2e",
    webServer: {
        command: "npm run e2e:serve",
        env: { NODE_ENV: "development" },
        url: "http://localhost:4321/game/1",
        reuseExistingServer: false,
        timeout: 240_000,
    },
};

export const SITE = {
    url: "https://poludzku.info",
    sourceUrl: "https://github.com/serio-ngo/poludzku",
    app: { id: "5942860", slug: "po-ludzku", clientId: "Iv23lihqlowVk4ANSVIO" },
    name: "po ludzku",
    themeColor: "#faf7f2",
    cacheSeconds: 60,
    sessionHours: 8,
    installationTokenMinutes: 50,
    listPageSize: 50,
    requestBudget: { requests: 12, milliseconds: 8000 },
    decide: { model: "@cf/cloudflare/clef-flash", threshold: 0.8, deadlineMs: 1500, maxTasks: 20 },
    presets: ["lifecycle", "generic"],
} as const;

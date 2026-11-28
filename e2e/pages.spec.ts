import { expect, test } from "@playwright/test";
import { t } from "../src/locales/index.ts";

const pl = t("pl");
const en = t("en");

test("a signed-in viewer sees their login and sign-out in the top bar of every page", async ({
    page,
}) => {
    await page.goto("/sign-in");
    for (const path of ["/", "/terms", "/404", "/gh/example/website"]) {
        await page.goto(path);
        const bar = page.getByRole("banner");
        await expect(bar.getByText("ola", { exact: true })).toBeVisible();
        await expect(bar.getByRole("button", { name: pl.glyph["log-out"].word })).toBeVisible();
        await expect(page.getByText(pl.glyph["log-in"].word)).toHaveCount(0);
    }
});

test("an expired session on the home page shows sign-in and clears the session cookie", async ({
    request,
}) => {
    const res = await request.get("/", {
        headers: { cookie: `pl_session=${"ab".repeat(32)}` },
    });
    const html = await res.text();
    expect(html).toContain(pl.glyph["log-in"].word);
    const cleared = res
        .headersArray()
        .filter((h) => h.name.toLowerCase() === "set-cookie")
        .map((h) => h.value);
    expect(cleared.some((c) => /^pl_session=;.*Max-Age=0/.test(c))).toBe(true);
});

const pages = [
    ["/", "Stopka", pl, "/terms"],
    ["/en", "Footer", en, "/en/terms"],
    ["/terms", "Stopka", pl, "/terms"],
    ["/en/terms", "Footer", en, "/en/terms"],
    ["/404", "Stopka", pl, "/terms"],
    ["/sign-in/callback?code=invalid&state=invalid", "Stopka", pl, "/terms"],
    ["/gh/example/website", "Stopka", pl, "/terms"],
] as const;

test("every page shows the same labelled footer with the logo and the terms and source links from the locale in order", async ({
    page,
}) => {
    for (const [path, name, locale, terms] of pages) {
        await page.goto(path);
        const nav = page.getByRole("navigation", { name });
        await expect(nav.getByRole("img", { name: "Fundacja Serio" })).toBeVisible();
        expect(
            await nav
                .locator("img, a")
                .evaluateAll((els) =>
                    els.map((e) => (e instanceof HTMLImageElement ? e.alt : e.textContent?.trim())),
                ),
        ).toEqual(["Fundacja Serio", locale.footer.terms, locale.footer.source]);
        const links = nav.getByRole("link");
        await expect(links).toHaveText([locale.footer.terms, locale.footer.source]);
        await expect(links.nth(0)).toHaveAttribute("href", terms);
        await expect(links.nth(1)).toHaveAttribute("href", "https://github.com/serio-ngo/poludzku");
        await expect(links.nth(1)).toHaveAttribute("rel", /noopener/);
    }
});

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
        await expect(bar.getByText(pl.glyph["log-in"].word)).toHaveCount(0);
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

test("the landing main holds one heading, one labelled field and one button", async ({ page }) => {
    for (const [path, locale] of [
        ["/", pl],
        ["/en", en],
    ] as const) {
        await page.goto(path);
        const main = page.getByRole("main");
        await expect(main.locator("h1")).toHaveCount(1);
        await expect(main.getByLabel(locale.entry.label)).toHaveCount(1);
        await expect(main.locator("input")).toHaveCount(1);
        await expect(main.locator("button")).toHaveCount(1);
        await expect(main.locator("a, img, ul, ol, p, section, article, [role=img]")).toHaveCount(
            0,
        );
    }
});

const codes = /\b(fix_checks|inspect_checks|unknown)\b|\d+\/\d+/;

test("Your move is the default view of a signed-in viewer and ?mine=0 shows the board", async ({
    page,
}) => {
    await page.goto("/sign-in");
    await page.goto("/gh/example/website");
    const current = page.locator(".seg a[aria-current=page]");
    await expect(current).toContainText(pl.board.mine);
    const rows = page.locator("ol.moves > li");
    expect(await rows.count()).toBeGreaterThan(0);
    for (const row of await rows.all()) {
        await expect(row.locator("a").nth(0)).toHaveAttribute("href", /^https:\/\/github\.com\//);
        await expect(row.locator("a").nth(1)).toHaveAttribute(
            "href",
            /^\/gh\/example\/website\/\d+$/,
        );
        expect((await row.innerText()).match(codes)).toBeNull();
    }
    await page.goto("/gh/example/website?mine=0");
    await expect(page.locator(".seg a[aria-current=page]")).toContainText(pl.board.all);
    await expect(page.locator("ol.board")).toBeVisible();
    await expect(page.locator("ol.moves")).toHaveCount(0);
});

test("the task page opens with the action row and has no what-next section", async ({ page }) => {
    await page.goto("/sign-in");
    for (const [path, locale] of [
        ["/gh/example/website?mine=0", pl],
        ["/en/gh/example/website?mine=0", en],
    ] as const) {
        await page.goto(path);
        await page.locator("ol.board .card .t").first().click();
        const first = page.locator(".head + .wide");
        await expect(first.locator(".card")).toHaveCount(1);
        await expect(page.getByText(locale === pl ? "Co dalej?" : "What next?")).toHaveCount(0);
        expect((await first.innerText()).match(codes)).toBeNull();
    }
});

test("Your move and a task page do not scroll sideways at 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/sign-in");
    await page.goto("/gh/example/website");
    const flat = () =>
        page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(await flat()).toBe(true);
    await page.locator("main a[href^='/gh/example/website/']").first().click();
    expect(await flat()).toBe(true);
});

test("a board wider than the window scrolls inside itself and keeps sign-out in view", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.goto("/sign-in");
    await page.goto("/gh/example/website?mine=0");
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expect(
        page.getByRole("banner").getByRole("button", { name: pl.glyph["log-out"].word }),
    ).toBeInViewport();
});

test("every control on Your move, the board and a task page is at least 44 px at 320 px", async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/sign-in");
    const small = async () => {
        const out: string[] = [];
        for (const el of await page.locator("main a, main summary, main button").all()) {
            if (!(await el.isVisible())) continue;
            const box = await el.boundingBox();
            if (box && (box.height < 44 || box.width < 44))
                out.push(`${await el.innerText()} ${box.width}x${box.height}`);
        }
        return out;
    };
    await page.goto("/gh/example/website");
    expect(await small()).toEqual([]);
    await page.goto("/gh/example/website?mine=0");
    expect(await small()).toEqual([]);
    await page.locator("main a[href^='/gh/example/website/']").first().click();
    expect(await small()).toEqual([]);
});

test("a viewer with no action defaults to All", async ({ page }) => {
    await page.goto("/sign-in");
    await page.goto("/gh/example/store");
    await expect(page.locator(".seg a[aria-current=page]")).toContainText(pl.board.all);
    await expect(page.locator("ol.board")).toBeVisible();
});

const step = (page: any, name: string) => page.getByRole("region", { name, exact: true });

test("the repository step is the same for every reader and Your move stays personal", async ({
    page,
}) => {
    const read = async () => {
        const region = step(page, "Następny krok");
        await expect(region).toHaveCount(1);
        await expect(region.getByRole("link")).toHaveCount(1);
        return [
            await region.getByRole("link").innerText(),
            await region.getByRole("link").getAttribute("href"),
            await region.getByText("ola", { exact: true }).count(),
        ];
    };
    await page.goto("/gh/example/steps");
    const anon = await read();
    expect(anon).toEqual([
        "Zablokowane: zobacz status",
        "https://github.com/example/steps/issues/5#issuecomment-1",
        1,
    ]);
    await page.goto("/sign-in?as=ben&next=/gh/example/steps");
    expect(await read()).toEqual(anon);
    await expect(page.locator(".seg a[aria-current=page]")).toContainText(pl.board.mine);
    await expect(page.locator("ol.moves").getByText("Przejrzyj #4", { exact: true })).toHaveCount(
        1,
    );
    await page.goto("/gh/example/agents");
    await expect(step(page, "Nic nie czeka na ludzi")).toHaveCount(1);
    await page.goto("/gh/example/unclear");
    await expect(step(page, "Nie wiadomo, co dalej")).toHaveCount(1);
});

test("signed-out readers see each action link in neutral wording with the responsible person beside it", async ({
    page,
}) => {
    for (const [path, neutral, name] of [
        [
            "/gh/example/website",
            /^(Pytania do opisu czekają na odpowiedź|Opis do zatwierdzenia|Testy do zatwierdzenia #\d+|Zablokowane: zobacz status|Do poprawy po przeglądzie #\d+|Do przejrzenia #\d+|Do scalenia #\d+|Do naprawy: .+|Do odpowiedzi: .+|Nie wiadomo)$/,
            "Następny krok",
        ],
        [
            "/en/gh/example/website",
            /^(Questions on the description await an answer|Description to approve|Tests to approve on #\d+|Blocked: see the status|Review to address on #\d+|To review #\d+|To merge #\d+|To fix: .+|Reply due: .+|Unclear)$/,
            "Next step",
        ],
    ] as const) {
        await page.goto(path);
        const links = page.locator("main .card a.act[href^='https://github.com/']");
        expect(await links.count()).toBeGreaterThan(0);
        for (const link of await links.all()) {
            expect((await link.innerText()).trim()).toMatch(neutral);
            const card = link.locator("xpath=ancestor::div[contains(@class,'card')][1]");
            await expect(card.locator(".mover")).toHaveCount(1);
        }
        await expect(page.getByRole("region", { name, exact: true })).toHaveCount(1);
        expect(await page.locator("body").innerText()).not.toMatch(
            /gpt|llama|claude|openai|anthropic|workers ai|cloudflare|llm/i,
        );
    }
});

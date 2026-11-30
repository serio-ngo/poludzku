import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createGithub } from "./lib/github.ts";
import { derive, present } from "./lib/stages.mjs";
import { parseRoute } from "./lib/route.ts";
import { entryPath } from "./lib/entry.ts";
import { getRec, putRec, safeNext, sessionCookie } from "./lib/session.ts";
import { isLocalGh, isSynthetic, readNext } from "./lib/auth.ts";
import { __removeInstallation, __reset, __revokeAccess, __setVisibility, syntheticFetch } from "./lib/synthetic/index.ts";
import { board, mine } from "./components/view.ts";
import pl from "./locales/pl.ts";
import en from "./locales/en.ts";
import { SITE } from "./config/site.ts";

const env = { GITHUB_UPSTREAM: "synthetic" };
const OLA = { viewerToken: "ghu_synthetic_ola", viewerLogin: "ola" };
const BEN = { viewerToken: "ghu_synthetic_ben", viewerLogin: "ben" };
const api = (o = {}) => createGithub({ env, ...o });
const NO_ACCESS = { ok: false, reason: "no-access" };
const UNAVAILABLE = { ok: false, reason: "unavailable" };
const memory = () => {
    const store = new Map();
    const c = { puts: 0, match: async (k) => store.get(k)?.clone(), put: async (k, r) => void (c.puts++, store.set(k, r)) };
    return c;
};

beforeEach(() => __reset());

test("every synthetic task derives its stage, health and mover through the real adapter", async () => {
    for (const [repo, n, outcome, stage, health, mover] of [
        ["website", 1, "open", 1, "no-checks", "nobody"],
        ["website", 2, "open", 2, "pending", "agent"],
        ["website", 3, "open", 3, "no-checks", "person"],
        ["website", 4, "open", 4, "pending", "agent"],
        ["website", 5, "open", 4, "no-checks", "person"],
        ["website", 6, "open", 5, "passing", "person"],
        ["website", 7, "open", 6, "passing", "agent"],
        ["website", 8, "open", 7, "passing", "person"],
        ["website", 9, "open", 7, "parked", "person"],
        ["website", 10, "open", 7, "failed", "person"],
        ["website", 11, "done", 7, "unknown", "nobody"],
        ["website", 13, "closed", null, "unknown", "nobody"],
        ["store", 3, "open", 3, "pending", "automation"],
        ["store", 5, "open", 5, "passing", "person"],
        ["custom", 2, "open", 2, "no-checks", "agent"],
        ["custom", 4, "open", null, "no-checks", "unknown"],
    ]) {
        const v = present(derive((await api().getTask("example", repo, n)).data));
        assert.deepEqual([v.outcome, v.stage?.index ?? null, v.health, v.mover.kind], [outcome, stage, health, mover], `${repo}#${n}`);
    }
    const preset = async (repo) => present(derive((await api().getTask("example", repo, 1)).data));
    assert.deepEqual([(await preset("website")).preset, (await preset("store")).preset, (await preset("custom")).stage.total], ["lifecycle", "generic", 3]);
});

test("a parked task assigned to the viewer names the viewer as the mover", async () => {
    const v = derive((await api(OLA).getTask("example", "website", 9)).data);
    assert.equal(v.mover.kind, "viewer");
});

test("same-title tasks keep their own runs and movers", async () => {
    const rows = (await api().listTasks("example", "website")).data.rows;
    const [a, b] = [4, 5].map((n) => rows.find((r) => r.number === n));
    assert.equal(a.title, b.title);
    assert.deepEqual([a.view.mover.kind, b.view.mover.kind, b.view.mover.login], ["agent", "person", "ben"]);
    assert.equal(rows.some((r) => r.number === 18), false, "a pull request closing a listed issue is not listed twice");
});

test("empty, failed and partial lists are three different answers", async () => {
    assert.deepEqual((await api().listTasks("example", "empty")).data, { rows: [], partial: false });
    assert.deepEqual(await api().listTasks("example", "outage"), UNAVAILABLE);
    const budget = SITE.requestBudget.requests;
    const run = (n) => ((SITE.requestBudget.requests = n), api().listTasks("example", "many"));
    const [partial, full] = [await run(1), await run(99)];
    SITE.requestBudget.requests = budget;
    assert.equal(partial.data.partial, true);
    assert.deepEqual([full.data.partial, full.data.rows.length], [false, 30]);
});

test("the stage board keeps every row and puts an unknown stage in the trailing column", async () => {
    const rows = async (repo) => (await api().listTasks("example", repo)).data.rows;
    const count = (cols) => cols.reduce((n, c) => n + c.rows.length, 0);
    const [w, c] = [await rows("website"), await rows("custom")];
    const website = board(w, "en");
    assert.deepEqual([website.length, count(website)], [7, w.length]);
    const custom = board(c, "en");
    const last = custom.at(-1);
    assert.equal(count(custom), c.length);
    assert.deepEqual([last.index, last.rows.map((r) => r.number)], [null, [4]]);
});

test("private data reaches only a viewer GitHub lets in", async () => {
    assert.deepEqual(await api().getRepo("example", "private"), NO_ACCESS);
    assert.deepEqual(await api(BEN).getRepo("example", "private"), NO_ACCESS);
    assert.equal((await api(OLA).listTasks("example", "private")).ok, true);
    __revokeAccess("ola", "example/private");
    assert.deepEqual(await api(OLA).getRepo("example", "private"), NO_ACCESS);
    assert.deepEqual(await api({ viewerToken: "ghu_synthetic_expired" }).getRepo("example", "website"), { ok: false, reason: "expired" });
    const missing = await api().getRepo("example", "missing");
    assert.deepEqual([await api().getRepo("example", "no-app"), await api(OLA).getRepo("example", "no-app")], [missing, missing]);
});

test("a warmed public cache stops serving on visibility or installation loss and never holds private reads", async () => {
    const cache = memory();
    const get = (o = {}) => api({ cache, ...o }).getTask("example", "website", 4);
    const first = await get();
    assert.deepEqual(await get(), JSON.parse(JSON.stringify(first)));
    assert.equal(cache.puts, 1, "second read came from the cache");
    __setVisibility("example/website", "private");
    assert.deepEqual(await get(), NO_ACCESS);
    __setVisibility("example/website", "public");
    assert.equal((await get()).ok, true);
    __removeInstallation("example/website");
    assert.deepEqual(await get(), NO_ACCESS);
    __reset();
    const fresh = memory();
    await api({ cache: fresh }).listTasks("example", "outage");
    await api({ cache: fresh, ...OLA }).getTask("example", "private", 1);
    await api({ cache: fresh, ...OLA }).listTasks("example", "website");
    assert.equal(fresh.puts, 0);
});

test("upstream failures and hostile links become unavailable, never invented data", async () => {
    const via = (fetch) => createGithub({ env, fetch });
    assert.deepEqual(await via(async () => { throw new Error("offline"); }).getRepo("example", "website"), UNAVAILABLE);
    assert.deepEqual(await via(async () => new Response("{}", { status: 403, headers: { "x-ratelimit-remaining": "0" } })).getRepo("example", "website"), UNAVAILABLE);
    const hostile = via(async (u, i) =>
        String(u).endsWith("/graphql")
            ? new Response((await (await syntheticFetch(u, i)).text()).replaceAll("https://github.com/", "https://evil.example/"))
            : syntheticFetch(u, i),
    );
    assert.deepEqual(await hostile.getTask("example", "website", 1), UNAVAILABLE);
    const task = (await api().getTask("example", "website", 8)).data;
    for (const u of [task.url, ...task.prs.flatMap((p) => [p.url, ...p.checks.items.map((i) => i.url)]), ...task.runs.map((r) => r.url)])
        assert.match(u, /^https:\/\/github\.com\//);
});

test("a secondary rate limit is unavailable, not no access", async () => {
    const limited = createGithub({ env, fetch: async () => new Response('{"message":"You have exceeded a secondary rate limit."}', { status: 403 }) });
    assert.deepEqual(await limited.getRepo("example", "website"), UNAVAILABLE);
});

test("a 401 on an installation token drops it, so the next read mints a fresh one", async () => {
    let mints = 0;
    let reject = true;
    const anon = createGithub({
        env,
        fetch: async (u, i) => {
            const path = new URL(String(u)).pathname;
            if (path.endsWith("/access_tokens")) mints++;
            if (path === "/repos/example/website" && reject) return (reject = false), new Response("{}", { status: 401 });
            return syntheticFetch(u, i);
        },
    });
    assert.deepEqual(await anon.getRepo("example", "website"), UNAVAILABLE);
    const before = mints;
    assert.equal((await anon.getRepo("example", "website")).ok, true);
    assert.equal(mints, before + 1);
});

test("local gh mode reads with the developer token and never asks for an App installation", async () => {
    const urls = [];
    const repo = { owner: { login: "example" }, name: "website", full_name: "example/website", id: 1, private: false, html_url: "https://github.com/example/website", default_branch: "main" };
    const local = createGithub({
        env: { GITHUB_UPSTREAM: "gh", GITHUB_DEV_TOKEN: "dev-token" },
        localGh: true,
        fetch: async (u) => (urls.push(String(u)), Response.json(repo)),
    });
    assert.equal((await local.getRepo("example", "website")).ok, true);
    assert.deepEqual(urls, ["https://api.github.com/repos/example/website"]);
});

test("production never uses the synthetic upstream", () => {
    assert.equal(isSynthetic({ GITHUB_UPSTREAM: "synthetic" }, true) || isSynthetic({}, true), false);
    const gh = { GITHUB_UPSTREAM: "gh" };
    assert.deepEqual([isLocalGh(gh, new URL("http://localhost:4321/")), isLocalGh(gh, new URL("https://x.workers.dev/")), isLocalGh(gh, new URL("http://localhost/"), true)], [true, false, false], "the developer's token is used only on loopback outside production");
});

test("pull requests and branches resolve to one canonical task", async () => {
    assert.equal((await api().getTask("example", "website", 16)).data.canonical, 6);
    assert.equal((await api().getTask("example", "website", 31)).data.canonical, undefined);
    assert.deepEqual(await api().getTask("example", "website", 999), { ok: false, reason: "not-found" });
    assert.deepEqual((await api().resolveBranch("example", "website", "agent/12-footer")).data, { to: 12 });
    assert.deepEqual((await api().resolveBranch("example", "website", "empty-branch")).data, { to: null, url: "https://github.com/example/website/tree/empty-branch" });
});

test("routes and the entry box accept GitHub addresses and reject everything else", () => {
    assert.deepEqual(parseRoute("example", "website", "42"), { kind: "task", number: 42 });
    assert.deepEqual(parseRoute("example", "website", "tree/agent/12-x"), { kind: "branch", branch: "agent/12-x" });
    for (const [o, r, rest] of [["", "website", ""], ["example", "..", "x"], ["example", "website", "007"], ["example", "website", "12345678901"], ["example", "website", "tree/a/../b"], ["example", "website", "tree/a\nb"]])
        assert.deepEqual(parseRoute(o, r, rest), { kind: "invalid" }, `${o}/${r}/${rest}`);
    assert.equal(entryPath("https://github.com/example/website/pull/7"), "/gh/example/website/7");
    assert.equal(entryPath("example/website"), "/gh/example/website");
});

test("sign-in never redirects off-site and sessions end on time", async () => {
    for (const bad of ["//evil", "https://evil", "/\\evil", "/\t/evil.test", null])
        assert.equal(safeNext(bad), "/", String(bad));
    assert.equal(safeNext("/gh/a/b"), "/gh/a/b");
    assert.equal(readNext(new Request("http://x.test/", { headers: { cookie: "pl_next=%2F%2Fevil.test" } })), "/");
    assert.match(sessionCookie("a", "https://poludzku.info", 5), /^__Host-pl_session=a; .*HttpOnly; SameSite=Lax; Secure$/);
    const m = new Map();
    const s = { alarm: 0, put: async (k, v) => void m.set(k, v), get: async (k) => m.get(k), deleteAll: async () => m.clear(), setAlarm: async (t) => void (s.alarm = t), deleteAlarm: async () => {} };
    await putRec(s, { token: "t", login: "ola", expiresAt: 10 ** 15 }, 1000);
    assert.equal(s.alarm, 1000 + 8 * 3_600_000);
    assert.equal((await getRec(s, 2000)).login, "ola");
    assert.equal(await getRec(s, s.alarm), null);
});

test("sign-in exchange reports a bad code as expired", async () => {
    const t = await api().exchangeCode("synthetic-ola", "http://localhost:4321/sign-in/callback");
    assert.deepEqual((await api().getViewer(t.data.token)).data, { login: "ola" });
    assert.deepEqual(await api().exchangeCode("bad-code", "x"), { ok: false, reason: "expired" });
});

test("PL and EN carry the same words", () => {
    const shape = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === "object" && !Array.isArray(v) ? shape(v) : typeof v]));
    assert.deepEqual(shape(pl), shape(en));
});

const decide = () => import("./lib/decide.ts");
const taskOf = async (n, repo = "website", who = OLA) => (await api(who).getTask("example", repo, n)).data;
const OPTS = { model: "clef-flash", threshold: 0.8, deadlineMs: 1500, maxTasks: 20 };
const rulesOf = async (ev) => (await (await decide()).recommend(undefined, [ev], OPTS))[0];
const withPr = (ev, patch) => ({ ...ev, prs: [{ ...ev.prs[0], ...patch }, ...ev.prs.slice(1)] });
const checksOf = (ev, conclusion) => ({ ...ev.prs[0].checks, items: ev.prs[0].checks.items.map((i) => ({ ...i, conclusion })) });
const reply = (input, pick) => {
    const one = (q, [choice, p]) => ({ choice, probabilities: Object.fromEntries(Object.keys(q.criteria).map((k) => [k, k === choice ? p : 0.01])) });
    return { answers: Object.fromEntries(Object.entries(input.questions).map(([k, q]) => [k, one(q, pick[k])])) };
};
const stub = (pick, ms = 0) => ({ run: async (_m, input) => (ms && (await new Promise((r) => setTimeout(r, ms))), reply(input, pick)) });
const GOOD = { action: ["review", 0.94], evidence: ["pr:28", 0.9], who: ["ola", 0.9] };

test("a confident model answer on an open pull request recommends review with that pull request's link", async () => {
    const { recommend } = await decide();
    const ev = await taskOf(9, "extra");
    const [r] = await recommend(stub(GOOD), [ev], OPTS);
    assert.equal(r.action, "review");
    assert.equal(r.href, "https://github.com/example/extra/pull/28");
    assert.equal(r.mover.kind, "viewer");
});

test("a failed, empty, unsure, unknown-evidence, unknown-who or late model answer falls back to the rules result", async () => {
    const { recommend } = await decide();
    const ev = await taskOf(9, "extra");
    const want = await rulesOf(ev);
    const cases = [
        { run: async () => { throw new Error("down"); } },
        { run: async () => ({}) },
        stub({ ...GOOD, action: ["review", 0.79] }),
        stub({ ...GOOD, evidence: ["pr:999", 0.9] }),
        stub({ ...GOOD, who: ["zed", 0.9] }),
        stub(GOOD, 200),
    ];
    for (const [i, ai] of cases.entries()) {
        const [r] = await recommend(ai, [ev], { ...OPTS, deadlineMs: 50 });
        assert.equal(r.action, want.action, `case ${i}`);
        assert.equal(r.href, want.href, `case ${i}`);
    }
});

test("a confident unknown answer overrides a rules move for the viewer", async () => {
    const { recommend } = await decide();
    const ev = await taskOf(9, "extra");
    assert.notEqual((await rulesOf(ev)).action, "unknown");
    const [r] = await recommend(stub({ action: ["unknown", 0.88], evidence: ["task", 0.9], who: ["ola", 0.9] }), [ev], OPTS);
    assert.equal(r.action, "unknown");
});

test("without an AI binding every task gets the rules result", async () => {
    const { recommend } = await decide();
    const evs = [await taskOf(3), await taskOf(9, "extra"), await taskOf(10)];
    const got = await recommend(undefined, evs, OPTS);
    assert.deepEqual(got.map((x) => x.action), ["approve_spec", "review", "fix_checks"]);
});

test("only the most recently updated tasks up to maxTasks are sent to the model", async () => {
    const { recommend } = await decide();
    const evs = [
        { ...(await taskOf(1, "store")), updatedAt: "2026-02-01T08:01:00Z" },
        { ...(await taskOf(9, "extra")), updatedAt: "2026-02-01T08:03:00Z" },
        { ...(await taskOf(3, "store")), updatedAt: "2026-02-01T08:02:00Z" },
    ];
    let calls = 0;
    const got = await recommend({ run: async () => (calls++, {}) }, evs, { ...OPTS, maxTasks: 2 });
    assert.equal(calls, 2);
    assert.equal(got.length, 3);
    assert.equal(got[0].action, (await rulesOf(evs[0])).action);
});

test("twenty tasks are decided in parallel within the deadline", async () => {
    const { recommend } = await decide();
    const base = await taskOf(9, "extra");
    const evs = Array.from({ length: 20 }, (_, i) => ({ ...base, number: 100 + i }));
    const t0 = Date.now();
    const got = await recommend(stub(GOOD, 100), evs, OPTS);
    assert.equal(got.length, 20);
    assert.ok(Date.now() - t0 < 300);
});

test("the state sent to the model holds only allowed facts and at most 500 characters of recent human comments", async () => {
    const { stateOf } = await decide();
    const ev = {
        ...(await taskOf(9, "extra")),
        comments: [
            { author: "ben", at: "2026-02-01T09:00:00Z", body: "x".repeat(2000) },
        ],
    };
    const s = stateOf(ev);
    assert.deepEqual(Object.keys(s).sort(), ["checks", "comments", "labels", "mover", "participants", "prs", "requestedReviewers", "stage", "title"]);
    const text = JSON.stringify(s);
    assert.ok(!text.includes("https://"));
    assert.ok(!text.includes("AC1: Criterion text."));
    for (const k of ["url", "body", "token"]) assert.ok(!(k in s), k);
    const list = Object.values(s).find((v) => Array.isArray(v) && v.some((c) => c && typeof c === "object" && "body" in c));
    assert.equal(list.length, 1);
    assert.deepEqual(Object.keys(list[0]).sort(), ["at", "author", "body"]);
    assert.ok(list[0].body.length <= 500);
});

test("rules recommendations on the synthetic tasks use a known action and a github link", async () => {
    for (const [repo, n] of [["website", 3], ["website", 6], ["website", 8], ["website", 9], ["website", 10], ["website", 11], ["store", 5], ["custom", 4]]) {
        const r = await rulesOf(await taskOf(n, repo));
        assert.ok(["review", "fix_checks", "reply", "merge", "wait", "unknown", "approve_spec", "answer_spec", "approve_tests", "unblock", "address_review"].includes(r.action), `${repo}#${n}`);
        assert.ok(r.href.startsWith("https://github.com/"), `${repo}#${n}`);
    }
});

test("a malformed model answer falls back to the rules result", async () => {
    const { recommend } = await decide();
    const ev = await taskOf(9, "extra");
    const want = await rulesOf(ev);
    const pick = { action: ["unknown", 0.9], evidence: ["task", 0.9], who: ["ola", 0.9] };
    const broken = {
        "a missing criteria key": (p) => delete p.unknown,
        "a probability above 1": (p) => (p.unknown = 1.5),
        "a non-numeric probability": (p) => (p.unknown = "x"),
        "an extra unknown key": (p) => (p.extra = 0.1),
        "a choice outside the criteria": (_p, a) => (a.choice = "nope"),
    };
    for (const [name, mutate] of Object.entries(broken)) {
        const ai = { run: async (_m, input) => {
            const r = reply(input, pick);
            mutate(r.answers.action.probabilities, r.answers.action);
            return r;
        } };
        const [r] = await recommend(ai, [ev], OPTS);
        assert.equal(r.action, want.action, name);
        assert.equal(r.href, want.href, name);
    }
});

test("fix_checks from the model without a failing check falls back to the rules result", async () => {
    const { recommend } = await decide();
    const ev = await taskOf(9, "extra");
    const want = await rulesOf(ev);
    assert.notEqual(want.action, "fix_checks");
    const [r] = await recommend(stub({ action: ["fix_checks", 0.9], evidence: ["task", 0.9], who: ["ola", 0.9] }), [ev], OPTS);
    assert.equal(r.action, want.action);
});

test("a repeated task is answered from the cache with one model call and the same result", async () => {
    const { recommend } = await decide();
    const store = new Map();
    const cache = {
        match: async (k) => (store.has(k) ? new Response(store.get(k)) : undefined),
        put: async (k, res) => void store.set(k, await res.text()),
    };
    const ev = await taskOf(9, "extra");
    let calls = 0;
    const ai = { run: async (m, input) => (calls++, stub(GOOD).run(m, input)) };
    const first = await recommend(ai, [ev], OPTS, cache);
    const second = await recommend(ai, [ev], OPTS, cache);
    assert.equal(calls, 1);
    assert.deepEqual(second, first);
    assert.ok([...store.keys()].every((k) => /^https:\/\/decide\.invalid\/[0-9a-f]{64}$/.test(k)));
    assert.ok([...store.values()].every((v) => !v.includes("probabilities")));
});

test("a bot comment on a task the viewer moves is dropped by the adapter, so no reply is recommended", async () => {
    const ev = await taskOf(1, "custom");
    assert.equal(present(derive(ev)).mover.kind, "viewer");
    assert.equal(ev.rec.action, "unknown");
});

const PICK = (action, evidence, who = "ola") => ({ action: [action, 0.9], evidence: [evidence, 0.9], who: [who, 0.9] });
const comment = (author) => ({ author, at: "2026-02-01T09:00:00Z", body: "Invented question?", url: "https://github.com/example/custom/issues/1#issuecomment-9" });
const variants = async () => {
    const eight = await taskOf(9, "extra");
    const one = await taskOf(1, "custom");
    return {
        fix_checks: withPr(eight, { author: "ola", checks: checksOf(eight, "failure") }),
        merge: { ...one, prs: [{ ...eight.prs[0], requestedReviewers: [], closingIssues: [1], closingComplete: true }] },
        reply: { ...one, comments: [comment("ben")] },
        mine: { ...one, comments: [comment("ola")] },
    };
};

test("rules recommend fix_checks, merge and reply, and never reply to the viewer's own comment", async () => {
    const v = await variants();
    assert.equal((await rulesOf(v.fix_checks)).action, "fix_checks");
    assert.equal((await rulesOf(v.merge)).action, "merge");
    const reply = await rulesOf(v.reply);
    assert.equal(reply.action, "reply");
    assert.equal(reply.login, "ben");
    assert.equal((await rulesOf(v.mine)).action, "unknown");
    const older = { ...v.reply, comments: [comment("ben"), comment("ola")] };
    assert.equal((await rulesOf(older)).action, "unknown");
});

test("model answers the evidence does not support fall back to the rules result", async () => {
    const { recommend } = await decide();
    const v = await variants();
    const eight = await taskOf(9, "extra");
    const merged = withPr(eight, { state: "merged" });
    const draftMerge = { ...v.merge, prs: [{ ...v.merge.prs[0], draft: true }] };
    const failMerge = { ...v.merge, prs: [{ ...v.merge.prs[0], checks: checksOf(eight, "failure") }] };
    const cases = [
        [eight, PICK("fix_checks", "check:ci")],
        [merged, PICK("review", "pr:28")],
        [draftMerge, PICK("merge", "pr:28")],
        [failMerge, PICK("merge", "pr:28")],
        [v.mine, PICK("reply", "comment:0")],
        [v.reply, { ...PICK("reply", "comment:0"), who: ["ola", 0.79] }],
    ];
    for (const [i, [ev, pick]] of cases.entries()) {
        const [got] = await recommend(stub(pick), [ev], OPTS);
        const want = await rulesOf(ev);
        assert.deepEqual(got, want, `case ${i}`);
    }
});

test("the cache holds only the three choices with their probability and changes key when a check changes", async () => {
    const { recommend } = await decide();
    const store = new Map();
    const cache = {
        match: async (k) => (store.has(k) ? new Response(store.get(k)) : undefined),
        put: async (k, res) => void store.set(k, await res.text()),
    };
    const ev = await taskOf(9, "extra");
    let calls = 0;
    const ai = { run: async (m, input) => (calls++, stub(GOOD).run(m, input)) };
    await recommend(ai, [ev], OPTS, cache);
    const answers = JSON.parse([...store.values()][0]);
    assert.deepEqual(Object.keys(answers).sort(), ["action", "evidence", "who"]);
    for (const a of Object.values(answers)) assert.deepEqual(Object.keys(a).sort(), ["choice", "p"]);
    await recommend(ai, [withPr(ev, { checks: checksOf(ev, "failure") })], OPTS, cache);
    assert.equal(calls, 2);
    assert.equal(store.size, 2);
});

test("a cached answer that fails validation is replaced by a model call", async () => {
    const { recommend } = await decide();
    const cache = { match: async () => new Response(JSON.stringify({ answers: {} })), put: async () => {} };
    let calls = 0;
    const ai = { run: async (m, input) => (calls++, stub(GOOD).run(m, input)) };
    const [r] = await recommend(ai, [await taskOf(9, "extra")], OPTS, cache);
    assert.equal(calls, 1);
    assert.equal(r.action, "review");
});

test("Your move orders unblock, fix checks, address the review, answer the spec questions, reply, approve the spec, approve the tests, review, merge, unknown then the longest waiting first", () => {
    const row = (action, updatedAt, kind = "viewer") => ({ updatedAt, view: { mover: { kind }, rec: { action } } });
    const rows = [
        row("unknown", "2026-02-01T08:01:00Z"),
        row("merge", "2026-02-01T08:01:00Z"),
        row("review", "2026-02-01T08:09:00Z"),
        row("review", "2026-02-01T08:02:00Z"),
        row("approve_tests", "2026-02-01T08:03:00Z"),
        row("approve_spec", "2026-02-01T08:04:00Z"),
        row("reply", "2026-02-01T08:05:00Z"),
        row("answer_spec", "2026-02-01T08:06:00Z"),
        row("address_review", "2026-02-01T08:07:00Z"),
        row("fix_checks", "2026-02-01T08:07:00Z"),
        row("unblock", "2026-02-01T08:08:00Z"),
        row("unblock", "2026-02-01T08:02:00Z"),
        row("wait", "2026-02-01T08:00:00Z"),
        row("review", "2026-02-01T08:00:00Z", "person"),
    ];
    assert.deepEqual(mine(rows).map((r) => [r.view.rec.action, r.updatedAt.slice(14, 16)]), [
        ["unblock", "02"], ["unblock", "08"], ["fix_checks", "07"], ["address_review", "07"], ["answer_spec", "06"], ["reply", "05"], ["approve_spec", "04"], ["approve_tests", "03"], ["review", "02"], ["review", "09"], ["merge", "01"], ["unknown", "01"],
    ]);
});

test("a Lifecycle task gets the human step the Lifecycle waits on with its record as evidence, without asking the model", async () => {
    const { recommend } = await decide();
    const [a, b, c] = [await taskOf(1, "flow"), await taskOf(2, "flow"), await taskOf(3, "flow")];
    let calls = 0;
    const ai = { run: async (m, input) => (calls++, stub(PICK("merge", "task")).run(m, input)) };
    const got = await recommend(ai, [a, b, c], OPTS);
    assert.deepEqual(
        got.slice(0, 2).map((r) => [r.action, r.mover.login, r.href]),
        [
            ["approve_spec", "ola", "https://github.com/example/flow/issues/1#issuecomment-1"],
            ["unblock", "ola", "https://github.com/example/flow/issues/2#issuecomment-1"],
        ],
    );
    assert.equal(calls, 1);
    assert.equal(got[2].action, "wait");
});

test("a ready Lifecycle pull request goes to merge, and a change request on its head sends the author to address the review", async () => {
    const { recommend } = await decide();
    const ev = await taskOf(6, "flow", BEN);
    const ready = await rulesOf(ev);
    assert.deepEqual([ready.action, ready.mover.login], ["merge", "ben"]);
    const head = ev.prs[0].headSha;
    const changes = { author: "ben", state: "CHANGES_REQUESTED", body: "Fix", commitId: head, at: "2026-02-01T09:30:00Z" };
    const lifecycle = withPr(ev, { reviews: [...ev.prs[0].reviews, changes] });
    const lc = await rulesOf(lifecycle);
    assert.deepEqual([lc.action, lc.mover.login], ["address_review", "ala"]);
    const generic = await taskOf(5, "store", {});
    const [gen] = await recommend(stub(PICK("merge", "pr:15", "ala")), [generic], OPTS);
    assert.deepEqual([gen.action, gen.mover.login], ["address_review", "ala"]);
});

test("each requested reviewer gets the task, a superseded failure stops counting, a closed issue's pull request opens itself", async () => {
    for (const who of [OLA, BEN]) {
        const rows = (await api(who).listTasks("example", "extra")).data.rows;
        assert.ok(mine(rows).some((r) => r.number === 25), who.viewerLogin);
    }
    const ev = await taskOf(26, "extra", {});
    assert.equal(present(derive(ev)).health, "passing");
    const lint = { ...ev.runs[0], id: 303, name: "lint", conclusion: "failure" };
    assert.equal(present(derive({ ...ev, runs: [...ev.runs, lint] })).health, "failed");
    assert.equal((await api().getTask("example", "extra", 27)).data.canonical, undefined);
});

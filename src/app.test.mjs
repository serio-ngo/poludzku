import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createGithub } from "./lib/github.ts";
import { derive, present } from "./lib/stages.mjs";
import { parseRoute } from "./lib/route.ts";
import { entryPath } from "./lib/entry.ts";
import { getRec, putRec, safeNext, sessionCookie } from "./lib/session.ts";
import { isLocalGh, isSynthetic, readNext } from "./lib/auth.ts";
import { __removeInstallation, __reset, __revokeAccess, __setVisibility, syntheticFetch } from "./lib/synthetic/index.ts";
import * as views from "./components/view.ts";
import pl from "./locales/pl.ts";
import en from "./locales/en.ts";
import { SITE } from "./config/site.ts";

const { board, mine, step } = views;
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
const modelTask = async (n = 8) => ({ ...(await taskOf(n)), topics: [] });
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
const GOOD = { action: ["review", 0.94], evidence: ["pr:18", 0.9], who: ["ola", 0.9] };

test("a confident model answer on an open pull request recommends review with that pull request's link", async () => {
    const { recommend } = await decide();
    const ev = await modelTask();
    const [r] = await recommend(stub(GOOD), [ev], OPTS);
    assert.equal(r.action, "review");
    assert.equal(r.href, "https://github.com/example/website/pull/18");
    assert.equal(r.mover.kind, "viewer");
});

test("a failed, empty, unsure, unknown-evidence, unknown-who or late model answer falls back to the rules result", async () => {
    const { recommend } = await decide();
    const ev = await modelTask();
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
    const ev = await modelTask();
    assert.notEqual((await rulesOf(ev)).action, "unknown");
    const [r] = await recommend(stub({ action: ["unknown", 0.88], evidence: ["task", 0.9], who: ["ola", 0.9] }), [ev], OPTS);
    assert.equal(r.action, "unknown");
});

test("without an AI binding every task gets the rules result", async () => {
    const { recommend } = await decide();
    const evs = [await modelTask(3), await modelTask(), await modelTask(10)];
    const got = await recommend(undefined, evs, OPTS);
    assert.deepEqual(got.map((x) => x.action), ["unknown", "review", "fix_checks"]);
});

test("only the most recently updated tasks up to maxTasks are sent to the model", async () => {
    const { recommend } = await decide();
    const evs = [
        { ...(await modelTask(3)), updatedAt: "2026-02-01T08:01:00Z" },
        { ...(await modelTask()), updatedAt: "2026-02-01T08:03:00Z" },
        { ...(await modelTask(9)), updatedAt: "2026-02-01T08:02:00Z" },
    ];
    let calls = 0;
    const got = await recommend({ run: async () => (calls++, {}) }, evs, { ...OPTS, maxTasks: 2 });
    assert.equal(calls, 2);
    assert.equal(got.length, 3);
    assert.equal(got[0].action, (await rulesOf(evs[0])).action);
});

test("twenty tasks are decided in parallel within the deadline", async () => {
    const { recommend } = await decide();
    const base = await modelTask();
    const evs = Array.from({ length: 20 }, (_, i) => ({ ...base, number: 100 + i }));
    const t0 = Date.now();
    const got = await recommend(stub(GOOD, 100), evs, OPTS);
    assert.equal(got.length, 20);
    assert.ok(Date.now() - t0 < 300);
});

test("the state sent to the model holds only allowed facts and at most 500 characters of recent human comments", async () => {
    const { stateOf } = await decide();
    const ev = {
        ...(await modelTask()),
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
        assert.ok(["review", "fix_checks", "address_review", "reply", "merge", "answer_spec", "approve_spec", "approve_tests", "unblock", "wait", "unknown"].includes(r.action), `${repo}#${n}`);
        assert.ok(r.href.startsWith("https://github.com/"), `${repo}#${n}`);
    }
});

test("a malformed model answer falls back to the rules result", async () => {
    const { recommend } = await decide();
    const ev = await modelTask();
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
    const ev = await modelTask();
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
    const ev = await modelTask();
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
    const eight = await modelTask();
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
    const eight = await modelTask();
    const merged = withPr(eight, { state: "merged" });
    const draftMerge = { ...v.merge, prs: [{ ...v.merge.prs[0], draft: true }] };
    const failMerge = { ...v.merge, prs: [{ ...v.merge.prs[0], checks: checksOf(eight, "failure") }] };
    const cases = [
        [eight, PICK("fix_checks", "check:ci")],
        [merged, PICK("review", "pr:18")],
        [draftMerge, PICK("merge", "pr:18")],
        [failMerge, PICK("merge", "pr:18")],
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
    const ev = await modelTask();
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
    const [r] = await recommend(ai, [await modelTask()], OPTS, cache);
    assert.equal(calls, 1);
    assert.equal(r.action, "review");
});

test("Your move lists the viewer's own moves and every requested review, ordered, never wait", () => {
    const row = (action, updatedAt, mover = { kind: "viewer", login: "ola" }, reviewers) => ({ updatedAt, view: { mover, rec: { action, mover, ...(reviewers ? { reviewers } : {}) } } });
    const rows = [
        row("unknown", "2026-02-01T08:01:00Z"),
        row("merge", "2026-02-01T08:01:00Z"),
        row("review", "2026-02-01T08:09:00Z"),
        row("review", "2026-02-01T08:02:00Z"),
        row("reply", "2026-02-01T08:05:00Z"),
        row("address_review", "2026-02-01T08:06:00Z"),
        row("fix_checks", "2026-02-01T08:07:00Z"),
        row("wait", "2026-02-01T08:00:00Z"),
        row("review", "2026-02-01T08:00:00Z", { kind: "person", login: "ben" }),
        row("review", "2026-02-01T08:03:00Z", { kind: "person", login: "zed" }, ["ben", "ola"]),
        row("wait", "2026-02-01T08:00:00Z", { kind: "agent" }, ["ola"]),
    ];
    assert.deepEqual(mine(rows, "ola").map((r) => [r.view.rec.action, r.updatedAt.slice(14, 16)]), [
        ["fix_checks", "07"], ["address_review", "06"], ["reply", "05"], ["review", "02"], ["review", "03"], ["review", "09"], ["merge", "01"], ["unknown", "01"],
    ]);
});

const lifeRow = (action, updatedAt, source = "lifecycle") => ({ updatedAt, view: { rec: { action, source, mover: { kind: "person", login: "x" } } } });

test("the repository step is the most recently updated Lifecycle step that waits on a person, before any rules or model step", () => {
    const a = lifeRow("approve_spec", "2026-02-01T08:01:00Z");
    const b = lifeRow("merge", "2026-02-01T08:05:00Z");
    const rows = [lifeRow("fix_checks", "2026-02-01T08:00:00Z", "rules"), a, b, lifeRow("wait", "2026-02-01T08:09:00Z"), lifeRow("unknown", "2026-02-01T08:10:00Z")];
    assert.equal(step(rows).row, b);
    assert.equal(step(rows.slice(0, 2)).row, a);
});

test("without a Lifecycle step the repository step is the first rules or model action in the Your move order, oldest first", () => {
    const rows = [
        lifeRow("wait", "2026-02-01T08:09:00Z"),
        lifeRow("merge", "2026-02-01T08:00:00Z", "rules"),
        lifeRow("review", "2026-02-01T08:03:00Z", "model"),
        lifeRow("review", "2026-02-01T08:02:00Z", "rules"),
        lifeRow("address_review", "2026-02-01T08:07:00Z", "rules"),
        lifeRow("unknown", "2026-02-01T08:01:00Z", "rules"),
    ];
    assert.equal(step(rows).row, rows[4]);
    assert.equal(step([rows[1], rows[2], rows[3]]).row, rows[3]);
    assert.equal(step([rows[1], rows[2]]).row, rows[2]);
});

test("the repository step says no action is needed, that the step is unknown, or nothing for an empty list", () => {
    assert.deepEqual(step([lifeRow("wait", "2026-02-01T08:00:00Z"), lifeRow("wait", "2026-02-01T08:01:00Z", "rules")]), { state: "none" });
    assert.deepEqual(step([lifeRow("wait", "2026-02-01T08:00:00Z"), lifeRow("unknown", "2026-02-01T08:01:00Z", "rules")]), { state: "unknown" });
    assert.equal(step([]), undefined);
});

const lifecycleOf = async (ev, ai = { run: async () => assert.fail("the model was asked about a Lifecycle task") }) => (await (await decide()).recommend(ai, [ev], OPTS))[0];
const MARKER = "https://github.com/example/website/issues/3#issuecomment-70";
const STATUS = "https://github.com/example/website/issues/9#issuecomment-90";
const marked = (ev, patch) => ({ ...ev, spec: { ...ev.spec, markers: ev.spec.markers.map((m) => ({ ...m, url: MARKER, ...patch })) } });

test("a Lifecycle task with a ready spec review and no spec-ok gives approve_spec to its assignee without asking the model", async () => {
    let calls = 0;
    const ai = { run: async () => (calls++, {}) };
    for (const who of [BEN, OLA]) {
        const r = await lifecycleOf(marked(await taskOf(3, "website", who)), ai);
        assert.deepEqual([r.action, r.href, r.source, r.mover.login], ["approve_spec", MARKER, "lifecycle", "ola"]);
    }
    assert.equal(calls, 0);
});

test("a Lifecycle spec review that asks questions gives answer_spec to the issue author with the review as evidence", async () => {
    const ev = await taskOf(3, "website", BEN);
    const r = await lifecycleOf(marked(ev, { verdict: "questions" }));
    assert.deepEqual([r.action, r.href, r.source, r.mover.login], ["answer_spec", MARKER, "lifecycle", ev.author]);
});

test("a Lifecycle pull request with submitted tests and no tests-ok gives approve_tests with the pull request's files as evidence", async () => {
    const ev = await taskOf(6, "website", BEN);
    const r = await lifecycleOf(ev);
    assert.deepEqual([r.action, r.href, r.source, r.mover.login], ["approve_tests", `${ev.prs[0].url}/files`, "lifecycle", "ola"]);
});

test("a ready Lifecycle pull request with passing checks and no change request gives merge to the requested reviewer for every reader", async () => {
    for (const who of [BEN, OLA]) {
        const ev = await taskOf(8, "website", who);
        const r = await lifecycleOf(ev);
        assert.deepEqual([r.action, r.href, r.source, r.mover.login], ["merge", ev.prs[0].url, "lifecycle", "ola"]);
    }
});

test("a current-head change request on a Lifecycle pull request gives address_review to the author, never merge", async () => {
    const ev = await taskOf(8, "website", BEN);
    const pr = ev.prs[0];
    const asked = withPr(ev, { reviews: [...pr.reviews, { state: "CHANGES_REQUESTED", body: "Invented request.", commitId: pr.headSha, at: "2026-02-02T09:00:00Z", author: "ben" }] });
    const r = await lifecycleOf(asked);
    assert.deepEqual([r.action, r.mover.login], ["address_review", pr.author]);
});

test("a failed check on a ready Lifecycle pull request gives fix_checks to the author with a GitHub link", async () => {
    const r = await lifecycleOf(await taskOf(10, "website", BEN));
    assert.deepEqual([r.action, r.source, r.mover.login], ["fix_checks", "lifecycle", "ala"]);
    assert.match(r.href, /^https:\/\/github\.com\//);
});

test("a Lifecycle task labelled needs-human gives unblock to the assignee, linked to the status comment else the task", async () => {
    const ev = await taskOf(9, "website", BEN);
    const withStatus = await lifecycleOf({ ...ev, statusUrl: STATUS });
    assert.deepEqual([withStatus.action, withStatus.href, withStatus.source, withStatus.mover.login], ["unblock", STATUS, "lifecycle", "ola"]);
    const without = await lifecycleOf(ev);
    assert.deepEqual([without.action, without.href, without.mover.login], ["unblock", ev.url, "ola"]);
});

test("a Lifecycle task an agent moves gives wait and one that cannot be verified gives unknown, both without the model", async () => {
    const waiting = await lifecycleOf(await taskOf(7, "website", BEN));
    assert.deepEqual([waiting.action, waiting.source, waiting.mover.kind], ["wait", "lifecycle", "agent"]);
    const unverified = await lifecycleOf(marked(await taskOf(8, "website", BEN), { verified: false }));
    assert.deepEqual([unverified.action, unverified.source, unverified.mover.kind], ["unknown", "lifecycle", "unknown"]);
});

test("a task without a Lifecycle record, or at a stage the Lifecycle does not decide, keeps the rules result with source rules", async () => {
    const bare = await taskOf(1, "website", BEN);
    const noRecord = { ...bare, labels: [], spec: { ...bare.spec, markers: [] }, writeTests: [] };
    const coding = await taskOf(5, "website", OLA);
    for (const ev of [noRecord, coding]) {
        const [r] = await (await decide()).recommend(undefined, [ev], OPTS);
        assert.equal(r.source, "rules");
    }
});

test("a current-head change request gives address_review to the author and a model merge answer is rejected", async () => {
    const { recommend } = await decide();
    const ev = await taskOf(5, "store", OLA);
    const author = ev.prs[0].author;
    const [r] = await recommend(undefined, [ev], OPTS);
    assert.deepEqual([r.action, r.source, r.mover.login], ["address_review", "rules", author]);
    const [m] = await recommend(stub({ action: ["merge", 0.95], evidence: ["pr:15", 0.9], who: [author, 0.9] }), [ev], OPTS);
    assert.equal(m.action, "address_review");
});

test("two requested reviewers both appear in the review recommendation for every reader", async () => {
    const ev = await taskOf(5, "store", BEN);
    const two = withPr(ev, { reviews: [], requestedReviewers: ["ola", "ben"] });
    const [r] = await (await decide()).recommend(undefined, [two], OPTS);
    assert.equal(r.action, "review");
    assert.deepEqual(r.reviewers, ["ola", "ben"]);
});

test("a later successful run of the same check on the head supersedes its failure while an unrelated failing check keeps the task failed", async () => {
    const ev = await taskOf(8);
    const run = (id, name, conclusion) => ({ id, name, status: "completed", conclusion, headSha: ev.prs[0].headSha, prNumber: ev.prs[0].number, actorIsBot: true, url: "https://github.com/example/website/actions/runs/1" });
    const health = (runs) => derive({ ...ev, runs }).health;
    assert.equal(health([run(1, "build", "failure"), run(2, "build", "success")]), "passing");
    assert.equal(health([run(1, "build", "failure"), run(2, "build", "success"), run(3, "lint", "failure")]), "failed");
});

test("both locales label every action but wait and the repository step, without naming an internal tool or model", () => {
    const sample = { number: 7, check: "ci", login: "ben" };
    for (const [name, loc] of [["pl", pl], ["en", en]]) {
        const texts = [];
        for (const a of ["review", "fix_checks", "address_review", "reply", "merge", "answer_spec", "approve_spec", "approve_tests", "unblock", "unknown"]) {
            assert.equal(typeof loc.action[a], "function", `${name} action.${a}`);
            texts.push(loc.action[a](sample));
        }
        for (const k of ["step", "noAction", "unknownStep"]) texts.push(loc.board[k]);
        for (const [i, text] of texts.entries()) {
            assert.equal(typeof text, "string", `${name} ${i}`);
            assert.ok(text.trim(), `${name} ${i}`);
            assert.doesNotMatch(text, /lifecycle|model|spec-ok|tests-ok|needs-human/i, `${name} ${i}`);
        }
    }
});

test("an open pull request that closes an already closed issue is listed as open and opens as its own task", async () => {
    const closing = (o) => {
        if (Array.isArray(o)) return o.forEach(closing);
        if (!o || typeof o !== "object") return;
        if (o.number === 31 && o.closingIssuesReferences) o.closingIssuesReferences.nodes = [{ number: 11, state: "CLOSED", repository: { nameWithOwner: "example/website" } }];
        Object.values(o).forEach(closing);
    };
    const via = createGithub({
        env,
        fetch: async (u, i) => {
            const res = await syntheticFetch(u, i);
            if (!String(u).endsWith("/graphql")) return res;
            const json = await res.json();
            closing(json);
            return Response.json(json);
        },
    });
    const row = (await via.listTasks("example", "website")).data.rows.find((r) => r.number === 31);
    assert.equal(row.view.outcome, "open");
    assert.equal((await via.getTask("example", "website", 31)).data.canonical, undefined);
});

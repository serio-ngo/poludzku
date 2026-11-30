import type { Rec } from "../lib/decide.ts";
import { t, type View as Base } from "../locales/index.ts";

export type Lang = "pl" | "en";
type Key = string | { custom: string | { pl: string; en: string } } | null;
export type View = Base & { stageNameKey: Key; nextNameKey: Key; healthGlyph: string; moverGlyph: string; stateGlyph: string; rec?: Rec };

export const stageName = (lang: Lang, key: Key): string => {
    if (!key) return "";
    if (typeof key === "object") return typeof key.custom === "string" ? key.custom : key.custom[lang];
    const [preset, i] = key.split(".");
    return t(lang).stages[preset as "lifecycle" | "generic"][Number(i)] ?? "";
};

export const board = <R extends { updatedAt: string; view: View }>(rows: R[], lang: Lang) => {
    const staged = rows.filter((r) => r.view.stage).map((r) => r.view.preset);
    const share = (p: string) => staged.filter((q) => q === p).length;
    const preset = staged.sort((a, b) => share(b) - share(a))[0];
    const fits = (r: R) => r.view.stage && r.view.preset === preset;
    const named: [number, string][] =
        preset === "custom"
            ? [...new Map(rows.filter(fits).map((r) => [r.view.stage!.index, stageName(lang, r.view.stageNameKey)] as [number, string]))].sort((a, b) => a[0] - b[0])
            : Object.entries(t(lang).stages[preset as "lifecycle"] ?? {}).map(([i, n]) => [Number(i), n as string]);
    const recent = (a: R, b: R) => b.updatedAt.localeCompare(a.updatedAt);
    const columns: { index: number | null; name: string; rows: R[] }[] = named.map(([index, name]) => ({
        index,
        name,
        rows: rows.filter((r) => fits(r) && r.view.stage!.index === index).sort(recent),
    }));
    const rest = rows.filter((r) => !fits(r)).sort(recent);
    if (rest.length) columns.push({ index: null, name: t(lang).glyph["circle-help"].word, rows: rest });
    return columns;
};

const ORDER = ["fix_checks", "address_review", "unblock", "answer_spec", "approve_spec", "approve_tests", "reply", "review", "merge", "unknown"];
const byOrder = <R extends { updatedAt: string; view: View }>(a: R, b: R) => ORDER.indexOf(a.view.rec!.action) - ORDER.indexOf(b.view.rec!.action) || a.updatedAt.localeCompare(b.updatedAt);
export const mine = <R extends { updatedAt: string; view: View }>(rows: R[], viewer?: string) =>
    rows
        .filter((r) => {
            const rec = r.view.rec;
            if (!rec || rec.action === "wait") return false;
            return r.view.mover.kind === "viewer" || (!!viewer && rec.action === "review" && !!rec.reviewers?.includes(viewer));
        })
        .sort(byOrder);

export const step = <R extends { updatedAt: string; view: View }>(rows: R[]): { row: R } | { state: "none" | "unknown" } | undefined => {
    if (!rows.length) return undefined;
    const open = rows.filter((r) => r.view.rec && !["wait", "unknown"].includes(r.view.rec.action));
    const life = open.filter((r) => r.view.rec!.source === "lifecycle").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    const row = life ?? open.filter((r) => r.view.rec!.source !== "lifecycle").sort(byOrder)[0];
    if (row) return { row };
    return { state: rows.some((r) => r.view.rec?.action === "unknown") ? "unknown" : "none" };
};

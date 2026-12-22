import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { decks } from "find-the-gap/game/levels/index.ts";
import { SITE } from "../config/site.ts";
import { gamePath, langPrefix } from "../lib/entry.ts";

export const prerender = true;

export const GET: APIRoute = async () => {
    const articles = await getCollection("pages");
    const paths = (["pl", "en"] as const).flatMap((lang) => [
        langPrefix(lang),
        ...articles
            .filter(({ data }) => data.lang === lang)
            .map(({ data }) => `${langPrefix(lang)}/${data.slug}`),
        ...decks.observations.levels.map((l) => gamePath(lang, l.id)),
    ]);
    const urls = paths.map((path) => `<url><loc>${SITE.url}${path}</loc></url>`);
    return new Response(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
        { headers: { "Content-Type": "application/xml; charset=utf-8" } },
    );
};

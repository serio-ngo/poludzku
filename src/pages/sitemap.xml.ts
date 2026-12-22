import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { decks } from "find-the-gap/game/levels/index.ts";
import { SITE } from "../config/site.ts";
import { langPrefix } from "../lib/entry.ts";

export const prerender = true;

export const GET: APIRoute = async () => {
    const articles = (await getCollection("pages")).map(
        ({ data }) => `${langPrefix(data.lang)}/${data.slug}`,
    );
    const games = decks.observations.levels.flatMap((l) => [`/game/${l.id}`, `/en/game/${l.id}`]);
    const urls = ["", "/en", ...articles, ...games].map(
        (path) => `<url><loc>${SITE.url}${path}</loc></url>`,
    );
    return new Response(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
        { headers: { "Content-Type": "application/xml; charset=utf-8" } },
    );
};

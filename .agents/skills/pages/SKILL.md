---
name: pages
description: Use when changing page rendering, the TopBar, the Footer, or response headers of any page of poludzku.info.
---

# Pages

## Rendering

- Every page with the TopBar and Footer is server-rendered, never prerendered; the game pages are outside this area.
- Each such page passes `locals.viewer` from `src/middleware.ts` to the TopBar.

## Headers

- Paths matching the middleware `DYNAMIC` pattern get `X-Robots-Tag: noindex` and `Cache-Control: private, no-store`.
- /, /en, /terms, /en/terms get `Cache-Control: private, no-store`, no noindex, and keep their canonical link.

## Footer

- One component, identical on every page: a `nav` labelled from the locale, holding the logo, the terms link and the source link.
- The logo file is `public/brand/serio-logo.svg`, served as `/brand/serio-logo.svg`.

## Data

- Texts live in `src/locales/*.ts`; URLs live in `src/config/site.ts`.

## Commands

- Unit tests: `npm test`.
- End-to-end tests: `npx playwright test`. `playwright.config.ts` builds and serves the Worker with the synthetic upstream; specs live in `e2e/`.

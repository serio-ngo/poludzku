---
name: console
description: Use when changing the repository view, a task page, the Your move list, or how the next action of a task or repository is chosen.
---

# Console

## Boundaries

- Routes: `/gh/<owner>/<repo>` and `/en/gh/<owner>/<repo>`, each with its task pages.
- The repository step is a section under the header, labelled by an h2: one link to the action's evidence, and the responsible person shown by the Mover component.
- Each row with a known action has an `.act` link to the evidence, with the responsible person beside it (`.mover`).
- Action keys are a boundary between `src/lib/decide.ts`, `src/components/view.ts` and the locales: `fix_checks`, `reply`, `review`, `merge`, `unknown`, `wait`, plus `approve-spec`, `answer-spec`, `approve-tests`, `unblock`, `address-review`. Each has a reader text and a neutral text in `src/locales/*.ts`.

## Data

- Lifecycle records are read from GitHub.
- Texts live in `src/locales/*.ts`; invented cases live in `src/lib/synthetic/repos.ts`.

## Conventions

- Lifecycle tasks take their action from the Lifecycle record and never reach the decision model.

## Commands

- Unit tests: `node --test --experimental-strip-types src/app.test.mjs`.
- End-to-end tests: `GITGAP_USE_CHECKOUT=1 npx playwright test`.

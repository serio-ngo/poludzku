---
name: console
description: Use when changing the repository view, the task actions, the repository step, the Your move list, or the code that reads Lifecycle records from GitHub.
---

# Console

## Boundaries

- Routes: `/gh/<owner>/<repo>` and `/en/gh/<owner>/<repo>`, each with its task pages.
- `recommend(ai, evs, opts, cache)` in `src/lib/decide.ts` returns one `Rec` per task: action, mover, evidence link. `viewWith` attaches it to a task view.
- `mine(rows)` in `src/components/view.ts` returns the viewer's own tasks, ordered for Your move.
- The repository step is a section directly under the header, labelled by an h2; a test locates it by that heading and its one link.

## Data

- Lifecycle records (markers, labels, tests-ok reviews, status and spec review comment URLs) are read from GitHub in `src/lib/github.ts`.
- Invented repositories and cases live in `src/lib/synthetic/repos.ts`.
- Texts, both forms of each action and the step headings, live in `src/locales/*.ts` with the same shape in each.

## Conventions

- A Lifecycle task is a task of a repository with the lifecycle preset that carries a Lifecycle record. Its action is the human step the Lifecycle waits on, taken from those records, each with its record as evidence.
- Source order: Lifecycle records first; the rules and the decision model only as fallback. The model is never called for a Lifecycle task and never offered a Lifecycle action.
- An outstanding change request on the current head never yields merge, whatever the model answers.
- Never infer an actor from missing data; an unverifiable record gives unknown.
- The repository step is computed without a viewer: same result and markup for every reader, neutral wording, public logins and GitHub links only. Signed-out rows use the same neutral wording.
- Your move is per viewer, is the default view when non-empty, and never changes the step.
- The product is read-only.

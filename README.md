# poludzku

**GitHub work, in plain words. One task. Whose move. What next.**

po ludzku shows one GitHub task at a time — an issue and its pull request — as a short
answer anyone can read: what is happening, which stage it is in, whether it is fine,
whose move it is, and what comes next. The project list puts tasks waiting for a person
first. Built for teams that ship with AI agents and for people who find GitHub's own
screens too loud: neurodivergent developers, project managers, board members, funders.

Open source by [Fundacja Serio](https://serio.org.pl). Hosted at
[poludzku.info](https://poludzku.info). Read-only. No ads, no tracking, no account for
public repositories.

It also hosts [Find the Gap](https://github.com/serio-ngo/gitgap), the open research game, at
[poludzku.info/game](https://poludzku.info/game) (English at `/en/game`). A play's course is sent, without a player identifier, to the game's own D1 tables through `/api/game/` only when
the player turns research on or saves a score with a nickname.

After `npm ci`, development, build and test commands fetch the current GitGap `main` into
`.gitgap/`. Each command prints the fetched revision.

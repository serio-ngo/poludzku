---
title: Terms
description: How po ludzku may be used, what session data it keeps and your rights.
lang: en
slug: terms
---

In force from 30 November 2026.

## Publisher and contact

po ludzku is published by Fundacja Serio, ul. Lema 2C/57, 80-126 Gdańsk, Poland.

- KRS 0001260622
- NIP 5833576778
- REGON 545486785
- contact: kontakt@serio.org.pl

## What the service does

po ludzku shows GitHub tasks: whose move it is and what comes next. It reads data through the po ludzku GitHub App. It never writes anything to GitHub.

A public repository opens without sign-in, but only when its owner has installed the App. Private repositories open only after sign-in, if you have access to them on GitHub.

## Recommended move

To show one next move, the server sends the task title, labels, stage, pull request numbers and states, check results, participant and requested reviewer logins and up to 5 latest comments with their author and time, each cut to 500 characters, to an artificial intelligence (AI) model at Cloudflare. Cloudflare does not retain this data after the answer. The server builds every link from GitHub data. For 24 hours we keep only the result: the action, the chosen item and a login, never the task content.

## Signing in through GitHub

You sign in through GitHub. Your browser stores one session cookie. It is HTTP-only and holds only a random identifier.

The server keeps your GitHub token at Cloudflare for at most 8 hours. Signing out deletes it immediately. We do not store a refresh token. When a session expires, you sign in again.

## Cache and avatars

Anonymous views of public repositories are cached for up to 60 seconds. The server checks access again before every response.

The server fetches avatars from GitHub and serves them from poludzku.info. Your browser never contacts GitHub.

## Tracking and cookies

We do not track. There is no analytics and there are no ads. The session cookie keeps you signed in. During sign-in the server also sets two cookies valid for 10 minutes: a sign-in safeguard and the return address.

## Personal data

The data controller is Fundacja Serio. We process session data under Article 6(1)(b) GDPR (running the session you ask for) and 6(1)(f) (security of the service). We process the task data sent to the AI model under Article 6(1)(f) GDPR. Our legitimate interest is showing the next move in the task you open.

You have the right to access your data, to have it corrected or deleted, to restrict its processing and to the portability of session data. You also have the right to object to processing based on legitimate interest. You may withdraw consent to research in the game at any time; this does not affect the lawfulness of earlier processing. You may complain to the President of the Personal Data Protection Office (PUODO). Write to kontakt@serio.org.pl.

Recipients of the data:

- Cloudflare processes data on our behalf: hosting of the service and the AI model that picks the next move.
- GitHub is a separate controller: sign-in and data source, under GitHub's own terms.

Cloudflare may also process data outside the European Economic Area, including in the USA. The transfer relies on the European Commission's decision on the EU-US Data Privacy Framework, and additionally on the standard contractual clauses in the agreement with Cloudflare. You can get a copy of the clauses on request to kontakt@serio.org.pl.

## Find the Gap game

The game at `/en/game` needs no account and stores no IP address. The course of play (the day, the game version and level, the rooms visited, the clues read, your picks and times) is stored for research only when you turn the research switch on yourself or save a score with a nickname, with no player identifier. A leaderboard nickname is stored only when you enter one, together with the score; the top ten scores are public. The legal basis is your consent (Article 6(1)(a) GDPR). The data is deleted after 365 days. We delete a nickname earlier on request to kontakt@serio.org.pl.

## Availability

The service is provided without warranty. It may be unavailable or show data with a delay.

## Licences

The code is licensed under MIT. The texts are licensed under CC BY 4.0.

## Changes to the terms

We announce changes on this page with a new date. This version is in force from 30 November 2026.

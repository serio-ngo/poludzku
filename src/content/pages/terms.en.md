---
title: Terms
description: How po ludzku may be used, what session data it keeps and your rights.
lang: en
slug: terms
---

In force from 29 November 2026.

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

To show one next move, the server sends this task data to the Clef-flash decision model in Cloudflare Workers AI:

- the title, labels and stage,
- pull request numbers and states,
- check results,
- the logins of participants and requested reviewers,
- up to 5 latest comments with their author and time, each cut to 500 characters.

Cloudflare does not retain this data after the model answers. The server builds every link from GitHub data. For 24 hours the cache keeps only the model's choice: the action, the chosen item and a login. It never keeps the task content.

## Signing in through GitHub

You sign in through GitHub. Your browser stores one session cookie. It is HTTP-only and holds only a random identifier.

The server keeps your GitHub token in a Cloudflare Durable Object for at most 8 hours. Signing out deletes it immediately. We do not store a refresh token. When a session expires, you sign in again.

## Cache and avatars

Anonymous views of public repositories are cached for up to 60 seconds. The server checks access again before every response.

The server fetches avatars from GitHub and serves them from poludzku.info. Your browser never contacts GitHub.

## Tracking and cookies

We do not track. There is no analytics and there are no ads. The session cookie keeps you signed in. During sign-in the server also sets two cookies valid for 10 minutes: a sign-in safeguard and the return address.

## Personal data

The data controller for session data is Fundacja Serio. The legal basis is Article 6(1)(b) GDPR (running the session you ask for) and 6(1)(f) (security of the service).

You have the right to access your data and to have it deleted. You may also complain to the President of the Personal Data Protection Office (PUODO). Write to kontakt@serio.org.pl.

Processors:

- Cloudflare: hosting of the service and the Workers AI decision model.
- GitHub: sign-in and data source, under GitHub's own terms.

## Find the Gap game

The game at `/en/game` needs no account and stores no IP address.

We store the course of play for research only when you turn the research switch on yourself or save a score with a nickname. The record has no player identifier. It holds the day, the game version and level, the rooms visited, the clues read, your picks and times.

We store a nickname only when you enter one, together with the score. Everyone can see the top ten scores. The legal basis is your consent (Article 6(1)(a) GDPR). The data is deleted after 365 days. We delete a nickname earlier if you write to kontakt@serio.org.pl.

## Availability

The service is provided without warranty. It may be unavailable or show data with a delay.

## Licences

The code is licensed under MIT. The texts are licensed under CC BY 4.0.

## Changes to the terms

We announce changes on this page with a new date. This version is in force from 29 November 2026.

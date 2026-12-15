# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Offset Sports News is a spoiler-safe sports news site. The user sets a cutoff ("I've watched through game day X"), and the site shows only news, game results and standings from before that point.

It's built for fans who watch games on demand later. A fan in Sweden, for example, can't watch NHL games live because they air in the middle of the night. Without this site, checking the news or the standings the next day spoils the games before they've been watched.

Scope: the NHL first, end to end. More leagues and sports (football/soccer next) come later, so keep league-specific code behind the league boundary described below. Don't build multi-league features before the NHL works.

Full design: `docs/superpowers/specs/2026-12-03-offset-sports-news-design.md`. It's a local-only file (see "Planning docs are local-only" under Workflow).

## Tech stack

- **TypeScript (strict)** everywhere: the site, the data pipeline and the shared core.
- **SvelteKit with `adapter-static`.** The owner knows SvelteKit, and its static builds fit GitHub Pages. The output is a single-page app with no server.
- **GitHub Pages** for hosting. It's free, there's no server to run, and the URL is public.
- **GitHub Actions** on a schedule (~every 30 min) runs the data pipeline, builds the site and deploys it. Up-to-the-minute data isn't needed: everything a user is allowed to see is already hours old.
- **Data sources:** RSS feeds (some include full article text) and the unofficial NHL API at `api-web.nhle.com` (schedule, standings by date). The NHL API sends no CORS headers, so only the pipeline calls it, never the browser.
- **No database, no accounts.** User settings live in the browser's `localStorage`. This is safe across devices: a device with an older cutoff shows less, never more.
- **Vitest** for tests. **npm** as the package manager.

## Code conventions

- TypeScript `strict` mode. No `any`; if the type is genuinely unknown, use `unknown` and narrow it.
- Explicit return types on exported functions.
- Format with Prettier and lint with ESLint (with the SvelteKit defaults).
- Naming: `camelCase` for functions and variables, `PascalCase` for types and Svelte components, `kebab-case` for file names other than components.
- Kit config lives in `vite.config.ts`; there is no `svelte.config.js`.
- There is no `$lib` alias; use relative imports.
- Node 25 is unsupported (Vitest's engine range), so use the version in `.nvmrc`.
- UI text is in English only. Don't add an i18n layer.
- Represent time as UTC ISO-8601 strings or `Date` objects in UTC. Convert to the user's local time zone only when displaying.

## Architecture

```
GitHub Actions (cron) → pipeline: adapters (I/O) → core (pure) → static/data/**.json → SvelteKit build → GitHub Pages
Browser: loads JSON → core filters by the user's cutoff → renders
```

- **The cutoff logic is the heart of the app.** It lives in one pure module in `src/lib/core/`, and both the pipeline and the browser use it. Never duplicate the filtering logic elsewhere.
- **How the cutoff works.** The user picks a game date D. The cutoff instant is the first game start (`startTimeUTC`) of the next game date that has games. Content is visible only if its timestamp is strictly before that instant. If no later game is known, fall back to D+1 at 12:00 UTC.
- **An article's timestamp** is `max(published, updated, firstSeen)`. When there's no reliable timestamp, hide the article. The pipeline keeps the first version of each article it sees and ignores later edits, because sites add final scores to previews after publishing.
- **All network I/O lives in pipeline adapters** (`pipeline/adapters/`). `core/` never fetches data, reads files or touches `localStorage`.
- **League boundary.** Each league is a config entry (sources, metadata) plus an adapter implementing a shared interface (schedule, results, standings). The NHL is the only implementation for now. The pipeline reaches a league only through `LeagueAdapter` (`pipeline/adapters/league.ts`); league-specific code stays in its adapter and config.
- **Feed HTML is untrusted.** Sanitize it in the pipeline with an allowlist before writing any JSON. Never render unsanitized HTML in the browser.
- **State between pipeline runs** is read back from the previously deployed data on the live site. Article data is never committed to git.
- No global mutable state. Pass configuration in as arguments. Functions do one thing.
- Every external call has explicit error handling. If one source fails, log it and continue with the others. Never let a failure produce unfiltered output.

## Workflow

All work follows the superpowers plugin's process on a git-flow branching model. No step is skipped, and every gate below needs the owner's explicit confirmation.

### Branches (git-flow)

- `main`: production. Every merge to `main` deploys to GitHub Pages. Only `release/*` and `hotfix/*` branches merge into it.
- `develop`: the integration branch. Feature branches start from it and merge back into it.
- `feature/<short-name>`: one feature or change per branch, started from `develop`.
- `release/<version>`: started from `develop` to stabilize a release. Merged into `main` (tagged `v<version>`) and back into `develop`.
- `hotfix/<short-name>`: started from `main` for urgent production fixes, such as a spoiler leak. Merged into `main` and `develop`.
- Never commit directly to `main` or `develop`. All changes arrive through pull requests.

### Planning docs are local-only

`docs/superpowers/` (design specs and plans) is gitignored on purpose, because it holds private notes. Never commit it, never force-add it (`git add -f`), and never copy its contents into committed files, PR descriptions or commit messages. Because gitignored files don't exist in git worktrees, read specs and plans from the main checkout's absolute path when working in a worktree, and give that path to subagents and reviewers.

### From idea to merge

1. **Design** (`superpowers:brainstorming`). Settle what's being built and why, choose between approaches, and write a design doc in `docs/superpowers/specs/`. **Gate:** the owner approves the design doc.
2. **Plan** (`superpowers:writing-plans`). Write a step-by-step implementation plan in `docs/superpowers/plans/`. **Gate:** the owner confirms the plan before any code is written.
3. **Branch.** Create `feature/<name>` from `develop`, in a separate git worktree (`superpowers:using-git-worktrees`).
4. **Implement** (`superpowers:subagent-driven-development` or `superpowers:executing-plans`). Use test-driven development (`superpowers:test-driven-development`): write a failing test first, then the code. If the plan turns out to be wrong, stop and go back to the owner instead of improvising.
5. **Verify** (`superpowers:verification-before-completion`). Run the tests, lint, type check and build, and show their output before claiming anything works.
6. **Independent review** (`superpowers:requesting-code-review`). A fresh reviewer that wasn't involved in writing the code reviews the branch against the plan and the design doc. Handle the feedback with `superpowers:receiving-code-review`: verify each point, fix what's real, and push back with reasons on what isn't. Repeat until the reviewer has no blocking findings.
7. **Pull request** (`superpowers:finishing-a-development-branch`). Open a PR into `develop` that summarizes the change, the test results and the review outcome. **Gate:** the owner merges. Claude never merges PRs.

## Rules

- **Leaking a spoiler is the worst bug this app can have.** Apply the cutoff to every headline, image, score, standings row and "latest" element. If you're unsure whether something is safe, hide it.
- **Show nothing until the user has set a cutoff.** Treat missing, unreadable, corrupt or future-dated stored settings as "no cutoff". Browsers can clear `localStorage` at any time, and Safari does so after 7 days without a visit.
- **The cutoff only changes when the user acts.** Never move it forward automatically.
- Every change to the cutoff or filtering logic needs unit tests, including edge cases: time-zone boundaries, game dates with no games, and missing timestamps.
- Don't add or swap dependencies without asking.
- Don't add a backend, a database, user accounts or analytics/tracking. The site is deliberately static and stores no personal data.
- Don't call `api-web.nhle.com` or third-party feeds from browser code.
- Don't commit article text or fetched feed data to the repo.
- Don't add new news sources without checking that the feed works and has reliable timestamps.
- Follow the Workflow above: no code without an approved plan, and no merge without an independent review.

## Project structure

```
/
├── CLAUDE.md
├── docs/superpowers/          # Local-only, gitignored
│   ├── specs/                # Design docs (approved before planning)
│   └── plans/                # Implementation plans (approved before coding)
├── src/
│   ├── lib/
│   │   ├── core/             # Pure logic: cutoff, filtering, timestamps (shared with pipeline); tests sit next to it as *.test.ts
│   │   ├── news/             # News types, sources, selection
│   │   ├── leagues/          # League config + types (nhl/)
│   │   └── components/       # Svelte components
│   └── routes/               # News, article, results, standings, settings
├── pipeline/
│   ├── adapters/             # RSS + NHL API fetchers (all network I/O)
│   │   ├── league.ts         # LeagueAdapter interface (schedule, results, standings)
│   │   └── nhl.ts            # NHL implementation of LeagueAdapter
│   ├── transform/            # Pure: parse, classify, sanitize, merge
│   ├── league-data.ts        # Builds league files (schedule, games, standings) via LeagueAdapter
│   └── run.ts                # Entry point: fetch → core → write static/data/
├── static/data/              # Generated JSON (gitignored)
└── .github/workflows/        # Scheduled pipeline + Pages deploy
```

## Setup, run, test

Tests are colocated as `*.test.ts` next to the code they cover (the `sv` default). Test fixtures are small, hand-written and modeled on real feed/API responses; never copy real feed content into the repo. They go next to the tests that use them.

```
npm install
npm run dev                   # local dev server
npm run build                 # static build into build/
npm run preview               # serve the static build
npm run check                 # svelte-check (types)
npm run lint                  # Prettier check + ESLint
npm run format                # Prettier write
npm test                      # Vitest, single run
npx vitest run src/lib/core/cutoff.test.ts -t "<test name>"   # single test
BASE_PATH=/offset-sports-news npm run build   # build for the GitHub Pages sub-path
BASE_PATH=/offset-sports-news npm run preview # preview that build (without BASE_PATH the CSS 404s and the page is blank)
npm run pipeline              # fetch data into static/data/
npm start                     # pipeline, then the dev server (starts even if the fetch fails)
npm run pipeline -- --previous=<dir-or-url> --out=<dir>   # read previous state from, write to
npm run pipeline -- --always-publish   # republish previous data even when nothing new was fetched (deploys on push and manual runs)
```

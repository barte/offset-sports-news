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
- **GitHub Actions** runs the data pipeline, builds the site and deploys it every ~30 min (an outside timer, cron-job.org, starts it through the API, with GitHub's cron as a fallback), on every push to `main` and on manual runs (`deploy.yml`). Up-to-the-minute data isn't needed: everything a user is allowed to see is already hours old. `ci.yml` runs lint, type check, tests and build on pull requests into `main` and `develop` (the required `ci` check).
- **Data sources:** RSS feeds (some include full article text), the unofficial NHL API at `api-web.nhle.com` (schedule, standings by date) and NHL.com's season trade-list article (trades). The NHL API sends no CORS headers, so only the pipeline calls it, never the browser.
- **No database, no accounts.** User settings live in the browser's `localStorage`. This is safe across devices: a device with an older cutoff shows less, never more.
- **Vitest** for tests. **npm** as the package manager.

## Code conventions

- TypeScript `strict` mode. No `any`; if the type is genuinely unknown, use `unknown` and narrow it.
- Explicit return types on exported functions.
- Format with Prettier and lint with ESLint (with the SvelteKit defaults).
- Naming: `camelCase` for functions and variables, `PascalCase` for types and Svelte components, `kebab-case` for file names other than components.
- Kit config lives in `vite.config.ts`; there is no `svelte.config.js`.
- There is no `$lib` (or `#lib`) alias; use relative imports.
- Loaded or parsed JSON is `unknown` until a validator narrows it (`fetchJson` returns `unknown`; validators live in `leagues/validate.ts`, `leagues/standings-shape.ts` and `news/validate.ts`).
- Reuse the shared helpers instead of writing local copies: `isRecord`, `compareStrings` and `parseInstant` in `src/lib/core/`; `tryParse` and `errorMessage` in `pipeline/helpers.ts`; `createFailureLimit` in `pipeline/failure-limit.ts`.
- Data-file types (`ScheduleFile`, `GamesFile`, `Game`, `DateIndex`) live in `src/lib/core/data-files.ts`, so `core/` imports only from itself.
- Node 25 is unsupported (Vitest's engine range), so use the version in `.nvmrc`.
- UI text is in English only. Don't add an i18n layer.
- Represent time as UTC ISO-8601 strings or `Date` objects in UTC. Convert to the user's local time zone only when displaying.

## Architecture

```
GitHub Actions (cron, push to main, manual) → pipeline: adapters (I/O) → transform + core (pure) → static/data/**.json → SvelteKit build → GitHub Pages
Browser: loads JSON (lib/data) → validates → core filters by the user's cutoff → renders
```

- **The cutoff logic is the heart of the app.** It lives in `src/lib/core/` (`cutoff.ts`: `computeCutoff`, `isVisible`; `schedule-cutoff.ts`: `cutoffFor` from an untrusted schedule), and both the pipeline and the browser use it. Never duplicate the filtering logic elsewhere.
- **How the cutoff works.** The user picks a game date D. The cutoff instant is the first game start (`firstStartUTC` in the schedule's game days) of the next game date that has games. Content is visible only if its timestamp is strictly before that instant. If no later game is known, or that start is missing, invalid or later than the next game date + 1 at 12:00 UTC, fall back to D+1 at 12:00 UTC. An invalid D throws (fails closed).
- **An article's timestamp** is `max(published, updated, firstSeen)` (`core/article-time.ts`). When there's no reliable timestamp, hide the article. The pipeline keeps the first version of each article it sees and ignores later edits (`pipeline/transform/merge.ts`), because sites add final scores to previews after publishing.
- **All external network I/O lives in pipeline adapters** (`pipeline/adapters/`). The browser only loads the site's own generated JSON, through `src/lib/data/` (`dataUrl`, `fetchJson`). `localStorage` is touched only in `src/lib/settings/storage.ts`. `core/` never fetches data, reads files or touches `localStorage`.
- **League boundary.** A league is a `LeagueConfig` (`src/lib/leagues/`: id, name, time zone, season length) plus an adapter implementing `LeagueAdapter` (`pipeline/adapters/league.ts`: `fetchSchedule` for game days and games/results, `fetchStandings`, `fetchLogo`, `fetchTrades`). The NHL is the only implementation for now (`pipeline/adapters/nhl.ts`). The pipeline reaches a league only through `LeagueAdapter`, from `pipeline/league-data.ts` and `pipeline/trades-data.ts`. League-specific code stays in the adapter, its pure parsers (`pipeline/transform/nhl-*.ts`) and the league's files in `src/lib/leagues/` (`nhl.ts`, `nhl-*.ts`). News sources are listed per league in `src/lib/news/sources.ts` (`NHL_SOURCES`).
- **Trades.** The pipeline parses NHL.com's season trade list (`transform/nhl-trades.ts`) into `nhl/trades.json`, keeping the first version of each trade (`transform/trades-merge.ts`); a failed fetch republishes the previous file. A trade dated X is visible once the start of X+1 in the league's time zone is before the cutoff (`core/trade-time.ts`, `trades/select.ts`). The window status comes from the game day, never today's date, and never names a reopening date after the deadline (`trades/window.ts`). `NHL_TRADE_SEASON` (`leagues/nhl-trades.ts`: page URL, window opening, deadline, holiday freeze) is updated by hand once a year.
- **Feed HTML is untrusted.** Sanitize it in the pipeline with an allowlist before writing any JSON (`transform/sanitize.ts`; logos as allowlisted SVG in `transform/logo.ts`). Never render unsanitized HTML in the browser.
- **State between pipeline runs** is read back from the previously deployed data on the live site. Article data is never committed to git. A read error on the previous data stops the run; it never deploys without history.
- **A run that fetched nothing new writes nothing.** When every feed, the schedule, every standings date and the trade list failed, `pipeline/output-guard.ts` stops the run (exit 1), so the live site keeps its last data. With `--always-publish` (pushes to `main` and manual runs with the `timer` input off) it republishes the previous data instead, so a hotfix still deploys during an outage.
- **Data pages gate through `CutoffGate`.** It's the one place a page decides what to show: only the set-cutoff prompt without a cutoff, only the old-cutoff notice when the cutoff is older than the data window, otherwise the content. Pages load data with `latest-request.ts`, so only the latest request's result is kept.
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
│   │   ├── core/             # Pure logic shared with the pipeline: cutoff, games selection, timestamps, settings parsing, data-file types, shared helpers
│   │   ├── data/             # Browser loading of the site's own JSON (dataUrl, fetchJson)
│   │   ├── settings/         # localStorage access and the Svelte state for settings, cutoff and theme
│   │   ├── news/             # News types, sources (NHL_SOURCES), validation, selection, grouping, day selection
│   │   ├── trades/           # Trade types, validation, cutoff selection, trade window status
│   │   ├── leagues/          # LeagueConfig + types, NHL config/teams/trade season/wild card/race, standings views, validation, page data loading
│   │   ├── components/       # Svelte components (CutoffGate wraps every data page)
│   │   ├── styles/, assets/  # Global CSS, font, favicon, hero photo
│   │   └── *.ts              # Small UI helpers: format, nav, page-title, contrast, latest-request
│   └── routes/               # News (/), article, results, watch, standings, trades, settings
├── pipeline/
│   ├── adapters/             # All network and file I/O
│   │   ├── league.ts         # LeagueAdapter interface (schedule + games, standings, logos, trades)
│   │   ├── nhl.ts            # NHL implementation of LeagueAdapter
│   │   ├── http.ts           # fetchText for feeds and the NHL API
│   │   └── files.ts          # Previous-data readers (dir or URL) and the atomic output write
│   ├── transform/            # Pure: parse, classify, sanitize, merge, NHL parsers, logos, freshness
│   ├── pipeline.ts           # runPipeline: news + league data + trades → output files and fetch counts
│   ├── league-data.ts        # Builds league files (schedule, games, standings, logos) via LeagueAdapter
│   ├── trades-data.ts        # Builds the trades file (fetch, merge with the previous file) via LeagueAdapter
│   ├── output-guard.ts       # Write, republish or stop, from the fetch counts
│   ├── failure-limit.ts      # Stops a fetch loop after failures in a row
│   ├── helpers.ts            # tryParse, errorMessage
│   └── run.ts                # CLI entry: arguments → runPipeline → output guard → write static/data/
├── static/data/              # Generated JSON (gitignored)
└── .github/workflows/        # ci.yml (PR checks) + deploy.yml (pipeline, build, Pages deploy)
```

## Setup, run, test

Tests are colocated as `*.test.ts` next to the code they cover (the `sv` default). Test fixtures are small, hand-written and modeled on real feed/API responses; never copy real feed content into the repo. They go next to the tests that use them. Shared test-only helpers are named `*.test-helper.ts` (for example `leagues/standings-fixtures.test-helper.ts`).

```
npm install
npm run dev                   # local dev server
npm run build                 # static build into build/
npm run preview               # serve the static build
npm run check                 # svelte-check (types)
npm run lint                  # Prettier check + ESLint
npm run format                # Prettier write
npm test                      # Vitest, single run
npm run test:unit             # Vitest, watch mode
npx vitest run src/lib/core/cutoff.test.ts -t "<test name>"   # single test
BASE_PATH=/offset-sports-news npm run build   # build for the GitHub Pages sub-path
BASE_PATH=/offset-sports-news npm run preview # preview that build (without BASE_PATH the CSS 404s and the page is blank)
npm run pipeline              # fetch data into static/data/
npm start                     # pipeline, then the dev server (starts even if the fetch fails)
npm run pipeline -- --previous=<dir-or-url> --out=<dir>   # read previous state from, write to
npm run pipeline -- --always-publish   # republish previous data even when nothing new was fetched (deploys on push and manual runs)
```

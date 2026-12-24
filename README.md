# TIPPuzzle — Bunker Blueprint
**V0.1A · The Puzzle Engine** | TIP Games · The Irish Par

A standalone original logic puzzle. Read the clues, place the bunkers, complete the blueprint. The first preview is a practice catalog, not yet a daily competition.

## Play and inspect
- Run `npm test` (Node 20+, no dependencies).
- Run `npm run serve`, then open http://localhost:8765/.
- Open http://localhost:8765/dev/ for the isolated local engine lab. It does not access player progress and is **excluded from the Pages player artifact**.
- To run the browser verification locally, install Playwright (`npm install --no-save playwright`, `npx playwright install chromium`), start the local server and run `node tests/browser.mjs`. Set CHROMIUM_PATH for an alternate executable; set SHOT_DIR for screenshots.
- `npm run fixtures` proposes a new candidate catalog in an ignored file. Published fixture IDs and board contents are frozen and never automatically overwritten.

## Preview release
GitHub Actions verifies the engine, theme contrast and browser gameplay on push. Configure Settings → Pages → Source: GitHub Actions. After verifying the commit, dispatch **Verify and preview Bunker Blueprint** with `publish=true`; the Pages deployment job runs only after the test job passes and publishes the allowlisted player files. The lab, tests, generator and project documentation are not part of the site. No production Irish Par deployment.

## Roadmap
- V0.1A: pure rule engine, exact solution count, human-style deduction trace, difficulty, deterministic candidate generator, frozen initial puzzles, local preview play.
- V0.1B: date/ET rollover, immutable daily catalog, generation/fallback publication gate, daily persistence and extended-range tests.
- V0.1C: weekly phases and configurable cut/championship rules.
- V0.1D: player UX, accessibility, developer date/qualification simulation, verification.

See [architecture and acceptance](docs/architecture.md). No mandatory account, external service, telemetry, leaderboard or competition timer. Do not change TIPCore or other product deployments.

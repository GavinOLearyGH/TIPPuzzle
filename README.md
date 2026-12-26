# TIPPuzzle — Bunker Blueprint
**V0.1B.2.1 · Daily Touch Integration** | TIP Games · The Irish Par

A standalone original logic puzzle. Read the clues, place the bunkers, complete the blueprint. The preview now has dated puzzles and the original practice catalog; formal weekly competition is deferred.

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
- V0.1B.1: shared brand, product navigation, local Activity Status producer and safe Resume handoff.
- V0.1B.2: fixed Heritage palette and authoritative TIPCore 0.3.0 / Clubhouse V0.3 integration.
- V0.1B.2.1: Daily Touch producer, TIPCore 0.5.0 and TIPClubhouse V0.5A read-only integration.
- V0.1B.3 (proposed next): Puzzle Factory and cPanel-ready inventory packaging.
- V0.1C: weekly phases and configurable cut/championship rules.
- V0.1D: player UX, accessibility, developer date/qualification simulation, verification.

See [architecture and acceptance](docs/architecture.md). No mandatory account, external service, telemetry, leaderboard or competition timer. Do not change TIPCore or other product deployments.

## V0.1B — The Daily Experience
Initial frozen inventory: **2026-12-24 through 2027-03-23** (90 consecutive Eastern Time dates, 270 approved puzzles, 3 per day). Daily home, date-based archive and normal practice catalog remain independent. The calendar rolls at midnight America/New_York even through daylight saving; an open puzzle continues as an earlier recreational blueprint after midnight. All three puzzles completed on their assigned ET date earn a daily streak day. Practice and late completions do not contribute. Weekend sets use Medium, Hard and Championship; weekday sets use Easy, Medium and Hard. Cut qualification and championship standing are not yet implemented.

- Catalog file: `data/daily-inventory.v1.json`. Player loads it locally from the same deployment, with no runtime generation or GitHub service dependency. It is validated against the engine and earlier practice fixtures before use. A missing, invalid or expired inventory cannot produce an unverified daily puzzle.
- `npm run inventory -- 2026-12-24 /tmp/new-candidate.json` generates a deterministic new 90-day candidate for offline verification. It refuses overwrites. For future append testing, supply a prior inventory and begin the next day after its end, writing a separate combined candidate. Review against the frozen original before approval. Scheduled factory and cPanel inventory ZIP are deferred to proposed V0.1B.3, not published here.
- Local-only date simulation: `http://localhost:8765/dev/daily.html`. All simulation progress is isolated in memory. The developer directory and generator are excluded from the Pages build.

Deployment remains GitHub Pages preview only. See [Daily Experience decisions](docs/daily-experience.md).

## V0.1B.1 — Brand & Ecosystem Alignment
Shared locally pinned TIPCore header/menu, complete preview browser identity, and local activity producer with safe direct resume. TIPPuzzle-only registry overlay until TIPCore adoption. See [brand decisions and tests](docs/brand-ecosystem.md) and [TIPCore handoff](docs/TIPCore-handoff.md). This temporary registration was superseded by the approved V0.1B.2 integration below.


## V0.1B.2 — Heritage & TIPCore Alignment
Official TIPCore 0.3.0 (Registry 1.3.0 / Activity Status 1.2.0 / Design System 1.1.0), pinned to `ae7dce5bba0b1aac12b9ab16eb4e5755b048e647`. Fixed parchment, paper and green Heritage UI even when the device is set to dark. No local theme override; the blueprint board retains its original Heritage schematic colours. Official Registry product record replaces the temporary overlay. Activity wire schema 1 and local save keys are unchanged; previous valid summaries remain readable. Actual TIPClubhouse V0.3 pinned checkout exercises normal launch, return via TIPPuzzle's menu and the separate Resume pill in Chromium and WebKit, with both device appearance preferences. Both products remain independent. See [Heritage alignment decisions and verification](docs/heritage-alignment.md).


## V0.1B.2.1 — Daily Touch Integration

TIPPuzzle reports the first checked, on-time and successfully saved solve of any one canonical daily puzzle using Daily Touch Contract 1.0.0. The original TIPPuzzle streak still requires all three daily puzzles. Practice, tutorial, previous-day recreational solves, completed-board review, ordinary launch, Resume and failed writes never qualify. The event uses the immutable puzzle ID to deduplicate and includes only the seven contract fields, never the board or save. IndexedDB recording is optional and cannot change gameplay or existing local progress.

TIPCore 0.5.0 pinned to `48ca31adf43dab821e95dca7d4bcdb4b513037df`; Registry 2.0.0 navigation and Activity Status 1.2.0 remain on their unchanged release slices. The Pages verification checks the exact upstream bundle and the real pinned TIPClubhouse V0.5A consumer in both Chromium and WebKit. Daily Touch is local to the same browser/storage partition; physical installed Home Screen continuity is not certified. No account, new backend, My TIP or cross-device sync. No existing progress is backfilled. See [Daily Touch integration decisions](docs/daily-touch-integration.md).

# V0.1B — Daily Experience
24 December 2026 · GitHub Pages preview only.

## Initial immutable inventory

- Dates: December 24, 2026 to March 23, 2027 inclusive (90 calendar days in America/New_York).
- 270 validated puzzle definitions: 64 Easy, 90 Medium, 90 Hard, 26 Championship. Monday–Friday: Easy, Medium, Hard. Saturday–Sunday: Medium, Hard, Championship. Competition/cut status is deliberately absent until V0.1C.
- Generator and puzzle engine are unmodified from V0.1A. Seed = generator version + calendar date + difficulty + deterministic retry index. Candidate search occurs offline only. Each accepted definition must independently pass exact uniqueness, logical solvability, required difficulty, date and ID validation, and canonical de-duplication (including rotations/reflections and the original practice catalog). Generation aborts the block rather than publish an invalid or repeated puzzle.
- Search metrics: 17 seconds on this runner for 270 puzzles; 268 Easy candidates, 5,551 Medium, 272,991 Hard, 45,073 Championship. Largest accepted search was 21,105 attempts (Hard). These metrics are development observations, not player-facing performance estimates.
- Frozen SHA-256 for canonical JSON of the first 90 day records: `1336b7f35be3710e2a297c13811cfddea072cefea7cba994ae4636d342d1d2c0`. Exact deterministic regeneration matched byte-for-byte. The catalog is kept independent of app code and can be extended append-only by a later validated inventory package; historical definitions may not be edited. Current app validation supports contiguous inventories up to 3,660 dates.
- No new puzzle is generated at midnight. The calendar activates the existing date definitions. If the file is missing, malformed or has expired coverage, show no daily puzzles and allow practice. A repeated fallback is not a valid substitute; the factory must supply unique verified content. The initial catalog is the validated supply, not a random in-browser fallback.
 
## Calendar and state

Dates are derived by Intl.DateTimeFormat using America/New_York and Gregorian date arithmetic. Rollover checks once per second in an active page and on focus, pageshow and visibility return. A player with an open board retains that exact board and undo history; previous-day play is recreational. The home date and list switch at midnight ET. Future IDs cannot be opened through the app route. The static catalog is shipped client-side and therefore technically inspectable; it is not a secret or server-enforced clock. The current device clock is the time source; authoritative competitive time and identity are outside V0.1B.
 
Daily saves use a separate `tippuzzle.blueprint.daily.v1.<puzzle-id>` namespace, validated against the immutable definition on restoration. No changes to V0.1A practice save format, gameplay edit/undo/reset/submit, rule engine, fixtures, shared assets or TIPCore. Each daily result records its completion date. Every puzzle in the set must be completed on its assigned date for a daily streak day; earlier blueprints can be completed recreationally without changing the streak. Completed daily blueprints can be reviewed, not reset into incomplete official status. Original practice replays remain available. This is local device progress, not verified competition scoring. Storage changes from another tab cannot erase a completed record. No accounts, external API, shared Activity Awareness writes, leaderboard, timer or qualification.
 
The local developer daily calendar lab can simulate dates, inspect all three scheduled definitions and simulate completions in memory, without touching real progress. It is excluded from the published artifact (alongside scripts, tests and developer lab). The published application can work on cPanel with the same relative paths and immutable data file, without GitHub. Future factory workflow, rolling 90-day reserve, actual cPanel ZIP delivery and publication remain V0.1B.1.
 
## Verification before commit

- 19 passing local Node tests, including original 11 regressions, validated 270-puzzle catalog, frozen first-block hash, exact engine independent comparison already provided by V0.1A, duplicate and malformed rejection, date arithmetic, 10-year calendar simulation (not a ten-year generated puzzle inventory), winter/spring/fall ET midnight including DST, daily completion/streak, storage namespace isolation, late play and future lock.
- Full browser suite includes the original practice/tutorial tests plus real simulated ET midnight in an Auckland browser, preservation of active board, previous puzzle access, late completion, 3/3 completion, next-day streak, weekend schedule, future route rejection and missing inventory fallback. It runs through GitHub Actions; verify hosted evidence before Pages deployment.
- Physical iPhone/Safari and assistive-technology signoff are pending. Gameplay grid remains the established 7×7 geometry; cells smaller than 48px on narrow phones are the documented scoped exception.

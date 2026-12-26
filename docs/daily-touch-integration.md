# V0.1B.2.1 — Daily Touch Integration (2026-12-26)

## Scope and pins

- TIPPuzzle baseline: `033e6da8e6d44fd0c2f50b802cc0c9d884fd01fb`, including four-pillar navigation.
- Strategy V1.6, Design System 1.1.0, Registry 2.0.0, Activity Status 1.2.0.
- TIPCore 0.5.0 / Daily Touch Contract 1.0.0: `48ca31adf43dab821e95dca7d4bcdb4b513037df` ([handoff](https://github.com/GavinOLearyGH/TIPCore/blob/48ca31adf43dab821e95dca7d4bcdb4b513037df/docs/architecture/daily-touch/TIPPuzzle-adoption.md)).
- TIPClubhouse V0.5A read-only cross-product test checkout: `0c73136d8710f3676cb8e85f28310a6ebdb67264`.
- Local vendored slice and generated registry match Clubhouse's 12 SHA-256 checksums. CI generates the exact upstream bundle and checks both manifest and bytes. The existing active menu, design and Activity slices are separately pinned and byte-identical.
- Only TIPPuzzle changes. No puzzle definition, calendar, generation, save schema/key, activity/resume module, engine, CSS or artwork changes. The original inventory remains 90 dates and 270 puzzles (2026-12-24 to 2027-03-23). No qualification/championship changes; no My TIP, identity, backend, cross-context relay or production updates.

## Completion boundary

Only the public Check Solution handler calls the product-owned adapter. It captures one UTC instant and a validated prior completion state, reads the exact previous daily save (failure denies eligibility), and passes the same instant to the existing submitDaily. The ordinary persistence, Activity Awareness and user feedback path is unchanged. The adapter re-reads the exact saved session through readDaily, compares ID, validated completion, date and state, and passes only minimal verified facts to the TIPCore adapter. The validated inventory must own the exact puzzle object; the assigned date, completedOn and civil day of the captured instant must match in America/New_York. Prior completed saves, stale reviews, unsuccessful checks, archive, practice, tutorial, partial, future or failed saves are excluded.

The stable immutable daily puzzle ID is used transiently to derive the event ID. No board, score, save contents or source key is persisted in the Daily Touch ledger. Same-ID events are idempotent, atomic first-write-wins, not moved by timestamp changes. An unavailable ledger receives at most one best-effort retry of the exact in-memory event; no retry after navigation/reload, no backfill, no memory/localStorage fallback. Optional recording does not await in the Check handler, change gameplay/streak, block navigation or claim credit. Immediate document unload, storage denial, eviction or different partition can therefore prevent local credit without impacting game completion.

A single successful puzzle counts as one Daily Touch participation day across the ecosystem; multiple distinct solves on the same ET day do not increase participation days. The original own three-puzzle streak and Resume behavior are untouched.

## Verification

Local Node suite: 39/39 passed (30 prior tests plus nine completion integration/pin tests), including exact hash protection of audited source, all 270 boards, correct completion, distinct event IDs, previous saved result exclusion, stale duplicates, invalid/missing readback, failed save, single exact retry, ET midnight and both DST transitions (fall fixture synthetic, not published). GitHub Pages is gated on the complete browser and package suite. The CI verifies immutable TIPCore bundle manifest, existing 10 responsive gameplay and palette cases, and actual pinned Clubhouse V0.5A on Chromium and WebKit with both device color settings. Cross-product browser tests use isolated storage and real Check interactions, no seed Daily Touch events. Separate test contexts exercise a pre-existing saved completion, failed progress write and denied ledger. Prior browser navigation compliance gates remain enabled. See GitHub Actions for the actual run result; source does not claim physical-device certification.

Same-origin Pages browser sessions are not proof of physical installed Home Screen Safari/Android shared storage. Actual device installation and return-to-Clubhouse remain a gate before wider unified streak claims. Clubhouse V0.5A foundation preview label/copy remains unchanged; this is a producer-only release.

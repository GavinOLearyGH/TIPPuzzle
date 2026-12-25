# TIPCore — TIPPuzzle Registry & Activity Awareness Extension

> Historical V0.1B.1 record. The local overlay and device-driven dark overrides were superseded by [V0.1B.2 — Heritage & TIPCore Alignment](heritage-alignment.md).

## Strategic context
TIPPuzzle V0.1B.1 is an independent TIP Games product, with Bunker Blueprint daily logic puzzles, a validated 90-day inventory and a brand-aligned preview. It belongs beside TIPDaily, TIPWars and TIPDots. The Irish Par Strategic Product Plan V1.5, Design System V1.1 and TIPCore 0.2.0 / Registry 1.2.0 / Activity Status 1.1.0 govern this additive change.

- TIPPuzzle repo: https://github.com/GavinOLearyGH/TIPPuzzle
- Preview: https://gavinolearygh.github.io/TIPPuzzle/
- Implementation: `integration/product-registry.mjs`, `integration/activity.mjs`, `docs/brand-ecosystem.md`, `tests/integration.test.mjs`.

## 1. Master Product Registry
Add `tippuzzle` / TIPPuzzle / Golf Logic Puzzles / TIP Games / heritage / Playable Preview. Fourth game and eighth launcher overall: TIPDaily, TIPWars, TIPDots, TIPPuzzle, TIPStudio, TIPCoach, TIP7, TIP9. Keep existing registry records and routes, TIP Training labels, existing product statuses, exact GitHub Pages projection of TIPDaily, and Pages-only Clubhouse return. TGN, Special Events and TIPDuel remain excluded. Set productionUrl null, previewUrl above; no unapproved cPanel path. Check the approved TIPPuzzle commit and Actions evidence. Version registry and document backward-compatible extension. Existing seven-product consumers stay on their pins until independently approved.

## 2. Activity Awareness
Extend the versioned consumer allowlist in a backward-compatible way. TIPPuzzle producer uses unchanged generic Activity Status 1.1.0 publish/read functions. Validate `productId=tippuzzle`, `state=resumable`, schemaVersion 1, resumeId of form `bb-daily-v1-YYYY-MM-DD-{easy,medium,hard,championship}`, and sourceKey exactly `tippuzzle.blueprint.daily.v1.` + resumeId. Verify the existing source fingerprint, valid expiry at exclusive next midnight America/New_York (DST-aware), today's actual ET date and supported difficulty/day schedule. No metadata-controlled URLs, arbitrary sources, save parsing by Clubhouse, cross-device state or gameplay writes. Return null for future/previous/expired/malformed, mismatched or changed source/target, absence and denied storage. Treat summary as a local product-owned hint—not trusted competition proof. Keep legacy and current TIPDots, TIPWars Classic/Weekly, TIPDaily Play 3/9/18 contracts and tests unchanged.
 
Resume link: `https://gavinolearygh.github.io/TIPPuzzle/?resume=1&activity=<resumeId>&source=<encoded sourceKey>`. Originating product already independently revalidates its frozen definition and local nonempty unfinished state before opening; invalid requests safe home, never create a new game. Today's most recently persisted valid board takes precedence; prior days stay recreational and practice/tutorial/completed/reset/blank excluded. Clear/expire properly. Existing activity notices remain distinct from normal launch.

## 3. Deliverables and verification
Implement in TIPCore only. Update schema/validation, generated registry, tests, architecture docs and formal TIPClubhouse handoff. Verify eighth launcher/ordered pillars/excluded destinations; all prior routing and activity regression tests; new TIPPuzzle source ID binding, legacy saves, stale/expired/tampered source, spring/fall DST and midnight, blocked storage. Verify compatibility with TIPPuzzle provided producer contract. Record pinned release commit and any migration/adoption instructions.

Do not update or publish any consumer products in this phase: no TIPPuzzle gameplay or player save changes, no TIPClubhouse, TIPDaily, Springhaven, TIPmas, TIPWars, TIPDots, training apps, studio or website edits. No live deployment. Separate approval to adopt the new pin in TIPPuzzle and add the TIPClubhouse launcher/Resume pill; existing consumers later roll out independently. Retain independent releases and cPanel-ready relative-path deployments.

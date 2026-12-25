# V0.1B.2 — Heritage & TIPCore Alignment
24 December 2026 · GitHub Pages preview only.

## Brand correction
TIPCore Design System V1.1 defines Heritage as a fixed light palette: parchment #F5F2E9, paper #FFFFFF, heading/crest #073E28 and action #08763D. TIPDots uses this presentation on a light or dark device. The previous product-local dark aliases made TIPPuzzle resemble a Development product. Following the iPhone comparison and approval, remove those aliases and use the unmodified canonical shared tokens in both device modes. The browser theme meta is fixed parchment and native controls explicitly use light color scheme. No auto-dark or independent dark brand. Header wordmark, crest, menu icon, page typography and cards align with TIPDots; cards retain the more visible shared control border rather than a low-contrast decorative line. Preserve the blueprint's light board palette, placement controls, help, completion, practice/archive and mobile fit. No new competition hierarchy, extra UI, or account.

## Technical pin and compatibility
- TIPCore 0.3.0, Registry 1.3.0 (schema 1.1.0), Activity Status 1.2.0 (wire schema 1), Design System 1.1.0, universal focus 0.1.4.
- Immutable TIPCore commit: `ae7dce5bba0b1aac12b9ab16eb4e5755b048e647`.
- TIPClubhouse V0.3 commit: `f57a8aeed56f58431925e69cf9a0c98158be193b`.
- See `vendor/tipcore-0.3.0/PIN.json` for exact Git blob hashes (generated registry bytes match Clubhouse and the canonical JSON generation).
- Official registry replaces the local product overlay. Exactly eight entries, TIPPuzzle only once, after TIPDots; no production URL. Existing exact-host TIPDaily projection, Pages-only Clubhouse return and navigation guard are preserved. The existing Clubhouse extension is relocated into product integration with its renderer import updated; upstream Core components are unchanged.
- The existing local activity producer uses 1.2.0; the direct-resume gate also uses the canonical shared consumer validation alongside product-owned valid saved board checks. The same activity key, source key, immutable puzzle ID, fingerprint, expiry, recency and persistence formats remain. No save migration. Existing valid 1.1.0 summaries work byte-for-byte. Invalid direct Resume fails closed and never starts a game.
- Engine, daily calendar, inventory, progress, all 270 puzzle definitions, practice fixtures and identity artwork stay byte-for-byte identical to 25c55f855cf424c4de2eafb06fb2063d44dec533. All import paths remain relative; the new versioned entry and pin paths avoid cached old modules. No changes to other repositories, live website or cPanel.

## Verification
27 local Node tests pass, covering exact puzzle inventory, rules, saved records, progress, both DST transitions, fixed Heritage contrast and pinned Git objects. The 1.1.0 compatibility case checks that an existing activity summary and board save do not change during adoption.
 
The deployment workflow gates preview publishing on Chromium gameplay/contrast at 320, 375, 390, 430 and 900 CSS px in both device appearances, plus actual TIPClubhouse V0.3 code (read-only checked out at the exact pinned commit) served with the candidate on the exact Pages origin in isolated Chromium and WebKit contexts. The integration exercises the normal launcher, actual product menu return, separate Resume pill, exact saved board restoration without rewriting, most-recent selection, fallback after completion/reset, practice exclusion, tampered source and exclusive ET midnight. No test context uses real player data. GitHub Actions job results are the hosted evidence; physical iPhone/Safari and assistive technology review remain separate. The developer lab and test checkout are excluded from the deployment.

Next proposed release: V0.1B.3 Puzzle Factory (90-day inventory planning and packaging). Weekly competition remains V0.1C.

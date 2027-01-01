# Save migration and rollback

The current build writes only `ink-rivals:profile:v3`. On startup, the first existing key in the order v3, v2, v1 is authoritative. Invalid data puts the session in temporary mode. A storage write failure also allows play in memory. No older ledger is substituted for a broken or inaccessible save.

- V1 covers the early four encounters. The loader also supports pre-skill and pre-dojo profiles.
- V2 is the twelve-encounter release. Its first twelve mastery entries, reward claims and fighter masks retain their exact indexes. A completed v2 story opens encounter 13 immediately.
- V3 has 68 mastery entries, nine fighter bits per opponent, two gauntlet boards, earned seals, a checkpoint for the next undefeated rival and a capped retry count for the current round. The four new fighters are free. Importing gives no currency or additional claims. Mission progress, purchases, receipts, equipment, control, training and audio settings survive.

Import writes the converted profile as one storage item, leaving old keys byte-for-byte intact. Rolling back restores that version's own snapshot if one exists. Changes in older builds after migration are independent. Re-upgrading reads v3 and never combines separate balances or rewards. A newer player's first visit to an older build can therefore start a separate profile. Saves are local to one browser origin.

The two optional v3 fields for story films are `cinematics` (automatic playback) and `presented` (the most recent acknowledged entrance, initially -1). Missing or invalid progress metadata defaults to the current frontier. No older entrance is forced on upgrade. Entering a new opening or boss chapter acknowledges it before playback, even when automatic playback is off. Endings use the first-clear result already saved by combat. Gallery access derives solely from cleared encounters, so skipping, reloading and replaying never grant a reward. Returning to a build that predates films may drop the optional fields, in which case the same upgrade rule applies.

The optional v3 `trials` array uses 12 permanent slots in menu order. V1, v2 and earlier v3 profiles start with empty slots. Importing grants no coins or progress. Each slot keeps the fastest clear in combat ticks, highest remaining HP and number of paid stars. Time and HP can improve on different clears. Tier access is derived from two distinct clears in the preceding tier. A malformed ledger, a result in a locked tier or a claim above the earned star count triggers the existing temporary mode and leaves storage untouched.

Trial clears never settle story fights. Claiming writes the coin balance and star counts together under the existing v3 key. On browsers with Web Locks, trial clears and claims use the same lock and reload storage before updating. The previous release `47b5821` retains the extra v3 array when writing a profile. Rolling back hides trials while preserving paid and pending stars for a later upgrade.

Run `npm test` for migration, corruption, quota failures, re-upgrade, reward and checkpoint tests. With the built game on port 5196, `npm run verify:mobile` exercises v1 fixtures and `npm run verify:chronicle` exercises the v2 boundary through touch input. The separate two-build v1 rollback harness requires the old distribution at `../ink-compat-v1/dist`.

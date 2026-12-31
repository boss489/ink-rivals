# Story, identity, and replay

The prior four battles (Act I) retain their exact original enemy plans and first rewards. Acts II and III add eight rival encounters, each with distinct plans (double-strike rush, distance control, grabs/armor, aerial pressure, retreat/counter, antiair, armor/overhead, and mixed final boss). Three act bosses change attack plan at half HP. All twelve can be beaten on a clean free profile. The story and brief epilogues are original. No billing, ads, premium gates or copyrighted assets were introduced.

## Character-specific fundamentals

Normal three-input routes now animate distinct contact joints and movement silhouettes. Ink remains balanced; Swift has a lighter fast-footed chain and two-contact heavy; Titan has weightier elbows/forearms and startup armor on heavy; Reed uses long palms and powerful spacing kicks, lower damage; Kite's third normal hit launches for pursuit. Existing attack IDs remain stable for missions and move recipes. The 5+ hit scaled floor-return route retains its previous damage math. Special purchases, all 12 equipped arts, signatures, high aerial routes, directional overhead, backspin, guard, and no air grabs stay intact.

## Long-term play

- 48 optional missions (12 new including upper/lower guard, reverse throw, sky, wall and eight new opponent goals).
- 36 medal goals and 60 character-specific clear marks. First clear rewards remain unchanged; each additional fighter's first verified clear of a previously recorded opponent earns a strictly one-time 15-coin bonus.
- Repeatable Gauntlet: choose three-bout League or five-bout Extreme (after Act I). Shuffled unique rivals from Act I plus available story rivals; carry HP and meter, recover 24% / 14% max HP after wins, equipment and arts fixed for the run. A defender may quit; records already earned remain saved. Only a personal-best win increment earns coins, so retries never duplicate bonuses. No daily obligation, time-gated purchase or story reward overlap.
- V1 save migration appends eight empty mastery entries and initializes new character/gauntlet ledgers; all historical claims, currencies, equipment, receipts and mission progress remain intact. V2 uses its own profile key; v1 is a retained rollback snapshot. See SAVE-COMPATIBILITY.md.

Genre references: TEKKEN 8 Arcade Quest and learning via replays (https://tekken.com/), Skullgirls Mobile Parallel Realms and Prize Fights (https://hub.skullgirlsmobile.com/news/updates/OFFICIAL%20-%206.2.2). Borrowed only pacing and replay concepts, not character art, audio, story, animation, or specific content.

## Tests

`npm test` includes migration, distinct physical heavy contacts, 48 mission completions, and gauntlet record integrity. `node --import tsx scripts/story-record.mjs` verifies all 60 fighter/chapter combinations without gear or arts. Production browser replay scripts: `story-live.mjs`, `gauntlet-live.mjs` (with STORY_SAVE for earned Act I completion before the marathon), existing high-air, purchased route and impact sound tests. Use actual touch in mobile Chromium, not internal state injection. Deterministic replay controls browser clock; normal-clock tests verify hand timing separately. Actual physical mobile devices and store billing remain outside this web release.

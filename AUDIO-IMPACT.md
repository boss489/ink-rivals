# INK RIVALS — combat impact sound, second pass

**Design references (principles only).** The NetherRealm Studios sound team's
[Mortal Kombat 1 interview](https://www.asoundeffect.com/mortal-kombat-1-game-audio/)
describes distinct core contact categories, character-specific signatures, and
keeping important impacts clear in a busy mix. Riot Games'
[Sound Design](https://www.riotgames.com/en/artedu/sound-design) emphasizes
communication and gameplay feedback. These principles inform this original
arcade design. No source audio, music, character voice, or sample from another
game was copied, fetched or used.

The previous direct oscillator/noise transients were very short and much of
their weight was below the effective range of small speakers. The replacement
builds 13 short mono-compatible procedural impact families (fist, cross, heavy,
kick, aerial, slam, throw, armor, guard, parry, break, wall and KO), with three
deterministic material variants each plus contact-by-contact pitch differences.
Each waveform has several independent envelope-shaped transient, midrange
body, filtered cloth/noise, and material-tail layers. Heavy and special attacks
add low pressure and quiet effort-like breath; walls and massive impacts add
staggered debris pulses. Retain the existing special tails and give each fighter
a different pitch/effort/color; sound metadata now also resolves the enemy
fighter. Air route phase 3 (or last phase of a two-hit route) gets a bigger slam.
Armored contact has its own hard sound and does not falsely sound like a clean
counter. Whiff, guard and parry are distinguishable from damage.

The buffers are generated locally in bounded sizes and warmed one at a time
during idle time after touch unlock, with a lazy fallback. No audio asset
downloads or extra dependency. Existing 8-contact cap, high priority reserve,
compressor and safety ceiling, independent SFX/BGM volume, ducking, mute,
pause and existing saves retained. Actual audio device latency is not measured.

## Regression

Run `npm test`, `npm run build`, then with Playwright Chromium installed:
`node scripts/impact-audio.mjs before` and
`node scripts/impact-audio.mjs after`, `node scripts/hit-audio-live.mjs`,
`node scripts/music-browser.mjs`. Optional `CHROMIUM_PATH` specifies a
Chromium executable. The impact comparison is against deployed commit
`62c92efdcd32f003005c36aa189c317beaf9b85a`, not the old initial game version.

Chrome 158 actual OfflineAudioContext result (not subjective listening):
220–4000 Hz RMS over the first 150 ms:
| Cue | baseline | new | ratio |
|--|--:|--:|--:|
| Jab | 0.05426 | 0.10107 | 1.86x |
| Heavy | 0.07435 | 0.17160 | 2.31x |
| Kick | 0.07438 | 0.15127 | 2.03x |
| Wall | 0.07933 | 0.21872 | 2.76x |
| Crash | 0.08434 | 0.23710 | 2.81x |
| KO | 0.08138 | 0.23943 | 2.94x |

The test renders every contact, air route and finish sequences and 36-event
stress bursts. 0 clipped samples, 8 tracked voices, stress peak .83415,
mute/stop residual 0. A separate test mixes the original climax BGM at full
level with repeated dense combat events: peak .94949, 0 clipped samples.
Audio stays centered and available in mono. Physical phone speakers and
subjective listening remain separate checks.

Production build trusted touch tests at 568×320 and 844×390 confirmed that
jab, strong and special landed, started the actual short impact buffer at the
current audio clock, and produced a nonzero signal below full scale. Mute
prevented all new impact buffer starts while damage still occurred. The existing
BGM settings/gesture/pause/return/reload/failure test also passed at both sizes.

# Seed Sling: the "100× better" plan

Version 1 works. You can throw, reveal, keep, plant, earn and do pull-ups. This plan turns it from a working prototype into a game people can't stop playing. Work through the phases **in order**. After each phase: build, smoke test, then commit and push to `main`.

Before starting, read `docs/seed-sling/PLAN.md` (the original design) and look at `docs/seed-sling/refs/`.

---

## Phase 0: fix what's broken or rough right now
These are problems found by playing the live version 1.

- **Pull-up camera:** the camera sits *inside* the bar posts. The player's own character is hidden and a post fills the left of the screen.
  - Move the camera in front of the bar, looking back at the player from slightly below (see `refs/10-pullup-bar.png`).
  - The character must be visible hanging and doing pull-ups: arms up, body rising so the chin passes the bar.
- **Throw flow:** make sure the throw can't fail silently.
  - Walking onto the yellow strip must always show the meter.
  - Tap, Space and click must always throw.
  - If the server hasn't replied within 3 seconds, retry or show "Reconnecting…".
- **Hub signs:** the leaderboard board's text clips off the edge (it shows "THIS…").
  - Signs must face the spawn point and fit their text.
  - World labels like "Empty Plot" must not overlap each other.
- **Canyon distance:** the far end ends in a flat white wall of fog.
  - Replace it with a proper sky gradient and distance fog tinted to each zone's colour.
  - Show a hint of the next zone's colours in the distance, to make players want to reach it.
- **Font:** the page loads a Google Font that some networks block.
  - Bundle a fallback, or embed a font subset as base64, so the look never breaks.
- **Speed:** keep 60fps on a Chromebook.
  - Merge static voxel meshes per chunk.
  - Cap shadow resolution, and add a "Low graphics" toggle in Settings.

---

## Phase 1: make every throw feel amazing (game feel)
This is the most important phase, because players do the throw thousands of times.

- **Wind-up:** the character runs up the strip and does a big overhand throw animation timed to the tap. Add a short camera push-in and a whoosh.
- **Meter feel:**
  - The meter has a **"PERFECT"** zone at the top (gold band). Hitting it gives +25% power, a gold flash, a "PERFECT!" popup and a ding.
  - **Perfect streaks** build a combo (×1.1, ×1.2… up to ×1.5 power) that is shown on screen and resets on a miss.
- **Seed flight:**
  - The seed spins and leaves a glowing trail coloured by the seed's tier.
  - The camera chases it with speed lines.
  - A **distance counter** ticks up in the middle of the screen ("412m").
  - Crossing into a new zone gives a slow-motion beat, a big zone-name banner and a colour wash, and the music layer changes.
  - Mid-air **boost rings** float in the canyon. Passing through one gives a speed burst and extra distance, so tapping to steer a little matters.
- **Landing:**
  - The seed bounces 1–2 times and digs in with a dirt burst.
  - The plant grows in stages (sprout, stem, full) with a "pop" scale bounce.
  - The rarity colour lights up the ground in a ring.
- **Rare tension:** on any roll Rare or better, the reveal **builds up first**. The screen darkens and a light beam shoots up in the rarity's colour, then grows brighter and the camera shakes harder the rarer it is. The odds number then slams in last.
- **Skip button** for veterans: after the first 50 throws, a "Fast throw" toggle makes the whole loop take about 2 seconds. Rare pulls still get their full moment.
- **Sound:**
  - Every action gets a satisfying sound: throw, whoosh, zone chime, land, grow, the reveal sting tiered by rarity, coins, level-up.
  - Add background music with layers that change per zone, plus a mute toggle.

---

## Phase 2: way more content

- **Plants:** go from about 45 to **120+ plants**.
  - Each zone gets its own exclusive set that only grows there.
  - Every plant gets a hand-built voxel model with at least 3 colours and a gentle idle animation (sway, glow pulse or floating particles).
  - Secrets get unique animated effects.
- **Zones:** add **5 more zones** past Glitch End for late game: Candy Coast, Deep Ocean, Clockwork Ruins, Aurora Peaks, The Singularity. Each needs its own wall blocks, props, particles and sky.
- **Mutations:** add 6 more mutations, each with a real visual effect: Electric (sparks), Shadow (dark aura), Crystal (see-through), Celestial (stars orbiting), Corrupted (glitch flicker), Ancient (stone with glowing runes).
  - **Weather and zone-only mutations:** e.g. Frozen only drops during snow weather or in Frost Pines.
- **Weather:** every few minutes the canyon gets weather — rain, snow, a thunderstorm, sunbeams, a meteor shower or a blood moon.
  - Each weather boosts certain mutations.
  - It changes the sky and adds particles.
  - It's announced with a banner.
- **Seeds:** more tiers (up to ~20). Each seed gets a unique flight trail, and late seeds get a special perk, like "+1 bounce" or "ignores headwind".

---

## Phase 3: progression that keeps people coming back

- **Pull-up bar 2.0:**
  - Multiple bars of increasing tier (wood, iron, gold, crystal, cosmic). Each tier needs a strength level to use and gives a bigger strength multiplier.
  - A **rhythm bonus**: tapping on the beat of a pulsing ring gives ×2 reps.
  - Add a **weight belt** upgrade you can buy.
- **Pets:** an egg shop in the hub.
  - Pets follow you and give boosts: luck, money, strength or throw distance.
  - Pets have rarities plus Shiny and Huge versions.
  - You can equip 3, with more slots bought later.
  - Hatching gets an animation with a crack, a shake and a reveal.
- **Garden upgrades:**
  - Buy more plots and expand the fence.
  - Buy **sprinklers** (+% money) and **fertiliser** (temporary ×2).
  - Decorate the garden with fences, paths and lamps.
- **Rebirth:** at a money goal, reset money and seeds for a permanent multiplier and a rebirth-only seed. Show the rebirth count next to the player's name.
- **Quests:** 3 daily quests (e.g. "Throw 50 seeds", "Find an Epic", "Do 200 reps") and 1 weekly quest, rewarding Lucky Throws, potions and gems.
- **Achievements:** about 40 achievements with titles players can show over their head.
- **Index rewards:** collection milestones per zone give permanent luck. Completing a zone's set gives a cosmetic seed trail.
- **Offline earnings popup:** on return, show "While you were away your garden made $4.2M!" with an option to double it by finishing one quick task, like doing 10 reps.

---

## Phase 4: playing with other people

- **See others throw:** other players' seeds fly through your canyon too, with name tags. Their rare reveals show a beam in the distance plus a chat message.
- **Server-wide luck:** when anyone gets Legendary or better, everyone on the server gets ×1.5 luck for 60 seconds ("Thanks, Electrix!").
- **Trading:** a safe trading window for plants and pets.
  - Both players must accept, then a 5-second countdown runs.
  - The server checks everything.
- **Visit gardens:** walk into other players' plots and like their garden. A "Most liked garden" leaderboard ranks them.
- **Leaderboards:** richest, rarest find, most strength, most throws and longest throw. Show them in the hub on big readable boards and in a menu.
- **Chat bubbles** over players, using the same filter as other Bluu games.

---

## Phase 5: polish and the big-moment wow factor

- **Hub glow-up:**
  - The hub should look alive: animated water, a fountain, butterflies, NPC gardeners, lamp posts that light up at night, and a **day/night cycle**.
  - Shop stands get awnings and spinning item displays.
- **Shop UI:**
  - Seed cards spin their 3D seed on a sunburst background.
  - Buying plays a confetti burst. Locked tiers show a padlock and "Need $X".
- **Index UI:**
  - Show 3D spinning previews of plants.
  - Filter by zone and rarity.
  - Show found mutations as coloured dots.
  - Undiscovered plants show as silhouettes with "???".
- **Cutscenes:**
  - **Legendary and up:** a dramatic camera orbit, god rays and a slow zoom on the plant.
  - **1 in 1M+:** the screen glitches, the music cuts, a heartbeat plays, then a massive reveal, plus a server-wide announcement with the plant's model.
  - **Secret:** a unique cutscene per Secret plant.
- **Mobile:**
  - Big thumb-friendly buttons and a joystick that auto-hides.
  - Haptics (vibration) on perfect throws and rare reveals.
  - Test on a phone-size screen.
- **Tutorial:** a friendly first 2 minutes with arrows that walk the player through:
  - doing 5 pull-ups
  - their first throw
  - keeping their first plant
  - planting it
  - their first $
  - Show it once only.

---

## Rules for the builder

- Follow `CLAUDE.md`:
  - Edit `src/seed-sling/` and `public/seed-core.js`.
  - Rebuild with `sh src/build.sh seed-sling`.
  - Push straight to `main`.
- **The server stays in charge** of every roll, money change, rep and trade.
- **All art, names and numbers are original.** Use the reference screenshots for feel only.
- **Keep saves compatible:** old version 1 saves must load without losing progress. Add migration code where fields change.
- **Test each phase:**
  - a headless smoke test with no console errors
  - a throw completes
  - the reveal shows
  - a rep counts
  - a phone-size screenshot looks right
- After each phase, update the version shown in the settings menu, and add a short "What's new" popup for players.

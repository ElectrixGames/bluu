# Seed Sling: build plan

Seed Sling is a new Bluu game, inspired by the Roblox game *Throw a Seed*.

- **The loop:** throw a seed down a long canyon, a plant sprouts where it lands with a rarity roll, then you plant your best finds in your garden to earn money.
- **Reference screenshots:** `docs/seed-sling/refs/`. They are for layout and feel only. All art, names and numbers must be our own; copy nothing from the original game.

---

## 1. Files and wiring (follow the Rune Mines pattern)

| File | What it is |
|---|---|
| `src/seed-sling/*.{html,js}` | The game page in parts: `a.html`, `b_gl.js`, `c_world.js`, `d_models.js`, `e_audio.js`, `f_game.js`, `g_ui.js` |
| `public/seed-sling.html` | **Built** from the parts. Add a `build seed-sling …` line to `src/build.sh`. |
| `public/seed-core.js` | Rules shared by the client and the server: seeds, plants, mutations, zones, the roll function and number formatting. Written UMD-style like `mine-core.js`. |
| `seed.js` | Game server: socket `/ws/seed`, up to 12 players per server. **The server rolls every plant** (luck, zone and mutation), so nobody can fake a rare. Saves to the Bluu account field `seed`. Guests save to localStorage. |
| `index.js` | Add `{ id: 'seed', path: '/ws/seed', file: './seed' }` to the game servers, plus `'/seed-sling'` and `'/seed-core.js'` to `PAGES`. Add `seed` stats to the profile and the `status` online counts. |
| `public/index.html` | Add a Seed Sling card to `GAMES`, with a NEW badge. |

Reuse the patterns already in `mine.js` and `rune-mines.html`:
- the token JSON-parse wrapper
- the profile sanitiser
- the cutscene tiers
- the server-wide announcements for big pulls

---

## 2. Look and feel

- **Style:** a bright, chunky voxel world.
  - Canyon walls of checkered dirt blocks with grass hanging over the top edge.
  - Blocky trees, flowers, mushrooms and drifting leaf particles.
  - Soft sun, real shadows and light fog in the distance.
- **Rendering:** WebGL with the same approach as Juke Rush and Rune Mines (`b_gl.js`). Use instanced cubes for the voxels and keep the frame rate steady on a Chromebook.
- **UI:** a chunky rounded font with heavy outlines.
  - Big glossy buttons: blue for primary actions, pink/red for buying.
  - Money is green with K/M/B/T/Qa/Qi suffixes.
  - Must work on phones (tap) and desktop (click or Space).

---

## 3. Core loop

### Hub
The player spawns in a hub, with their garden plot next to it. A third-person character moves with WASD on desktop and a joystick on mobile. The hub contains:
- a **yellow launch strip** that leads into the canyon
- the **Seed Shop** stand
- the **Sell** stand
- a **Strength bar** (a pull-up bar to train on)
- a **leaderboard board**
- the player's own **garden plot**, with other players' plots beside it

### Throwing (see `refs/08-throw-meter.png`)
1. Walking onto the launch strip starts a throw. The camera moves behind the player.
2. A tall vertical **power meter** appears beside the character. Red at the bottom, green at the top, with a white marker bouncing up and down. It shows **"TAP TO THROW!"**, with the strength bonus ("+17") next to it.
3. The player taps or clicks to stop the marker. **Throw power** = meter accuracy × (1 + strength bonus).
4. The seed flies down the canyon in an arc. The camera chases it, briefly in slow motion near the top of the arc.
5. The seed lands. The zone it lands in gives a **luck multiplier**.

### Zones down the canyon
Each zone is longer and luckier than the one before. A banner pops up as the seed crosses into a new zone.

| Zone | Luck multiplier |
|---|---|
| Meadow | 1× |
| Birch Woods | 1.5× |
| Sunflower Fields | 2× |
| Desert Mesa | 3× |
| Frost Pines | 5× |
| Crystal Caves | 8× |
| Mushroom Grove | 12× |
| Volcano | 20× |
| Sky Islands | 35× |
| Void Rift | 60× |
| Glitch End | 100× |

Each zone changes the ground, wall and sky colours and its props. The far zones need a lot of strength to reach.

### Total luck
**Total luck = seed luck × zone luck × potion or event boost × lucky throw (10×).**

### Sprout and reveal (see `refs/09-sprout.png`, `refs/02-reveal-common.png`, `refs/06-reveal-rare.png`)
1. A dust puff, then the plant grows out of the ground with a "1 IN 7" tag floating above it.
2. The reveal screen shows:
   - the **rarity** name in its colour
   - the **plant name** in big outlined text
   - a **NEW!** tag if it's the first time
   - its **$/s**
   - **"1 IN N"**, with rare numbers in gold
   - a big blue **GO BACK** button
3. The player chooses to **Keep** it (it goes to the inventory) or **Sell** it for an instant cash value.

### Garden (see `refs/01-garden.png`)
- The plot starts with 6 slots, and more can be bought.
- Planted plants grow into their full voxel model, with floating **name and $/s labels**.
- Money ticks up live. Offline earnings are capped at 8 hours and computed on the server when the player rejoins.
- Other players' plots are shown with their name and total, like "Julie's Garden, $189B/s."

---

## 4. Content (all our own)

### Plants and rarity

| Rarity | Odds | Colour |
|---|---|---|
| Common | 1 in 2–10 | grey-green |
| Uncommon | up to 1 in 100 | green |
| Rare | up to 1 in 1K | blue |
| Epic | up to 1 in 25K | purple |
| Legendary | up to 1 in 250K | gold |
| Mythic | up to 1 in 2.5M | red/pink |
| Divine | up to 1 in 50M | white-gold |
| Secret | 1 in 1B+ | glitch/rainbow |

- Make about 45 plants spread across the tiers. Each needs its own voxel model, built in code from boxes:
  - **Common:** Sprout, Grass Tuft, Daisy, Clover, Fern, Bamboo, Cactus.
  - **Mid tiers:** Pumpkin Vine, Sunflower, Bonsai, Palm Tree, Blue Spruce, Frost Lily, Crystal Fern, Glowcap Mushroom.
  - **High tiers:** Lava Bloom, Thunder Oak, Star Lotus, Cloud Willow, Void Orchid.
  - **Secret:** a "Glitch Tree."
- Value ($/s) scales with rarity, roughly √(1-in-N) × a base value.

### Mutations
Each mutation is rolled separately and multiplies the plant's value:

| Mutation | Chance | Value |
|---|---|---|
| Big | 1/8 | ×2 (model 1.5× scale) |
| Golden | 1/40 | ×5 |
| Frozen | 1/80 | ×4 (Frost Pines and beyond) |
| Molten | 1/120 | ×6 (Volcano zone) |
| Rainbow | 1/400 | ×15 |
| Huge | 1/1000 | ×25 (3× scale) |
| Glitched | 1/50k | ×100 |

- Each mutation has its own look: a tint, sparkles or a shader effect.
- Mutations stack, for example "Huge Golden Palm Tree."

### Seed shop (see `refs/03`–`05`)
- A horizontal scrolling row of tier cards.
- Each card shows the seed name, its luck multiplier, a spinning voxel seed on a sunburst background, "Tier N", and a price or EQUIPPED button.
- Card colours change by tier.
- Seeds are bought once and kept forever. About 14 tiers, from Plain Seed (1×, free) to roughly 40×.
- **Prices grow about 12–30× per tier.** Tune them so each tier takes a reasonable time to afford.

### Strength: the pull-up bar (see `refs/10-pullup-bar.png`)
This is a **key part of the game**: strength is the only way to throw farther and reach the luckier zones.

- **The bar:** chunky wooden posts with a crossbar, in the hub (several bars, so players don't wait in line). Walk up and press E, or tap the prompt, to jump up and grab it. The camera moves in close and front-on.
- **Doing reps:**
  - A big round purple **tap button** pulses next to the player, with a hand icon and a multiplier tag (e.g. "2x").
  - Each tap does a rep: the character pulls up so the chin passes the bar, with a little bounce, sparkle and a "+1 💪" popup.
  - Tapping faster makes reps faster, up to a cap. The server limits reps per second, so auto-clickers can't break it.
- **Level bar:** a panel at the bottom shows **"Level N"** and a progress bar with "reps / needed" (e.g. 1/3).
  - Finishing a level gives a level-up burst and sound.
  - The next level needs more reps, about `ceil(3 × 1.35^(level-1))`.
  - Each rep gives **+level** strength, so higher levels train faster.
- **Stopping:** a red **STOP** button drops the player off the bar.
- **Multiplier:** the tap multiplier ("2x") comes from Free Luck–style timed boosts and events, and doubles the strength per rep.
- **Display:** strength shows bottom-left (💪 16) next to money. The throw bonus is **power = 1 + strength / 100**, shown as "+N" beside the power meter.
- **Saving:** strength, bar level and reps toward the next level are saved on the server (`strength, barLvl, barReps`).

### Boosts
- A **Free Luck** button gives 2× luck for 10 minutes, every 30 minutes.
- **Lucky Throws**, worth 10× for one throw, come from daily rewards.
- **Server events every ~15 minutes** give 2× luck or 2× money to everyone. A banner shows at the top of the screen.
- No real-money purchases.

---

## 5. Big pull moments (same rules as Rune Mines)

| Pull | What happens |
|---|---|
| Below Epic | Just the reveal screen. |
| Epic and up, or ≥ 1 in 10K | A short cutscene: the camera swoops, beams of light, a shockwave, a sound sting. |
| ≥ 1 in 1M | Glitch style and an announcement to every server: "**Name** found a **Huge Rainbow Star Lotus** (1 in 4.2M)!" |
| ≥ 1 in 1B | The mega rainbow cutscene. |

---

## 6. HUD (see `refs/07-hub.png`)

- **Left side:** Index and Shop buttons, plus the strength and money counters at the bottom.
- **Right side:** Plants (inventory) and a Daily/Rewards button. Pets come in update 2.
- **Top right:** the active luck banner (dice icon, "50× LUCK") with a Details popup that breaks down every multiplier.
- **Bottom:** a hotbar with the equipped seed and the inventory.
- **Index:** a grid of every plant, with ones not yet found as silhouettes. It tracks mutation variants found and gives a small permanent luck bonus at 25%, 50%, 75% and 100% completion.

---

## 7. Saving and the server

- **Profile fields:** `money, strength, barLvl, barReps, seeds:{owned,eq}, inv:[{u,p,m}], garden:[{u,p,m}], slots, index:{p:{m bitmask}}, throws, best:{p,m,total}, boosts:{}, lastSeen`.
- **Throw flow:**
  1. The client sends `throw {power}`. The server clamps it and checks a minimum time between throws (cooldown).
  2. The server computes the landing zone and rolls the plant and mutations.
  3. The server replies `{plant, muts, zone, dist, odds}`. The client animates whatever the server says.
- **Earnings** are always computed by the server from the garden and elapsed time. Never trust money sent by the client.
- **Leaderboards:** most money per second, rarest find, and most throws. Show them on the hub board and in the Bluu profile stats.

---

## 8. Update 2 (later, not part of the first version)

- Pets and an egg shop. Pets follow the player and give luck or money boosts.
- A forge to combine plants into mutated versions.
- Trading.
- Visiting other gardens.
- Weekly limited plant pools.

---

## 9. Definition of done for version 1

- [ ] The throw → fly → sprout → reveal → keep/sell → plant → earn loop works smoothly on desktop and phone.
- [ ] All 11 zones are visible and reachable with enough strength.
- [ ] Every plant has a voxel model, and the mutations look different from each other.
- [ ] The pull-up bar (tap reps, Level bar, STOP), seed shop, Free Luck, events, Index and leaderboards all work.
- [ ] Progress saves for Bluu accounts and guests. Offline earnings work.
- [ ] The cutscene tiers and cross-server announcements work.
- [ ] Headless smoke test: the page loads with no console errors, a throw completes, and the reveal screen shows.
- [ ] Built with `sh src/build.sh seed-sling`, then committed and pushed to `main`.

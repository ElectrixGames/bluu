# Bluu

Bluu is a Roblox-style games site. It runs live at https://bluuu-e2ls.onrender.com and is hosted on Render.

- **Deploys:** Render redeploys automatically on every push to `main`. The owner wants changes pushed straight to `main`.
- **Environment variables:** Render sets `MONGODB_URI` and `DEV_KEY`.
- **Server:** `index.js` uses Node `http` and `ws`. The `PAGES` map turns web addresses into files in `public/`, and pages are gzipped when the server starts. Each multiplayer game has its own server module (`dash.js`, `craft.js`, `juke.js`, `mine.js`, `seed.js`, …).
- **Accounts:** the dev account is "Electrix" (`a.dev` is true). Dev-only features check that flag.
- **Game pages:** each game is one self-contained `.html` in `public/`. For Pulse Dash, Bluucraft, Juke Rush, Rune Mines and Seed Sling, that page is **built** from the parts in `src/<game>/`. Edit the parts, then run `sh src/build.sh <game>`, and commit the parts and the built page together. Never hand-edit those built pages.
- **Local run:** `PORT=3111 node index.js`. Restart it after a rebuild, because pages are cached at startup.
- **Pulse Dash beatability check:** after changing physics or levels, run `src/pulse-dash/solver.js` to confirm every main level can still be beaten.
- **iOS app:** `ios-app/` is a Capacitor shell that loads the live site; see `ios-app/README.md`. Web changes need no app rebuild. Building it needs a Mac with Xcode.

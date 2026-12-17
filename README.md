# Murir Tin 3D (`Murir Tin Daily`)

A zero-download **3D Bangladeshi highway bus driving game** built with **Three.js, TypeScript, Vite, and Vercel Serverless Functions** — featuring a deterministic **Daily Challenge Mode**, **UTC Streak Tracking**, **End-of-Run Score Card**, **840 km Explore Bangladesh Free Drive**, and **Real-Time Friends Multiplayer**.

- **Play Live:** [https://murirtin-express.vercel.app/](https://murirtin-express.vercel.app/)
- **Source Code:** [https://github.com/Saad200724/murir-tin](https://github.com/Saad200724/murir-tin)

---

## Key Features

### 1. Deterministic Daily Challenge (`00:00 UTC` Reset)
- **Shared Daily Seed (`YYYY-MM-DD` UTC):** Uses an FNV-1a hash + Mulberry32 PRNG (`web-3d/src/core/DailyChallenge.ts`) so every player worldwide gets the exact same bus livery, highway sprint, traffic density multiplier, target time, and 3-collision limit each day.
- **Live Daily HUD & Streak Persistence:** Tracks elapsed vs. target time, collisions (`X/3`), remaining distance, active **Daily Streak (🔥)**, and a live countdown to the next `00:00 UTC` reset in `localStorage` (`murir_tin_daily_stats`).
- **0–1000 Score Card & Wordle-Style Share:** Grades runs on speed and clean driving, then generates a one-click copyable Wordle-style summary card (`🟩🟩🟩🟩🟩`).

### 2. Explore Bangladesh Free Drive (`840 km`) & 5 Mega Bridges
- Drive from **Thakurgaon** to **Cox's Bazar Marine Drive** across **5 iconic bridges** (*Jamuna, Padma, Meghna, Gumti, and Shah Amanat / Karnaphuli*) with dynamic elevation slopes, passing trains, monsoon rain, and night headlights.
- **Near-Miss & Chaos Mechanics:** Near-miss overtakes (*Chapani*) trigger sparks, combo multipliers, and Fever Mode; **Hydraulic Horn** makes small traffic yield; **Nitro Boost** smashes through toll gates and roadblocks.
- **Dholaikhal 3D Bus Garage:** Inspect 7 buses (*Murir Tin Classic, Rajdhani Super Service, Balaka Storm Express, Disco Zoo VIP, Dholaikhal Emperor, Hanif Enterprise, BRTC Pink City Bus*) on a 360° 3D turntable and upgrade Engine, Bumper Armor, and Nitro.

### 3. Friends Multiplayer (`2–6 Players`), Controls & Localization
- **Private Race Rooms:** Create or join rooms via shareable invite links (`api/race.ts`), with server-authoritative finish timing, velocity dead-reckoning interpolation, and Vercel Functions pinned to Mumbai (`bom1`).
- **EN / BN Language Switcher:** Defaults to **English (`en`)** on first load with an instant **EN / BN** toggle on the Main Menu and inside Pause Settings.
- **Cross-Platform Controls:** Desktop keyboard (`WASD` / `Arrow Keys`, `Space` brake/horn, `Shift` nitro, `C` camera, `M` map, `ESC` pause), Xbox/PlayStation/Bluetooth **Gamepad** support with rumble, and portrait-optimized **Mobile** touch & drag steering.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **3D Engine** | Three.js (WebGL), Custom Procedural Binary glTF 2.0 (`.glb`) Pipeline |
| **Frontend & Logic** | TypeScript, Vite, HTML5 `<dialog>` / Popover / CSS Grid, Web Audio API |
| **Testing** | Vitest (`11` unit & simulation tests) |
| **Backend & Storage** | Vercel Serverless Functions (`bom1`), Upstash Redis (optional) / Fluid Memory, Vercel Blob |
| **Mobile Packaging** | Capacitor (`web-3d/capacitor.config.ts`) & itch.io HTML5 ZIP (`release/MurirTin-WebGL-Publish.zip`) |

---

## Project File Tree

```text
murir-tin/
├── api/
│   ├── leaderboard.ts                # Global live leaderboard API (Upstash Redis / Vercel Blob)
│   └── race.ts                       # Multiplayer room & telemetry sync API (bom1 region)
├── build/
│   └── webgl/                        # Production Vite + WebGL build output served by Vercel
│       ├── assets/                   # Bundled JS & CSS
│       ├── models/                   # 8 generated .glb 3D models
│       ├── bd-map.png                # Interactive Bangladesh route map artwork
│       ├── index.html
│       ├── manifest.webmanifest
│       └── og-banner.jpg
├── release/
│   └── MurirTin-WebGL-Publish.zip    # One-click uploadable HTML5 package (itch.io / portals)
├── web-3d/
│   ├── public/
│   │   ├── models/                   # 8 binary glTF 2.0 (.glb) 3D models
│   │   ├── bd-map.png
│   │   ├── manifest.webmanifest
│   │   └── og-banner.jpg
│   ├── scripts/
│   │   ├── generate-dhaka-glb.mjs    # Procedural 3D .glb asset generator
│   │   └── package-release.mjs       # Release ZIP packager
│   ├── src/
│   │   ├── audio/
│   │   │   └── DeshiAudioEngine.ts   # Procedural Web Audio engine, horn & crash SFX
│   │   ├── config/
│   │   │   └── billboards.ts         # 3D highway billboard configuration
│   │   ├── core/
│   │   │   ├── BangladeshRoute.ts    # 84,000m route segments, bridges, slopes & weather
│   │   │   ├── DailyChallenge.ts     # UTC daily seed, countdown, scoring & streak store
│   │   │   ├── GamepadController.ts  # Web Gamepad API input & dual-rumble haptics
│   │   │   ├── GarageCatalog.ts      # 7 bus liveries & upgrade definitions
│   │   │   ├── I18n.ts               # Full EN / BN localization dictionary & helpers
│   │   │   ├── LeaderboardClient.ts  # Global leaderboard HTTP client
│   │   │   ├── MultiplayerClient.ts  # Room API client & OpponentInterpolator
│   │   │   ├── MultiplayerTypes.ts   # Sprint route presets & standings helpers
│   │   │   ├── RoadSimulation.ts     # Core physics, traffic AI, solo/race/daily simulation
│   │   │   └── SaveStore.ts          # Persistent localStorage player profile & settings
│   │   ├── scene/
│   │   │   ├── BusLiveryBuilder.ts   # Dynamic canvas livery textures for 3D buses
│   │   │   └── DhakaWorld3D.ts       # Three.js renderer, biomes, bridges & chase camera
│   │   ├── styles/
│   │   │   └── main.css              # Responsive desktop & mobile HUD / modal styles
│   │   ├── ui/
│   │   │   ├── BangladeshMapView.ts  # Interactive SVG map with zoom/pan & fast travel
│   │   │   ├── DialogHelpers.ts      # Native <dialog> light-dismiss & copy-button wiring
│   │   │   ├── GarageShowroom3D.ts   # Lazy-initialized 360° 3D bus preview turntable
│   │   │   ├── MiniMapCanvas.ts      # Corner radar minimap canvas
│   │   │   └── ScorecardCanvas.ts    # Shareable PNG meme & podium scorecard generator
│   │   └── main.ts                   # Application controller & game loop
│   ├── tests/
│   │   └── murir-tin.test.ts         # Vitest suite (routes, physics, daily, i18n, gamepad)
│   ├── capacitor.config.ts
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── package.json
├── vercel.json
└── README.md
```

---

## Running Locally

```bash
# Install root & web-3d dependencies
npm install && npm --prefix web-3d install

# Run unit tests (Vitest)
npm test

# Start local dev server (http://127.0.0.1:5174/)
npm run dev

# Generate .glb models, type-check, and build production bundle into build/webgl
npm run build

# Package release/MurirTin-WebGL-Publish.zip
npm run package
```

---

## Credits & Third-Party Tools
- **3D & Build Tooling:** Three.js, TypeScript, Vite, Vitest
- **Hosting & APIs:** Vercel Serverless Functions (`bom1`), Web Audio API, Web Gamepad API
- **3D Assets:** Procedural low-poly binary glTF 2.0 (`.glb`) models generated via `web-3d/scripts/generate-dhaka-glb.mjs`

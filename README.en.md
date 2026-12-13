# Grid Rush

[简体中文](README.md) | English

A 3D WebGL open-wheel circuit racing game built with Three.js. Drive the **VQ-07** across 3 laps of Eiravon Circuit against 4 AI rivals, with desktop & touch controls and automatic English / Simplified Chinese localization.

👉 **[Play Online](https://wy51ai.github.io/w-grid-rush/)**

![WEDULAB VQ-07](media/grid.webp)

## Features

- **3-Lap Circuit Race**: Race against 4 AI opponents with curve-aware braking, racing lines, and overtaking logic (see [`opponents.mjs`](opponents.mjs)).
- **Real-Time Visuals & Audio**: Post-rain puddle reflections, rain & brake lights, volumetric exhaust afterfire flames, procedural V6 turbo-hybrid SFX, and scene-aware BGM.
- **Livery Studio**: 6 preset liveries plus custom base/trim color pickers and 4 decal patterns saved locally.
- **360° Showroom**: Orbit, pan, and free-camera exploration across pit straight and woodland bend scenes, with 7 part presets, DRS slider, and slow-motion afterfire preview.
- **Watch Race (Auto-Play)**: 8-camera broadcast playback with pause, camera cycling, and clean HUD toggle.
- **Local Leaderboard**: Stores the fastest 10 three-lap finishes and best laps in browser `localStorage`.

## Controls

| Mode | Keys | Action |
| --- | --- | --- |
| **Race** | `W` / `S` / `A` / `D` or Arrow keys | Throttle / Brake / Steer (touch controls appear automatically on mobile) |
| **Race** | `C` / `R` / `Esc` / `M` | Switch camera / Reset to track / Pause / Toggle music |
| **360° View** | Drag / Scroll / `WASD` + `Q` `E` | Orbit or pan / Zoom / Free-cam movement (`R` reset, `Esc` back) |
| **Watch Race** | `Space` / `C` / `H` / `Esc` | Pause or resume / Next camera / Hide UI / Exit |

## Quick Start

Requires **Node.js**, **npm**, and **Python 3.9+** (build uses only the Python standard library; Blender is not required):

```sh
npm ci
npm run build
npm run preview
```

Open <http://127.0.0.1:8080/> in a modern hardware-accelerated browser with WebGL 2 and `DecompressionStream` support.

| Command | Description |
| --- | --- |
| `npm run build:web` | Build static web bundle to `dist/` (works under subpaths) |
| `npm run build:offline` | Build standalone single-file `index.html` (no server needed) |
| `npm run build` | Build both web and offline targets |
| `npm test` | Run AI overtaking & traffic unit tests |

## Deploy to GitHub Pages

A ready-to-use workflow is included at [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). After pushing to GitHub, go to **Settings → Pages → Source** and select **GitHub Actions**. Every push to `main` automatically tests, builds, and deploys `dist/`.

## Project Structure & Optional Workflows

- **Core Source**: [`game.js`](game.js), [`opponents.mjs`](opponents.mjs), [`results.mjs`](results.mjs), [`shell.html`](shell.html), [`build.py`](build.py)
- **Build Assets**: `media/` and `assets/bgm_*.mp3`
- **3D Authoring (Optional)**: To regenerate models from source, use Blender 5.3 (macOS) with [`surface_data.py`](surface_data.py) → [`model.py`](model.py) → [`rivals.py`](rivals.py) → `python3 prepare_assets.py --models-only` → `npm run build`.
- **Browser Regression Tests (Optional)**: With Python Playwright and local Chrome installed, run `npm run build` first, then run the `*_test.py` scripts and [`verify.py`](verify.py).

## License & Credits

Source code is licensed under the [Apache License 2.0](LICENSE). This is an independent open-wheel racing game and is not affiliated with any real-world racing series or team.

- **Background Music**: `assets/bgm_menu.mp3`, `assets/bgm_race.mp3`, and `assets/bgm_finish.mp3` are custom AI-generated tracks copyrighted by the author.
- **Three.js**: MIT License, see [`THREE-LICENSE.txt`](THREE-LICENSE.txt).
- **Environment & Surface Textures (CC0)**:
  - [Poly Haven](https://polyhaven.com/license): [Zwartkops Start Afternoon](https://polyhaven.com/a/zwartkops_start_afternoon), [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), [Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007), [Island Tree 01](https://polyhaven.com/a/island_tree_01), [Tree Small 02](https://polyhaven.com/a/tree_small_02), [Leafy Grass](https://polyhaven.com/a/leafy_grass), [Gravelly Sand](https://polyhaven.com/a/gravelly_sand), [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock).
  - [OpenGameArt](https://opengameart.org/content/high-res-tree-textures): High-res conifer tree textures by rubberduck (CC0).

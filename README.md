# Bee MindGames

**A little pixel garden arcade.**

Bee MindGames is a cozy pixel-art arcade. Choose one of four mini-games with a mouse or touch screen, then use camera-tracked hand gestures to play. Optional original chiptune music is generated in your browser and starts only when you turn it on.

> **[Download Bee MindGames Setup 1.0.1 (.exe)](https://github.com/batool615/Bee-MindGames/releases/download/v1.0.1/Bee.MindGames.Setup.1.0.1.exe)** · [View the latest release](https://github.com/batool615/Bee-MindGames/releases/latest)

## Screenshots and game tour

![Animated tour of the four Bee MindGames](docs/media/bee-mindgames-tour.gif)

![Bee MindGames pixel garden arcade with four game cards](docs/media/arcade-home.png)

| MindGame | Gesture Memory |
| --- | --- |
| ![MindGame rock-paper-scissors screen](docs/media/mindgame.png) | ![Gesture Memory pattern screen](docs/media/gesture-memory.png) |

| MirrorBot | AirBattle |
| --- | --- |
| ![MirrorBot pose-matching screen](docs/media/mirrorbot.png) | ![AirBattle spell duel screen](docs/media/airbattle.png) |

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Camera access requires `localhost` or HTTPS.

## Play

1. Choose a game from the arcade with the mouse or touch screen.
2. Press **Start Game** on its screen.
3. Press **Start Camera** when you are ready; allow camera access and wait for the hand tracker to load.
4. Follow the on-screen prompts. Hold one hand upright, visible, and well lit; gestures are recognized after being held steady briefly.

The first camera start downloads the MediaPipe runtime and hand-landmark model from their public CDNs. Webcam frames are passed directly to MediaPipe in the browser and are not uploaded or saved. If the GPU delegate is unavailable, the app tries CPU inference instead.

## Games and gestures

- **MindGame:** Rock-Paper-Scissors: fist, open palm, and peace sign. The opponent commits a move before reading the current gesture.
- **Gesture Memory:** Start a round, then repeat its growing sequence with open palm, fist, point, and peace sign.
- **MirrorBot:** Start a sequence and copy each shown pose with the corresponding hand gesture.
- **AirBattle:** Fist casts fire, open palm casts water, and peace sign casts leaf.

Every game has a visible start button, and games with separate rounds have visible round controls; gestures are used only for gameplay. The tracker uses MediaPipe Hand Landmarker and a small, explainable landmark-geometry classifier. It is not a custom trained model. Wins are counted locally in the browser.

## Current limitations and privacy

The gesture classifier is heuristic and works best when the hand is upright, centered, and clearly lit. Hand poses are not recognized equally well for all orientations or camera qualities. There is no pose/body tracking model, custom trained classifier, server, or account. Webcam frames are not uploaded or recorded. Camera is off until explicitly started and leaving a game stops its stream. Game records are stored in local storage.

## Download the Windows app

Download **Bee MindGames Setup** from the [latest GitHub release](https://github.com/batool615/Bee-MindGames/releases/latest), run the `.exe`, and follow the installer. It installs the desktop app with a bee icon and adds a desktop shortcut plus a Start menu entry. The installer is not code-signed yet, so Windows may show a SmartScreen warning; only run the installer downloaded from this repository's Releases page.

The app runs locally on your PC, but the first hand-tracker start downloads MediaPipe from its public CDNs and needs an internet connection. Camera access is requested by the app and camera frames stay on your device.

## Build the Windows installer yourself

On Windows, install Node.js 22 or newer and run:

```bash
npm ci
npm run desktop:installer
```

The installer is written to `release/`. To launch the desktop build without creating an installer, use `npm run desktop`.

## Production build

```bash
npm run build
npm run preview
```

## Download from GitHub

The Windows workflow builds an installer for pushes to `main`. To publish a versioned downloadable release, update the version in `package.json`, push a matching version tag (for example `v1.0.0`), and the workflow attaches the installer `.exe` to a GitHub Release. GitHub Pages is not required.

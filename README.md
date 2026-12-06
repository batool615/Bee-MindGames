# Bee MindGames

**A little pixel garden arcade.**

Bee MindGames is a cozy pixel-art arcade. Choose one of four mini-games with a mouse or touch screen, then use camera-tracked hand gestures to play. Optional original chiptune music is generated in your browser and starts only when you turn it on.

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

## Install on desktop

Bee MindGames is a progressive web app. Open its HTTPS website in Microsoft Edge or Google Chrome and choose **Install App** in the arcade header. If the browser does not show an install prompt, open its menu and choose **Install Bee MindGames**. It opens in its own desktop window and receives the custom bee app icon. The service worker caches the app shell; the first visit and hand-tracker download require an internet connection.

## Production build

```bash
npm run build
npm run preview
```

## Publish with GitHub Pages

The included GitHub Actions workflow builds the app with the repository's Pages path and deploys it to GitHub Pages. In the repository settings, enable **Pages → Build and deployment → GitHub Actions**. The resulting HTTPS site supports camera access and desktop app installation.

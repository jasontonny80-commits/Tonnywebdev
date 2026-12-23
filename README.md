# Electrical Workbench for Android

The web app remains a PWA and can also be packaged as an Android app with Capacitor. The production build bundles Three.js locally, so the simulator's rendering library is included in the Android app.

## Build the web app

```sh
npm install
npm run build
```

The built PWA is written to `www/`. Serve that directory over HTTPS (or localhost) to test browser installation and offline behavior.

## Create and sync the Android project

Install Android Studio and the Android SDK, then run:

```sh
npm run android:add
```

For later web changes, run `npm run android:sync`. Open the native project with `npm run android:open`, or open `android/` in Android Studio to run it on a device or build an APK/AAB.

## Build on GitHub

The **Build Android APK** workflow runs for changes to `workbench/` and can also be started manually from the repository's **Actions** tab. After it completes, download the `electrical-workbench-debug-apk` artifact from the workflow run.

Cloud sign-in, community, and sync features need an internet connection; local circuit building is bundled with the app.

The browser version maps its Three.js and Capacitor imports to locally included library files, so it can run directly from static hosting without a bundler and still work offline.

## Android system bars and email sign-in

The Android WebView is inset below the status bar and above the navigation bar, keeping the simulator viewport inside the usable screen while leaving Android's system bars visible.

The Android app sends email sign-in links to `com.tonnydev.electricalworkbench://auth-callback` and returns to the app to finish sign-in. Add this exact redirect URL to **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs** and ensure the email template uses Supabase's `{{ .ConfirmationURL }}`. To let users enter the emailed one-time code instead of tapping a link, include `{{ .Token }}` in the template; the app already has a code-entry and verification flow. The app accepts Supabase access-token, PKCE-code, and token-hash callback formats. Browser/PWA sign-in continues to use the current web URL.

## Flat 2D view

The workbench has two drawing modes: the 3D view (WebGL) and a flat top-down 2D view that needs no WebGL.

- `js/canvas2d.js` draws the board, the parts, the wires and the multimeter. It only reads the scene data, so saves, the simulator, the multimeter and Arduino code work the same in both modes.
- `js/canvasRenderer.js` chooses the mode. It starts in 2D when WebGL is missing, the GPU is software-rendered, or the device reports 2 GB of memory or less. If 3D fails or runs under 10 frames per second it switches to 2D by itself.
- The **2D / 3D** button in the top bar switches by hand. The choice is remembered in `localStorage` under `wbRenderMode` (delete it to go back to automatic).
- Wires are routed in straight horizontal and vertical lines. Red and black wires show moving arrows for current flow (+ to −, faster for more current).
- In 2D the view can be moved and zoomed but not turned.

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

# DnD App

A D&D 5e character builder, play tracker and rules lookup that works offline.

- **Web / iPhone / iPad:** an installable web app (PWA). On iOS, open it in Safari and use *Share › Add to Home Screen*.
- **Android:** a Capacitor APK built by GitHub Actions.
- **No accounts, no server, no sync.** Everything is stored on the device. Characters, templates and encounters export and import as JSON.
- **Content:** the 5e SRD 5.1 is built in. Extra content comes as source packs in a documented JSON format (see `docs/`).

## Develop

```sh
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run build      # production build into dist/
```

## Deploy to GitHub Pages

The `Deploy to GitHub Pages` workflow is off by default. To turn it on:

1. Repository *Settings › Pages*: set *Source* to **GitHub Actions**.
2. *Settings › Secrets and variables › Actions › Variables*: add `DEPLOY_PAGES` = `true`.
3. Push to `main` or run the workflow from the *Actions* tab.

Note: GitHub Pages on a private repository needs a paid GitHub plan. On the free plan, make the repository public first.

## Build the Android APK

Run the **Android APK** workflow from the *Actions* tab. When it finishes, download `dnd-app-debug-apk` from the run's *Artifacts* and install it on the phone (allow installs from unknown sources).

Locally (needs Android Studio / SDK and JDK 21):

```sh
npm run build
npx cap add android   # first time only
npx cap sync android
npx cap open android
```

## Licence notes

Includes material from the System Reference Document 5.1 by Wizards of the Coast LLC, available under the Creative Commons Attribution 4.0 International licence. SRD data is converted from the 5e-bits/5e-database project (MIT).

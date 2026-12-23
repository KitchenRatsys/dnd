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

Run the **Android APK** workflow from the *Actions* tab. When it finishes, download `dnd-app-apk` from the run's *Artifacts*, unzip it and open the APK on the phone (allow installs from unknown sources).

### The signing key

Android only installs an update over an older copy if both were signed with the same key. Otherwise the player has to uninstall first, which deletes their characters. So every build uses one permanent key, and the workflow stops if it is missing. It reads two repository secrets (*Settings › Secrets and variables › Actions*):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | The keystore file, encoded as base64 |
| `ANDROID_KEYSTORE_PASSWORD` | Its password |

Keep a private backup of the keystore and the password. GitHub never shows a secret again, and a lost key can't be recreated. Never commit either one.

To make a key for your own copy of the app (`keytool` comes with Java):

```sh
keytool -genkeypair -keystore dnd-app.keystore -storetype PKCS12 -alias dnd-app -keyalg RSA -keysize 4096 -validity 18250
```

### On your own computer

Needs Node 22, JDK 21 and the Android SDK (all but Node come with Android Studio).

```sh
npm run build
ANDROID_KEYSTORE=/path/to/dnd-app.keystore ANDROID_KEYSTORE_PASSWORD=... VERSION_CODE=... scripts/build-apk.sh
```

`VERSION_CODE` has to be at least as high as the installed copy's; the workflow uses its run number. An APK that Android Studio makes with its *Run* button is signed with that computer's debug key, so it can't be swapped for a workflow build without uninstalling. Use it for testing only, or export your characters first.

## Licence notes

Includes material from the System Reference Document 5.1 by Wizards of the Coast LLC, available under the Creative Commons Attribution 4.0 International licence. SRD data is converted from the 5e-bits/5e-database project (MIT).

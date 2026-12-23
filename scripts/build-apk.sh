#!/usr/bin/env bash
# Builds a signed, installable APK at dnd-app.apk. Run "npm run build" first.
# Android only installs an update over an older copy if both are signed with the same key,
# so every build has to use the one permanent key. See "Build the Android APK" in the README.
#
# Needs: ANDROID_HOME, ANDROID_KEYSTORE (path), ANDROID_KEYSTORE_PASSWORD, VERSION_CODE (goes up with each build).
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?}" "${ANDROID_KEYSTORE:?}" "${ANDROID_KEYSTORE_PASSWORD:?}" "${VERSION_CODE:?}"
export ANDROID_KEYSTORE_PASSWORD

[ -d android ] || npx cap add android
npx cap sync android

VERSION_NAME=$(node -p "require('./package.json').version")
sed -i -E "s/versionCode [0-9]+/versionCode $VERSION_CODE/; s/versionName \"[^\"]*\"/versionName \"$VERSION_NAME\"/" android/app/build.gradle
grep -q "versionCode $VERSION_CODE\$" android/app/build.gradle

(cd android && ./gradlew assembleRelease)

TOOLS=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$TOOLS/zipalign" -f -p 4 android/app/build/outputs/apk/release/app-release-unsigned.apk dnd-app-aligned.apk
"$TOOLS/apksigner" sign --ks "$ANDROID_KEYSTORE" --ks-pass env:ANDROID_KEYSTORE_PASSWORD --out dnd-app.apk dnd-app-aligned.apk
rm -f dnd-app-aligned.apk
"$TOOLS/apksigner" verify --print-certs dnd-app.apk

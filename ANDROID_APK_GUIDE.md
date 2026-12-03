# Build the standalone Android app (no laptop needed after this)

The app talks to the TV directly through the native plugin in `android-plugin/`.
You need a computer once, only to build the APK.

## One-time setup
1. Install Node.js 20+ (https://nodejs.org) and Android Studio (https://developer.android.com/studio).
2. Unzip the project. Open a terminal in the `tcl-remote` folder.

## Build
3. `npm install`
4. `npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor-community/speech-recognition ./android-plugin`
5. (Skip `cap init`: the project already includes `capacitor.config.json`, which also turns on CapacitorHttp so the AI/YouTube calls work.)
6. `npx cap add android`
7. `npx cap sync`
8. Open `android/app/src/main/AndroidManifest.xml` and make sure this line exists next to the other permissions:
   `<uses-permission android:name="android.permission.RECORD_AUDIO" />`
9. `npx cap open android` (Android Studio opens, wait for Gradle sync to finish).
10. Plug in your phone (USB debugging on) and press the green Run button, or use
    Build > Build Bundle(s) / APK(s) > Build APK(s), then copy the APK to your phone.

## First use on the phone
1. Phone and TV on the same Wi-Fi. Open the app, tap **Scan network**, tap your TV.
2. A 6-character code appears on the TV. Type it in the app, tap Pair.
3. Next time it reconnects by itself.

## If something fails
- Gradle error: copy the red error text and send it to me.
- Scan finds nothing: type the TV IP (TV Settings > Network). On very new Android versions also allow the
  "Nearby devices" / local network permission for the app in Android Settings (not verified here).
- TV asks for the code every time: the TV forgot the pairing; remove old "TV Remote" entries in the TV's remote settings.
- Voice does nothing: allow Microphone for the app.

## Honest status
The protocol code (pairing, keys, pings, certificates) is tested against a mock TV and cross-checked with the
reference algorithm (`android-plugin/run-tests.sh`). The Android wrapper (`TvRemotePlugin.java`, Gradle files) and a
real TCL TV could not be tested in my environment, so the first build may need a small fix.

## Keyboard & Mouse (Bluetooth) - how to use
1. In the app, open the **Keyboard & Mouse** tab and allow "Nearby devices" when asked.
2. On the other device (Windows laptop, Linux laptop, Android tablet, Android TV) open Bluetooth settings and pair with your phone.
   (On the phone, keep its Bluetooth settings screen open so it is discoverable while pairing.)
3. Back in the app tap **Refresh**, then tap that device. When it says Connected you get a touchpad, typing box and keys.
4. Touchpad: one finger moves, tap = click, tap then hold = drag, two fingers = scroll, two-finger tap = right click.
Notes: needs Android 9+; a few phone models do not support Bluetooth keyboard mode. Only English letters, numbers
and symbols can be typed (US keyboard layout).

## AI assistant setup (optional, 5 minutes)
In the app: Settings > AI.
1. Gemini key: create one at https://aistudio.google.com/apikey and paste it in the app (only in the app, never in chat).
2. YouTube key: in Google Cloud Console enable "YouTube Data API v3", create an API key, paste it in the app.
3. Say or type: "play the 3rd result of lofi music". Shorts, sponsored/paid-promotion and upcoming videos are skipped before counting.
Limits: the API never returns ads; pre-roll ads inside a video still play on the TV. API order can differ slightly from the YouTube app. Paid-promotion detection uses the API flag plus title/description hints. Free quota is about 100 searches per day. If Gemini stops responding, change the model name in Settings > AI.

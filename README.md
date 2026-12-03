# TV Remote

Web remote for any Android TV / Google TV with voice control. See PLAN.md for design.

## Run
    npm install
    npm start                # http://<your-ip>:8787
    npm run start:https      # needed for the browser mic on a LAN address (accept the self-signed cert warning)
Open the printed address on your phone (same Wi-Fi), tap **Scan network** or enter the TV IP, tap Connect.
First time: a 6-character code appears on the TV. Enter it in the app. After that it reconnects automatically.
Try it without a TV: **Try demo mode**.

## Voice commands
volume up/down (5), mute, channel 7, next/previous channel, up/down/left/right (3), ok, home, back, menu,
settings, info, guide, input, hdmi 2, play, pause, stop, rewind, fast forward, next, previous,
open Netflix/YouTube/Prime/Disney, search <x> on YouTube/Netflix/Prime/Disney (default YouTube), power off.
Voice language: Settings.  Run `npm test` for the parser tests.

## Wrap for Android (Capacitor)
    npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor-community/speech-recognition
    (capacitor.config.json is included; no cap init needed)
    npx cap add android && npx cap sync && npx cap open android
See ANDROID_APK_GUIDE.md for the full steps (includes the native TV plugin).

## Standalone app (no bridge, no laptop)
`android-plugin/` is a native Capacitor plugin that speaks the Android TV Remote protocol directly.
Follow ANDROID_APK_GUIDE.md. Inside the APK the app uses the plugin automatically; in a browser it uses the bridge.
Plugin tests (JDK only): `sh android-plugin/run-tests.sh`

## Notes
- TV and bridge must be on the same network. Pairing data is saved in `data/certs.json` (keep it private).
- No authentication on the bridge: use only on a trusted home network.
- Tested here: parser, UI, demo mode. Real TV pairing could not be tested without a TV: report any issue.

## Keyboard & Mouse over Bluetooth (Android app only)
`android-plugin/.../BtHidPlugin.java` makes the phone a Bluetooth keyboard, mouse and media remote for Windows, Linux,
Android tablets and Android TV. Report formats are in `android-plugin/src/core/HidReports.java` and tested with `sh android-plugin/run-tests.sh`.

## Wi-Fi keyboard & mouse (work in progress)
The bridge now relays versioned HID JSON frames between clients that join the same session id. The browser-side sender
and mock-tested Windows/Linux input adapters are in `wifi-hid/` and `companion/`. This does not yet ship a complete
companion receiver, installer, or Keyboard & Mouse UI toggle. The bridge has no authentication; use only on a trusted
home network and treat the session id as a routing code, not as a security boundary.

Android TV Wi-Fi injection needs hands-on validation. Android's Accessibility Service API supports user-enabled
gestures and global actions, but it is not a general keyboard/mouse HID sink. Wireless ADB on Android TV requires
Developer Options, explicit pairing/authorization and a debugging connection; an ordinary companion app cannot
silently acquire the ADB shell. This route is fragile for a consumer companion, so Bluetooth HID remains the practical
Android TV option. See the [Android ADB documentation](https://developer.android.com/tools/adb) and
[AccessibilityService API](https://developer.android.com/reference/android/accessibilityservice/AccessibilityService).

## Screen mirroring (early browser path)
The bridge serves `/mirror-sender.html` and `/mirror-receiver.html`. The sender uses the browser's `getDisplayMedia`
permission prompt and the bridge WebSocket for WebRTC offer/answer/ICE signaling. Open the receiver first, enter a
shared session id, then use the displayed receiver id on the sender. Use an HTTPS bridge on phones for secure-context
screen capture. The desktop companions do not yet render this stream inside their own windows, and Android MediaProjection
capture is not implemented.

Mirroring uses a direct WebRTC peer connection with STUN discovery and no TURN relay. It can fail across restrictive
NATs, guest Wi-Fi client isolation, VPNs, or firewalls. Latency depends on the phone, receiver, encoding and local Wi-Fi;
no latency or device compatibility has been measured yet. Browser capture support and protected-content capture vary by
browser and OS; the screen permission dialog and video playback both need hands-on checks. Google Cast is a reasonable
alternative for Chromecast/Cast-enabled TVs because the TV can receive a native Cast session, but it needs a registered
Cast receiver/app and does not provide the same generic browser-to-browser fallback.

## AC remote (early code data)
AC brand selection, custom-code import, and on-screen controls are not implemented yet. A thin
`android-plugin/.../AcRemotePlugin.java` prototype exposes `checkAvailable()` and `transmit()`, but it has not been
compiled in Android Gradle or exercised on an IR blaster. `ac-codes/samsung.json` contains a Samsung ARH-700 community profile translated from the published LIRC timing
configuration; it is labeled **community, untested** and is not claimed to work with Pakistan-market Samsung units.
The source describes a window-type room AC and lists power, temperature, cool/heat, fan, sleep, and timer commands
([profile and LIRC-derived commands](https://manuals.plus/devices/irdb/remote/samsung-arh-700)). The other requested brands
remain in `ac-codes/` with empty, unverified entries. The IRDB record format stores protocol/device/function identifiers
([IRDB example](https://github.com/probonopd/irdb/blob/master/codes/Samsung/Air%20Conditioner/1%2C8.csv)); those IDs alone
are not raw transmit timings, so they have not been fabricated into consumer-IR pulses. Code import and transmission
still need implementation and a real IR blaster/AC hands-on test.

## AI assistant
`public/assistant.js`: Gemini turns free speech/typing into validated actions; YouTube Data API picks the Nth real result (skips Shorts, sponsored, upcoming). Keys are entered in Settings > AI. Tests: `npm test`.

# File guide
| File | Made by | Contents |
|---|---|---|
| PLAN.md | Claude | Design decisions and feature list |
| README.md | Claude | Run, voice commands, Android wrap |
| server/server.js | Claude | Node bridge: WebSocket <-> Android TV Remote v2, mDNS scan, optional HTTPS |
| public/index.html, styles.css | Claude | Remote UI |
| public/app.js | Claude | Connection, buttons, touchpad, voice capture |
| public/voice-parser.js | Claude | Spoken text -> key/app actions |
| public/assistant.js | Claude | Gemini intent parsing + YouTube Data API filtering (Nth real result) |
| test-assistant.js | Claude | Mock-based tests for assistant.js |
| capacitor.config.json | Claude | Capacitor config (CapacitorHttp on) |
| public/manifest.json, sw.js, icon.svg | Claude | PWA files |
| test-parser.js | Claude | Voice parser tests (`npm test`) |
| data/ | Generated at run | Paired TV certs, HTTPS cert (private) |
| ANDROID_APK_GUIDE.md | Claude | Step-by-step APK build |
| android-plugin/src/core/*.java | Claude | Pure-Java TV protocol: Proto, Identity (certs), PairingClient, RemoteClient, KeyCodes |
| android-plugin/android/... | Claude | Capacitor plugin wrapper (TvRemotePlugin.java), Gradle, manifest |
| android-plugin/test/, run-tests.sh | Claude | Mock TV + protocol tests |
| android-plugin/src/core/HidReports.java | Claude | Bluetooth keyboard/mouse/media report descriptor and builders |
| android-plugin/android/.../BtHidPlugin.java | Claude | Capacitor plugin: phone as Bluetooth keyboard and mouse |
| android-plugin/test/HidTest.java | Claude | HID descriptor and key-mapping tests |

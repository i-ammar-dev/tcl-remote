# TV Remote — Plan

## Key decision
Your original plan used the Roku ECP protocol (port 8060). Android TV **Android/Google TV** does not speak it.
They use the **Android TV Remote v2** protocol: TLS + protobuf, pairing on port 6467, control on 6466.
Browsers cannot open raw TLS sockets, so the app is split in two:

    Phone (web UI / PWA / Capacitor APK)  --WebSocket-->  Bridge (Node)  --TLS 6466/6467-->  Android TV TV

The bridge can run on a PC, Raspberry Pi, or on the phone itself via Termux.
Later, the Capacitor wrap can replace the bridge with a native plugin (see README, "Going standalone").

## Features
- Power, Home, Back, Menu, Settings, Info, Guide, Input, HDMI 1-3
- D-pad with hold-to-repeat, OK
- Touchpad mode (swipe = arrows, tap = OK; the protocol has no real cursor)
- Volume rocker, mute, channel rocker, number pad
- Media: play/pause, stop, rewind, fast forward, previous, next
- Quick launch: Netflix, YouTube, Prime, Disney+ (deep links)
- Voice (mic button): see command list in README
- TV mic button: opens the TV's own Google Assistant
- mDNS scan for TVs, manual IP, saved TVs, one-time pairing code, cert stored for reuse
- Demo mode (no TV needed), haptics, spoken confirmations, voice language choice
- PWA (installable, offline shell), Capacitor-ready

## Not possible with this protocol
- Real mouse cursor, absolute volume level, typing text into TV search fields (voice "search" uses app deep links instead)

## Build order (done)
1. Bridge + pairing  2. UI  3. Voice parser (tested)  4. PWA  5. Docs

## Standalone mode (added)
Native plugin replaces the bridge inside the APK: same UI, same messages. Bridge stays for browser use.

## v3 additions
- New UI (drawn icons, rounded layout, tabs, More controls panel, app presets). Works with any Android TV / Google TV.
- Keyboard & Mouse tab: Bluetooth HID for Windows, Linux, Android tablet, Android TV. Android app only.

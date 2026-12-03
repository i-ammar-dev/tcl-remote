# Remaining feature work order

Each item is an independent change. Complete its stated check before starting the next item; hardware checks are intentionally last. A checked box means the check was actually performed.

## Wi-Fi keyboard and mouse

- [x] Define the Wi-Fi HID event schema. Document JSON frame fields for keyboard modifiers/usages, mouse buttons/deltas/wheel, and consumer usages matching `android-plugin/src/core/HidReports.java`.
  - Done when: a Node unit test encodes and decodes every event kind and rejects malformed/out-of-range frames.
- [x] Add shared protocol framing. Implement versioned WebSocket message framing and size limits for HID input.
  - Done when: framing tests pass for round trips, unknown versions, malformed JSON, and oversized messages.
- [x] Add bridge HID relay. Route HID frames between phone and receiver clients that joined the same session id.
  - Done when: a mock WebSocket test verifies sender/receiver routing and disconnect cleanup.
- [x] Add a phone-side Wi-Fi HID sender abstraction. Keep its event payloads aligned with `HidReports` while preserving Bluetooth HID.
  - Done when: mocked-socket tests assert the bytes/JSON sent for keyboard, mouse, and consumer events.
- [x] Map phone keyboard and mouse actions to Wi-Fi HID reports. Translate key names, typed characters, modifiers, mouse buttons, movement, scroll, and media commands to the shared event schema.
  - Done when: mocked-sender tests pass for letters, shifted punctuation, modifiers, mouse button state, and consumer usages.
- [x] Build Windows companion input adapter. Translate the shared keyboard, mouse, and consumer events into injectable OS calls.
  - Done when: adapter tests with a mock OS assert key down/up, mouse movement/buttons, and media usage mapping.
- [x] Connect the Windows receiver to the bridge. Join a phone's HID session, deliver received events to the input adapter, and release held inputs on shutdown.
  - Done when: mocked WebSocket and OS tests assert join, event delivery, invalid-session rejection, and release-on-close.
- [ ] Package the Windows companion. Add launch, pairing/trust, and installer configuration.
  - Done when: packaging configuration validation passes and a Windows smoke test launches the tray app and connects to a local bridge.
- [x] Build Ubuntu companion input adapter. Reuse the protocol and isolate Linux input calls behind an injectable adapter.
  - Done when: adapter tests with a mock OS assert key and mouse mappings.
- [ ] Package the Ubuntu companion. Produce a `.deb` or AppImage and document `/dev/uinput` permissions/group setup.
  - Done when: package metadata validation passes and an Ubuntu smoke test starts the package and connects to a local bridge.
- [ ] Investigate Android TV Wi-Fi input feasibility. Record whether wireless ADB or Accessibility APIs can inject input reliably without root and document setup/security limits.
  - Done when: hands-on check on an Android TV runs the documented wireless-ADB input commands and records whether they work; if fragile, mark the route unsupported and direct users to Bluetooth HID.
- [ ] Add Android TV/tablet companion receiver shell. Receive protocol messages and share code between TV and tablet layouts.
  - Done when: Android unit tests validate event parsing and Gradle builds both target activities.
- [ ] Integrate the ad-skipper service into the Android companion source. Preserve `tv-ad-skipper/` as a separate standalone project.
  - Done when: Gradle unit/build check passes and the merged service declares the same accessibility metadata.
- [ ] Add Wi-Fi/Bluetooth selection to Keyboard & Mouse. Keep the existing Bluetooth route available and add connection/status handling for Wi-Fi.
  - Done when: manual check on an Android phone toggles each route and sends a key and mouse event through each.

## Screen mirroring

- [x] Define mirror signaling messages over the bridge WebSocket. Specify offer, answer, ICE candidate, session id, and close messages.
  - Done when: protocol tests round-trip all message types and reject invalid session/message fields.
- [x] Add bridge signaling relay. Forward signaling only between peers in the same session and serve `/mirror-receiver.html`.
  - Done when: mock-socket tests verify peer isolation and static route tests return the receiver page.
- [ ] Add browser mirror receiver page. Render an incoming WebRTC video track and show clear connection/error states.
  - Done when: browser-side unit tests cover signaling-state transitions; actual browser media playback remains a hands-on check.
- [ ] Add web-build screen capture sender. Use `getDisplayMedia` and negotiate through bridge WebSocket signaling.
  - Done when: mocked signaling tests verify offer/candidate/close flow; capture permission and playback need a hands-on browser check.
- [ ] Add Android MediaProjection capture sender. Request user consent and send WebRTC offers/candidates through the bridge.
  - Done when: Android unit tests cover signaling construction and Gradle build passes; screen capture consent needs a hands-on phone check.
- [ ] Add Windows companion mirror receiver window. Show incoming video inside the desktop app.
  - Done when: receiver UI tests cover track attachment and error states; actual video playback needs a hands-on Windows check.
- [ ] Add Ubuntu companion mirror receiver window. Reuse the desktop receiver implementation.
  - Done when: Linux package/build check passes; actual video playback needs a hands-on Ubuntu check.
- [ ] Add Android TV/tablet mirror receiver view. Render the incoming track in each companion layout.
  - Done when: Gradle build passes and a hands-on check confirms playback on a TV and tablet.
- [ ] Document mirror limitations and Cast alternative. Describe latency, LAN/firewall needs, browser/device compatibility, and when Google Cast would be preferable.
  - Done when: documentation review confirms each limitation and tradeoff is stated without claiming untested support.

## Universal AC remote

- [ ] Define and validate the AC code schema. Support frequency plus per-button raw patterns and provenance/verification metadata.
  - Done when: schema tests accept valid files and reject missing/invalid frequency, pulse patterns, or button fields.
- [ ] Research Pakistan-priority brand code sources. Check IRDB and LIRC for Orient, Dawlance, Haier, Mitsubishi/Mr. Bushi, Gree, PEL, TCL, Kenwood, Waves, Samsung, LG, and Panasonic; record exact source/model and confidence.
  - Done when: a source audit lists each brand and an independent check confirms each cited code source; brands without verified AC codes are explicitly marked.
- [ ] Add local code JSON files. Bundle verified codes using the common schema, and explicit empty/unverified entries for brands with no verified bundle.
  - Done when: schema tests validate every `ac-codes/*.json` file.
- [ ] Implement IR pattern parsing. Convert supported Pronto hex and raw on/off pulse input to Android transmit frequency/pattern values.
  - Done when: unit tests cover valid Pronto timing conversion, raw pulse parsing, and malformed/overflow input.
- [ ] Implement custom per-button overrides. Store, read, validate, and merge imported button patterns by brand.
  - Done when: unit tests prove override precedence, isolation by brand/button, persistence round-trip, and invalid override rejection.
- [ ] Add thin `AcRemotePlugin` native API. Implement `checkAvailable()` and `transmit({frequency, pattern})` through `ConsumerIrManager`.
  - Done when: plugin compiles and native unit tests cover missing hardware and parameter validation; actual IR transmission needs a hands-on phone check.
- [ ] Add AC brand selection and preference. Show the listed brands plus Other/Custom on first open and persist the choice.
  - Done when: UI tests confirm first-run picker and saved-brand restore.
- [ ] Add AC controls and settings. Add buttons for supported modes/functions and a header setting to switch brand.
  - Done when: UI tests confirm brand switch updates available codes and preserves per-brand overrides.
- [ ] Add code import/edit UI. Let users paste/import Pronto or raw pulse data for any individual button and save per-brand overrides.
  - Done when: UI tests verify validation errors and saved override reload; actual button operation needs a hands-on IR/AC check.
- [ ] Verify AC hardware behavior. Exercise bundled and custom codes on a phone with an IR blaster and real AC units.
  - Done when: manual check records phone model, AC model, distance, and the outcome for each tested command.
- [ ] Document code provenance and confidence. Identify verified bundled brands, untested community codes, and brands with no bundled codes; explain custom import.
  - Done when: documentation review matches the bundled JSON provenance and hands-on results exactly.

## Release and publishing

- [x] Review secret/build exclusions for `tcl-remote` and companion outputs.
  - Done when: ignore-file tests/checks confirm `data/certs.json`, `node_modules`, build outputs, and API keys are excluded.
- [ ] Initialize and commit `tcl-remote` work in bisectable chunks.
  - Done when: `git log` shows one passing-check commit per completed TODO chunk and `git status` is clean.
- [ ] Initialize and commit standalone `tv-ad-skipper` history.
  - Done when: its independent Git history contains only intended project files and `git status` is clean.
- [ ] Create two private GitHub repositories and push full histories.
  - Done when: both repositories are private, pushes finish successfully, and their URLs are recorded.

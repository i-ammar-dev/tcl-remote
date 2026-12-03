# Windows companion (early receiver)

This Node.js receiver connects to the bridge WebSocket and injects Wi-Fi HID events with `robotjs`. Install Node.js 22 or later, run `npm install` in this folder, then run:

```powershell
npm start -- ws://PHONE-OR-BRIDGE-IP:8787/ws SESSION_ID
```

Use the same session id on the phone and receiver. The id routes events only; it does not authenticate clients. Keep the bridge on a trusted home network. `robotjs` is used because its current npm release is recent; see [robotjs on npm](https://www.npmjs.com/package/robotjs). The app is a foreground process today: it has no tray UI, installer, or in-app mirror window yet. Desktop input injection needs a hands-on Windows test.

package com.tclremote.plugin;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothHidDevice;
import android.bluetooth.BluetoothHidDeviceAppSdpSettings;
import android.bluetooth.BluetoothProfile;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.tclremote.core.HidReports;

import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Makes this phone act as a Bluetooth keyboard + mouse + media remote (Android 9+).
 * Works with any host that accepts Bluetooth keyboards: Windows, Linux, Android tablets, Android TV, etc.
 * The host must be paired (bonded) with this phone first, through the host's Bluetooth settings.
 * JS side listens for "btstate" events: {state:'registered'|'connecting'|'connected'|'disconnected'|'unsupported', name, address}.
 */
@CapacitorPlugin(name = "BtHid", permissions = {
    @Permission(alias = "bluetooth", strings = {Manifest.permission.BLUETOOTH_CONNECT})
})
public class BtHidPlugin extends Plugin {
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private BluetoothAdapter adapter;
    private BluetoothHidDevice hid;
    private BluetoothDevice host;
    private boolean registered, starting;
    private int buttons;   // currently held mouse buttons

    // ---------------- setup ----------------

    private boolean supported() { return Build.VERSION.SDK_INT >= 28 && BluetoothAdapter.getDefaultAdapter() != null; }
    private boolean hasPermission() { return Build.VERSION.SDK_INT < 31 || getPermissionState("bluetooth") == PermissionState.GRANTED; }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject o = new JSObject();
        boolean sup = supported();
        o.put("supported", sup);
        o.put("enabled", sup && BluetoothAdapter.getDefaultAdapter().isEnabled());
        o.put("permission", hasPermission());
        o.put("registered", registered);
        o.put("connected", host != null);
        call.resolve(o);
    }

    /** Asks for the Bluetooth permission if needed, then registers this phone as a keyboard/mouse. */
    @PluginMethod
    public void start(PluginCall call) {
        if (!supported()) { emitState("unsupported", null); call.reject("This phone does not support Bluetooth keyboard mode (needs Android 9 or newer)."); return; }
        if (!hasPermission()) { requestPermissionForAlias("bluetooth", call, "permResult"); return; }
        doStart(call);
    }

    @PermissionCallback
    private void permResult(PluginCall call) {
        if (hasPermission()) doStart(call); else call.reject("Bluetooth permission was denied. Allow 'Nearby devices' for this app in Android settings.");
    }

    private void doStart(PluginCall call) {
        adapter = BluetoothAdapter.getDefaultAdapter();
        if (!adapter.isEnabled()) { call.reject("Turn Bluetooth on first."); return; }
        if (hid != null && registered) { call.resolve(); return; }
        if (starting) { call.reject("Already starting, try again in a second."); return; }
        starting = true;
        final boolean ok = adapter.getProfileProxy(getContext(), new BluetoothProfile.ServiceListener() {
            @Override public void onServiceConnected(int profile, BluetoothProfile proxy) {
                hid = (BluetoothHidDevice) proxy;
                BluetoothHidDeviceAppSdpSettings sdp = new BluetoothHidDeviceAppSdpSettings(
                    "TV Remote", "Phone keyboard, mouse and media keys", "TV Remote",
                    BluetoothHidDevice.SUBCLASS1_COMBO, HidReports.DESCRIPTOR);
                boolean reg = hid.registerApp(sdp, null, null, io, callback);
                if (!reg) { starting = false; call.reject("Could not register keyboard mode. Another app may be using it."); return; }
                starting = false; call.resolve();
            }
            @Override public void onServiceDisconnected(int profile) { hid = null; registered = false; host = null; emitState("disconnected", null); }
        }, BluetoothProfile.HID_DEVICE);
        if (!ok) { starting = false; call.reject("This phone does not support Bluetooth keyboard mode."); }
    }

    private final BluetoothHidDevice.Callback callback = new BluetoothHidDevice.Callback() {
        @Override public void onAppStatusChanged(BluetoothDevice pluggedDevice, boolean isRegistered) { registered = isRegistered; emitState(isRegistered ? "registered" : "disconnected", null); }
        @Override public void onConnectionStateChanged(BluetoothDevice device, int state) {
            if (state == BluetoothProfile.STATE_CONNECTED) { host = device; emitState("connected", device); }
            else if (state == BluetoothProfile.STATE_CONNECTING) { emitState("connecting", device); }
            else if (state == BluetoothProfile.STATE_DISCONNECTED) { if (host != null && host.equals(device)) host = null; buttons = 0; emitState("disconnected", device); }
        }
    };

    // ---------------- devices ----------------

    @PluginMethod
    public void pairedDevices(PluginCall call) {
        if (!supported() || !hasPermission()) { call.reject("Bluetooth permission needed"); return; }
        JSArray list = new JSArray();
        Set<BluetoothDevice> bonded = BluetoothAdapter.getDefaultAdapter().getBondedDevices();
        if (bonded != null) for (BluetoothDevice d : bonded) { JSObject o = new JSObject(); o.put("name", d.getName() != null ? d.getName() : d.getAddress()); o.put("address", d.getAddress()); list.put(o); }
        JSObject r = new JSObject(); r.put("devices", list); call.resolve(r);
    }

    @PluginMethod
    public void connect(PluginCall call) {
        String addr = call.getString("address");
        if (hid == null || !registered) { call.reject("Start keyboard mode first"); return; }
        if (addr == null || !BluetoothAdapter.checkBluetoothAddress(addr)) { call.reject("Invalid device"); return; }
        BluetoothDevice d = BluetoothAdapter.getDefaultAdapter().getRemoteDevice(addr);
        if (host != null && !host.equals(d)) hid.disconnect(host);
        if (hid.connect(d)) call.resolve(); else call.reject("Could not connect. Pair this phone in the other device's Bluetooth settings first.");
    }

    @PluginMethod
    public void disconnect(PluginCall call) { if (hid != null && host != null) hid.disconnect(host); call.resolve(); }

    // ---------------- input ----------------

    private boolean send(int id, byte[] payload) {
        BluetoothHidDevice h = hid; BluetoothDevice d = host;
        return h != null && d != null && h.sendReport(d, id, payload);
    }
    private static void pause(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); } }

    /** Types text on a US keyboard layout. Characters with no key (e.g. Urdu letters) are skipped and counted. */
    @PluginMethod
    public void text(PluginCall call) {
        final String t = call.getString("text", "");
        io.execute(() -> {
            int skipped = 0;
            for (int i = 0; i < t.length(); i++) {
                int[] k = HidReports.charToKey(t.charAt(i));
                if (k == null) { skipped++; continue; }
                send(HidReports.ID_KEYBOARD, HidReports.keyboard(k[0], k[1]));
                send(HidReports.ID_KEYBOARD, HidReports.keyboardRelease());
                pause(6);
            }
            JSObject r = new JSObject(); r.put("skipped", skipped); call.resolve(r);
        });
    }

    /** One key tap, with optional modifiers: {name:'C', mods:['CTRL']}. A modifier name alone (e.g. 'META') taps just that modifier. */
    @PluginMethod
    public void key(PluginCall call) {
        final String name = call.getString("name", "");
        int mods = 0;
        try { JSArray a = call.getArray("mods"); if (a != null) for (int i = 0; i < a.length(); i++) mods |= HidReports.modifierByName(a.getString(i)); } catch (Exception ignored) {}
        final int m = mods; final int usage = HidReports.keyByName(name); final int selfMod = HidReports.modifierByName(name);
        if (usage < 0 && selfMod == 0) { call.reject("Unknown key"); return; }
        io.execute(() -> {
            send(HidReports.ID_KEYBOARD, usage >= 0 ? HidReports.keyboard(m, usage) : HidReports.keyboard(m | selfMod));
            pause(15);
            send(HidReports.ID_KEYBOARD, HidReports.keyboardRelease());
            call.resolve();
        });
    }

    @PluginMethod
    public void consumer(PluginCall call) {
        final int usage = HidReports.consumerByName(call.getString("name", ""));
        if (usage < 0) { call.reject("Unknown media key"); return; }
        io.execute(() -> { send(HidReports.ID_CONSUMER, HidReports.consumer(usage)); pause(15); send(HidReports.ID_CONSUMER, HidReports.consumer(0)); call.resolve(); });
    }

    @PluginMethod
    public void mouseMove(PluginCall call) {
        int dx = call.getInt("dx", 0), dy = call.getInt("dy", 0);
        io.execute(() -> {
            int x = dx, y = dy;
            while (x != 0 || y != 0) {
                int sx = HidReports.clamp(x), sy = HidReports.clamp(y);
                send(HidReports.ID_MOUSE, HidReports.mouse(buttons, sx, sy, 0));
                x -= sx; y -= sy;
            }
        });
        call.resolve();
    }

    /** {button:'left'|'right'|'middle', action:'down'|'up'|'click'} */
    @PluginMethod
    public void mouseButton(PluginCall call) {
        String b = call.getString("button", "left"), act = call.getString("action", "click");
        final int bit = "right".equals(b) ? 2 : "middle".equals(b) ? 4 : 1;
        io.execute(() -> {
            if ("down".equals(act)) { buttons |= bit; send(HidReports.ID_MOUSE, HidReports.mouse(buttons, 0, 0, 0)); }
            else if ("up".equals(act)) { buttons &= ~bit; send(HidReports.ID_MOUSE, HidReports.mouse(buttons, 0, 0, 0)); }
            else { send(HidReports.ID_MOUSE, HidReports.mouse(buttons | bit, 0, 0, 0)); pause(25); send(HidReports.ID_MOUSE, HidReports.mouse(buttons & ~bit, 0, 0, 0)); }
        });
        call.resolve();
    }

    /** Wheel ticks: positive = scroll up, negative = scroll down. */
    @PluginMethod
    public void scroll(PluginCall call) {
        final int ticks = call.getInt("ticks", 0);
        io.execute(() -> { int t = ticks; while (t != 0) { int s = HidReports.clamp(t); send(HidReports.ID_MOUSE, HidReports.mouse(buttons, 0, 0, s)); t -= s; } });
        call.resolve();
    }

    // ---------------- helpers ----------------

    private void emitState(String state, BluetoothDevice d) {
        JSObject o = new JSObject(); o.put("state", state);
        if (d != null) { o.put("name", d.getName() != null ? d.getName() : d.getAddress()); o.put("address", d.getAddress()); }
        notifyListeners("btstate", o);
    }

    @Override
    protected void handleOnDestroy() {
        try { if (hid != null) { if (host != null) hid.disconnect(host); hid.unregisterApp(); } if (adapter != null && hid != null) adapter.closeProfileProxy(BluetoothProfile.HID_DEVICE, hid); } catch (Exception ignored) {}
        io.shutdownNow();
    }
}

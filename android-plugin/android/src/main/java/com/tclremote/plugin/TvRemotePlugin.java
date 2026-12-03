package com.tclremote.plugin;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.tclremote.core.Identity;
import com.tclremote.core.KeyCodes;
import com.tclremote.core.PairingClient;
import com.tclremote.core.RemoteClient;
import com.tclremote.core.TvListener;

import java.util.ArrayDeque;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Talks to Android/Google TVs directly (no bridge server).
 * JS side: listen to "msg" events, which have the same shape the web UI already gets from the bridge:
 *   {type:'state', state:'connecting'|'need_code'|'ready'|'unpaired'|'closed', host}, {type:'error', message}, ...
 */
@CapacitorPlugin(name = "TvRemote")
public class TvRemotePlugin extends Plugin {
    private static final int PAIRING_PORT = 6467, REMOTE_PORT = 6466;
    private final ExecutorService exec = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;

    private PairingClient pairing;
    private RemoteClient remote;
    private String host;
    private boolean userClosed;
    private static final int MAX_RETRIES = 6;          // six reconnect tries after the TV powers off
    private static final long RETRY_DELAY_MS = 15_000L;  // 15 s between tries
    private boolean wasEverReady;   // true once the TV accepted us in this session
    private int retries;
    private long session;       // bumps on every connect/disconnect so stale callbacks are ignored

    @Override
    public void load() { prefs = getContext().getSharedPreferences("tvremote", Context.MODE_PRIVATE); }

    // ---------------- JS API ----------------

    @PluginMethod
    public void connect(PluginCall call) {
        String h = call.getString("host");
        if (h == null || !h.matches("[\\w.\\-]+")) { call.reject("Invalid address"); return; }
        call.resolve();
        synchronized (this) { teardown(); host = h; userClosed = false; retries = 0; wasEverReady = false; session++; }
        final long s = session;
        emitState("connecting", h);
        exec.execute(() -> {
            Identity id = loadIdentity(h);
            if (id != null) startRemote(h, id, true, s); else startPairing(h, s);
        });
    }

    @PluginMethod
    public void sendCode(PluginCall call) {
        String code = call.getString("code");
        PairingClient p = pairing;
        JSObject r = new JSObject();
        if (p == null || code == null) { r.put("ok", false); call.resolve(r); return; }
        exec.execute(() -> { r.put("ok", p.sendCode(code)); call.resolve(r); });
    }

    @PluginMethod
    public void key(PluginCall call) {
        RemoteClient r = remote;
        String k = call.getString("key");
        if (r != null && k != null && KeyCodes.of(k) >= 0) {
            final int dir = call.getInt("dir", KeyCodes.DIR_SHORT);
            exec.execute(() -> r.key(k, dir));
        }
        call.resolve();
    }

    @PluginMethod
    public void app(PluginCall call) {
        RemoteClient r = remote; String link = call.getString("link");
        if (r != null && link != null) exec.execute(() -> r.appLink(link));
        call.resolve();
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        synchronized (this) { userClosed = true; session++; teardown(); }
        call.resolve();
    }

    @PluginMethod
    public void forget(PluginCall call) {
        String h = call.getString("host");
        if (h != null) prefs.edit().remove("key:" + h).remove("cert:" + h).apply();
        call.resolve();
    }

    // ---------------- connection flow ----------------

    private synchronized void teardown() {
        if (pairing != null) { pairing.close(); pairing = null; }
        if (remote != null) { remote.close(); remote = null; }
    }

    private void startPairing(String h, long s) {
        try {
            final Identity id = Identity.generate("TV Remote");
            Listener l = new Listener(h, s, id, false);
            PairingClient p = new PairingClient(h, PAIRING_PORT, id, "TV Remote", Build.MODEL, l);
            synchronized (this) { if (s != session) return; pairing = p; }
            p.start();
        } catch (Exception e) { emitError("Could not start pairing: " + e.getMessage()); emitState("closed", h); }
    }

    private void startRemote(String h, Identity id, boolean fromStorage, long s) {
        Listener l = new Listener(h, s, id, fromStorage);
        RemoteClient r = new RemoteClient(h, REMOTE_PORT, id, Build.MODEL, Build.MANUFACTURER, l);
        synchronized (this) { if (s != session) return; remote = r; }
        r.start();
    }

    private final class Listener implements TvListener {
        final String h; final long s; final Identity id; final boolean fromStorage;
        Listener(String h, long s, Identity id, boolean fromStorage) { this.h = h; this.s = s; this.id = id; this.fromStorage = fromStorage; }
        boolean stale() { return s != session; }

        public void onSecretNeeded() { if (!stale()) emitState("need_code", h); }
        public void onPaired() {
            if (stale()) return;
            prefs.edit().putString("key:" + h, id.keyHex()).putString("cert:" + h, id.certHex()).apply();
            main.postDelayed(() -> exec.execute(() -> { if (!stale()) startRemote(h, id, false, s); }), 1000);
        }
        public void onReady() { if (!stale()) { retries = 0; wasEverReady = true; emitState("ready", h); } }
        public void onPowered(boolean on) { if (stale()) return; JSObject o = new JSObject(); o.put("type", "powered"); o.put("powered", on); emit(o); }
        public void onVolume(int level, int max, boolean muted) { if (stale()) return; JSObject o = new JSObject(); o.put("type", "volume"); o.put("level", level); o.put("maximum", max); o.put("muted", muted); emit(o); }
        public void onApp(String pkg) { if (stale()) return; JSObject o = new JSObject(); o.put("type", "current_app"); o.put("app", pkg); emit(o); }
        public void onError(String m) { if (!stale()) emitError(m); }

        public void onClosed(boolean everReady, String reason) {
            if (stale() || userClosed) return;
            if (!everReady && fromStorage) {            // TV no longer knows our certificate -> pair again
                prefs.edit().remove("key:" + h).remove("cert:" + h).apply();
                emitState("unpaired", h);
                exec.execute(() -> startPairing(h, s));
            } else if ((everReady || wasEverReady) && retries < MAX_RETRIES) {   // TV powered off / asleep / Wi-Fi blip: stay on the
                wasEverReady = true;                                               // remote screen and retry up to MAX_RETRIES times
                retries++; emitState("waiting", h);
                main.postDelayed(() -> exec.execute(() -> { if (!stale() && !userClosed) startRemote(h, id, false, s); }), RETRY_DELAY_MS);
            } else {
                emitError("Connection lost" + (reason != null ? ": " + reason : ""));
                emitState("closed", h);
            }
        }
    }

    private Identity loadIdentity(String h) {
        String k = prefs.getString("key:" + h, null), c = prefs.getString("cert:" + h, null);
        if (k == null || c == null) return null;
        try { return Identity.fromHex(k, c); } catch (Exception e) { return null; }
    }

    // ---------------- discovery (mDNS _androidtvremote2._tcp) ----------------

    @PluginMethod
    public void discover(PluginCall call) {
        final Context ctx = getContext();
        final NsdManager nsd = (NsdManager) ctx.getSystemService(Context.NSD_SERVICE);
        final WifiManager wifi = (WifiManager) ctx.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        final WifiManager.MulticastLock lock = wifi.createMulticastLock("tvremote");
        lock.setReferenceCounted(false); lock.acquire();

        final Map<String, String> found = new LinkedHashMap<>();   // host -> name
        final ArrayDeque<NsdServiceInfo> queue = new ArrayDeque<>();
        final boolean[] busy = {false}, done = {false};

        final class Pump {
            void next() {
                NsdServiceInfo info;
                synchronized (queue) { if (busy[0] || done[0] || (info = queue.poll()) == null) return; busy[0] = true; }
                try {
                    nsd.resolveService(info, new NsdManager.ResolveListener() {
                        public void onResolveFailed(NsdServiceInfo i, int e) { synchronized (queue) { busy[0] = false; } next(); }
                        public void onServiceResolved(NsdServiceInfo i) {
                            if (i.getHost() != null) {
                                String ip = i.getHost().getHostAddress();
                                if (ip != null && !ip.contains(":")) synchronized (found) { found.put(ip, i.getServiceName()); }
                            }
                            synchronized (queue) { busy[0] = false; } next();
                        }
                    });
                } catch (Exception e) { synchronized (queue) { busy[0] = false; } }
            }
        }
        final Pump pump = new Pump();

        final NsdManager.DiscoveryListener dl = new NsdManager.DiscoveryListener() {
            public void onStartDiscoveryFailed(String t, int e) {}
            public void onStopDiscoveryFailed(String t, int e) {}
            public void onDiscoveryStarted(String t) {}
            public void onDiscoveryStopped(String t) {}
            public void onServiceLost(NsdServiceInfo i) {}
            public void onServiceFound(NsdServiceInfo i) { synchronized (queue) { queue.add(i); } pump.next(); }
        };
        try { nsd.discoverServices("_androidtvremote2._tcp.", NsdManager.PROTOCOL_DNS_SD, dl); }
        catch (Exception e) { lock.release(); call.reject("Discovery failed: " + e.getMessage()); return; }

        main.postDelayed(() -> {
            synchronized (queue) { done[0] = true; }
            try { nsd.stopServiceDiscovery(dl); } catch (Exception ignored) {}
            lock.release();
            JSArray tvs = new JSArray();
            synchronized (found) { for (Map.Entry<String, String> e : found.entrySet()) { JSObject t = new JSObject(); t.put("host", e.getKey()); t.put("name", e.getValue()); tvs.put(t); } }
            JSObject o = new JSObject(); o.put("type", "discovered"); o.put("tvs", tvs);
            emit(o); call.resolve(o);
        }, 4000);
    }

    // ---------------- helpers ----------------

    private void emit(JSObject o) { notifyListeners("msg", o); }
    private void emitState(String state, String h) { JSObject o = new JSObject(); o.put("type", "state"); o.put("state", state); o.put("host", h); emit(o); }
    private void emitError(String m) { JSObject o = new JSObject(); o.put("type", "error"); o.put("message", m); emit(o); }

    @Override
    protected void handleOnDestroy() { synchronized (this) { userClosed = true; session++; teardown(); } exec.shutdownNow(); }
}

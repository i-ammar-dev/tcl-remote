package com.tclremote.core;

import javax.net.ssl.SSLSocket;
import java.io.*;
import java.net.InetSocketAddress;

/** Android TV Remote v2 control channel (port 6466). */
public final class RemoteClient {
    private final String host; private final int port; private final Identity id; private final String model, vendor; private final TvListener l;
    private SSLSocket sock; private OutputStream out;
    private volatile boolean closed, ready;

    public RemoteClient(String host, int port, Identity id, String model, String vendor, TvListener l) {
        this.host = host; this.port = port; this.id = id; this.model = model; this.vendor = vendor; this.l = l;
    }

    public boolean isReady() { return ready && !closed; }

    public void start() {
        Thread t = new Thread(() -> {
            String reason = null;
            try {
                sock = (SSLSocket) id.sslContext().getSocketFactory().createSocket();
                sock.connect(new InetSocketAddress(host, port), 15_000);   // each try may run up to 15 s
                sock.setSoTimeout(15_000);          // TV pings about every 5 s
                sock.setTcpNoDelay(true);
                sock.startHandshake();
                out = sock.getOutputStream(); InputStream in = sock.getInputStream();
                while (!closed) {
                    byte[] f = Proto.readFrame(in);
                    if (f == null) { reason = "closed by TV"; break; }
                    handle(Proto.parse(f));
                }
            } catch (Exception e) { reason = closed ? null : (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()); }
            boolean was = ready; ready = false; boolean wasClosed = closed; closed = true;
            try { if (sock != null) sock.close(); } catch (IOException ignored) {}
            if (!wasClosed) l.onClosed(was, reason);
        }, "tv-remote");
        t.setDaemon(true); t.start();
    }

    private void handle(Proto.R m) throws IOException {
        if (m.has(1)) {                                   // configure -> answer with our device info
            send(new Proto.W().msg(1, new Proto.W().varint(1, 622).msg(2, new Proto.W()
                .str(1, model).str(2, vendor).varint(3, 1).str(4, "1").str(5, "androidtv-remote").str(6, "1.0.0"))));
            ready = true; l.onReady();
        } else if (m.has(2)) {                            // set_active
            send(new Proto.W().msg(2, new Proto.W().varint(1, 622)));
        } else if (m.has(8)) {                            // ping -> pong
            send(new Proto.W().msg(9, new Proto.W().varint(1, m.msg(8).num(1, 0))));
        } else if (m.has(40)) {
            l.onPowered(m.msg(40).num(1, 0) != 0);
        } else if (m.has(50)) {
            Proto.R v = m.msg(50); l.onVolume((int) v.num(7, 0), (int) v.num(6, 0), v.num(8, 0) != 0);
        } else if (m.has(20)) {
            Proto.R a = m.msg(20).msg(1); if (a != null && a.str(12) != null) l.onApp(a.str(12));
        } else if (m.has(3)) {
            l.onError("TV reported an error");
        }
    }

    private synchronized void send(Proto.W w) throws IOException { out.write(w.delimited()); out.flush(); }

    public void key(String name, int direction) {
        int code = KeyCodes.of(name); if (code < 0) return;
        try { send(new Proto.W().msg(10, new Proto.W().varint(1, code).varint(2, direction))); }
        catch (IOException e) { l.onError("Send failed: " + e.getMessage()); }
    }

    public void appLink(String link) {
        if (link == null || !link.matches("^(https?|market|intent):.*")) return;
        try { send(new Proto.W().msg(90, new Proto.W().str(1, link))); }
        catch (IOException e) { l.onError("Send failed: " + e.getMessage()); }
    }

    public void close() { closed = true; ready = false; try { if (sock != null) sock.close(); } catch (IOException ignored) {} }
}

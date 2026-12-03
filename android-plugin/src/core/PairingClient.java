package com.tclremote.core;

import javax.net.ssl.SSLSocket;
import java.io.*;
import java.net.InetSocketAddress;
import java.security.MessageDigest;
import java.security.cert.Certificate;

/** Android TV Remote v2 pairing (port 6467). Flow: request -> option -> configuration -> TV shows code -> secret. */
public final class PairingClient {
    private static final int STATUS_OK = 200;
    private final String host; private final int port; private final Identity id;
    private final String serviceName, clientName; private final TvListener l;
    private SSLSocket sock; private OutputStream out; private volatile boolean closed;

    public PairingClient(String host, int port, Identity id, String serviceName, String clientName, TvListener l) {
        this.host = host; this.port = port; this.id = id; this.serviceName = serviceName; this.clientName = clientName; this.l = l;
    }

    private static Proto.W base() { return new Proto.W().varint(1, 2).varint(2, STATUS_OK); }   // protocol_version=2, status=OK

    /** Connects and runs the pairing dance on a background thread. */
    public void start() {
        Thread t = new Thread(() -> {
            try {
                sock = (SSLSocket) id.sslContext().getSocketFactory().createSocket();
                sock.connect(new InetSocketAddress(host, port), 6000);
                sock.setSoTimeout(120_000);
                sock.startHandshake();
                out = sock.getOutputStream(); InputStream in = sock.getInputStream();
                send(base().msg(10, new Proto.W().str(1, serviceName).str(2, clientName)));
                while (!closed) {
                    byte[] f = Proto.readFrame(in);
                    if (f == null) break;
                    Proto.R m = Proto.parse(f);
                    if (m.num(2, 0) != STATUS_OK) { l.onError("Pairing refused (status " + m.num(2, 0) + ")"); break; }
                    if (m.has(11)) {            // request ack -> offer hexadecimal input, 6 symbols
                        send(base().msg(20, new Proto.W()
                            .msg(1, new Proto.W().varint(1, 3).varint(2, 6)).varint(3, 1)));
                    } else if (m.has(20)) {     // TV option -> configuration
                        send(base().msg(30, new Proto.W().msg(1, new Proto.W().varint(1, 3).varint(2, 6)).varint(2, 1)));
                    } else if (m.has(31)) {     // configuration ack -> TV is now showing the code
                        l.onSecretNeeded();
                    } else if (m.has(41)) {     // secret ack -> done
                        l.onPaired(); closed = true; break;
                    }
                }
                if (!closed) { l.onError("Pairing connection closed"); }
            } catch (Exception e) {
                if (!closed) l.onError("Pairing failed: " + e.getMessage());
            } finally { close(); }
        }, "tv-pairing");
        t.setDaemon(true); t.start();
    }

    private synchronized void send(Proto.W w) throws IOException { out.write(w.delimited()); out.flush(); }

    /** @return false if the code is wrong (nothing is sent; user can retry). */
    public boolean sendCode(String code) {
        try {
            code = code.trim().toUpperCase();
            if (!code.matches("[0-9A-F]{6}")) return false;
            Certificate server = sock.getSession().getPeerCertificates()[0];
            byte[] hash = secretHash(id.cert.getPublicKey(), server.getPublicKey(), code);
            if ((hash[0] & 0xFF) != Integer.parseInt(code.substring(0, 2), 16)) return false;
            send(base().msg(40, new Proto.W().bytes(1, hash)));
            return true;
        } catch (Exception e) { l.onError("Pairing failed: " + e.getMessage()); return false; }
    }

    /** sha256(clientModulus | clientExponent | serverModulus | serverExponent | last 2 bytes of the code). */
    public static byte[] secretHash(java.security.PublicKey client, java.security.PublicKey server, String code) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        md.update(Identity.modulus(client)); md.update(Identity.exponent(client));
        md.update(Identity.modulus(server)); md.update(Identity.exponent(server));
        md.update(new byte[]{(byte) Integer.parseInt(code.substring(2, 4), 16), (byte) Integer.parseInt(code.substring(4, 6), 16)});
        return md.digest();
    }

    public void close() { closed = true; try { if (sock != null) sock.close(); } catch (IOException ignored) {} }
}

import com.tclremote.core.*;
import javax.net.ssl.*;
import java.io.*;
import java.net.*;
import java.security.cert.Certificate;
import java.util.*;
import java.util.concurrent.*;

/** Stand-in for a TV: independent server-side implementation of the same protocol, used to test the clients. */
public class MockTv {
    final Identity tv; final String code; final int pairPort, remotePort;
    final BlockingQueue<String> log = new LinkedBlockingQueue<>();
    final List<Integer> keys = new CopyOnWriteArrayList<>();
    final List<String> links = new CopyOnWriteArrayList<>();
    volatile boolean pingAnswered;
    SSLServerSocket pairSS, remoteSS;

    MockTv(int pairPort, int remotePort, String last4) throws Exception {
        this.pairPort = pairPort; this.remotePort = remotePort; tv = Identity.generate("mock-tv");
        this.code = last4; // full code computed at pairing time (needs client cert)
    }

    SSLServerSocket server(int port) throws Exception {
        SSLServerSocket s = (SSLServerSocket) tv.sslContext().getServerSocketFactory().createServerSocket(port);
        s.setWantClientAuth(true); return s;
    }

    String expectedFullCode;  // exposed so the test can "read it off the TV screen"

    void start() throws Exception {
        pairSS = server(pairPort); remoteSS = server(remotePort);
        new Thread(() -> { try { while (true) { SSLSocket c = (SSLSocket) pairSS.accept(); new Thread(() -> pair(c)).start(); } } catch (Exception ignored) {} }).start();
        new Thread(() -> { try { while (true) { SSLSocket c = (SSLSocket) remoteSS.accept(); new Thread(() -> remote(c)).start(); } } catch (Exception ignored) {} }).start();
    }

    static Proto.W base() { return new Proto.W().varint(1, 2).varint(2, 200); }

    void pair(SSLSocket c) {
        try {
            InputStream in = c.getInputStream(); OutputStream out = c.getOutputStream();
            Certificate client = c.getSession().getPeerCertificates()[0];
            // The TV derives the code from both keys; pick last 4 digits, compute the first byte.
            byte[] h = PairingClient.secretHash(client.getPublicKey(), tv.cert.getPublicKey(), "00" + code);
            expectedFullCode = String.format("%02X", h[0] & 0xFF) + code;
            while (true) {
                byte[] f = Proto.readFrame(in); if (f == null) return;
                Proto.R m = Proto.parse(f);
                if (m.has(10)) { log.add("pairing_request:" + m.msg(10).str(1)); out.write(base().msg(11, new Proto.W().str(1, "mock")).delimited()); }
                else if (m.has(20)) { log.add("pairing_option"); out.write(base().msg(20, new Proto.W().msg(1, new Proto.W().varint(1, 3).varint(2, 6)).varint(3, 2)).delimited()); }
                else if (m.has(30)) { log.add("pairing_config"); out.write(base().msg(31, new Proto.W()).delimited()); }
                else if (m.has(40)) {
                    byte[] secret = m.msg(40).bytes(1);
                    if (Arrays.equals(secret, h)) { log.add("secret_ok"); out.write(base().msg(41, new Proto.W().bytes(1, secret)).delimited()); }
                    else { log.add("secret_bad"); out.write(new Proto.W().varint(1, 2).varint(2, 402).delimited()); }
                }
                out.flush();
            }
        } catch (Exception e) { log.add("pair_err:" + e); }
    }

    void remote(SSLSocket c) {
        try {
            InputStream in = c.getInputStream(); OutputStream out = c.getOutputStream();
            out.write(new Proto.W().msg(1, new Proto.W().varint(1, 622)).delimited()); out.flush();   // TV configure
            while (true) {
                byte[] f = Proto.readFrame(in); if (f == null) return;
                Proto.R m = Proto.parse(f);
                if (m.has(1)) {
                    log.add("configure:" + m.msg(1).msg(2).str(1));
                    out.write(new Proto.W().msg(2, new Proto.W().varint(1, 622)).delimited());
                    out.write(new Proto.W().msg(8, new Proto.W().varint(1, 42)).delimited());
                    out.write(new Proto.W().msg(40, new Proto.W().varint(1, 1)).delimited());
                    out.write(new Proto.W().msg(50, new Proto.W().varint(6, 100).varint(7, 33).varint(8, 1)).delimited());
                    out.write(new Proto.W().msg(20, new Proto.W().msg(1, new Proto.W().str(12, "com.netflix.ninja"))).delimited());
                    out.flush();
                } else if (m.has(2)) log.add("active:" + m.msg(2).num(1, 0));
                else if (m.has(9)) { pingAnswered = m.msg(9).num(1, 0) == 42; log.add("pong:" + m.msg(9).num(1, 0)); }
                else if (m.has(10)) { keys.add((int) m.msg(10).num(1, 0)); log.add("key:" + m.msg(10).num(1, 0) + "/" + m.msg(10).num(2, 0)); }
                else if (m.has(90)) { links.add(m.msg(90).str(1)); log.add("link:" + m.msg(90).str(1)); }
            }
        } catch (Exception e) { log.add("remote_err:" + e); }
    }

    void stop() { try { pairSS.close(); remoteSS.close(); } catch (IOException ignored) {} }
}

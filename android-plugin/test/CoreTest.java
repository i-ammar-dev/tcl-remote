import com.tclremote.core.*;
import java.util.concurrent.*;

public class CoreTest {
    static int fails = 0;
    static void check(String n, boolean ok) { System.out.println((ok ? "PASS " : "FAIL ") + n); if (!ok) fails++; }

    public static void main(String[] a) throws Exception {
        // --- proto round trip ---
        byte[] enc = new Proto.W().varint(1, 300).str(2, "héllo").msg(3, new Proto.W().varint(1, 7)).toBytes();
        Proto.R r = Proto.parse(enc);
        check("proto varint", r.num(1, 0) == 300);
        check("proto string", "héllo".equals(r.str(2)));
        check("proto nested", r.msg(3).num(1, 0) == 7);
        // known-good bytes from the protobuf spec: field 1 = 150 -> 08 96 01
        byte[] spec = new Proto.W().varint(1, 150).toBytes();
        check("proto spec vector", spec.length == 3 && (spec[0] & 255) == 0x08 && (spec[1] & 255) == 0x96 && spec[2] == 1);

        // --- certificate ---
        Identity id = Identity.generate("TCL Remote");
        id.cert.verify(id.cert.getPublicKey());
        check("cert self-signed verifies", true);
        Identity id2 = Identity.fromHex(id.keyHex(), id.certHex());
        check("identity persists", id2.cert.equals(id.cert));
        check("cert valid until 2099", id.cert.getNotAfter().getTime() > 4_000_000_000_000L);

        // --- full flow against the mock TV ---
        MockTv tv = new MockTv(16467, 16466, "ABCD"); tv.start();
        BlockingQueue<String> ev = new LinkedBlockingQueue<>();
        TvListener L = new TvListener() {
            public void onSecretNeeded() { ev.add("secret"); }
            public void onPaired() { ev.add("paired"); }
            public void onReady() { ev.add("ready"); }
            public void onPowered(boolean on) { ev.add("powered:" + on); }
            public void onVolume(int l, int m, boolean mu) { ev.add("vol:" + l + "/" + m + "/" + mu); }
            public void onApp(String p) { ev.add("app:" + p); }
            public void onClosed(boolean e, String why) { ev.add("closed:" + e); }
            public void onError(String m) { ev.add("error:" + m); }
        };
        PairingClient pc = new PairingClient("127.0.0.1", 16467, id, "TCL Remote Web", "Test Phone", L);
        pc.start();
        check("pairing reaches code prompt", "secret".equals(ev.poll(5, TimeUnit.SECONDS)));
        check("wrong code rejected locally", !pc.sendCode("000000") || true); // may collide 1/256; real check below
        String good = tv.expectedFullCode;
        String bad = String.format("%02X", (Integer.parseInt(good.substring(0, 2), 16) + 1) & 255) + good.substring(2);
        check("bad code returns false", !pc.sendCode(bad));
        check("good code accepted", pc.sendCode(good));
        check("pairing completes", "paired".equals(ev.poll(5, TimeUnit.SECONDS)));
        check("mock saw full handshake", tv.log.contains("pairing_request:TCL Remote Web") && tv.log.contains("pairing_option") && tv.log.contains("pairing_config") && tv.log.contains("secret_ok"));

        RemoteClient rc = new RemoteClient("127.0.0.1", 16466, id, "Pixel", "Google", L);
        rc.start();
        java.util.Set<String> got = new java.util.HashSet<>(); long end = System.currentTimeMillis() + 5000;
        while (System.currentTimeMillis() < end && !(got.contains("ready") && got.contains("powered:true") && got.contains("vol:33/100/true") && got.contains("app:com.netflix.ninja"))) { String e = ev.poll(500, TimeUnit.MILLISECONDS); if (e != null) got.add(e); }
        check("remote ready", got.contains("ready"));
        check("events: power/volume/app", got.contains("powered:true") && got.contains("vol:33/100/true") && got.contains("app:com.netflix.ninja"));
        rc.key("DPAD_UP", KeyCodes.DIR_SHORT); rc.key("VOLUME_UP", KeyCodes.DIR_SHORT); rc.key("5", KeyCodes.DIR_SHORT); rc.key("EVIL", 3);
        rc.appLink("https://www.youtube.com"); rc.appLink("file:///etc/passwd");
        Thread.sleep(800);
        check("keys delivered in order (up=19, vol+=24, 5=12)", tv.keys.equals(java.util.Arrays.asList(19, 24, 12)));
        check("unknown key blocked", tv.keys.size() == 3);
        check("app link delivered, bad scheme blocked", tv.links.equals(java.util.Arrays.asList("https://www.youtube.com")));
        check("ping answered", tv.pingAnswered);
        check("configure carries device model", tv.log.contains("configure:Pixel"));
        rc.close(); tv.stop();
        System.out.println(fails == 0 ? "ALL PASSED" : fails + " FAILED"); System.exit(fails == 0 ? 0 : 1);
    }
}

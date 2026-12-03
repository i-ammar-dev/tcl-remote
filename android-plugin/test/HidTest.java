import com.tclremote.core.HidReports;
import java.util.*;

public class HidTest {
    static int fails = 0;
    static void check(String n, boolean ok) { System.out.println((ok ? "PASS " : "FAIL ") + n); if (!ok) fails++; }

    /** Walks the HID descriptor like a host would: returns input-report size in bits per report id; fails on bad structure. */
    static Map<Integer, Integer> inputBits(byte[] d) {
        Map<Integer, Integer> bits = new TreeMap<>(); int id = 0, size = 0, count = 0, depth = 0;
        for (int i = 0; i < d.length; ) {
            int h = d[i] & 0xFF, sz = h & 3; if (sz == 3) sz = 4; int type = (h >> 2) & 3, tag = (h >> 4) & 15;
            if (i + 1 + sz > d.length) throw new IllegalStateException("item runs past end at " + i);
            int v = 0; for (int j = 0; j < sz; j++) v |= (d[i + 1 + j] & 0xFF) << (8 * j);
            if (type == 1) { if (tag == 7) size = v; else if (tag == 9) count = v; else if (tag == 8) id = v; }       // global: size, count, report id
            if (type == 0) { if (tag == 10) depth++; else if (tag == 12) depth--;                                       // main: collection / end
                else if (tag == 8) bits.merge(id, size * count, Integer::sum); }                                       // input item
            i += 1 + sz;
        }
        if (depth != 0) throw new IllegalStateException("unbalanced collections: " + depth);
        return bits;
    }

    public static void main(String[] a) {
        Map<Integer, Integer> m = inputBits(HidReports.DESCRIPTOR);
        check("descriptor parses, collections balanced", true);
        check("keyboard input = 64 bits (matches 8-byte report)", m.get(1) == 64);
        check("mouse input = 32 bits (matches 4-byte report)", m.get(2) == 32);
        check("consumer input = 16 bits (matches 2-byte report)", m.get(3) == 16);
        check("payload sizes", HidReports.keyboard(0, 4).length == 8 && HidReports.mouse(0, 1, 1, 0).length == 4 && HidReports.consumer(0xE9).length == 2);

        byte[] k = HidReports.keyboard(HidReports.MOD_SHIFT, 0x0B, 0x0C);
        check("keyboard report layout", k[0] == 2 && k[1] == 0 && k[2] == 0x0B && k[3] == 0x0C && k[4] == 0);
        byte[] ms = HidReports.mouse(1, 300, -300, 5);
        check("mouse clamps to +-127", ms[1] == 127 && ms[2] == -127 && ms[3] == 5 && ms[0] == 1);
        byte[] c = HidReports.consumer(0x223);
        check("consumer little-endian (AC Home 0x0223)", (c[0] & 255) == 0x23 && c[1] == 0x02);

        int[] h = HidReports.charToKey('H'), ex = HidReports.charToKey('!'), at = HidReports.charToKey('@'), z = HidReports.charToKey('z'), zero = HidReports.charToKey('0'), rp = HidReports.charToKey(')');
        check("'H' = shift+0x0B", h[0] == 2 && h[1] == 0x0B);
        check("'!' = shift+1", ex[0] == 2 && ex[1] == 0x1E);
        check("'@' = shift+2", at[0] == 2 && at[1] == 0x1F);
        check("'z' = 0x1D, '0' = 0x27, ')' = shift+0", z[1] == 0x1D && zero[1] == 0x27 && rp[0] == 2 && rp[1] == 0x27);
        // every printable ASCII char must be typeable and unique
        Set<String> seen = new HashSet<>(); boolean all = true, uniq = true;
        for (char ch = 32; ch < 127; ch++) { int[] x = HidReports.charToKey(ch); if (x == null) all = false; else if (!seen.add(x[0] + ":" + x[1])) uniq = false; }
        check("all printable ASCII mapped", all);
        check("no two chars share a key+modifier", uniq);
        check("non-ASCII has no key", HidReports.charToKey('ا') == null);
        check("named keys", HidReports.keyByName("enter") == 0x28 && HidReports.keyByName("f5") == 0x3E && HidReports.keyByName("c") == 0x06 && HidReports.keyByName("nope") == -1);
        check("modifiers by name", HidReports.modifierByName("ctrl") == 1 && HidReports.modifierByName("META") == 8 && HidReports.modifierByName("x") == 0);
        check("media keys", HidReports.consumerByName("volume_up") == 0xE9 && HidReports.consumerByName("play_pause") == 0xCD && HidReports.consumerByName("back") == 0x224);
        System.out.println(fails == 0 ? "ALL PASSED" : fails + " FAILED"); System.exit(fails == 0 ? 0 : 1);
    }
}

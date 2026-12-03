package com.tclremote.core;

import java.io.*;
import java.util.*;

/** Minimal protobuf encoder/decoder: just enough for the Android TV Remote v2 messages. */
public final class Proto {
    private Proto() {}

    public static final class W {
        private final ByteArrayOutputStream o = new ByteArrayOutputStream();
        private void rawVarint(long v) { while ((v & ~0x7FL) != 0) { o.write((int) ((v & 0x7F) | 0x80)); v >>>= 7; } o.write((int) v); }
        public W varint(int field, long v) { rawVarint(((long) field << 3) | 0); rawVarint(v); return this; }
        public W bytes(int field, byte[] b) { rawVarint(((long) field << 3) | 2); rawVarint(b.length); o.write(b, 0, b.length); return this; }
        public W str(int field, String s) { return bytes(field, s.getBytes(java.nio.charset.StandardCharsets.UTF_8)); }
        public W msg(int field, W m) { return bytes(field, m.toBytes()); }
        public byte[] toBytes() { return o.toByteArray(); }
        /** Length-prefixed (varint) form used on the wire. */
        public byte[] delimited() {
            byte[] body = toBytes();
            W len = new W(); len.rawVarint(body.length);
            byte[] l = len.toBytes();
            byte[] out = new byte[l.length + body.length];
            System.arraycopy(l, 0, out, 0, l.length); System.arraycopy(body, 0, out, l.length, body.length);
            return out;
        }
    }

    public static final class R {
        private final Map<Integer, List<Object>> f = new HashMap<>();
        public boolean has(int field) { return f.containsKey(field); }
        public long num(int field, long def) { List<Object> l = f.get(field); return l != null && l.get(0) instanceof Long ? (Long) l.get(0) : def; }
        public byte[] bytes(int field) { List<Object> l = f.get(field); return l != null && l.get(0) instanceof byte[] ? (byte[]) l.get(0) : null; }
        public String str(int field) { byte[] b = bytes(field); return b == null ? null : new String(b, java.nio.charset.StandardCharsets.UTF_8); }
        public R msg(int field) { byte[] b = bytes(field); return b == null ? null : parse(b); }
        public Set<Integer> fields() { return f.keySet(); }
    }

    public static R parse(byte[] b) {
        R r = new R(); int[] p = {0};
        while (p[0] < b.length) {
            long tag = varint(b, p); int field = (int) (tag >>> 3), wt = (int) (tag & 7); Object val;
            switch (wt) {
                case 0: val = varint(b, p); break;
                case 2: { int n = (int) varint(b, p); if (n < 0 || p[0] + n > b.length) throw new IllegalArgumentException("bad length"); val = Arrays.copyOfRange(b, p[0], p[0] + n); p[0] += n; break; }
                case 1: val = 0L; p[0] += 8; break;
                case 5: val = 0L; p[0] += 4; break;
                default: throw new IllegalArgumentException("unsupported wire type " + wt);
            }
            List<Object> lst = r.f.get(field); if (lst == null) { lst = new ArrayList<>(); r.f.put(field, lst); } lst.add(val);
        }
        return r;
    }

    private static long varint(byte[] b, int[] p) {
        long v = 0; int shift = 0;
        while (true) {
            if (p[0] >= b.length || shift > 63) throw new IllegalArgumentException("bad varint");
            int x = b[p[0]++] & 0xFF; v |= (long) (x & 0x7F) << shift;
            if ((x & 0x80) == 0) return v; shift += 7;
        }
    }

    /** Reads one length-delimited message from a stream; returns null on clean EOF. */
    public static byte[] readFrame(InputStream in) throws IOException {
        long len = 0; int shift = 0;
        while (true) {
            int x = in.read();
            if (x < 0) { if (shift == 0) return null; throw new EOFException(); }
            len |= (long) (x & 0x7F) << shift;
            if ((x & 0x80) == 0) break; shift += 7;
            if (shift > 28) throw new IOException("bad frame length");
        }
        if (len > 1_000_000) throw new IOException("frame too large");
        byte[] b = new byte[(int) len]; int off = 0;
        while (off < b.length) { int n = in.read(b, off, b.length - off); if (n < 0) throw new EOFException(); off += n; }
        return b;
    }
}

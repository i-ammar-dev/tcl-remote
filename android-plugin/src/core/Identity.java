package com.tclremote.core;

import javax.net.ssl.*;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.security.*;
import java.security.cert.*;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Calendar;
import java.util.Date;
import java.util.TimeZone;

/** A self-signed RSA client/server certificate + key, built with the plain JDK (works on Android, no extra libs). */
public final class Identity {
    public final PrivateKey key;
    public final X509Certificate cert;
    private Identity(PrivateKey k, X509Certificate c) { key = k; cert = c; }

    public static Identity generate(String commonName) throws GeneralSecurityException {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA"); g.initialize(2048);
        KeyPair kp = g.generateKeyPair();
        byte[] serial = new byte[19]; new SecureRandom().nextBytes(serial);
        byte[] serialInt = new byte[20]; serialInt[0] = 0x01; System.arraycopy(serial, 0, serialInt, 1, 19);
        byte[] sigAlg = seq(oid(new int[]{1, 2, 840, 113549, 1, 1, 11}), new byte[]{0x05, 0x00});
        byte[] name = seq(
            rdn(new int[]{2, 5, 4, 3}, 0x0C, commonName), rdn(new int[]{2, 5, 4, 6}, 0x13, "CNT"),
            rdn(new int[]{2, 5, 4, 8}, 0x0C, "ST"), rdn(new int[]{2, 5, 4, 7}, 0x0C, "LOC"),
            rdn(new int[]{2, 5, 4, 10}, 0x0C, "O"), rdn(new int[]{2, 5, 4, 11}, 0x0C, "OU"));
        Calendar nb = Calendar.getInstance(TimeZone.getTimeZone("UTC")); nb.add(Calendar.DAY_OF_YEAR, -1);
        Calendar na = Calendar.getInstance(TimeZone.getTimeZone("UTC")); na.clear(); na.set(2099, Calendar.JANUARY, 1);
        byte[] validity = seq(time(nb.getTime(), false), time(na.getTime(), true));
        byte[] tbs = seq(
            tlv(0xA0, tlv(0x02, new byte[]{0x02})),            // version v3
            tlv(0x02, serialInt), sigAlg, name, validity, name,
            kp.getPublic().getEncoded());                      // SubjectPublicKeyInfo
        Signature s = Signature.getInstance("SHA256withRSA"); s.initSign(kp.getPrivate()); s.update(tbs);
        byte[] sig = s.sign(); byte[] bits = new byte[sig.length + 1]; System.arraycopy(sig, 0, bits, 1, sig.length);
        byte[] der = seq(tbs, sigAlg, tlv(0x03, bits));
        X509Certificate c = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(new java.io.ByteArrayInputStream(der));
        return new Identity(kp.getPrivate(), c);
    }

    // ---- persistence (two base64 strings) ----
    // (hex, not Base64: java.util.Base64 needs Android API 26)
    public String keyHex() { return hex(key.getEncoded()); }
    public String certHex() { try { return hex(cert.getEncoded()); } catch (CertificateEncodingException e) { throw new RuntimeException(e); } }
    public static Identity fromHex(String keyHex, String certHex) throws GeneralSecurityException {
        PrivateKey k = KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(unhex(keyHex)));
        X509Certificate c = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(new java.io.ByteArrayInputStream(unhex(certHex)));
        return new Identity(k, c);
    }
    private static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x & 0xFF)); return s.toString(); }
    private static byte[] unhex(String h) { byte[] b = new byte[h.length() / 2]; for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16); return b; }

    // ---- TLS ----
    public SSLContext sslContext() throws GeneralSecurityException {
        try {
            KeyStore ks = KeyStore.getInstance(KeyStore.getDefaultType()); ks.load(null, null);
            ks.setKeyEntry("id", key, new char[0], new java.security.cert.Certificate[]{cert});
            KeyManagerFactory kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm()); kmf.init(ks, new char[0]);
            TrustManager[] trustAll = {new X509TrustManager() {   // TVs use self-signed certs; identity is proven by pairing
                public void checkClientTrusted(X509Certificate[] c, String a) {}
                public void checkServerTrusted(X509Certificate[] c, String a) {}
                public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            }};
            SSLContext ctx = SSLContext.getInstance("TLS"); ctx.init(kmf.getKeyManagers(), trustAll, null); return ctx;
        } catch (java.io.IOException e) { throw new GeneralSecurityException(e); }
    }

    /** Big-endian modulus without sign byte, and exponent, as used by the pairing secret hash. */
    public static byte[] modulus(java.security.PublicKey pk) { return unsigned(((RSAPublicKey) pk).getModulus()); }
    public static byte[] exponent(java.security.PublicKey pk) { return unsigned(((RSAPublicKey) pk).getPublicExponent()); }
    private static byte[] unsigned(BigInteger b) { byte[] a = b.toByteArray(); int i = 0; while (i < a.length - 1 && a[i] == 0) i++; return java.util.Arrays.copyOfRange(a, i, a.length); }

    // ---- tiny DER builder ----
    private static byte[] tlv(int tag, byte[] v) {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); o.write(tag);
        if (v.length < 128) o.write(v.length);
        else if (v.length < 256) { o.write(0x81); o.write(v.length); }
        else { o.write(0x82); o.write(v.length >> 8); o.write(v.length & 0xFF); }
        o.write(v, 0, v.length); return o.toByteArray();
    }
    private static byte[] seq(byte[]... parts) { ByteArrayOutputStream o = new ByteArrayOutputStream(); for (byte[] p : parts) o.write(p, 0, p.length); return tlv(0x30, o.toByteArray()); }
    private static byte[] oid(int[] a) {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); o.write(a[0] * 40 + a[1]);
        for (int i = 2; i < a.length; i++) {
            int v = a[i]; byte[] tmp = new byte[5]; int n = 0; tmp[n++] = (byte) (v & 0x7F); v >>= 7;
            while (v > 0) { tmp[n++] = (byte) ((v & 0x7F) | 0x80); v >>= 7; }
            for (int j = n - 1; j >= 0; j--) o.write(tmp[j]);
        }
        return tlv(0x06, o.toByteArray());
    }
    private static byte[] rdn(int[] oid, int strTag, String v) { return tlv(0x31, seq(oid(oid), tlv(strTag, v.getBytes(java.nio.charset.StandardCharsets.UTF_8)))); }
    private static byte[] time(Date d, boolean generalized) {
        Calendar c = Calendar.getInstance(TimeZone.getTimeZone("UTC")); c.setTime(d);
        String s = generalized ? String.format("%04d%02d%02d%02d%02d%02dZ", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH), c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), c.get(Calendar.SECOND))
            : String.format("%02d%02d%02d%02d%02d%02dZ", c.get(Calendar.YEAR) % 100, c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH), c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), c.get(Calendar.SECOND));
        return tlv(generalized ? 0x18 : 0x17, s.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
    }
}

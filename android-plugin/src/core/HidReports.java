package com.tclremote.core;

import java.util.HashMap;
import java.util.Map;

/**
 * Bluetooth HID (keyboard + mouse + media keys) descriptor and report builders.
 * Pure Java: tested on a normal JVM. The Android plugin only forwards these bytes.
 * Report IDs: 1 = keyboard (8 bytes), 2 = mouse (4 bytes), 3 = consumer/media (2 bytes). IDs are NOT part of the payload.
 */
public final class HidReports {
    private HidReports() {}
    public static final int ID_KEYBOARD = 1, ID_MOUSE = 2, ID_CONSUMER = 3;
    public static final int MOD_CTRL = 0x01, MOD_SHIFT = 0x02, MOD_ALT = 0x04, MOD_GUI = 0x08;

    private static byte[] b(int... v) { byte[] o = new byte[v.length]; for (int i = 0; i < v.length; i++) o[i] = (byte) v[i]; return o; }

    public static final byte[] DESCRIPTOR = b(
        // ---- Keyboard (report 1) ----
        0x05, 0x01, 0x09, 0x06, 0xA1, 0x01, 0x85, 0x01,
        0x05, 0x07, 0x19, 0xE0, 0x29, 0xE7, 0x15, 0x00, 0x25, 0x01, 0x75, 0x01, 0x95, 0x08, 0x81, 0x02,   // 8 modifier bits
        0x95, 0x01, 0x75, 0x08, 0x81, 0x01,                                                                  // reserved byte
        0x95, 0x05, 0x75, 0x01, 0x05, 0x08, 0x19, 0x01, 0x29, 0x05, 0x91, 0x02,                              // 5 LEDs (output)
        0x95, 0x01, 0x75, 0x03, 0x91, 0x01,                                                                  // LED padding
        0x95, 0x06, 0x75, 0x08, 0x15, 0x00, 0x25, 0x65, 0x05, 0x07, 0x19, 0x00, 0x29, 0x65, 0x81, 0x00,    // 6 key slots
        0xC0,
        // ---- Mouse (report 2) ----
        0x05, 0x01, 0x09, 0x02, 0xA1, 0x01, 0x85, 0x02, 0x09, 0x01, 0xA1, 0x00,
        0x05, 0x09, 0x19, 0x01, 0x29, 0x03, 0x15, 0x00, 0x25, 0x01, 0x95, 0x03, 0x75, 0x01, 0x81, 0x02,     // 3 buttons
        0x95, 0x01, 0x75, 0x05, 0x81, 0x01,                                                                  // padding
        0x05, 0x01, 0x09, 0x30, 0x09, 0x31, 0x09, 0x38, 0x15, 0x81, 0x25, 0x7F, 0x75, 0x08, 0x95, 0x03, 0x81, 0x06, // X, Y, wheel
        0xC0, 0xC0,
        // ---- Consumer control (report 3) ----
        0x05, 0x0C, 0x09, 0x01, 0xA1, 0x01, 0x85, 0x03, 0x15, 0x00, 0x26, 0xFF, 0x03, 0x19, 0x00, 0x2A, 0xFF, 0x03,
        0x75, 0x10, 0x95, 0x01, 0x81, 0x00, 0xC0);

    /** Keyboard report payload: modifiers, reserved, up to 6 pressed keys. */
    public static byte[] keyboard(int modifiers, int... keys) {
        byte[] r = new byte[8]; r[0] = (byte) modifiers;
        for (int i = 0; i < 6 && i < keys.length; i++) r[2 + i] = (byte) keys[i];
        return r;
    }
    public static byte[] keyboardRelease() { return new byte[8]; }

    /** Mouse report payload; dx/dy/wheel are clamped to -127..127. */
    public static byte[] mouse(int buttons, int dx, int dy, int wheel) { return new byte[]{(byte) (buttons & 7), (byte) clamp(dx), (byte) clamp(dy), (byte) clamp(wheel)}; }
    public static int clamp(int v) { return Math.max(-127, Math.min(127, v)); }

    /** Consumer report payload: 16-bit usage, little-endian (0 = release). */
    public static byte[] consumer(int usage) { return new byte[]{(byte) (usage & 0xFF), (byte) ((usage >> 8) & 0xFF)}; }

    // ---------------- key tables (US layout) ----------------
    private static final Map<String, Integer> KEYS = new HashMap<>(), CONSUMER = new HashMap<>(), MODS = new HashMap<>();
    static {
        Object[][] k = {
            {"ENTER",0x28},{"ESC",0x29},{"BACKSPACE",0x2A},{"TAB",0x2B},{"SPACE",0x2C},{"DELETE",0x4C},
            {"RIGHT",0x4F},{"LEFT",0x50},{"DOWN",0x51},{"UP",0x52},{"HOME",0x4A},{"END",0x4D},{"PAGEUP",0x4B},{"PAGEDOWN",0x4E},
            {"INSERT",0x49},{"PRINTSCREEN",0x46},{"MENU",0x65}};
        for (Object[] e : k) KEYS.put((String) e[0], (Integer) e[1]);
        for (int i = 0; i < 12; i++) KEYS.put("F" + (i + 1), 0x3A + i);
        for (char c = 'A'; c <= 'Z'; c++) KEYS.put(String.valueOf(c), 0x04 + (c - 'A'));
        for (int d = 1; d <= 9; d++) KEYS.put(String.valueOf(d), 0x1E + d - 1);
        KEYS.put("0", 0x27);
        Object[][] c = {
            {"VOLUME_UP",0xE9},{"VOLUME_DOWN",0xEA},{"MUTE",0xE2},{"PLAY_PAUSE",0xCD},{"NEXT",0xB5},{"PREVIOUS",0xB6},{"STOP",0xB7},
            {"REWIND",0xB4},{"FAST_FORWARD",0xB3},{"HOME",0x223},{"BACK",0x224},{"MENU",0x40},{"BRIGHTNESS_UP",0x6F},{"BRIGHTNESS_DOWN",0x70}};
        for (Object[] e : c) CONSUMER.put((String) e[0], (Integer) e[1]);
        MODS.put("CTRL", MOD_CTRL); MODS.put("SHIFT", MOD_SHIFT); MODS.put("ALT", MOD_ALT); MODS.put("META", MOD_GUI);
    }
    /** HID keyboard usage for a named key (letters, digits, ENTER, F1..F12, ...) or -1. */
    public static int keyByName(String n) { Integer v = n == null ? null : KEYS.get(n.toUpperCase()); return v == null ? -1 : v; }
    /** HID consumer usage for a media key name, or -1. */
    public static int consumerByName(String n) { Integer v = n == null ? null : CONSUMER.get(n.toUpperCase()); return v == null ? -1 : v; }
    /** Modifier bit for CTRL/SHIFT/ALT/META, or 0. */
    public static int modifierByName(String n) { Integer v = n == null ? null : MODS.get(n.toUpperCase()); return v == null ? 0 : v; }

    private static final String SHIFT_DIGITS = ")!@#$%^&*(";
    /** {modifiers, usage} needed to type this character on a US keyboard, or null if it has no key. */
    public static int[] charToKey(char c) {
        if (c >= 'a' && c <= 'z') return new int[]{0, 0x04 + (c - 'a')};
        if (c >= 'A' && c <= 'Z') return new int[]{MOD_SHIFT, 0x04 + (c - 'A')};
        if (c >= '1' && c <= '9') return new int[]{0, 0x1E + (c - '1')};
        if (c == '0') return new int[]{0, 0x27};
        int sd = SHIFT_DIGITS.indexOf(c);
        if (sd >= 0) return new int[]{MOD_SHIFT, sd == 0 ? 0x27 : 0x1E + sd - 1};
        switch (c) {
            case '\n': return new int[]{0, 0x28};
            case '\t': return new int[]{0, 0x2B};
            case ' ': return new int[]{0, 0x2C};
            case '-': return new int[]{0, 0x2D}; case '_': return new int[]{MOD_SHIFT, 0x2D};
            case '=': return new int[]{0, 0x2E}; case '+': return new int[]{MOD_SHIFT, 0x2E};
            case '[': return new int[]{0, 0x2F}; case '{': return new int[]{MOD_SHIFT, 0x2F};
            case ']': return new int[]{0, 0x30}; case '}': return new int[]{MOD_SHIFT, 0x30};
            case '\\': return new int[]{0, 0x31}; case '|': return new int[]{MOD_SHIFT, 0x31};
            case ';': return new int[]{0, 0x33}; case ':': return new int[]{MOD_SHIFT, 0x33};
            case '\'': return new int[]{0, 0x34}; case '"': return new int[]{MOD_SHIFT, 0x34};
            case '`': return new int[]{0, 0x35}; case '~': return new int[]{MOD_SHIFT, 0x35};
            case ',': return new int[]{0, 0x36}; case '<': return new int[]{MOD_SHIFT, 0x36};
            case '.': return new int[]{0, 0x37}; case '>': return new int[]{MOD_SHIFT, 0x37};
            case '/': return new int[]{0, 0x38}; case '?': return new int[]{MOD_SHIFT, 0x38};
            default: return null;
        }
    }
}

package com.tclremote.core;

import java.util.HashMap;
import java.util.Map;

/** Same key names the web UI uses (without KEYCODE_), mapped to Android KeyEvent codes. */
public final class KeyCodes {
    private KeyCodes() {}
    private static final Map<String, Integer> M = new HashMap<>();
    static {
        Object[][] t = {
            {"HOME",3},{"BACK",4},{"DPAD_UP",19},{"DPAD_DOWN",20},{"DPAD_LEFT",21},{"DPAD_RIGHT",22},{"DPAD_CENTER",23},
            {"VOLUME_UP",24},{"VOLUME_DOWN",25},{"POWER",26},{"ENTER",66},{"DEL",67},{"MENU",82},{"SEARCH",84},
            {"MEDIA_PLAY_PAUSE",85},{"MEDIA_STOP",86},{"MEDIA_NEXT",87},{"MEDIA_PREVIOUS",88},{"MEDIA_REWIND",89},{"MEDIA_FAST_FORWARD",90},
            {"VOLUME_MUTE",164},{"INFO",165},{"CHANNEL_UP",166},{"CHANNEL_DOWN",167},{"TV",170},{"GUIDE",172},{"SETTINGS",176},{"TV_INPUT",178},
            {"ASSIST",219},{"WAKEUP",224},{"VOICE_ASSIST",231},
            {"TV_INPUT_HDMI_1",243},{"TV_INPUT_HDMI_2",244},{"TV_INPUT_HDMI_3",245},{"TV_INPUT_HDMI_4",246}};
        for (Object[] r : t) M.put((String) r[0], (Integer) r[1]);
        for (int i = 0; i <= 9; i++) M.put(String.valueOf(i), 7 + i);
    }
    /** Returns the Android key code, or -1 if not allowed. */
    public static int of(String name) { Integer v = M.get(name); return v == null ? -1 : v; }
    public static final int DIR_START_LONG = 1, DIR_END_LONG = 2, DIR_SHORT = 3;
}

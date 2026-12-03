package com.tclremote.core;

/** Events from a TV session. Called from background threads. */
public interface TvListener {
    void onSecretNeeded();                        // TV shows a 6-char code
    void onPaired();                              // pairing finished
    void onReady();                               // remote channel is up, keys can be sent
    void onPowered(boolean on);
    void onVolume(int level, int max, boolean muted);
    void onApp(String pkg);
    void onClosed(boolean everReady, String reason); // connection ended (error text may be null)
    void onError(String message);
}

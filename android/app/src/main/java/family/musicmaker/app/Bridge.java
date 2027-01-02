package family.musicmaker.app;

import android.graphics.Color;
import android.util.Base64;
import android.webkit.JavascriptInterface;

/** What the page can ask the app to do. js/native.js is the other end. Keep these working: newer pages may run in an older app. */
final class Bridge {
    private final MainActivity app;
    private final Sharing sharing;
    Bridge(MainActivity app, Sharing sharing) { this.app = app; this.sharing = sharing; }

    @JavascriptInterface public int version() { return BuildConfig.VERSION_CODE; }
    @JavascriptInterface public void keepAwake(boolean on) { app.runOnUiThread(() -> app.keepAwake(on)); }
    @JavascriptInterface public void colour(String hex) {
        String h = hex != null && hex.matches("#[0-9a-fA-F]{3}") ? hex.replaceAll("([0-9a-fA-F])", "$1$1") : hex;
        if (h == null || !h.matches("#[0-9a-fA-F]{6}")) return;
        int c = Color.parseColor(h); app.runOnUiThread(() -> app.colour(c));
    }
    @JavascriptInterface public void sendText(String title, String text) { app.runOnUiThread(() -> sharing.sendText(title, text)); }
    @JavascriptInterface public void fileStart(String name, String type) { sharing.start(name, type); }
    @JavascriptInterface public void filePiece(String base64) { sharing.add(Base64.decode(base64, Base64.DEFAULT)); }
    @JavascriptInterface public void fileDone() { app.runOnUiThread(sharing::done); }
}

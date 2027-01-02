package family.musicmaker.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.util.Collections;

/** One screen: Music Maker's own web files, read from the device and never from the internet. */
public class MainActivity extends Activity {
    // An address Google keeps aside for apps' own files. Songs are stored under it, so it must never change.
    private static final String HOST = "appassets.androidplatform.net", START = "https://" + HOST + "/";
    private static final int ASK_MICROPHONE = 1, ASK_STORAGE = 2;

    private final Handler later = new Handler(Looper.getMainLooper());
    private WebFiles files;
    private Sharing sharing;
    private FrameLayout frame;
    private WebView web;
    private PermissionRequest asking;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setVolumeControlStream(AudioManager.STREAM_MUSIC); // the volume buttons always mean the music
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        files = new WebFiles(this);
        sharing = new Sharing(this);
        frame = new FrameLayout(this);
        setContentView(frame);
        keepClearOfTheEdges();
        colour(getResources().getColor(R.color.ground));
        open();
        files.lookForNewer();
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100); // the same sizes as the website, which is what the screens are laid out for
        web.addJavascriptInterface(new Bridge(this, sharing), "MusicMakerApp");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) { microphone(r); }
        });
        frame.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(START);
    }

    private class Pages extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!"http".equals(u.getScheme()) && !"https".equals(u.getScheme())) return null; // blob: and data: stay inside the page
            WebResourceResponse found = HOST.equals(u.getHost()) ? files.open(u.getPath()) : null;
            return found != null ? found : new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        // Anything that isn't Music Maker opens in the browser, where the device's own rules apply to it.
        @SuppressWarnings("deprecation")
        @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
            if (url.startsWith(START)) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (RuntimeException e) { /* nothing here can open it */ }
            return true;
        }

        @Override public void onPageFinished(WebView v, String url) { later.removeCallbacksAndMessages(null); later.postDelayed(MainActivity.this::checkItStarted, 8000); }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { // ran out of memory: start again, songs are saved
            frame.removeView(v); v.destroy(); if (v == web) web = null;
            if (!isFinishing()) recreate();
            return true;
        }
    }

    /** If newer files turn out not to work here, go back to the ones the app came with. */
    private void checkItStarted() {
        if (web == null) return;
        web.evaluateJavascript("!!document.querySelector('#app > *')", ok -> {
            if ("true".equals(ok) || web == null) return;
            if (files.goBack()) { web.loadUrl(START); return; }
            TextView sorry = new TextView(this);
            sorry.setText(R.string.too_old); sorry.setTextSize(20); sorry.setGravity(Gravity.CENTER); sorry.setTextColor(getResources().getColor(R.color.ink));
            int gap = Math.round(32 * getResources().getDisplayMetrics().density); sorry.setPadding(gap, gap, gap, gap);
            colour(getResources().getColor(R.color.ground)); frame.removeAllViews(); web.destroy(); web = null;
            frame.addView(sorry, new FrameLayout.LayoutParams(-1, -1));
        });
    }

    // ---------------------------------------------------------------- the microphone
    private void microphone(PermissionRequest r) {
        boolean ours = HOST.equals(r.getOrigin().getHost()), sound = false;
        for (String what : r.getResources()) sound |= PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(what);
        if (!ours || !sound) { r.deny(); return; }
        if (has(Manifest.permission.RECORD_AUDIO)) { allow(r); return; }
        if (asking != null) asking.deny();
        asking = r; requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, ASK_MICROPHONE);
    }
    private static void allow(PermissionRequest r) { r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }); }
    private boolean has(String permission) { return Build.VERSION.SDK_INT < 23 || checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED; }

    /** Only Android 9 and older (Fire OS 7 and older) need asking before a file is saved. */
    boolean maySave() {
        if (Build.VERSION.SDK_INT >= 29 || has(Manifest.permission.WRITE_EXTERNAL_STORAGE)) return true;
        requestPermissions(new String[] { Manifest.permission.WRITE_EXTERNAL_STORAGE }, ASK_STORAGE);
        return false;
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] answers) {
        boolean yes = answers.length > 0 && answers[0] == PackageManager.PERMISSION_GRANTED;
        if (code == ASK_MICROPHONE && asking != null) { if (yes) allow(asking); else asking.deny(); asking = null; }
        if (code == ASK_STORAGE) { if (yes) sharing.save(); else sharing.say(R.string.not_saved); }
    }

    // ---------------------------------------------------------------- the edges of the screen
    /** The page's colour runs right to the edges; the page itself stays clear of the clock, the camera and the keyboard. */
    private void keepClearOfTheEdges() {
        if (Build.VERSION.SDK_INT < 30) return; // older Android does this by itself
        getWindow().setDecorFitsSystemWindows(false);
        frame.setOnApplyWindowInsetsListener((v, all) -> {
            Insets i = all.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
    }

    @SuppressWarnings("deprecation")
    void colour(int c) {
        frame.setBackgroundColor(c);
        boolean pale = (Color.red(c) * 299 + Color.green(c) * 587 + Color.blue(c) * 114) / 1000 > 140;
        int looks = 0;
        if (Build.VERSION.SDK_INT >= 23 && pale) looks |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26 && pale) looks |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(looks);
        getWindow().setStatusBarColor(Build.VERSION.SDK_INT >= 23 || !pale ? c : Color.BLACK); // too old for dark writing on a pale strip
        getWindow().setNavigationBarColor(Build.VERSION.SDK_INT >= 26 || !pale ? c : Color.BLACK);
    }
    void keepAwake(boolean on) {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // ---------------------------------------------------------------- coming and going
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() { if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onStart() { super.onStart(); if (web != null) web.onResume(); }
    @Override protected void onStop() { super.onStop(); if (web != null) web.onPause(); } // the page saves the song and stops the music
    @Override protected void onDestroy() {
        later.removeCallbacksAndMessages(null);
        if (web != null) { frame.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }
}

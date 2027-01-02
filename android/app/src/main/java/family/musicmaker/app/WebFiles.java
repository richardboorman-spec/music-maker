package family.musicmaker.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import org.json.JSONObject;

/**
 * Where the page's files come from. The app carries a full set, so it works before it has ever been online. A few
 * times a day it asks GitHub whether the main branch has moved on. If it has, it fetches the whole new set, checks it,
 * and uses it from the next time the app is opened. It asks by the repository's number, which stays the same if the
 * account or the repository is renamed, and which nobody else can take over.
 */
final class WebFiles {
    private static final String TAG = "MusicMaker", SOURCE = "https://api.github.com/repositories/" + BuildConfig.REPO;
    private static final long WAIT = 6 * 3600_000L, BIGGEST = 80_000_000L;
    private static final String[] NEEDED = { "index.html", "style.css", "js/app.js", "js/native.js" };
    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        String[] t = { "html", "text/html", "css", "text/css", "js", "text/javascript", "json", "application/json", "webmanifest", "application/manifest+json", "svg", "image/svg+xml",
            "png", "image/png", "jpg", "image/jpeg", "webp", "image/webp", "woff2", "font/woff2", "mp3", "audio/mpeg", "ogg", "audio/ogg", "wav", "audio/wav", "m4a", "audio/mp4", "txt", "text/plain", "md", "text/plain" };
        for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
    }

    private final Context app;
    private final SharedPreferences notes;
    private final File root;
    private volatile File newer; // null = the files the app came with

    WebFiles(Context c) {
        app = c.getApplicationContext(); notes = app.getSharedPreferences("files", Context.MODE_PRIVATE); root = new File(app.getFilesDir(), "web");
        String sha = notes.getString("sha", null);
        // An updated app can carry newer files than the ones fetched before it was updated.
        if (sha != null && notes.getLong("time", 0) > BuildConfig.WEB_TIME && new File(root, sha).isDirectory()) newer = new File(root, sha);
        File[] all = root.listFiles();
        if (all != null) for (File f : all) if (!f.equals(newer)) wipe(f);
    }

    WebResourceResponse open(String path) {
        String name = path == null || path.equals("/") ? "index.html" : path.substring(1), kind = TYPES.get(name.substring(name.lastIndexOf('.') + 1));
        if (name.contains("..") || kind == null) return null;
        try {
            File from = newer; InputStream in = from != null ? new FileInputStream(new File(from, name)) : app.getAssets().open("web/" + name);
            boolean words = kind.startsWith("text/") || kind.endsWith("json");
            return new WebResourceResponse(kind, words ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), in);
        } catch (IOException e) { return null; }
    }

    /** True if there was something to go back from. */
    boolean goBack() {
        File bad = newer; if (bad == null) return false;
        Log.w(TAG, "Going back to the files the app came with"); newer = null;
        notes.edit().putString("bad", bad.getName()).remove("sha").remove("time").apply(); wipe(bad);
        return true;
    }

    void lookForNewer() {
        long since = System.currentTimeMillis() - notes.getLong("asked", 0);
        if (since > 0 && since < WAIT) return;
        Thread t = new Thread(() -> {
            try { fetchNewer(); } catch (Exception e) { Log.i(TAG, "No newer files this time: " + e); } // offline, or GitHub is busy: try again next time
        });
        t.setPriority(Thread.MIN_PRIORITY); t.start();
    }

    private void fetchNewer() throws Exception {
        ByteArrayOutputStream said = new ByteArrayOutputStream(); get(SOURCE + "/commits/" + BuildConfig.BRANCH, said);
        JSONObject latest = new JSONObject(said.toString("UTF-8")); String sha = latest.getString("sha");
        SimpleDateFormat clock = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.ROOT); clock.setTimeZone(TimeZone.getTimeZone("UTC"));
        long time = clock.parse(latest.getJSONObject("commit").getJSONObject("committer").getString("date")).getTime() / 1000;
        if (!sha.matches("[0-9a-f]{40}")) throw new IOException("odd answer");
        if (time > Math.max(BuildConfig.WEB_TIME, notes.getLong("time", 0)) && !sha.equals(notes.getString("bad", ""))) {
            File zip = new File(app.getCacheDir(), "newer.zip"), half = new File(root, "half");
            try {
                try (OutputStream o = new FileOutputStream(zip)) { get(SOURCE + "/zipball/" + sha, o); }
                wipe(half); unpack(zip, half);
                for (String f : NEEDED) if (!new File(half, f).isFile()) throw new IOException("no " + f);
                File home = new File(root, sha); wipe(home);
                if (!half.renameTo(home)) throw new IOException("couldn't keep it");
                notes.edit().putString("sha", sha).putLong("time", time).commit();
                Log.i(TAG, "Newer files ready for next time: " + sha);
            } finally { zip.delete(); wipe(half); }
        }
        notes.edit().putLong("asked", System.currentTimeMillis()).apply();
    }

    private static void get(String address, OutputStream to) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent", "MusicMaker");
        try {
            if (c.getResponseCode() != 200) throw new IOException("answer " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) { pour(in, to, BIGGEST); }
        } finally { c.disconnect(); }
    }

    private static long pour(InputStream in, OutputStream out, long room) throws IOException {
        byte[] b = new byte[65536]; long sum = 0;
        for (int n; (n = in.read(b)) > 0; ) { sum += n; if (sum > room) throw new IOException("too big"); out.write(b, 0, n); }
        return sum;
    }

    /** Everything in GitHub's zip sits in one folder named after the version. That comes off, and so do the parts that aren't the page. */
    private static void unpack(File zip, File to) throws IOException {
        long room = BIGGEST; String inside = to.getCanonicalPath() + File.separator;
        try (ZipFile z = new ZipFile(zip)) {
            for (Enumeration<? extends ZipEntry> all = z.entries(); all.hasMoreElements(); ) {
                ZipEntry e = all.nextElement(); String name = e.getName().substring(e.getName().indexOf('/') + 1);
                if (e.isDirectory() || name.isEmpty() || name.startsWith(".") || name.startsWith("android/")) continue;
                File f = new File(to, name); if (!f.getCanonicalPath().startsWith(inside)) throw new IOException("odd name");
                f.getParentFile().mkdirs();
                try (InputStream in = z.getInputStream(e); OutputStream o = new FileOutputStream(f)) { room -= pour(in, o, room); }
            }
        }
    }

    private static void wipe(File f) { File[] in = f.listFiles(); if (in != null) for (File x : in) wipe(x); f.delete(); }
}

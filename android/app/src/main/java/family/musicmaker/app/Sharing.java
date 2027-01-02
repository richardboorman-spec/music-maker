package family.musicmaker.app;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.widget.Toast;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/** Sending a song to someone, or keeping its sound file in the device's Music folder. */
final class Sharing {
    private static final String FOLDER = "Music Maker";
    private final MainActivity app;
    private File file;
    private String type;
    private OutputStream out;
    Sharing(MainActivity app) { this.app = app; }

    void say(int words) { app.runOnUiThread(() -> Toast.makeText(app, words, Toast.LENGTH_LONG).show()); }

    void sendText(String title, String text) {
        open(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text));
    }
    private void open(Intent send) {
        try { app.startActivity(Intent.createChooser(send, null).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); }
        catch (RuntimeException e) { say(R.string.nothing_to_send_with); }
    }

    // The sound file arrives from the page in pieces.
    synchronized void start(String name, String kind) {
        close();
        File dir = ShareProvider.folder(app); File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        dir.mkdirs();
        String safe = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "").trim();
        file = new File(dir, safe.isEmpty() || safe.startsWith(".") ? "My song.wav" : safe); type = kind;
        try { out = new FileOutputStream(file); } catch (IOException e) { file = null; }
    }
    synchronized void add(byte[] piece) {
        if (out == null) return;
        try { out.write(piece); } catch (IOException e) { close(); file = null; } // full up
    }
    private void close() { if (out != null) try { out.close(); } catch (IOException e) { file = null; } out = null; }

    void done() {
        synchronized (this) { close(); }
        if (file == null) { say(R.string.not_saved); return; }
        if (app.isFinishing()) return;
        new AlertDialog.Builder(app).setTitle(file.getName())
            .setItems(new CharSequence[] { app.getString(R.string.save), app.getString(R.string.send) }, (d, which) -> { if (which == 1) send(); else if (app.maySave()) save(); })
            .show();
    }

    private void send() {
        Uri uri = ShareProvider.address(file);
        Intent send = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri(null, uri));
        open(send);
    }

    void save() {
        File from = file; String kind = type;
        if (from == null) return;
        new Thread(() -> say(keep(from, kind) ? R.string.saved : R.string.not_saved)).start();
    }
    @SuppressWarnings("deprecation")
    private boolean keep(File from, String kind) {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentResolver r = app.getContentResolver(); ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, from.getName()); v.put(MediaStore.MediaColumns.MIME_TYPE, kind);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_MUSIC + "/" + FOLDER); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri to = null;
            try {
                to = r.insert(MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
                try (OutputStream o = r.openOutputStream(to)) { copy(from, o); }
                v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); r.update(to, v, null, null);
                return true;
            } catch (IOException | RuntimeException e) { if (to != null) r.delete(to, null, null); return false; }
        }
        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MUSIC), FOLDER);
        String name = from.getName(); int dot = name.lastIndexOf('.'); if (dot < 1) dot = name.length();
        dir.mkdirs(); File to = new File(dir, name);
        for (int n = 1; to.exists(); n++) to = new File(dir, name.substring(0, dot) + " (" + n + ")" + name.substring(dot));
        try (OutputStream o = new FileOutputStream(to)) { copy(from, o); } catch (IOException | RuntimeException e) { to.delete(); return false; }
        MediaScannerConnection.scanFile(app, new String[] { to.getPath() }, new String[] { kind }, null);
        return true;
    }
    static void copy(File from, OutputStream o) throws IOException {
        try (InputStream i = new FileInputStream(from)) { byte[] b = new byte[65536]; for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n); }
    }
}

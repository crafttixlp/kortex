package at.stammtisch.app;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.MutableContextWrapper;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.*;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.util.Log;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.KeyStore;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONArray;
import org.json.JSONObject;

/** Eine einzige WebView fuer Oberflaeche und Hintergrund: dieselbe Logik laeuft auch ohne sichtbare App. */
public class Engine {
    static final String TAG = "Stammtisch";
    private static Engine inst;
    static synchronized Engine get(Context c) {
        if (inst == null) inst = new Engine(c.getApplicationContext());
        return inst;
    }

    final Context app;
    final Handler main = new Handler(Looper.getMainLooper());
    final ExecutorService pool = Executors.newCachedThreadPool();
    final List<String> queue = new ArrayList<String>();
    MutableContextWrapper ctx;
    WebView web;
    MainActivity act;
    boolean ready;
    volatile boolean visible;

    private Engine(Context c) { app = c; }

    static String q(String s) { return JSONObject.quote(s).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"); }

    WebView web() {
        if (web != null) return web;
        ready = false;
        ctx = new MutableContextWrapper(act != null ? act : app);
        final WebView w = new WebView(ctx);
        web = w;
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setTextZoom(Math.round(100 * app.getResources().getConfiguration().fontScale));
        w.setBackgroundColor(0);
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setVerticalScrollBarEnabled(false);
        w.addJavascriptInterface(new Bridge(), "N");
        w.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith("https://") || url.startsWith("http://")) try {
                    app.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (Exception e) { Log.w(TAG, e); }
                return true;
            }
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                if (v.getParent() != null) ((ViewGroup) v.getParent()).removeView(v);
                v.destroy();
                if (web == v) { web = null; ready = false; }
                if (act != null && visible) act.recreate();
                return true;
            }
        });
        w.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (act == null) return false;
                if (act.picker != null) act.picker.onReceiveValue(null);
                act.picker = cb;
                String[] t = p.getAcceptTypes();
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(t != null && t.length > 0 && t[0].startsWith("image") ? "image/*" : "*/*");
                try { act.startActivityForResult(i, MainActivity.PICK); }
                catch (Exception e) { act.picker = null; cb.onReceiveValue(null); }
                return true;
            }
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                Log.d(TAG, m.message() + " @" + m.lineNumber());
                return true;
            }
        });
        w.loadUrl("file:///android_asset/index.html");
        return w;
    }

    void activity(MainActivity a) { act = a; if (ctx != null) ctx.setBaseContext(a); }
    void release(MainActivity a) { if (act == a) { act = null; if (ctx != null) ctx.setBaseContext(app); } }

    /** Fuehrt JS aus, sobald die Seite bereit ist. */
    void js(final String code) {
        main.post(new Runnable() { public void run() {
            web();
            if (ready) web.evaluateJavascript(code, null);
            else if (queue.size() < 200 && !(code.equals("poke()") && queue.contains(code))) queue.add(code);
        }});
    }

    File file(String k) {
        File d = new File(app.getFilesDir(), "db");
        d.mkdirs();
        return new File(d, k.replaceAll("[^A-Za-z0-9_-]", "_"));
    }
    synchronized String read(String k) {
        File f = file(k);
        if (!f.exists()) return null;
        try {
            FileInputStream in = new FileInputStream(f);
            try { return slurp(in); } finally { in.close(); }
        } catch (IOException e) { Log.e(TAG, "read", e); return null; }
    }
    synchronized boolean write(String k, String v) {
        File f = file(k), t = new File(f.getPath() + ".tmp");
        try {
            FileOutputStream o = new FileOutputStream(t);
            try { o.write(v.getBytes("UTF-8")); o.getFD().sync(); } finally { o.close(); }
            return t.renameTo(f);
        } catch (IOException e) { Log.e(TAG, "write", e); return false; }
    }
    static String slurp(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        return b.toString("UTF-8");
    }

    // ---- API-Keys verschluesselt im Android Keystore ----
    SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (!ks.containsAlias("k")) {
            KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            g.init(new KeyGenParameterSpec.Builder("k", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            g.generateKey();
        }
        return (SecretKey) ks.getKey("k", null);
    }
    SharedPreferences sec() { return app.getSharedPreferences("sec", 0); }

    boolean perm() {
        return Build.VERSION.SDK_INT < 33 || app.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == 0;
    }
    boolean isDark() {
        Configuration c = (act != null ? act : app).getResources().getConfiguration();
        return (c.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    Bitmap avatar(String dataUrl, String name, String color) {
        int n = 192;
        Bitmap out = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        Bitmap src = null;
        try {
            if (dataUrl != null && dataUrl.startsWith("data:")) {
                byte[] b = Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), 0);
                src = BitmapFactory.decodeByteArray(b, 0, b.length);
            }
        } catch (Exception e) { Log.w(TAG, e); }
        if (src != null) {
            BitmapShader sh = new BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            Matrix m = new Matrix();
            m.setScale(n / (float) src.getWidth(), n / (float) src.getHeight());
            sh.setLocalMatrix(m);
            p.setShader(sh);
            c.drawCircle(n / 2f, n / 2f, n / 2f, p);
        } else {
            try { p.setColor(Color.parseColor(color)); } catch (Exception e) { p.setColor(0xff3c6e7a); }
            c.drawCircle(n / 2f, n / 2f, n / 2f, p);
            p.setColor(Color.WHITE);
            p.setTextSize(n * 0.45f);
            p.setTextAlign(Paint.Align.CENTER);
            String l = name == null || name.isEmpty() ? "?" : name.substring(0, name.offsetByCodePoints(0, 1)).toUpperCase();
            c.drawText(l, n / 2f, n / 2f - (p.ascent() + p.descent()) / 2, p);
        }
        return out;
    }

    // API > 23 per Reflection, da gegen das freie android-23-SDK gebaut wird
    void channel(NotificationManager nm) throws Exception {
        Class<?> k = Class.forName("android.app.NotificationChannel");
        Object ch = k.getConstructor(String.class, CharSequence.class, int.class).newInstance("msg", "Nachrichten", 4);
        k.getMethod("enableVibration", boolean.class).invoke(ch, true);
        NotificationManager.class.getMethod("createNotificationChannel", k).invoke(nm, ch);
    }

    void note(String json) throws Exception {
        if (!perm()) return;
        JSONObject o = new JSONObject(json);
        String chat = o.getString("chat"), title = o.getString("title");
        NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        channel(nm);
        int id = chat.hashCode();
        Notification.Builder b = Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(app, "msg");
        Class<?> k = Class.forName("android.app.Notification$MessagingStyle");
        Object st = k.getConstructor(CharSequence.class).newInstance("Du");
        if (o.optBoolean("group")) {
            k.getMethod("setConversationTitle", CharSequence.class).invoke(st, title);
            if (Build.VERSION.SDK_INT >= 28) k.getMethod("setGroupConversation", boolean.class).invoke(st, true);
        }
        java.lang.reflect.Method add = k.getMethod("addMessage", CharSequence.class, long.class, CharSequence.class);
        JSONArray a = o.getJSONArray("msgs");
        String last = "";
        for (int i = 0; i < a.length(); i++) {
            JSONObject m = a.getJSONObject(i);
            last = m.getString("text");
            add.invoke(st, last, m.getLong("at"), m.isNull("name") ? null : m.getString("name"));
        }
        Intent open = new Intent(app, MainActivity.class).setAction("chat" + chat).putExtra("chat", chat)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Intent rep = new Intent(app, Wake.class).setAction("reply" + chat).putExtra("reply", chat);
        Notification.Action ac = new Notification.Action.Builder(R.drawable.note, "Antworten",
                PendingIntent.getBroadcast(app, id, rep, PendingIntent.FLAG_UPDATE_CURRENT | Wake.MUTABLE))
            .addRemoteInput(new RemoteInput.Builder("text").setLabel("Nachricht").build()).build();
        b.setSmallIcon(R.drawable.note).setLargeIcon(avatar(o.optString("img", null), title, o.optString("color")))
            .setContentTitle(title).setContentText(last).setStyle((Notification.Style) st)
            .setColor(0xffb97a0c).setAutoCancel(true).setShowWhen(true).setOnlyAlertOnce(o.optBoolean("silent"))
            .setCategory(Notification.CATEGORY_MESSAGE)
            .setContentIntent(PendingIntent.getActivity(app, id, open, PendingIntent.FLAG_UPDATE_CURRENT | Wake.IMMUTABLE))
            .addAction(ac);
        nm.notify(id, b.build());
    }

    class Bridge {
        @JavascriptInterface public void ready() {
            main.post(new Runnable() { public void run() {
                if (web == null) return;
                ready = true;
                List<String> l = new ArrayList<String>(queue);
                queue.clear();
                for (String s : l) web.evaluateJavascript(s, null);
                try { Wake.periodic(app); } catch (Exception e) { Log.w(TAG, e); }
            }});
        }
        @JavascriptInterface public String load(String k) { return read(k); }
        @JavascriptInterface public boolean save(String k, String v) { return write(k, v); }
        @JavascriptInterface public void del(String k) { file(k).delete(); }
        @JavascriptInterface public String takeInbox() {
            synchronized (Engine.class) { String s = read("inbox"); file("inbox").delete(); return s; }
        }
        @JavascriptInterface public boolean setKey(String k, String v) {
            try {
                if (v == null || v.isEmpty()) { sec().edit().remove(k).apply(); return true; }
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.ENCRYPT_MODE, key());
                byte[] iv = c.getIV(), ct = c.doFinal(v.getBytes("UTF-8"));
                sec().edit().putString(k, Base64.encodeToString(iv, 2) + ":" + Base64.encodeToString(ct, 2)).apply();
                return true;
            } catch (Exception e) { Log.e(TAG, "setKey", e); return false; }
        }
        @JavascriptInterface public String getKey(String k) {
            try {
                String s = sec().getString(k, null);
                if (s == null) return "";
                String[] p = s.split(":");
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], 2)));
                return new String(c.doFinal(Base64.decode(p[1], 2)), "UTF-8");
            } catch (Exception e) { Log.e(TAG, "getKey", e); return ""; }
        }
        @JavascriptInterface public void http(final String id, final String method, final String url, final String headers, final String body) {
            pool.execute(new Runnable() { public void run() {
                int code = 0;
                String text;
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setInstanceFollowRedirects(false); // Key nie an fremde Hosts weiterreichen
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(120000);
                    c.setRequestMethod(method);
                    JSONObject h = new JSONObject(headers);
                    for (Iterator<String> it = h.keys(); it.hasNext(); ) { String n = it.next(); c.setRequestProperty(n, h.getString(n)); }
                    if (body != null && !body.isEmpty()) {
                        c.setDoOutput(true);
                        OutputStream o = c.getOutputStream();
                        o.write(body.getBytes("UTF-8"));
                        o.close();
                    }
                    code = c.getResponseCode();
                    InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                    text = in == null ? "" : slurp(in);
                } catch (Exception e) { code = 0; text = String.valueOf(e.getMessage()); }
                finally { if (c != null) c.disconnect(); }
                js("_http(" + q(id) + "," + code + "," + q(text) + ")");
            }});
        }
        @JavascriptInterface public void schedule(double at) {
            try { Wake.alarm(app, (long) at); } catch (Exception e) { Log.e(TAG, "alarm", e); }
        }
        @JavascriptInterface public void startJob() {
            try { Wake.job(app); } catch (Exception e) { Log.e(TAG, "job", e); }
        }
        @JavascriptInterface public void idle() {
            main.post(new Runnable() { public void run() { if (TickJob.self != null) TickJob.self.finishAll(); }});
        }
        @JavascriptInterface public void notify(String json) {
            try { note(json); } catch (Exception e) { Log.e(TAG, "notify", e); }
        }
        @JavascriptInterface public void unnotify(String chat) {
            ((NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(chat.hashCode());
        }
        @JavascriptInterface public boolean visible() { return visible; }
        @JavascriptInterface public boolean dark() { return isDark(); }
        @JavascriptInterface public boolean notifOk() {
            return perm();
        }
        @JavascriptInterface public void askNotif() {
            main.post(new Runnable() { public void run() {
                if (act == null || perm()) return;
                boolean asked = sec().getBoolean("asked", false);
                if (asked && !act.shouldShowRequestPermissionRationale("android.permission.POST_NOTIFICATIONS"))
                    go(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", app.getPackageName()));
                else {
                    sec().edit().putBoolean("asked", true).apply();
                    act.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 5);
                }
            }});
        }
        @JavascriptInterface public boolean batteryOk() {
            return ((PowerManager) app.getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(app.getPackageName());
        }
        @JavascriptInterface public void askBattery() {
            main.post(new Runnable() { public void run() {
                go(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + app.getPackageName())));
            }});
        }
        void go(Intent i) { try { if (act != null) act.startActivity(i); } catch (Exception e) { Log.w(TAG, e); } }
        @JavascriptInterface public void export(final String name, final String text) {
            main.post(new Runnable() { public void run() { if (act != null) act.save(name, text); }});
        }
        @JavascriptInterface public void copy(final String t) {
            main.post(new Runnable() { public void run() {
                ((ClipboardManager) app.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Nachricht", t));
            }});
        }
        @JavascriptInterface public void haptic() {
            main.post(new Runnable() { public void run() { if (web != null) web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); }});
        }
        @JavascriptInterface public void bars(final String top, final String bottom, final boolean light) {
            main.post(new Runnable() { public void run() {
                if (act == null) return;
                android.view.Window w = act.getWindow();
                w.setStatusBarColor(Color.parseColor(top));
                w.setNavigationBarColor(Color.parseColor(bottom));
                w.getDecorView().setSystemUiVisibility(light ? 0x2000 | 0x10 : 0);
                act.root.setBackgroundColor(Color.parseColor(bottom));
            }});
        }
    }
}

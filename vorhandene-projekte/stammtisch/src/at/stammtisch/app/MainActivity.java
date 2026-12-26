package at.stammtisch.app;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.widget.FrameLayout;
import java.io.OutputStream;

public class MainActivity extends Activity {
    static final int PICK = 1, SAVE = 2;
    ValueCallback<Uri[]> picker;
    String toSave;
    FrameLayout root;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        root = new FrameLayout(this);
        setContentView(root);
        attach();
        handle(getIntent());
    }

    void attach() {
        Engine e = Engine.get(this);
        WebView w = e.web();
        if (w.getParent() != null) ((ViewGroup) w.getParent()).removeView(w);
        e.activity(this);
        root.addView(w, new FrameLayout.LayoutParams(-1, -1));
    }

    void handle(Intent i) {
        String c = i == null ? null : i.getStringExtra("chat");
        if (c != null) { i.removeExtra("chat"); Engine.get(this).js("openChat(" + Engine.q(c) + ")"); }
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); handle(i); }
    @Override protected void onStart() {
        super.onStart();
        Engine e = Engine.get(this);
        if (e.web().getParent() != root) attach();
        e.visible = true;
        e.js("onShow()");
    }
    @Override protected void onStop() {
        super.onStop();
        Engine e = Engine.get(this);
        e.visible = false;
        e.js("onHide()");
    }
    @Override protected void onDestroy() {
        root.removeAllViews();
        Engine.get(this).release(this);
        super.onDestroy();
    }
    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        Engine.get(this).js("theme()");
    }
    @Override public void onBackPressed() {
        Engine.get(this).web().evaluateJavascript("onBack()", new ValueCallback<String>() {
            public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }
    @Override public void onRequestPermissionsResult(int r, String[] p, int[] g) {
        Engine.get(this).js("onPerm()");
    }

    void save(String name, String text) {
        toSave = text;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/json");
        i.putExtra(Intent.EXTRA_TITLE, name);
        try { startActivityForResult(i, SAVE); }
        catch (Exception e) { Engine.get(this).js("toast('Keine App zum Speichern gefunden')"); }
    }

    @Override protected void onActivityResult(int req, int res, Intent d) {
        Uri u = res == RESULT_OK && d != null ? d.getData() : null;
        if (req == PICK && picker != null) {
            picker.onReceiveValue(u == null ? null : new Uri[]{u});
            picker = null;
        } else if (req == SAVE && u != null && toSave != null) {
            String msg = "Backup gespeichert";
            try {
                OutputStream o = getContentResolver().openOutputStream(u);
                o.write(toSave.getBytes("UTF-8"));
                o.close();
            } catch (Exception e) { msg = "Speichern fehlgeschlagen"; }
            toSave = null;
            Engine.get(this).js("toast(" + Engine.q(msg) + ")");
        }
    }
}

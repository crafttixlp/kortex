package at.stammtisch.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import org.json.JSONArray;
import org.json.JSONObject;

/** Wecker, Neustart und Direktantwort aus der Benachrichtigung. */
public class Wake extends BroadcastReceiver {
    static final int IMMUTABLE = 1 << 26, MUTABLE = Build.VERSION.SDK_INT >= 31 ? 1 << 25 : 0;

    @Override public void onReceive(Context c, Intent i) {
        String chat = i.getStringExtra("reply");
        if (chat != null) {
            Bundle b = RemoteInput.getResultsFromIntent(i);
            CharSequence t = b == null ? null : b.getCharSequence("text");
            if (t != null) try {
                Engine e = Engine.get(c);
                synchronized (Engine.class) {
                    String old = e.read("inbox");
                    JSONArray a = old == null ? new JSONArray() : new JSONArray(old);
                    a.put(new JSONObject().put("chat", chat).put("text", t.toString()));
                    e.write("inbox", a.toString());
                }
                e.js("inbox()");
            } catch (Exception x) { android.util.Log.e("Stammtisch", "inbox", x); }
        }
        job(c);
    }

    static void alarm(Context c, long at) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, Wake.class).setAction("tick"), PendingIntent.FLAG_UPDATE_CURRENT | IMMUTABLE);
        if (at <= 0) am.cancel(p); else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
    }

    static void job(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        ComponentName n = new ComponentName(c, TickJob.class);
        int r = 0;
        if (Build.VERSION.SDK_INT >= 31) try {
            JobInfo.Builder b = new JobInfo.Builder(1, n).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
            JobInfo.Builder.class.getMethod("setExpedited", boolean.class).invoke(b, true);
            r = js.schedule(b.build());
        } catch (Exception e) { r = 0; }
        if (r != JobScheduler.RESULT_SUCCESS)
            js.schedule(new JobInfo.Builder(1, n).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setOverrideDeadline(60000).build());
    }

    /** Sicherheitsnetz, falls ein Wecker vom System verschluckt wird. */
    static void periodic(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        for (JobInfo j : js.getAllPendingJobs()) if (j.getId() == 2) return;
        js.schedule(new JobInfo.Builder(2, new ComponentName(c, TickJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(30 * 60000L).setPersisted(true).build());
    }
}

package at.stammtisch.app;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.os.Handler;
import android.os.Looper;
import java.util.ArrayList;
import java.util.List;

/** Haelt den Prozess wach, solange Personen im Hintergrund noch etwas schreiben. */
public class TickJob extends JobService {
    static TickJob self;
    final List<JobParameters> open = new ArrayList<JobParameters>();
    final Handler h = new Handler(Looper.getMainLooper());
    long started;
    final Runnable poke = new Runnable() {
        public void run() {
            if (open.isEmpty()) return;
            if (System.currentTimeMillis() - started > 8 * 60000L) { finishAll(); return; }
            Engine.get(TickJob.this).js("poke()");
            h.postDelayed(this, 700);
        }
    };

    @Override public boolean onStartJob(JobParameters p) {
        self = this;
        if (open.isEmpty()) started = System.currentTimeMillis();
        open.add(p);
        Engine.get(this).js("bgRun()");
        h.removeCallbacks(poke);
        h.postDelayed(poke, 700);
        return true;
    }

    void finishAll() {
        h.removeCallbacks(poke);
        List<JobParameters> l = new ArrayList<JobParameters>(open);
        open.clear();
        for (JobParameters p : l) jobFinished(p, false);
    }

    @Override public boolean onStopJob(JobParameters p) {
        for (int i = open.size() - 1; i >= 0; i--) if (open.get(i).getJobId() == p.getJobId()) open.remove(i);
        Engine.get(this).js("flush()");
        Wake.alarm(this, System.currentTimeMillis() + 5 * 60000L);
        return false;
    }
    @Override public void onDestroy() { if (self == this) self = null; super.onDestroy(); }
}

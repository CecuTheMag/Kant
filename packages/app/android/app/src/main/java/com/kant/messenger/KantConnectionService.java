package com.kant.messenger;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

/**
 * Keeps Kant reachable while the app is not on screen.
 *
 * The libp2p node lives in the WebView's JavaScript context, so it is only alive
 * for as long as the app's process is. Without a foreground service Android is
 * free to freeze or kill a backgrounded process within seconds, which drops the
 * relay WebSocket and the circuit reservation with it — the user goes offline
 * without ever being told, and inbound messages fall back to the FCM wake path
 * that can only say "something arrived".
 *
 * A foreground service is the one documented way to say "this process is doing
 * something the user asked for, leave it running". The ongoing notification is
 * not decoration: Android requires it, and it is also the honest disclosure that
 * a network connection is being held open. The Stop action makes that revocable
 * in one tap, which is the difference between a background connection the user
 * controls and one that merely happens to them.
 *
 * This does NOT survive the app being swiped out of Recents: that destroys the
 * Activity and with it the WebView, so the node is gone regardless of what this
 * service does. {@code START_NOT_STICKY} is therefore deliberate — resurrecting
 * a service whose only job is to protect a connection that no longer exists
 * would leave a notification claiming "Connected" over a dead node.
 */
public class KantConnectionService extends Service {

    static final String ACTION_START  = "com.kant.messenger.action.CONNECTION_START";
    static final String ACTION_UPDATE = "com.kant.messenger.action.CONNECTION_UPDATE";

    /**
     * Programmatic stop: the web layer has already torn the node down and just
     * wants the service gone.
     */
    static final String ACTION_STOP = "com.kant.messenger.action.CONNECTION_STOP";

    /**
     * The user tapped Stop on the notification. Distinct from ACTION_STOP
     * because only this one notifies the web layer — the JS handler responds by
     * disconnecting, which itself calls stop(), and a single shared action would
     * make that re-enter this method and fire the listener again on every pass.
     */
    static final String ACTION_USER_STOP = "com.kant.messenger.action.CONNECTION_USER_STOP";

    /**
     * The user swiped the ongoing notification away. Android 14+ allows that for
     * foreground services. The service keeps running; this only records that the
     * person chose to hide it, so cosmetic status updates stop re-posting it.
     */
    static final String ACTION_DISMISSED = "com.kant.messenger.action.CONNECTION_DISMISSED";

    /**
     * The keep-alive alarm fired. See {@link #scheduleKeepAlive}.
     */
    static final String ACTION_TICK = "com.kant.messenger.action.CONNECTION_TICK";

    static final String EXTRA_STATUS = "status";
    static final String EXTRA_CONNECTED = "connected";

    private static final String CHANNEL_ID   = "kant_connection";
    private static final String CHANNEL_NAME = "Background connection";
    private static final int    NOTIFICATION_ID = 0x4B414E54; // "KANT"

    /** Mirrors the foreground state so the plugin can answer isRunning() cheaply. */
    private static volatile boolean running = false;

    /**
     * Whether the web layer reports a live relay link right now. Together with
     * {@link #running} it answers "will a message reach this app without help?",
     * which is what decides whether an FCM wake needs a notification at all.
     */
    private static volatile boolean connected = false;

    /**
     * The person swiped the notification away. While true, label changes
     * ("Connecting…" ↔ "Connected") must not bring it back: re-posting it on
     * every reconnect is exactly the "I removed it and it came back" nagging.
     * Reset whenever the service is (re)started on purpose.
     */
    private static volatile boolean dismissedByUser = false;

    /**
     * How often the service wakes the app to check that its relay link is alive.
     *
     * Holding the process in the foreground does not keep the CPU awake: with the
     * screen off the phone sleeps between network events. A dropped relay link
     * wakes it just long enough to log "lost", and then the reconnect timers (3 s,
     * 2 s, the heartbeat) never get to run — the app stayed offline, silently,
     * until the screen was turned on. An alarm every 45 s guarantees a moment to
     * notice and repair it, so a lost link is back within about a minute, not
     * "whenever the user next looks at the phone".
     */
    private static final long KEEP_ALIVE_INTERVAL_MS = 45_000L;

    /** Long enough for a full reconnect (stop, 2 s pause, dial, reservation). */
    private static final long KEEP_ALIVE_LOCK_MS = 40_000L;

    private static PowerManager.WakeLock keepAliveLock = null;

    /** Invoked on every tick; the web layer re-checks its relay link. */
    private static volatile Runnable tickListener = null;

    static void setTickListener(Runnable listener) { tickListener = listener; }

    /**
     * Invoked when the user taps Stop. The web layer registers this so it can
     * shut the libp2p node down cleanly instead of having the socket yanked.
     */
    private static volatile Runnable stopListener = null;

    static boolean isRunning() { return running; }

    /** The process is held alive AND its relay connection is up. */
    static boolean isConnected() { return running && connected; }

    static void setStopListener(Runnable listener) { stopListener = listener; }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        final String action = intent != null && intent.getAction() != null
                ? intent.getAction()
                : ACTION_START;

        if (ACTION_DISMISSED.equals(action)) {
            dismissedByUser = true;
            return START_NOT_STICKY;
        }

        if (ACTION_TICK.equals(action)) {
            android.util.Log.i("KantKeepAlive", "tick running=" + running + " listener=" + (tickListener != null));
            if (!running) { cancelKeepAlive(this); return START_NOT_STICKY; }
            acquireKeepAliveLock(this);
            final Runnable listener = tickListener;
            if (listener != null) {
                try { listener.run(); } catch (Throwable t) {
                    android.util.Log.w("KantKeepAlive", "listener failed: " + t);
                }
            }
            scheduleKeepAlive(this);
            return START_NOT_STICKY;
        }

        if (ACTION_STOP.equals(action) || ACTION_USER_STOP.equals(action)) {
            // Only a tap on the notification asks the web layer to disconnect.
            // A stop that came *from* the web layer must not call back into it:
            // its handler disconnects, which calls stop() again, which would
            // re-enter here. stopSelf() only ends the service, so the process
            // stays alive long enough for the handler to finish.
            if (ACTION_USER_STOP.equals(action)) {
                final Runnable listener = stopListener;
                if (listener != null) {
                    try { listener.run(); } catch (Throwable ignored) { /* stop must not fail */ }
                }
            }
            running = false;
            connected = false;
            dismissedByUser = false;
            cancelKeepAlive(this);
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }

        final String status = intent != null ? intent.getStringExtra(EXTRA_STATUS) : null;
        if (intent != null && intent.hasExtra(EXTRA_CONNECTED)) {
            connected = intent.getBooleanExtra(EXTRA_CONNECTED, false);
        }

        if (ACTION_UPDATE.equals(action) && running) {
            // The person hid the notification: the label is cosmetic, so leave it
            // hidden (the connected flag above is still kept current).
            if (dismissedByUser) return START_NOT_STICKY;
            // Already in the foreground — just repaint the text. Calling
            // startForeground again would work but re-triggers the FGS timing
            // checks on Android 14 for no benefit.
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.notify(NOTIFICATION_ID, buildNotification(status));
            return START_NOT_STICKY;
        }

        dismissedByUser = false; // a deliberate (re)start shows it again
        createChannel();
        int type = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            type = ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC;
        }
        ServiceCompat.startForeground(this, NOTIFICATION_ID, buildNotification(status), type);
        running = true;
        scheduleKeepAlive(this);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        connected = false;
        cancelKeepAlive(this);
        super.onDestroy();
    }

    /**
     * The task being swiped away destroys the WebView, so the node this service
     * exists to protect is already gone. Clear the notification rather than
     * leave one behind that claims a connection nobody is holding.
     */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        running = false;
        connected = false;
        cancelKeepAlive(this);
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        // LOW, not DEFAULT: this notification is a permanent fixture. It must be
        // silent and must not interrupt — the message channel is where alerts
        // belong.
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, CHANNEL_NAME, NotificationManager.IMPORTANCE_LOW);
        channel.setDescription("Shows that Kant is holding its relay connection open");
        channel.setShowBadge(false);
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) nm.createNotificationChannel(channel);
    }

    private Notification buildNotification(String status) {
        final String text = status == null || status.isEmpty()
                ? "Running in the background"
                : status;

        Intent stopIntent = new Intent(this, KantConnectionService.class).setAction(ACTION_USER_STOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent stopPending = PendingIntent.getService(this, 1, stopIntent, flags);
        Intent dismissIntent = new Intent(this, KantConnectionService.class).setAction(ACTION_DISMISSED);
        PendingIntent dismissPending = PendingIntent.getService(this, 2, dismissIntent, flags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Kant")
                .setContentText(text)
                .setContentIntent(KantNotifications.contentIntent(this))
                .setDeleteIntent(dismissPending)
                .setOngoing(true)
                .setSilent(true)
                .setShowWhen(false)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                // Visible on the lock screen but without the status text, which
                // would otherwise leak connection state to anyone glancing at it.
                .setVisibility(NotificationCompat.VISIBILITY_SECRET)
                .addAction(0, "Stop", stopPending)
                .build();
    }


    private static PendingIntent tickIntent(Context context) {
        Intent intent = new Intent(context, KantConnectionService.class).setAction(ACTION_TICK);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getService(context, 3, intent, flags);
    }

    /**
     * Arm the next keep-alive. setAndAllowWhileIdle fires even in light Doze and
     * needs no special permission; unlike an exact alarm it may drift, which is
     * fine — the point is a regular chance to notice a dead link, not precision.
     */
    static void scheduleKeepAlive(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long at = SystemClock.elapsedRealtime() + KEEP_ALIVE_INTERVAL_MS;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, tickIntent(context));
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, tickIntent(context));
            }
            android.util.Log.i("KantKeepAlive", "armed for +" + (KEEP_ALIVE_INTERVAL_MS / 1000) + "s");
        } catch (RuntimeException e) {
            // A reliability aid, never a reason to fail — but never silent either.
            android.util.Log.w("KantKeepAlive", "could not arm: " + e);
        }
    }

    static void cancelKeepAlive(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(tickIntent(context));
        releaseKeepAliveLock();
    }

    /** Keep the CPU up for one reconnect attempt; always time-limited. */
    private static synchronized void acquireKeepAliveLock(Context context) {
        try {
            if (keepAliveLock == null) {
                PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
                if (pm == null) return;
                keepAliveLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Kant:keepalive");
                keepAliveLock.setReferenceCounted(false);
            }
            keepAliveLock.acquire(KEEP_ALIVE_LOCK_MS);
            android.util.Log.i("KantKeepAlive", "wake lock held for up to " + (KEEP_ALIVE_LOCK_MS / 1000) + "s");
        } catch (RuntimeException e) {
            android.util.Log.w("KantKeepAlive", "no wake lock: " + e);
        }
    }

    /**
     * The web layer reports its link is healthy: nothing left to protect, so let
     * the CPU sleep again instead of holding it for the rest of the window.
     */
    static synchronized void releaseKeepAliveLock() {
        try {
            if (keepAliveLock != null && keepAliveLock.isHeld()) {
                keepAliveLock.release();
                android.util.Log.i("KantKeepAlive", "wake lock released (link healthy)");
            }
        } catch (RuntimeException ignored) { /* already released */ }
    }

    /** Start or update the service from anywhere that has a Context. */
    static void send(Context context, String action, String status, boolean connected) {
        Intent intent = new Intent(context, KantConnectionService.class)
                .setAction(action)
                .putExtra(EXTRA_STATUS, status)
                .putExtra(EXTRA_CONNECTED, connected);
        final boolean stopping = ACTION_STOP.equals(action) || ACTION_USER_STOP.equals(action);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !stopping) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }
}

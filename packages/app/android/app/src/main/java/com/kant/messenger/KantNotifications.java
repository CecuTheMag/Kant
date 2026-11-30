package com.kant.messenger;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;

/**
 * Shared notification plumbing.
 *
 * Two different things raise notifications on Android and they must agree on the
 * channel, or the user ends up with two entries in system settings and silencing
 * one does nothing to the other:
 *
 *   • {@link KantMessagingService} — an FCM wake arrived while the app was not
 *     reachable, so all we can say is "something is waiting".
 *   • {@link KantNotificationsPlugin} — the app is running and has already
 *     decrypted a real message, so it can name the sender.
 *
 * Message content only ever reaches here from the second path. The FCM payload
 * never carries plaintext.
 */
final class KantNotifications {

    static final String CHANNEL_ID   = "kant_messages";
    static final String CHANNEL_NAME = "Messages";

    /**
     * The one generic "something is waiting" notification. A fixed id, so a
     * second wake replaces it instead of stacking, and so the app can take it
     * down again the moment it is connected and has the real messages.
     */
    static final int WAKE_ID = 1001;

    /**
     * Whether Kant's UI is on screen (set by MainActivity). A wake that arrives
     * while the app is open must not raise a notification on top of it.
     */
    private static volatile boolean appInForeground = false;

    static void setAppInForeground(boolean foreground) { appInForeground = foreground; }

    static boolean isAppInForeground() { return appInForeground; }

    private KantNotifications() {}

    static void createChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, CHANNEL_NAME, NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Kant incoming message notifications");
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm != null) nm.createNotificationChannel(channel);
    }

    /** Tapping any Kant notification reopens the existing task rather than a new one. */
    static PendingIntent contentIntent(Context context) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(context, 0, intent, flags);
    }

    /**
     * A message from `title` (a conversation). Messages from one person stack in
     * a single notification instead of each replacing the last, so three messages
     * that arrive together read as three lines, not as only the newest one.
     *
     * The stack is whatever Android is still showing for this id: if the user
     * swiped the notification away or opened the chat, nothing is showing and the
     * next message starts a fresh one. No state of our own that could go stale
     * and bring old lines back.
     */
    static void show(Context context, int id, String title, String body) {
        createChannel(context);
        NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);

        NotificationCompat.MessagingStyle style = null;
        if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                for (StatusBarNotification active : nm.getActiveNotifications()) {
                    if (active.getId() == id) {
                        style = NotificationCompat.MessagingStyle
                                .extractMessagingStyleFromNotification(active.getNotification());
                        break;
                    }
                }
            } catch (RuntimeException ignored) { /* start a fresh stack */ }
        }
        Person me = new Person.Builder().setName("You").build();
        Person from = new Person.Builder().setName(title).setKey(String.valueOf(id)).build();
        if (style == null) style = new NotificationCompat.MessagingStyle(me);
        style.addMessage(body, System.currentTimeMillis(), from);

        NotificationCompat.Builder builder = baseBuilder(context, title, body, false)
                .setStyle(style)
                .setShortcutId(String.valueOf(id));
        log(id);
        if (nm != null) nm.notify(id, builder.build());
    }

    /**
     * "Something is waiting" — raised from an FCM wake, when the app was not
     * reachable and so cannot say who wrote. It alerts once: a repeated wake
     * replaces it silently, and it is cleared as soon as the app is connected
     * and shows the real messages (see {@link #cancel}).
     */
    static void showWake(Context context) {
        post(context, WAKE_ID, "Kant", "New message — tap to open", true);
    }

    /** Take a notification down, e.g. because its conversation was just opened. */
    static void cancel(Context context, int id) {
        NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(id);
    }

    private static void post(Context context, int id, String title, String body, boolean onlyAlertOnce) {
        createChannel(context);
        NotificationCompat.Builder builder = baseBuilder(context, title, body, onlyAlertOnce)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body));
        log(id);
        NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(id, builder.build());
    }

    private static NotificationCompat.Builder baseBuilder(Context context, String title, String body, boolean onlyAlertOnce) {
        return new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setOnlyAlertOnce(onlyAlertOnce)
                .setAutoCancel(true)
                .setContentIntent(contentIntent(context));
    }

    /**
     * One line per post, so "why did I get that again?" can be answered from
     * `adb logcat -s KantNotif` instead of guessed at. No message content.
     */
    private static void log(int id) {
        android.util.Log.i("KantNotif", "post id=" + id + (id == WAKE_ID ? " (wake)" : "")
                + " foreground=" + appInForeground);
    }
}

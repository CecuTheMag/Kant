package com.kant.messenger;

import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/**
 * KantMessagingService
 *
 * Signal-style FCM handler. The relay sends an empty wake-up ping — no message
 * content, no sender, nothing. This service receives it, shows a minimal local
 * notification ("New message — tap to open"), and the app reconnects to the
 * relay over the normal libp2p channel when the user taps it.
 *
 * Message content is never in the FCM payload. FCM only carries the wake signal.
 */
public class KantMessagingService extends FirebaseMessagingService {

    @Override
    public void onMessageReceived(RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);
        PushNotificationsPlugin.sendRemoteMessage(remoteMessage);
        if (!"wake".equals(remoteMessage.getData().get("type"))) return;

        // The app is open, or its foreground service holds a live relay link:
        // the message will arrive over that link and be announced with the
        // sender's name. A generic "New message" now would be noise, and the
        // second notification for one message that this used to produce.
        if (KantNotifications.isAppInForeground() || KantConnectionService.isConnected()) return;

        // Deliberately vague: the wake ping carries no sender and no content, so
        // this is all we can honestly say. It alerts once; the app takes it down
        // again as soon as it is connected (KantNotificationsPlugin.clearWake).
        KantNotifications.showWake(this);
    }

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        PushNotificationsPlugin.onNewToken(token);
    }
}

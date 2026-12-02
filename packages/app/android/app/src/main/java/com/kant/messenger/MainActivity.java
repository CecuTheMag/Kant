package com.kant.messenger;

import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KantNotificationsPlugin.class);
        registerPlugin(KantConnectionPlugin.class);
        registerPlugin(KantFilesPlugin.class);
        registerPlugin(KantBiometricPlugin.class);
        registerPlugin(KantScreenPlugin.class);
        // Before the first frame, so the recent-apps thumbnail is never taken
        // without it (see KantScreenPlugin).
        KantScreenPlugin.apply(this, KantScreenPlugin.isEnabled(this));
        super.onCreate(savedInstanceState);
        keepRendererImportant();
    }

    /**
     * Keep the WebView's renderer process important even when the app is not on
     * screen.
     *
     * Kant's libp2p node lives in the page's JavaScript, so a page that is merely
     * alive but starved is as good as offline. By default Android demotes the
     * renderer of a WebView that is not visible ("waived" priority), and with the
     * screen off such a page ran none of its own timers or events — measured: its
     * 10 s heartbeat went silent for 7 minutes, the relay link dropped and was
     * never repaired, and the foreground service's keep-alive reached native code
     * but never reached the page. The foreground service already tells Android
     * this app is doing work the user asked for; this makes the renderer inherit
     * that instead of being treated as a hidden tab.
     */
    private void keepRendererImportant() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        try {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
            }
        } catch (RuntimeException e) {
            android.util.Log.w("KantKeepAlive", "could not pin renderer priority: " + e);
        }
    }

    // On screen from onStart to onStop: a wake that arrives in between must not
    // raise a notification on top of the app the person is looking at.
    @Override
    public void onStart() {
        super.onStart();
        KantNotifications.setAppInForeground(true);
    }

    @Override
    public void onStop() {
        KantNotifications.setAppInForeground(false);
        super.onStop();
        // The window-visibility change that follows a stop is delivered after
        // onStop returns, so re-assert "visible" a moment later (and again, as the
        // OS sometimes reorders it). See keepWebViewRunning.
        Handler h = new Handler(Looper.getMainLooper());
        h.postDelayed(this::keepWebViewRunning, 300);
        h.postDelayed(this::keepWebViewRunning, 2000);
    }

    /**
     * Stop Chromium treating the page as a hidden tab.
     *
     * When the activity stops, the WebView is told its window is no longer
     * visible and Blink stops running the page's timers — measured on a Pixel and
     * a Nothing Phone: the renderer's main thread sat asleep at 0 % CPU, the app's
     * 10 s heartbeat stopped about a minute after the screen went off, and a
     * dropped relay link was never repaired. Kant's whole connection lives in that
     * page. Telling the WebView its window is still visible keeps the page
     * running while the foreground service holds the process alive.
     *
     * Because the page then no longer reports itself hidden, the web layer asks
     * native code (see lib/appVisibility.ts) whether the app is really on screen.
     */
    void keepWebViewRunning() {
        try {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView == null) return;
            webView.dispatchWindowVisibilityChanged(View.VISIBLE);
            webView.resumeTimers();
        } catch (RuntimeException e) {
            android.util.Log.w("KantKeepAlive", "could not keep the WebView running: " + e);
        }
    }
}

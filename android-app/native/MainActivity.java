package com.zalupamusic.app;

import android.os.Bundle;
import android.app.PendingIntent;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import java.util.function.Consumer;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private String pendingSyncLink;
    private String pendingWidgetAction;

    private synchronized void captureWidgetAction(Intent intent) {
        String action = ZmWidgetBase.consumeIntent(this, intent);
        if (action != null) pendingWidgetAction = action;
    }

    public synchronized String consumeWidgetAction() {
        String action = pendingWidgetAction;
        pendingWidgetAction = null;
        return action;
    }
    // Register before the activity starts, not from a lazy Capacitor plugin.
    private Consumer<ActivityResult> youtubeAuthorizationCallback;
    private final ActivityResultLauncher<IntentSenderRequest> youtubeAuthorizationLauncher =
        registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result -> {
            Consumer<ActivityResult> callback = youtubeAuthorizationCallback;
            youtubeAuthorizationCallback = null;
            if (callback != null) callback.accept(result);
        });

    public void launchYoutubeAuthorization(PendingIntent intent, Consumer<ActivityResult> callback) {
        if (youtubeAuthorizationCallback != null) throw new IllegalStateException("Authorization already pending");
        youtubeAuthorizationCallback = callback;
        try { youtubeAuthorizationLauncher.launch(new IntentSenderRequest.Builder(intent.getIntentSender()).build()); }
        catch (RuntimeException e) { youtubeAuthorizationCallback = null; throw e; }
    }


    private synchronized void captureSyncLink(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        Uri uri = intent.getData();
        if (uri == null || !"zalupamusic".equals(uri.getScheme()) || !"sync".equals(uri.getHost())) return;
        String link = uri.toString();
        if (link.length() > 256) return;
        pendingSyncLink = link;
        // Не сохраняем секретный ключ в Intent активности после передачи.
        intent.setData(null);
    }

    public synchronized String consumeSyncLink() {
        String link = pendingSyncLink;
        pendingSyncLink = null;
        return link;
    }

    @Override
    public void onNewIntent(Intent intent) {
        captureSyncLink(intent);
        captureWidgetAction(intent);
        super.onNewIntent(intent);
        setIntent(intent);
        try { getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript("window.ZmConsumeWidgetAction?.()", null)); }
        catch (Exception ignored) { /* JS also consumes after initialization. */ }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        captureSyncLink(getIntent());
        captureWidgetAction(getIntent());
        registerPlugin(ZmPlayerPlugin.class);
        registerPlugin(ZmYoutubePlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onResume() {
        super.onResume();
        // onNewIntent can arrive before document.visibilityState changes.
        try {
            WebView web=getBridge().getWebView();
            web.postDelayed(() -> web.evaluateJavascript("window.ZmConsumeWidgetAction?.()",null),150);
        } catch(Exception ignored) { /* JS also polls when visible. */ }
    }

    @Override
    public void onStart() {
        super.onStart();
        try {
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        } catch (Exception e) { /* ignore */ }
    }

    // Не даём WebView «заснуть» при сворачивании/выключении экрана, иначе трек не переключается на следующий.
    @Override
    public void onPause() {
        super.onPause();
        keepAlive();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepAlive();
    }

    private void keepAlive() {
        try {
            WebView w = getBridge().getWebView();
            w.onResume();
            w.resumeTimers();
        } catch (Exception e) { /* ignore */ }
    }
}

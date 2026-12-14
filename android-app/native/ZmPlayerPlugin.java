package com.zalupamusic.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Мост JS ↔ нативная служба уведомления-плеера. */
@CapacitorPlugin(name = "ZmPlayer")
public class ZmPlayerPlugin extends Plugin {

    @Override
    public void load() {
        ZmPlayerService.listener = (action, posMs) -> {
            JSObject o = new JSObject();
            o.put("action", action);
            if (posMs >= 0) o.put("position", posMs / 1000.0);
            notifyListeners("action", o);
        };
        ZmWidgetBase.updateAll(getContext(), true);
    }

    @Override
    protected void handleOnDestroy() {
        ZmPlayerService.listener = null;
        ZmWidgetBase.clear(getContext());   // виджеты переключаются на «нажми, чтобы открыть»
        super.handleOnDestroy();
    }

    @PluginMethod
    public void widgetsPresent(PluginCall call) {
        JSObject result = new JSObject();
        result.put("present", ZmWidgetBase.hasWidgets(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void widgetState(PluginCall call) {
        if (ZmWidgetBase.hasWidgets(getContext())) {
            ZmWidgetBase.publish(getContext(), call.getData());
        }
        call.resolve();
    }

    @PluginMethod
    public void drainWidgetCommands(PluginCall call) {
        JSObject result = new JSObject();
        result.put("commands", ZmWidgetBase.drainCommands());
        call.resolve(result);
    }

    @PluginMethod
    public void consumeWidgetAction(PluginCall call) {
        JSObject result = new JSObject();
        if (getActivity() instanceof MainActivity) {
            String action = ((MainActivity) getActivity()).consumeWidgetAction();
            if (action != null) result.put("action", action);
        }
        call.resolve(result);
    }

    /** Export only a user-selected, locally rendered JPEG to the system gallery. */
    @PluginMethod
    public void saveCheckinPhoto(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29) { call.reject("Gallery export requires Android 10"); return; }
        String data = call.getString("data");
        if (data == null || data.length() > 12_000_000) { call.reject("Invalid photo size"); return; }
        android.content.ContentResolver resolver = getContext().getContentResolver();
        Uri uri = null;
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            if (bytes.length < 4 || (bytes[0] & 255) != 255 || (bytes[1] & 255) != 216) throw new IllegalArgumentException("Not a JPEG");
            android.content.ContentValues values = new android.content.ContentValues();
            values.put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, "ZalupaMusic-checkin-" + System.currentTimeMillis() + ".jpg");
            values.put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            values.put(android.provider.MediaStore.Images.Media.RELATIVE_PATH, android.os.Environment.DIRECTORY_PICTURES + "/ZalupaMusic");
            values.put(android.provider.MediaStore.Images.Media.IS_PENDING, 1);
            uri = resolver.insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new java.io.IOException("Unable to create photo");
            try (java.io.OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new java.io.IOException("Unable to open photo");
                out.write(bytes);
            }
            values.clear(); values.put(android.provider.MediaStore.Images.Media.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
            call.resolve();
        } catch (Exception e) {
            if (uri != null) try { resolver.delete(uri, null, null); } catch (Exception ignored) {}
            call.reject("Не удалось сохранить фото", e);
        }
    }

    @PluginMethod
    public void scanSyncQr(PluginCall call) {
        Intent intent = new Intent(getContext(), SyncScannerActivity.class);
        intent.setAction("com.google.zxing.client.android.SCAN");
        intent.putExtra("SCAN_ORIENTATION_LOCKED", false);
        intent.putExtra("PROMPT_MESSAGE", call.getString("prompt", "Наведите камеру на QR-код"));
        for (String key : new String[]{"ZM_CLOSE", "ZM_GALLERY", "ZM_FOCUS", "ZM_FLASH", "ZM_BAD_QR"}) {
            String value = call.getString(key); if (value != null) intent.putExtra(key, value);
        }
        for (String key : new String[]{"accent", "background"}) {
            String color = call.getString(key);
            if (color != null && color.matches("#[0-9a-fA-F]{6}")) intent.putExtra(key, color);
        }
        intent.putExtra("SCAN_FORMATS", "QR_CODE");
        startActivityForResult(call, intent, "syncQrResult");
    }

    @com.getcapacitor.annotation.ActivityCallback
    private void syncQrResult(PluginCall call, androidx.activity.result.ActivityResult result) {
        if (call == null) return;
        JSObject data = new JSObject();
        if (result.getResultCode() == android.app.Activity.RESULT_OK && result.getData() != null)
            data.put("url", result.getData().getStringExtra("SCAN_RESULT"));
        call.resolve(data);
    }

    private static final String SESSION_ALIAS = "zm_social_session_v2";
    private javax.crypto.SecretKey sessionKey() throws Exception {
        java.security.KeyStore store = java.security.KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (!store.containsAlias(SESSION_ALIAS)) {
            javax.crypto.KeyGenerator generator = javax.crypto.KeyGenerator.getInstance("AES", "AndroidKeyStore");
            generator.init(new android.security.keystore.KeyGenParameterSpec.Builder(SESSION_ALIAS,
                android.security.keystore.KeyProperties.PURPOSE_ENCRYPT | android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
            generator.generateKey();
        }
        return (javax.crypto.SecretKey) store.getKey(SESSION_ALIAS, null);
    }
    @PluginMethod
    public synchronized void secureSessionRead(PluginCall call) {
        try {
            android.content.SharedPreferences prefs = getContext().getSharedPreferences("zm_secure_session", Context.MODE_PRIVATE);
            String raw = prefs.getString("ciphertext", null);
            JSObject result = new JSObject();
            if (raw != null) {
                byte[] blob = Base64.decode(raw, Base64.NO_WRAP);
                if (blob.length < 29 || blob.length > 65536) throw new IllegalArgumentException();
                javax.crypto.Cipher cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(javax.crypto.Cipher.DECRYPT_MODE, sessionKey(), new javax.crypto.spec.GCMParameterSpec(128, java.util.Arrays.copyOfRange(blob,0,12)));
                result.put("value", new String(cipher.doFinal(java.util.Arrays.copyOfRange(blob,12,blob.length)), java.nio.charset.StandardCharsets.UTF_8));
            }
            call.resolve(result);
        } catch (Exception e) { call.reject("Secure session unavailable"); }
    }
    @PluginMethod
    public synchronized void secureSessionWrite(PluginCall call) {
        try {
            android.content.SharedPreferences prefs = getContext().getSharedPreferences("zm_secure_session", Context.MODE_PRIVATE);
            String value = call.getString("value");
            if (value == null || value.isEmpty()) {
                if (!prefs.edit().remove("ciphertext").commit()) throw new IllegalStateException();
            } else {
                if (value.length()>16384) throw new IllegalArgumentException();
                javax.crypto.Cipher cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(javax.crypto.Cipher.ENCRYPT_MODE,sessionKey());
                byte[] iv=cipher.getIV(), encrypted=cipher.doFinal(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                if (iv.length!=12) throw new IllegalStateException();
                byte[] blob=new byte[iv.length+encrypted.length];
                System.arraycopy(iv,0,blob,0,iv.length); System.arraycopy(encrypted,0,blob,iv.length,encrypted.length);
                if (!prefs.edit().putString("ciphertext",Base64.encodeToString(blob,Base64.NO_WRAP)).commit()) throw new IllegalStateException();
            }
            call.resolve();
        } catch (Exception e) { call.reject("Secure session unavailable"); }
    }

    @PluginMethod
    public void consumeSyncLink(PluginCall call) {
        JSObject result = new JSObject();
        if (getActivity() instanceof MainActivity) {
            String link = ((MainActivity) getActivity()).consumeSyncLink();
            if (link != null) result.put("url", link);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void openTerms(PluginCall call) {
        try {
            Uri uri = Uri.parse(call.getString("url", ""));
            if (!"https".equals(uri.getScheme()) || !"zalupamusic-admin.zalupamusic.workers.dev".equals(uri.getHost()) || !"/terms".equals(uri.getPath()) || uri.getUserInfo() != null || uri.getPort() != -1) {
                call.reject("Invalid terms URL"); return;
            }
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception e) { call.reject("Could not open terms"); }
    }

    @PluginMethod
    public void update(PluginCall call) {
        synchronized (ZmPlayerService.LOCK) {
            if (call.hasOption("title")) ZmPlayerService.title = call.getString("title", "");
            if (call.hasOption("artist")) ZmPlayerService.artist = call.getString("artist", "");
            if (call.hasOption("playing")) ZmPlayerService.playing = Boolean.TRUE.equals(call.getBoolean("playing", false));
            if (call.hasOption("position")) {
                Double d = call.getDouble("position", 0.0);
                ZmPlayerService.posMs = d == null ? 0 : (long) (d * 1000);
            }
            if (call.hasOption("duration")) {
                Double d = call.getDouble("duration", 0.0);
                ZmPlayerService.durMs = d == null ? 0 : (long) (d * 1000);
            }
            if (call.hasOption("artwork")) {
                String a = call.getString("artwork", "");
                ZmPlayerService.art = decode(a);
            }
        }
        ZmPlayerService.push(getContext());
        call.resolve();
    }

    private static Bitmap decode(String data) {
        try {
            if (data == null || data.isEmpty()) return null;
            int comma = data.indexOf(',');
            if (data.startsWith("data:") && comma >= 0) data = data.substring(comma + 1);
            byte[] b = Base64.decode(data, Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(b, 0, b.length);
        } catch (Exception e) {
            return null;
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        synchronized (ZmPlayerService.LOCK) { ZmPlayerService.playing = false; }
        ZmPlayerService.shutdown(getContext());
        call.resolve();
    }

    @PluginMethod
    public void batteryStatus(PluginCall call) {
        JSObject o = new JSObject();
        boolean ok = true;
        if (Build.VERSION.SDK_INT >= 23) {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            ok = pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
        }
        o.put("unrestricted", ok);
        call.resolve(o);
    }

    @PluginMethod
    public void batteryExempt(PluginCall call) {
        android.app.Activity activity = getActivity();
        if (activity == null) { call.reject("Android activity unavailable"); return; }
        activity.runOnUiThread(() -> {
            Intent app = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + getContext().getPackageName()));
            Intent[] choices = {
                app,
                new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS),
                new Intent(Settings.ACTION_SETTINGS)
            };
            String[] screens = {"app", "battery", "system"};
            for (int n = 0; n < choices.length; n++) {
                try {
                    activity.startActivity(choices[n]);
                    JSObject result = new JSObject();
                    result.put("screen", screens[n]);
                    call.resolve(result);
                    return;
                } catch (Exception ignored) { /* try the next supported settings screen */ }
            }
            call.reject("No Android settings activity available");
        });
    }

    // ---------- значок приложения на рабочем столе (activity-alias в манифесте, см. scripts/patch-android.js) ----------
    private static final String[] ICONS = {"default", "light", "dark", "snow", "summer", "autumn", "halloween", "rain", "newyear", "miami"};

    private ComponentName iconAlias(String name) {
        String pkg = getClass().getPackage().getName();
        return new ComponentName(getContext().getPackageName(), pkg + ".Icon" + Character.toUpperCase(name.charAt(0)) + name.substring(1));
    }

    /** Имя приложения для уведомления и виджетов. */
    @PluginMethod
    public void setAppName(PluginCall call) {
        String n = call.getString("name", "");
        getContext().getSharedPreferences("zm", Context.MODE_PRIVATE).edit().putString("appName", n == null ? "" : n.trim()).apply();
        ZmWidgetBase.updateAll(getContext(), true);
        call.resolve();
    }

    @PluginMethod
    public void setAppIcon(PluginCall call) {
        String name = call.getString("name", "default");
        boolean known = false;
        for (String n : ICONS) if (n.equals(name)) known = true;
        if (!known) { call.reject("Неизвестный значок"); return; }
        try {
            PackageManager pm = getContext().getPackageManager();
            // сначала включаем новый, потом выключаем остальные: лаунчер ни на миг не остаётся без значка
            pm.setComponentEnabledSetting(iconAlias(name), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            for (String n : ICONS) {
                if (!n.equals(name)) pm.setComponentEnabledSetting(iconAlias(n), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void getAppIcon(PluginCall call) {
        String current = "default";
        try {
            PackageManager pm = getContext().getPackageManager();
            for (String n : ICONS) {
                int st = pm.getComponentEnabledSetting(iconAlias(n));
                boolean on = st == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                        || (st == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && n.equals("default"));
                if (on && !n.equals("default")) { current = n; break; }
            }
        } catch (Exception e) { /* оставляем стандартный */ }
        JSObject o = new JSObject();
        o.put("name", current);
        call.resolve(o);
    }
}

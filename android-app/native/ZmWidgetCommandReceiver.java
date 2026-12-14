package com.zalupamusic.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Internal receiver for immutable launcher PendingIntents. */
public final class ZmWidgetCommandReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        ZmWidgetBase.dispatch(context, intent);
    }
}

package com.cavalcantilp.fufsgym;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Compte à rebours du repos dans une notification persistante. Le décompte est
 * dessiné par le système (chronomètre de notification) : il continue même
 * quand l'appli dort. Sur Android 16, la notification demande à être promue en
 * « Live Update », ce qui affiche le chrono en pastille dans la barre d'état.
 * Elle disparaît d'elle-même à la fin du repos (setTimeoutAfter), relayée par
 * l'alarme de fin.
 */
@CapacitorPlugin(name = "RestLive")
public class RestLivePlugin extends Plugin {

    private static final String CHANNEL_ID = "rest-live";
    private static final int NOTIFICATION_ID = 4243;
    /** Notification.EXTRA_REQUEST_PROMOTED_ONGOING (API 36), écrit en clair pour compiler partout. */
    private static final String EXTRA_REQUEST_PROMOTED_ONGOING = "android.requestPromotedOngoing";

    @PluginMethod
    public void show(PluginCall call) {
        Long endAt = call.getLong("endAt");
        if (endAt == null) {
            call.reject("endAt manquant");
            return;
        }
        Context context = getContext();
        long remaining = endAt - System.currentTimeMillis();
        if (remaining <= 0) {
            NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID);
            call.resolve();
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                call.getString("channelName", "Repos en cours"),
                NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setSound(null, null);
            channel.enableVibration(false);
            channel.setShowBadge(false);
            context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent open = launch == null
            ? null
            : PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_fufsgym)
            .setColor(0xFFFF4D4D)
            .setContentTitle(call.getString("title", "Repos"))
            .setContentText(call.getString("text", ""))
            .setCategory("stopwatch" /* Notification.CATEGORY_STOPWATCH (API 31) */)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setWhen(endAt)
            .setShowWhen(true)
            .setTimeoutAfter(remaining)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        if (open != null) builder.setContentIntent(open);
        builder.getExtras().putBoolean(EXTRA_REQUEST_PROMOTED_ONGOING, true);

        try {
            NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, builder.build());
        } catch (SecurityException ignored) {
            // Notifications refusées : le minuteur à l'écran reste fonctionnel.
        }
        call.resolve();
    }

    @PluginMethod
    public void hide(PluginCall call) {
        NotificationManagerCompat.from(getContext()).cancel(NOTIFICATION_ID);
        call.resolve();
    }
}

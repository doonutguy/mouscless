package com.doonutguy.rundisplay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

private const val CHANNEL = "run-display"

class Numbers : Record {
  @Field val kind = ""
  @Field val elapsedMs = 0.0
  @Field val distance = ""
  @Field val average = ""
  @Field val top = ""
  @Field val pace = ""
  @Field val lastKm = ""
  @Field val speed = ""
}

/**
 * Android demands a notification while GPS records with the screen off. This puts
 * the numbers of the run in that same notification, so they are on the lock screen.
 */
class RunDisplayModule : Module() {
  private val context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()
  private val manager
    get() = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  override fun definition() = ModuleDefinition {
    Name("RunDisplay")

    // False when there is no recording notification (yet), or the phone doesn't allow any.
    Function("show") { task: String, numbers: Numbers ->
      val current = manager.activeNotifications.find {
        it.notification.channelId == CHANNEL || it.notification.channelId.endsWith(":$task")
      }
      if (current != null) manager.notify(current.id, build(current.notification, numbers))
      current != null
    }

    Function("isAllowed") { manager.areNotificationsEnabled() }

    // Android removes it with the recording. This is for an update that came just after.
    Function("clear") {
      manager.activeNotifications.filter { it.notification.channelId == CHANNEL }.forEach { manager.cancel(it.id) }
    }
  }

  private fun build(current: Notification, numbers: Numbers): Notification {
    // Silent, but not "low": phones like to fold those away on the lock screen.
    val channel = NotificationChannel(CHANNEL, "Run on the lock screen", NotificationManager.IMPORTANCE_DEFAULT).apply {
      description = "Distance, time and speed while you record with GPS"
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    manager.createNotificationChannel(channel)

    val start = SystemClock.elapsedRealtime() - numbers.elapsedMs.toLong()
    return Notification.Builder(context, CHANNEL)
      .setSmallIcon(current.smallIcon)
      .setColor(current.color)
      .setContentIntent(current.contentIntent)
      .setSubText(numbers.kind)
      // For phones and watches that only show plain text.
      .setContentTitle("${numbers.distance} km")
      .setContentText("Average ${numbers.average} km/h, top ${numbers.top} km/h")
      .setStyle(Notification.DecoratedCustomViewStyle())
      .setCustomContentView(views(numbers, start, false))
      .setCustomBigContentView(views(numbers, start, true))
      .setCategory(Notification.CATEGORY_WORKOUT)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
      .build()
  }

  private fun views(numbers: Numbers, start: Long, all: Boolean) =
    RemoteViews(context.packageName, R.layout.run_display).apply {
      setTextViewText(R.id.run_distance, numbers.distance)
      // The phone counts the seconds by itself, and only while somebody can see them.
      setChronometer(R.id.run_time, start, null, true)
      setTextViewText(R.id.run_average, numbers.average)
      setTextViewText(R.id.run_top, numbers.top)
      setViewVisibility(R.id.run_more, if (all) View.VISIBLE else View.GONE)
      setTextViewText(R.id.run_pace, numbers.pace)
      setTextViewText(R.id.run_last_km, numbers.lastKm)
      setTextViewText(R.id.run_speed, numbers.speed)
    }
}

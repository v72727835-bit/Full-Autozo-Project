package com.anshpath.rider

import android.Manifest
import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.json.JSONException
import org.json.JSONObject

/**
 * Runs while the rider is online or on a delivery, also with the screen off or another app open.
 * It sends the location, so the customer sees the rider coming, and shows new alerts of the server
 * as notifications. It stops by itself when the rider is offline without a delivery, or logged out.
 */
class DutyService : Service(), LocationListener {
  private val worker = Executors.newSingleThreadScheduledExecutor()
  private val seen = HashSet<String>()
  private var wake: PowerManager.WakeLock? = null
  private var sent: Location? = null
  private var sentAt = 0L
  private var ticking = false
  /** Alerts that were there before the rider went online are not news. */
  private var firstAnswer = true
  @Volatile private var api = ""
  @Volatile private var token = ""
  @Volatile private lateinit var words: Context

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    api = intent?.getStringExtra(API) ?: ""
    token = intent?.getStringExtra(TOKEN) ?: ""
    words = inLanguage(intent?.getStringExtra(LANG) ?: "en")
    makeChannels()
    try {
      val type = if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0
      ServiceCompat.startForeground(this, DUTY_ID, dutyNotification(), type)
    } catch (e: RuntimeException) {
      // Android refuses when it restarts us in the background, or when the permission was taken away.
      Log.w(TAG, "not allowed to run", e)
      stopSelf()
      return START_NOT_STICKY
    }
    if (api.isEmpty() || token.isEmpty()) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (!ticking) {
      ticking = true
      running = true
      holdAwake()
      listen()
      worker.scheduleWithFixedDelay(::tick, 0, TICK_SECONDS, TimeUnit.SECONDS)
    }
    return START_REDELIVER_INTENT
  }

  override fun onDestroy() {
    running = false
    at = null
    worker.shutdownNow()
    locations(this).removeUpdates(this)
    wake?.let { if (it.isHeld) it.release() }
    super.onDestroy()
  }

  /* ---------------- location ---------------- */

  @SuppressLint("MissingPermission") // mayLocate checks it
  private fun listen() {
    if (!mayLocate(this)) return
    val manager = locations(this)
    for (p in listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)) {
      if (p in manager.allProviders)
          manager.requestLocationUpdates(p, LOCATION_MS, 0f, this, Looper.getMainLooper())
    }
  }

  override fun onLocationChanged(location: Location) {
    val old = at
    // A rough point from the mobile network must not replace a fresh exact one.
    val oldIsStale =
        old == null || location.elapsedRealtimeNanos - old.elapsedRealtimeNanos > 30_000_000_000L
    if (oldIsStale || location.accuracy <= old!!.accuracy * 1.5f) at = location
  }

  // Before Android 11 these have no default, and the phone calls them when GPS is switched.
  override fun onProviderEnabled(provider: String) = Unit

  override fun onProviderDisabled(provider: String) = Unit

  @Deprecated("Called only by old Android versions")
  override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit

  /** Without this the phone sleeps in the pocket and a waiting rider would miss jobs. */
  @SuppressLint("WakelockTimeout") // released in onDestroy
  private fun holdAwake() {
    wake =
        (getSystemService(POWER_SERVICE) as PowerManager)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "anshpath:duty")
            .also { it.acquire() }
  }

  /* ---------------- server ---------------- */

  private fun tick() {
    try {
      val here = at?.takeIf { locationIsOn(this) }
      val quiet = SystemClock.elapsedRealtime() - sentAt
      val moved = here != null && (sent?.distanceTo(here) ?: Float.MAX_VALUE) > MOVED_METRES
      // A rider who stands still must still count as here, so the point is repeated now and then.
      val answer =
          if (here != null && (moved || quiet > REPEAT_MS)) send(here) else call("/rider/state", null)
      if (answer != null) read(answer.optJSONObject("state") ?: answer)
    } catch (e: IOException) {
      Log.i(TAG, "no connection, trying again soon")
    } catch (e: JSONException) {
      Log.w(TAG, "answer not understood", e)
    } catch (e: RuntimeException) {
      // An error that gets out of here would end the timer without a word.
      Log.e(TAG, "could not refresh", e)
    }
  }

  private fun send(here: Location): JSONObject? {
    val body = JSONObject().put("lat", here.latitude).put("lng", here.longitude)
    val answer = call("/rider/do/setLocation", body)
    sent = here
    sentAt = SystemClock.elapsedRealtime()
    return answer
  }

  private fun call(path: String, body: JSONObject?): JSONObject? {
    val c = URL(api + path).openConnection() as HttpURLConnection
    try {
      c.connectTimeout = 15_000
      c.readTimeout = 15_000
      c.setRequestProperty("Authorization", "Bearer $token")
      if (body != null) {
        c.requestMethod = "POST"
        c.doOutput = true
        c.setRequestProperty("Content-Type", "application/json")
        c.outputStream.use { it.write(body.toString().toByteArray()) }
      }
      val code = c.responseCode
      if (code == 401) stopSelf()
      if (code != 200) {
        Log.w(TAG, "$path answered $code")
        return null
      }
      return JSONObject(c.inputStream.bufferedReader().use { it.readText() })
    } finally {
      c.disconnect()
    }
  }

  private fun read(state: JSONObject) {
    val rider = state.optJSONObject("rider")
    val jobs = state.optJSONArray("jobs")
    val busy =
        (0 until (jobs?.length() ?: 0)).any { jobs!!.getJSONObject(it).optString("status") in ACTIVE }
    if (rider == null || (!rider.optBoolean("online") && !busy)) return stopSelf()

    val alerts = state.optJSONArray("alerts") ?: return
    for (i in alerts.length() - 1 downTo 0) {
      val a = alerts.getJSONObject(i)
      if (!seen.add(a.getString("id")) || firstAnswer || a.optBoolean("read")) continue
      val job = a.optString("type") == "job"
      if (job || !appIsOpen()) show(a, job)
    }
    firstAnswer = false
  }

  /* ---------------- notifications ---------------- */

  private val notes
    get() = getSystemService(NOTIFICATION_SERVICE) as NotificationManager

  private fun makeChannels() {
    if (Build.VERSION.SDK_INT < 26) return
    notes.createNotificationChannels(
        listOf(
            NotificationChannel(
                DUTY, words.getString(R.string.channel_duty), NotificationManager.IMPORTANCE_LOW),
            NotificationChannel(
                    JOBS, words.getString(R.string.channel_jobs), NotificationManager.IMPORTANCE_HIGH)
                .apply { enableVibration(true) },
            NotificationChannel(
                ALERTS,
                words.getString(R.string.channel_alerts),
                NotificationManager.IMPORTANCE_DEFAULT),
        ))
  }

  private fun builder(channel: String, group: String, title: String, text: String, link: String) =
      NotificationCompat.Builder(this, channel)
          .setSmallIcon(R.drawable.ic_arrow)
          .setColor(0xFFD43A06.toInt())
          .setContentTitle(title)
          .setContentText(text)
          .setStyle(NotificationCompat.BigTextStyle().bigText(text))
          // On its own. In a bundle with the others a tap opens the app where it was, not this page.
          .setGroup(group)
          .setContentIntent(opens(link))

  private fun dutyNotification(): Notification =
      builder(DUTY, DUTY, words.getString(R.string.duty_title), words.getString(R.string.duty_text), "/")
          .setOngoing(true)
          .setPriority(NotificationCompat.PRIORITY_LOW)
          .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
          .build()

  private fun show(a: JSONObject, job: Boolean) {
    val b =
        builder(
                if (job) JOBS else ALERTS,
                a.getString("id"),
                a.optString("title"),
                a.optString("body"),
                a.optString("link", "/"))
            .setAutoCancel(true)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setPriority(
                if (job) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
    if (job) b.setTimeoutAfter(OFFER_MS)
    notes.notify(a.getString("id"), ALERT_ID, b.build())
  }

  private fun opens(link: String): PendingIntent {
    val intent =
        Intent(this, MainActivity::class.java)
            .setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse("anshpath-rider://" + link.trimStart('/')))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(
        this, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun inLanguage(lang: String): Context {
    val c = Configuration(resources.configuration)
    c.setLocale(Locale.forLanguageTag(lang))
    return createConfigurationContext(c)
  }

  private fun appIsOpen(): Boolean {
    val me = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(me)
    return me.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  companion object {
    const val TAG = "Duty"
    const val API = "api"
    const val TOKEN = "token"
    const val LANG = "lang"
    private const val DUTY = "duty"
    private const val JOBS = "jobs"
    private const val ALERTS = "alerts"
    private const val DUTY_ID = 1
    private const val ALERT_ID = 2
    private const val TICK_SECONDS = 15L
    private const val LOCATION_MS = 10_000L
    private const val REPEAT_MS = 60_000L
    private const val MOVED_METRES = 20f
    private const val OFFER_MS = 600_000L
    private val ACTIVE = setOf("Accepted", "AtPickup", "PickedUp", "AtDrop")

    @Volatile var running = false
    /** Where the phone is now. Null until it is known, and when the service is not running. */
    @Volatile var at: Location? = null

    private fun locations(c: Context) = c.getSystemService(LOCATION_SERVICE) as LocationManager

    fun mayLocate(c: Context) =
        listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
            .any { ContextCompat.checkSelfPermission(c, it) == PackageManager.PERMISSION_GRANTED }

    fun locationIsOn(c: Context) =
        locations(c).let { m ->
          listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
              .any { it in m.allProviders && m.isProviderEnabled(it) }
        }
  }
}

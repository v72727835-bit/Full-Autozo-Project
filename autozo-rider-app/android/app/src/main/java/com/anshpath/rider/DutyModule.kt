package com.anshpath.rider

import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat
import com.anshpath.rider.specs.NativeDutySpec
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext

/** The JavaScript side of [DutyService]. */
class DutyModule(private val context: ReactApplicationContext) : NativeDutySpec(context) {

  override fun start(apiUrl: String, token: String, lang: String) {
    if (!DutyService.mayLocate(context)) return
    val intent =
        Intent(context, DutyService::class.java)
            .putExtra(DutyService.API, apiUrl)
            .putExtra(DutyService.TOKEN, token)
            .putExtra(DutyService.LANG, lang)
    try {
      ContextCompat.startForegroundService(context, intent)
    } catch (e: IllegalStateException) {
      // Android allows this only while the app is on screen. The next time it opens it asks again.
      Log.w(DutyService.TAG, "not started", e)
    }
  }

  override fun stop() {
    context.stopService(Intent(context, DutyService::class.java))
  }

  override fun status(promise: Promise) {
    val at = DutyService.at
    promise.resolve(
        Arguments.createMap().apply {
          putString(
              "state",
              when {
                !DutyService.mayLocate(context) || !DutyService.locationIsOn(context) -> "blocked"
                !DutyService.running -> "off"
                at == null -> "waiting"
                else -> "on"
              })
          putDouble("lat", at?.latitude ?: 0.0)
          putDouble("lng", at?.longitude ?: 0.0)
        })
  }
}

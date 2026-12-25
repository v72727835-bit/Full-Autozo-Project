package com.autozo.customer

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.speech.RecognizerIntent
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext

/**
 * Voice search with the phone's own voice window. That window records the sound, so this app
 * needs no microphone permission. The JavaScript side is src/specs/NativeSpeech.ts.
 */
class SpeechModule(private val context: ReactApplicationContext) :
    NativeSpeechSpec(context), ActivityEventListener {

  private var waiting: Promise? = null

  init {
    context.addActivityEventListener(this)
  }

  override fun getName() = NAME

  override fun listen(language: String, prompt: String, promise: Promise) {
    val activity = context.currentActivity
    if (activity == null) {
      promise.reject("no_activity", "The app is not open")
      return
    }
    val intent =
        Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_WEB_SEARCH,
            )
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
            .putExtra(RecognizerIntent.EXTRA_PROMPT, prompt)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
    activity.runOnUiThread {
      waiting?.resolve("")
      waiting = promise
      try {
        activity.startActivityForResult(intent, REQUEST)
      } catch (e: ActivityNotFoundException) {
        waiting = null
        promise.reject("no_speech_app", e)
      }
    }
  }

  override fun onActivityResult(
      activity: Activity,
      requestCode: Int,
      resultCode: Int,
      data: Intent?,
  ) {
    if (requestCode != REQUEST) return
    val said =
        if (resultCode == Activity.RESULT_OK)
            data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        else null
    waiting?.resolve(said ?: "")
    waiting = null
  }

  override fun onNewIntent(intent: Intent) {}

  override fun invalidate() {
    context.removeActivityEventListener(this)
    super.invalidate()
  }

  companion object {
    const val NAME = "Speech"
    private const val REQUEST = 7301
  }
}

package com.doonutguy.smallupdate

import android.content.Context
import android.net.ConnectivityManager
import android.net.Uri
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlin.concurrent.thread

/** Makes the next install file out of the one that is installed and a small file with the differences. */
class SmallUpdateModule : Module() {
  private val context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SmallUpdate")

    // True on mobile data, and on a hotspot that Android knows to be one.
    Function("isMetered") {
      (context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager).isActiveNetworkMetered
    }

    // On a thread of its own, because it takes seconds and other modules share a queue.
    AsyncFunction("rebuild") { patch: String, target: String, size: Double, promise: Promise ->
      val installed = File(context.applicationInfo.sourceDir)
      thread(name = "small-update") {
        try {
          Patch.apply(installed, fileOf(patch), fileOf(target), size.toLong())
          promise.resolve(null)
        } catch (e: Throwable) {
          promise.reject("SMALL_UPDATE_FAILED", e.message, e)
        }
      }
    }
  }

  private fun fileOf(uri: String) = File(requireNotNull(Uri.parse(uri).path))
}

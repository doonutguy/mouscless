package com.doonutguy.spotifyremote

import android.content.pm.PackageManager
import com.spotify.android.appremote.api.ConnectionParams
import com.spotify.android.appremote.api.Connector
import com.spotify.android.appremote.api.SpotifyAppRemote
import com.spotify.android.appremote.api.error.CouldNotFindSpotifyApp
import com.spotify.android.appremote.api.error.NotLoggedInException
import com.spotify.android.appremote.api.error.OfflineModeException
import com.spotify.android.appremote.api.error.UserNotAuthorizedException
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.MessageDigest

/** Kept outside the module, so the run recording and the screens share one line to Spotify. */
private var remote: SpotifyAppRemote? = null

class SpotifyRemoteModule : Module() {
  private val context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SpotifyRemote")

    // What Spotify's dashboard asks for, so it only answers this app.
    Function("identity") {
      val info = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
      val sha1 = info.signatures?.firstOrNull()?.let { MessageDigest.getInstance("SHA-1").digest(it.toByteArray()) }
      mapOf(
        "packageName" to context.packageName,
        "fingerprint" to (sha1?.joinToString(":") { "%02X".format(it) } ?: "")
      )
    }

    // With `ask`, Spotify may show its permission screen. That needs the app to be open.
    AsyncFunction("connect") { clientId: String, redirectUri: String, ask: Boolean, promise: Promise ->
      if (remote?.isConnected == true) {
        promise.resolve(null)
        return@AsyncFunction
      }
      val params = ConnectionParams.Builder(clientId).setRedirectUri(redirectUri).showAuthView(ask).build()
      var answered = false
      SpotifyAppRemote.connect(
        if (ask) appContext.currentActivity ?: context else context,
        params,
        object : Connector.ConnectionListener {
          override fun onConnected(connected: SpotifyAppRemote) {
            remote = connected
            if (!answered) promise.resolve(null)
            answered = true
          }

          // Also called later, when a working connection drops.
          override fun onFailure(error: Throwable) {
            remote = null
            if (!answered) promise.reject(codeOf(error), error.message ?: error.javaClass.simpleName, error)
            answered = true
          }
        }
      )
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("isPaused") { promise: Promise ->
      val player = playerOr(promise) ?: return@AsyncFunction
      player.playerState
        .setResultCallback { promise.resolve(it.isPaused) }
        .setErrorCallback { promise.reject("SPOTIFY_FAILED", it.message, it) }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("play") { uri: String, promise: Promise ->
      val player = playerOr(promise) ?: return@AsyncFunction
      // Otherwise every change would start with the same first song. Spotify Free refuses, which is fine.
      player.setShuffle(true)
      player.play(uri)
        .setResultCallback { promise.resolve(null) }
        .setErrorCallback { promise.reject("SPOTIFY_FAILED", it.message, it) }
    }.runOnQueue(Queues.MAIN)
  }

  private fun playerOr(promise: Promise) = remote?.takeIf { it.isConnected }?.playerApi
    ?: null.also { promise.reject("SPOTIFY_NOT_CONNECTED", "Not connected to Spotify", null) }

  private fun codeOf(error: Throwable) = when (error) {
    is CouldNotFindSpotifyApp -> "SPOTIFY_MISSING"
    is NotLoggedInException -> "SPOTIFY_LOGGED_OUT"
    is UserNotAuthorizedException -> "SPOTIFY_NOT_ALLOWED"
    is OfflineModeException -> "SPOTIFY_OFFLINE"
    else -> "SPOTIFY_FAILED"
  }
}

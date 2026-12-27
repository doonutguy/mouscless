package com.doonutguy.outsidefile

import android.app.Activity
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InputStream
import java.io.Serializable
import java.security.MessageDigest
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/** Far more than years of diary. Stops a wrong file from filling the phone's memory. */
private const val MOST_BYTES = 64 * 1024 * 1024

/** An empty name asks for a file that is already there. */
internal data class Ask(val name: String, val mime: String) : Serializable

/**
 * One file outside the app, in a place the person picked, such as Google Drive.
 * Android's own file screen does the picking, and the app that owns the place
 * does any uploading. So this needs no permission, no account and no key.
 */
class OutsideFileModule : Module() {
  private val context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()
  private val resolver: ContentResolver
    get() = context.contentResolver

  private lateinit var picker: AppContextActivityResultLauncher<Ask, String?>

  override fun definition() = ModuleDefinition {
    Name("OutsideFile")

    RegisterActivityContracts {
      picker = registerForActivityResult(PickFile())
    }

    // Both give null when the person goes back without picking.
    AsyncFunction("create") Coroutine { name: String, mime: String ->
      picker.launch(Ask(name, mime))?.let { keep(Uri.parse(it)) }
    }
    AsyncFunction("pick") Coroutine { ->
      picker.launch(Ask("", "*/*"))?.let { keep(Uri.parse(it)) }
    }

    // Each gives the fingerprint of what it wrote. Nothing is written when that would be `known`.
    AsyncFunction("writeText") Coroutine { uri: String, text: String, known: String? ->
      withContext(Dispatchers.IO) { replace(Uri.parse(uri), packed(text), known) }
    }
    AsyncFunction("writeZip") Coroutine { uri: String, files: Map<String, String>, known: String? ->
      withContext(Dispatchers.IO) { replace(Uri.parse(uri), zipped(files), known) }
    }

    AsyncFunction("fingerprint") Coroutine { uri: String ->
      withContext(Dispatchers.IO) { fingerprint(open(Uri.parse(uri)).use { readAll(it) }) }
    }

    // Plain text, or text that writeText packed.
    AsyncFunction("readText") Coroutine { uri: String ->
      withContext(Dispatchers.IO) {
        val bytes = open(Uri.parse(uri)).use { readAll(it) }
        val isPacked = bytes.size > 2 && bytes[0] == 0x1f.toByte() && bytes[1] == 0x8b.toByte()
        val text = if (isPacked) GZIPInputStream(bytes.inputStream()).use { readAll(it) } else bytes
        mapOf("text" to text.decodeToString(), "packed" to isPacked)
      }
    }

    // False once the person took the right away, or after a move to another phone.
    Function("mayWrite") { uri: String ->
      resolver.persistedUriPermissions.any { it.isWritePermission && it.uri.toString() == uri }
    }

    Function("letGo") { uri: String ->
      try {
        resolver.releasePersistableUriPermission(Uri.parse(uri), READ_AND_WRITE)
      } catch (_: SecurityException) {
        // It was gone already.
      }
    }
  }

  /** Asks Android to remember the right to this file, also after a restart of the phone. */
  private fun keep(uri: Uri): Map<String, Any?> {
    try {
      resolver.takePersistableUriPermission(uri, READ_AND_WRITE)
    } catch (_: SecurityException) {
      // Reading it now still works. mayWrite says that writing later doesn't.
    }
    val name = try {
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst()) it.getString(0) else null
      }
    } catch (_: Exception) {
      null
    }
    return mapOf("uri" to uri.toString(), "owner" to uri.authority, "name" to name)
  }

  private fun replace(uri: Uri, bytes: ByteArray, known: String?): String {
    val print = fingerprint(bytes)
    if (print == known) return print
    var problem: Exception? = null
    // The file must be emptied first, or the end of a longer old one stays behind.
    // Not every place knows both words for that. Plain "w" may not empty it, so it comes
    // last, and the caller reads the file back to see that it is whole.
    for (mode in arrayOf("rwt", "wt", "w")) {
      try {
        val out = resolver.openOutputStream(uri, mode) ?: throw IOException("This place gives no way to write.")
        out.use { it.write(bytes) }
        return print
      } catch (e: FileNotFoundException) {
        problem = e
      } catch (e: IllegalArgumentException) {
        problem = e
      } catch (e: UnsupportedOperationException) {
        problem = e
      }
    }
    throw problem!!
  }

  private fun open(uri: Uri): InputStream = resolver.openInputStream(uri) ?: throw IOException("This file can't be read.")

  private fun readAll(from: InputStream): ByteArray {
    val all = ByteArrayOutputStream()
    val part = ByteArray(64 * 1024)
    while (true) {
      val count = from.read(part)
      if (count < 0) return all.toByteArray()
      all.write(part, 0, count)
      if (all.size() > MOST_BYTES) throw IOException("This file is too big.")
    }
  }

  private fun packed(text: String): ByteArray {
    val all = ByteArrayOutputStream()
    GZIPOutputStream(all).use { it.write(text.toByteArray()) }
    return all.toByteArray()
  }

  private fun zipped(files: Map<String, String>): ByteArray {
    val all = ByteArrayOutputStream()
    ZipOutputStream(all).use { zip ->
      for ((name, text) in files) {
        // A fixed time, so the same content always gives the same file.
        zip.putNextEntry(ZipEntry(name).apply { time = 0 })
        zip.write(text.toByteArray())
        zip.closeEntry()
      }
    }
    return all.toByteArray()
  }

  private fun fingerprint(bytes: ByteArray) =
    MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

  private companion object {
    const val READ_AND_WRITE = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
  }
}

internal class PickFile : AppContextActivityResultContract<Ask, String?> {
  override fun createIntent(context: Context, input: Ask): Intent =
    Intent(if (input.name.isEmpty()) Intent.ACTION_OPEN_DOCUMENT else Intent.ACTION_CREATE_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = input.mime
      if (input.name.isNotEmpty()) putExtra(Intent.EXTRA_TITLE, input.name)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
    }

  override fun parseResult(input: Ask, resultCode: Int, intent: Intent?): String? =
    if (resultCode == Activity.RESULT_OK) intent?.data?.toString() else null
}

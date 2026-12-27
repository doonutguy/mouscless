package com.doonutguy.labelreader

import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.max

/** Enough to read small print. A full picture would take several times the memory. */
private const val LONGEST_SIDE = 2400

class LabelReaderModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun open(uri: Uri): InputImage {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return InputImage.fromFilePath(context, uri)
    // Also turns the picture upright.
    val picture = ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
      val times = LONGEST_SIDE.toFloat() / max(info.size.width, info.size.height)
      if (times < 1) decoder.setTargetSize((info.size.width * times).toInt(), (info.size.height * times).toInt())
      decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
    }
    return InputImage.fromBitmap(picture, 0)
  }

  override fun definition() = ModuleDefinition {
    Name("LabelReader")

    // Every line of text in the picture, with where it stands in pixels.
    AsyncFunction("read") { uri: String, promise: Promise ->
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(open(Uri.parse(uri)))
        .addOnSuccessListener { found ->
          promise.resolve(
            found.textBlocks.flatMap { it.lines }.mapNotNull { line ->
              line.boundingBox?.let { box ->
                mapOf("text" to line.text, "x" to box.left, "y" to box.top, "width" to box.width(), "height" to box.height())
              }
            }
          )
        }
        .addOnFailureListener { error -> promise.reject("ERR_LABEL_READER", error.message, error) }
        .addOnCompleteListener { recognizer.close() }
    }
  }
}

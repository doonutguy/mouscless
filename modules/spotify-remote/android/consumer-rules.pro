# Spotify's library turns messages into objects by class and field name, so
# shrinking or renaming it breaks the connection without an error at build time.
-keep class com.spotify.** { *; }
-keepattributes Signature, *Annotation*, InnerClasses, EnclosingMethod
# It can use Jackson instead of Gson, and names an annotation it does not ship.
-dontwarn com.fasterxml.jackson.**
-dontwarn com.spotify.base.annotations.**

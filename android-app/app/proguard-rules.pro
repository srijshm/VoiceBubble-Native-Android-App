# Keep Room database and entities
-keep class * extends androidx.room.RoomDatabase
-keep @androidx.room.Entity class *
-dontwarn androidx.room.paging.**

# Keep Android services and broadcast receivers
-keep class com.srinath.voicebubble.service.** { *; }

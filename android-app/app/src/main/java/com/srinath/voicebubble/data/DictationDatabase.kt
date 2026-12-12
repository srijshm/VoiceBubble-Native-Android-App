package com.srinath.voicebubble.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [DictationHistoryEntity::class, DailyStatsEntity::class],
    version = 1,
    exportSchema = false
)
abstract class DictationDatabase : RoomDatabase() {

    abstract fun dictationDao(): DictationDao

    companion object {
        @Volatile
        private var INSTANCE: DictationDatabase? = null

        fun getInstance(context: Context): DictationDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    DictationDatabase::class.java,
                    "voicebubble_local.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}

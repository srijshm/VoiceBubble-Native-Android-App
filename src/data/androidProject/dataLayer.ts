import { AndroidProjectFile } from './types';

export const dataLayerFiles: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/srinath/voicebubble/VoiceBubbleApp.kt',
    category: 'Data & Storage',
    language: 'kotlin',
    summary: 'Application class providing singletons for on-device DataStore settings and Room database.',
    content: `package com.srinath.voicebubble

import android.app.Application
import android.content.Context
import com.srinath.voicebubble.data.DictationDatabase
import com.srinath.voicebubble.data.DictationRepository
import com.srinath.voicebubble.data.SettingsRepository

object CrashLogger {
    private const val PREFS = "voicebubble_diag"
    private const val KEY_LAST_ERROR = "last_error"

    fun install(context: Context) {
        val appCtx = context.applicationContext
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            runCatching {
                val topFrame = throwable.stackTrace.firstOrNull()?.toString().orEmpty()
                val summary = "\${throwable.javaClass.simpleName}: \${throwable.message ?: "no message"} at $topFrame"
                appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_LAST_ERROR, summary)
                    .commit()
            }
            previous?.uncaughtException(thread, throwable)
        }
    }

    fun getLastError(context: Context): String? {
        return context.applicationContext
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_LAST_ERROR, null)
            ?.takeIf { it.isNotBlank() }
    }

    fun clear(context: Context) {
        context.applicationContext
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_LAST_ERROR)
            .apply()
    }
}

class VoiceBubbleApp : Application() {

    lateinit var settingsRepository: SettingsRepository
        private set

    lateinit var dictationRepository: DictationRepository
        private set

    override fun onCreate() {
        super.onCreate()
        CrashLogger.install(this)
        settingsRepository = SettingsRepository(this)
        val database = DictationDatabase.getInstance(this)
        dictationRepository = DictationRepository(database.dictationDao())
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/data/SettingsRepository.kt',
    category: 'Data & Storage',
    language: 'kotlin',
    summary: 'DataStore preferences for live bubble opacity, size, typing speed, pause length, boot toggle, and bubble position.',
    content: `package com.srinath.voicebubble.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.voiceBubbleDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "voicebubble_settings"
)

data class BubbleSettings(
    val bubbleOpacity: Float = 0.90f,      // 0.10f .. 1.0f
    val bubbleSizeDp: Int = 58,            // 44 .. 76 dp
    val typingSpeedWpm: Int = 35,          // Default 35 WPM on phone keyboard
    val autoStopPauseMs: Long = 4000L,     // Default 4 seconds of full silence
    val continuousListening: Boolean = true,
    val showLivePreview: Boolean = true,
    val smartPunctuation: Boolean = true,
    val startOnBoot: Boolean = false,
    val preferOnDevice: Boolean = false,
    val bubbleYPositionPx: Int = 420,
    val bubbleSnapRight: Boolean = true
)

class SettingsRepository(private val context: Context) {

    private object Keys {
        val BUBBLE_OPACITY = floatPreferencesKey("bubble_opacity")
        val BUBBLE_SIZE_DP = intPreferencesKey("bubble_size_dp")
        val TYPING_SPEED_WPM = intPreferencesKey("typing_speed_wpm")
        val AUTO_STOP_PAUSE_MS = longPreferencesKey("auto_stop_pause_ms")
        val CONTINUOUS_LISTENING = booleanPreferencesKey("continuous_listening")
        val SHOW_LIVE_PREVIEW = booleanPreferencesKey("show_live_preview")
        val SMART_PUNCTUATION = booleanPreferencesKey("smart_punctuation")
        val START_ON_BOOT = booleanPreferencesKey("start_on_boot")
        val PREFER_ON_DEVICE = booleanPreferencesKey("prefer_on_device")
        val BUBBLE_Y_POS = intPreferencesKey("bubble_y_pos")
        val BUBBLE_SNAP_RIGHT = booleanPreferencesKey("bubble_snap_right")
    }

    val settingsFlow: Flow<BubbleSettings> = context.voiceBubbleDataStore.data.map { prefs ->
        BubbleSettings(
            bubbleOpacity = (prefs[Keys.BUBBLE_OPACITY] ?: 0.90f).coerceIn(0.10f, 1.0f),
            bubbleSizeDp = (prefs[Keys.BUBBLE_SIZE_DP] ?: 58).coerceIn(44, 76),
            typingSpeedWpm = (prefs[Keys.TYPING_SPEED_WPM] ?: 35).coerceIn(15, 90),
            autoStopPauseMs = (prefs[Keys.AUTO_STOP_PAUSE_MS] ?: 4000L).coerceIn(2000L, 10000L),
            continuousListening = prefs[Keys.CONTINUOUS_LISTENING] ?: true,
            showLivePreview = prefs[Keys.SHOW_LIVE_PREVIEW] ?: true,
            smartPunctuation = prefs[Keys.SMART_PUNCTUATION] ?: true,
            startOnBoot = prefs[Keys.START_ON_BOOT] ?: false,
            preferOnDevice = prefs[Keys.PREFER_ON_DEVICE] ?: false,
            bubbleYPositionPx = prefs[Keys.BUBBLE_Y_POS] ?: 420,
            bubbleSnapRight = prefs[Keys.BUBBLE_SNAP_RIGHT] ?: true
        )
    }

    suspend fun getCurrent(): BubbleSettings = settingsFlow.first()

    suspend fun setBubbleOpacity(opacity: Float) {
        context.voiceBubbleDataStore.edit {
            it[Keys.BUBBLE_OPACITY] = opacity.coerceIn(0.10f, 1.0f)
        }
    }

    suspend fun setBubbleSizeDp(sizeDp: Int) {
        context.voiceBubbleDataStore.edit {
            it[Keys.BUBBLE_SIZE_DP] = sizeDp.coerceIn(44, 76)
        }
    }

    suspend fun setTypingSpeedWpm(wpm: Int) {
        context.voiceBubbleDataStore.edit {
            it[Keys.TYPING_SPEED_WPM] = wpm.coerceIn(15, 90)
        }
    }

    suspend fun setAutoStopPauseMs(pauseMs: Long) {
        context.voiceBubbleDataStore.edit {
            it[Keys.AUTO_STOP_PAUSE_MS] = pauseMs.coerceIn(2000L, 10000L)
        }
    }

    suspend fun setContinuousListening(enabled: Boolean) {
        context.voiceBubbleDataStore.edit {
            it[Keys.CONTINUOUS_LISTENING] = enabled
        }
    }

    suspend fun setShowLivePreview(enabled: Boolean) {
        context.voiceBubbleDataStore.edit {
            it[Keys.SHOW_LIVE_PREVIEW] = enabled
        }
    }

    suspend fun setSmartPunctuation(enabled: Boolean) {
        context.voiceBubbleDataStore.edit {
            it[Keys.SMART_PUNCTUATION] = enabled
        }
    }

    suspend fun setStartOnBoot(enabled: Boolean) {
        context.voiceBubbleDataStore.edit {
            it[Keys.START_ON_BOOT] = enabled
        }
    }

    suspend fun setPreferOnDevice(enabled: Boolean) {
        context.voiceBubbleDataStore.edit {
            it[Keys.PREFER_ON_DEVICE] = enabled
        }
    }

    suspend fun saveBubblePosition(yPx: Int, snapRight: Boolean) {
        context.voiceBubbleDataStore.edit {
            it[Keys.BUBBLE_Y_POS] = yPx
            it[Keys.BUBBLE_SNAP_RIGHT] = snapRight
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/data/DictationEntities.kt',
    category: 'Data & Storage',
    language: 'kotlin',
    summary: 'Room entities for the last 50 dictations and durable daily usage totals.',
    content: `package com.srinath.voicebubble.data

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * Stores recent dictations (automatically trimmed to the latest 50 items).
 */
@Entity(tableName = "dictation_history")
data class DictationHistoryEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val text: String,
    val languageCode: String,
    val languageName: String,
    val wordCount: Int,
    val speakingDurationMs: Long,
    val timestampMs: Long
)

/**
 * Lightweight per-day aggregate so all-time, monthly, weekly, and 7-day chart stats
 * remain accurate even when history trims past 50 entries or items are deleted.
 */
@Entity(tableName = "daily_stats")
data class DailyStatsEntity(
    @PrimaryKey val dayKey: String, // yyyy-MM-dd
    val sessions: Int,
    val words: Int,
    val speakingDurationMs: Long
)
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/data/DictationDao.kt',
    category: 'Data & Storage',
    language: 'kotlin',
    summary: 'Room DAO queries for recent 50 history items, daily stats upserts, and deletions.',
    content: `package com.srinath.voicebubble.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface DictationDao {

    @Query("SELECT * FROM dictation_history ORDER BY timestampMs DESC LIMIT 50")
    fun observeHistory(): Flow<List<DictationHistoryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertHistory(item: DictationHistoryEntity)

    @Query("DELETE FROM dictation_history WHERE id = :id")
    suspend fun deleteHistoryItem(id: Long)

    @Query("DELETE FROM dictation_history")
    suspend fun clearHistory()

    @Query(
        """
        DELETE FROM dictation_history
        WHERE id NOT IN (
            SELECT id FROM dictation_history ORDER BY timestampMs DESC LIMIT 50
        )
        """
    )
    suspend fun trimHistoryTo50()

    @Query("SELECT * FROM daily_stats WHERE dayKey = :dayKey LIMIT 1")
    suspend fun getDailyStat(dayKey: String): DailyStatsEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDailyStat(stat: DailyStatsEntity)

    @Query("SELECT * FROM daily_stats ORDER BY dayKey ASC")
    fun observeAllDailyStats(): Flow<List<DailyStatsEntity>>
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/data/DictationDatabase.kt',
    category: 'Data & Storage',
    language: 'kotlin',
    summary: 'Local Room SQLite database stored strictly on the phone.',
    content: `package com.srinath.voicebubble.data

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
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/data/DictationRepository.kt',
    category: 'Data & Storage',
    language: 'kotlin',
    summary: 'Computes words dictated, speaking time, time saved (today/week/month/all-time), and 7-day chart series.',
    content: `package com.srinath.voicebubble.data

import kotlinx.coroutines.flow.Flow
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import kotlin.math.max
import kotlin.math.roundToLong

data class DayChartBar(
    val dayKey: String,
    val shortLabel: String, // Mon, Tue...
    val words: Int,
    val timeSavedSeconds: Long
)

data class UsageStatsSummary(
    val daysUsed: Int = 0,
    val totalSessions: Int = 0,
    val totalWords: Int = 0,
    val totalSpeakingSeconds: Long = 0,
    val timeSavedTodaySeconds: Long = 0,
    val timeSavedWeekSeconds: Long = 0,
    val timeSavedMonthSeconds: Long = 0,
    val timeSavedAllTimeSeconds: Long = 0,
    val last7Days: List<DayChartBar> = emptyList()
)

class DictationRepository(private val dao: DictationDao) {

    private val dayFormatter = DateTimeFormatter.ISO_LOCAL_DATE
    private val shortDayFormatter = DateTimeFormatter.ofPattern("EEE")

    val historyFlow: Flow<List<DictationHistoryEntity>> = dao.observeHistory()
    val dailyStatsFlow: Flow<List<DailyStatsEntity>> = dao.observeAllDailyStats()

    suspend fun recordDictation(
        text: String,
        languageCode: String,
        languageName: String,
        speakingDurationMs: Long
    ) {
        val cleaned = text.trim()
        if (cleaned.isEmpty()) return

        val words = countWords(cleaned)
        val safeDurationMs = max(1000L, speakingDurationMs)
        val now = System.currentTimeMillis()
        val todayKey = LocalDate.now().format(dayFormatter)

        dao.insertHistory(
            DictationHistoryEntity(
                text = cleaned,
                languageCode = languageCode,
                languageName = languageName,
                wordCount = words,
                speakingDurationMs = safeDurationMs,
                timestampMs = now
            )
        )
        dao.trimHistoryTo50()

        val existing = dao.getDailyStat(todayKey)
        val updated = if (existing == null) {
            DailyStatsEntity(
                dayKey = todayKey,
                sessions = 1,
                words = words,
                speakingDurationMs = safeDurationMs
            )
        } else {
            existing.copy(
                sessions = existing.sessions + 1,
                words = existing.words + words,
                speakingDurationMs = existing.speakingDurationMs + safeDurationMs
            )
        }
        dao.upsertDailyStat(updated)
    }

    suspend fun deleteHistoryItem(id: Long) = dao.deleteHistoryItem(id)

    suspend fun clearHistory() = dao.clearHistory()

    fun buildSummary(
        allDays: List<DailyStatsEntity>,
        typingSpeedWpm: Int
    ): UsageStatsSummary {
        val safeWpm = typingSpeedWpm.coerceAtLeast(10)
        val today = LocalDate.now()
        val weekStart = today.minusDays(6)
        val monthStart = today.withDayOfMonth(1)

        val statsByKey = allDays.associateBy { it.dayKey }

        var totalSessions = 0
        var totalWords = 0
        var totalSpeakingMs = 0L

        var todayWords = 0
        var todaySpeakingMs = 0L
        var weekWords = 0
        var weekSpeakingMs = 0L
        var monthWords = 0
        var monthSpeakingMs = 0L

        for (entry in allDays) {
            totalSessions += entry.sessions
            totalWords += entry.words
            totalSpeakingMs += entry.speakingDurationMs

            val date = runCatching { LocalDate.parse(entry.dayKey, dayFormatter) }.getOrNull()
                ?: continue

            if (date == today) {
                todayWords += entry.words
                todaySpeakingMs += entry.speakingDurationMs
            }
            if (!date.isBefore(weekStart) && !date.isAfter(today)) {
                weekWords += entry.words
                weekSpeakingMs += entry.speakingDurationMs
            }
            if (!date.isBefore(monthStart) && !date.isAfter(today)) {
                monthWords += entry.words
                monthSpeakingMs += entry.speakingDurationMs
            }
        }

        val last7Days = (6L downTo 0L).map { offset ->
            val date = today.minusDays(offset)
            val key = date.format(dayFormatter)
            val stat = statsByKey[key]
            val words = stat?.words ?: 0
            val speakingMs = stat?.speakingDurationMs ?: 0L
            DayChartBar(
                dayKey = key,
                shortLabel = date.format(shortDayFormatter),
                words = words,
                timeSavedSeconds = calculateTimeSavedSeconds(words, speakingMs, safeWpm)
            )
        }

        return UsageStatsSummary(
            daysUsed = allDays.count { it.sessions > 0 },
            totalSessions = totalSessions,
            totalWords = totalWords,
            totalSpeakingSeconds = totalSpeakingMs / 1000L,
            timeSavedTodaySeconds = calculateTimeSavedSeconds(todayWords, todaySpeakingMs, safeWpm),
            timeSavedWeekSeconds = calculateTimeSavedSeconds(weekWords, weekSpeakingMs, safeWpm),
            timeSavedMonthSeconds = calculateTimeSavedSeconds(monthWords, monthSpeakingMs, safeWpm),
            timeSavedAllTimeSeconds = calculateTimeSavedSeconds(totalWords, totalSpeakingMs, safeWpm),
            last7Days = last7Days
        )
    }

    companion object {
        fun countWords(text: String): Int {
            return text.trim()
                .split(Regex("\\\\s+"))
                .count { it.isNotBlank() }
        }

        /**
         * Time saved = (words / typingSpeedWpm) - speakingTime
         */
        fun calculateTimeSavedSeconds(
            words: Int,
            speakingDurationMs: Long,
            typingSpeedWpm: Int
        ): Long {
            if (words <= 0) return 0L
            val typingSeconds = (words.toDouble() / typingSpeedWpm.toDouble()) * 60.0
            val speakingSeconds = speakingDurationMs.toDouble() / 1000.0
            return max(0.0, typingSeconds - speakingSeconds).roundToLong()
        }

        /**
         * Formats durations cleanly as "2 hours 14 minutes", "14 minutes", or "45 seconds".
         */
        fun formatDurationFriendly(totalSeconds: Long): String {
            if (totalSeconds <= 0L) return "0 minutes"
            if (totalSeconds < 60L) return "$totalSeconds seconds"
            val totalMinutes = totalSeconds / 60L
            val hours = totalMinutes / 60L
            val minutes = totalMinutes % 60L
            return when {
                hours > 0 && minutes > 0 -> {
                    val hLabel = if (hours == 1L) "hour" else "hours"
                    val mLabel = if (minutes == 1L) "minute" else "minutes"
                    "$hours $hLabel $minutes $mLabel"
                }
                hours > 0 -> {
                    val hLabel = if (hours == 1L) "hour" else "hours"
                    "$hours $hLabel"
                }
                else -> {
                    val mLabel = if (minutes == 1L) "minute" else "minutes"
                    "$minutes $mLabel"
                }
            }
        }
    }
}
`,
  },
];

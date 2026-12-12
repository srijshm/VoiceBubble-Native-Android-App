package com.srinath.voicebubble.data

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
                .split(Regex("\\s+"))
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

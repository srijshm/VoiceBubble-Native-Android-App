package com.srinath.voicebubble.data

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

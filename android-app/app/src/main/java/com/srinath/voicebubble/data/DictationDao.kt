package com.srinath.voicebubble.data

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

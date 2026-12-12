package com.srinath.voicebubble.data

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

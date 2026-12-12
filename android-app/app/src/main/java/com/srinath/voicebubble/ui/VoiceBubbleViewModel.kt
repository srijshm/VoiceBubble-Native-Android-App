package com.srinath.voicebubble.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.srinath.voicebubble.VoiceBubbleApp
import com.srinath.voicebubble.data.BubbleSettings
import com.srinath.voicebubble.data.DictationHistoryEntity
import com.srinath.voicebubble.data.UsageStatsSummary
import com.srinath.voicebubble.service.FloatingBubbleService
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class VoiceBubbleViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as VoiceBubbleApp
    private val settingsRepo = app.settingsRepository
    private val dictationRepo = app.dictationRepository

    val settings: StateFlow<BubbleSettings> = settingsRepo.settingsFlow.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = BubbleSettings()
    )

    val history: StateFlow<List<DictationHistoryEntity>> = dictationRepo.historyFlow.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = emptyList()
    )

    val stats: StateFlow<UsageStatsSummary> = combine(
        dictationRepo.dailyStatsFlow,
        settingsRepo.settingsFlow
    ) { dailyList, currentSettings ->
        dictationRepo.buildSummary(dailyList, currentSettings.typingSpeedWpm)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UsageStatsSummary()
    )

    val isBubbleRunning: StateFlow<Boolean> = FloatingBubbleService.isRunningFlow
    val isBubbleListening: StateFlow<Boolean> = FloatingBubbleService.isListeningFlow

    fun setBubbleOpacity(value: Float) = viewModelScope.launch {
        settingsRepo.setBubbleOpacity(value)
    }

    fun setBubbleSizeDp(sizeDp: Int) = viewModelScope.launch {
        settingsRepo.setBubbleSizeDp(sizeDp)
    }

    fun setTypingSpeedWpm(wpm: Int) = viewModelScope.launch {
        settingsRepo.setTypingSpeedWpm(wpm)
    }

    fun setAutoStopPauseMs(ms: Long) = viewModelScope.launch {
        settingsRepo.setAutoStopPauseMs(ms)
    }

    fun setContinuousListening(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setContinuousListening(enabled)
    }

    fun setShowLivePreview(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setShowLivePreview(enabled)
    }

    fun setSmartPunctuation(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setSmartPunctuation(enabled)
    }

    fun setStartOnBoot(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setStartOnBoot(enabled)
    }

    fun setPreferOnDevice(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setPreferOnDevice(enabled)
    }

    fun deleteHistoryItem(id: Long) = viewModelScope.launch {
        dictationRepo.deleteHistoryItem(id)
    }

    fun clearHistory() = viewModelScope.launch {
        dictationRepo.clearHistory()
    }
}

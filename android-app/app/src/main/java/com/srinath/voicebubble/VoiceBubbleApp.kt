package com.srinath.voicebubble

import android.app.Application
import com.srinath.voicebubble.data.DictationDatabase
import com.srinath.voicebubble.data.DictationRepository
import com.srinath.voicebubble.data.SettingsRepository

class VoiceBubbleApp : Application() {

    lateinit var settingsRepository: SettingsRepository
        private set

    lateinit var dictationRepository: DictationRepository
        private set

    override fun onCreate() {
        super.onCreate()
        settingsRepository = SettingsRepository(this)
        val database = DictationDatabase.getInstance(this)
        dictationRepository = DictationRepository(database.dictationDao())
    }
}

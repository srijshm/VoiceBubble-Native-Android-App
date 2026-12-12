package com.srinath.voicebubble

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
                val summary = "${throwable.javaClass.simpleName}: ${throwable.message ?: "no message"} at $topFrame"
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

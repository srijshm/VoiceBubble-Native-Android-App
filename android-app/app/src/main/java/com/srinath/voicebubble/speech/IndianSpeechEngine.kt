package com.srinath.voicebubble.speech

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognitionService
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import java.util.Locale

data class SpeechResult(
    val text: String,
    val languageCode: String,
    val languageName: String,
    val speakingDurationMs: Long
)

private enum class EngineBackend {
    DEFAULT_RECOGNIZER,
    EXPLICIT_COMPONENT,
    ON_DEVICE_RECOGNIZER
}

private data class EngineAttempt(
    val backend: EngineBackend,
    val component: ComponentName? = null,
    val enableAutoLangDetect: Boolean = false,
    val enableFormatting: Boolean = false,
    val preferOfflineExtra: Boolean = false
)

/**
 * 100% free continuous speech-to-text engine built on Android's native SpeechRecognizer.
 * - Never cuts you off mid-sentence: automatically restarts seamlessly between breaths
 *   in continuous mode until you tap the bubble or stay silent for your chosen silence duration.
 * - Streams live partial words for real-time on-screen preview and commits each finished
 *   phrase immediately into your cursor.
 * - Self-heals from Android 13-15 code 11 disconnects while preserving Google's built-in
 *   formatting whenever supported, plus SmartPunctuator for reliable commas, full stops,
 *   question marks, capitalization, and spoken commands.
 */
class IndianSpeechEngine(
    private val context: Context,
    private val onListeningChanged: (Boolean) -> Unit,
    private val onLivePartial: (stable: String, unstable: String) -> Unit,
    private val onPhraseFinalized: (SpeechResult) -> Unit,
    private val onSessionCompleted: (SpeechResult) -> Unit,
    private val onFriendlyError: (String) -> Unit
) {

    companion object {
        val INDIAN_LOCALES = arrayListOf(
            "en-IN", // Indian English
            "hi-IN", // Hindi (Devanagari)
            "ta-IN", // Tamil
            "te-IN", // Telugu
            "kn-IN", // Kannada
            "ml-IN", // Malayalam
            "mr-IN", // Marathi
            "bn-IN", // Bengali
            "gu-IN", // Gujarati
            "pa-IN"  // Punjabi
        )

        private val LOCALE_NAMES = mapOf(
            "en-IN" to "English (India)",
            "hi-IN" to "Hindi",
            "ta-IN" to "Tamil",
            "te-IN" to "Telugu",
            "kn-IN" to "Kannada",
            "ml-IN" to "Malayalam",
            "mr-IN" to "Marathi",
            "bn-IN" to "Bengali",
            "gu-IN" to "Gujarati",
            "pa-IN" to "Punjabi"
        )
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var recognizer: SpeechRecognizer? = null
    private var isListening = false

    private var sessionStartMs = 0L
    private var lastSpeechActivityMs = 0L
    private var detectedLocale = "en-IN"
    private var lastPartialText = ""
    private var lastUnstableText = ""
    private var nextStartsNewSentence = true

    private var currentPauseMs = 4000L
    private var continuousMode = true
    private var smartPunctuationEnabled = true
    private var preferOnDeviceMode = false

    private val sessionChunks = mutableListOf<String>()
    private var sessionPrimaryLocale = "en-IN"

    private var attemptQueue: List<EngineAttempt> = emptyList()
    private var attemptIndex = 0
    private var lastWorkingAttempt: EngineAttempt? = null
    private var sessionToken = 0
    private var segmentToken = 0

    fun startListening(
        pauseLengthMs: Long,
        preferOnDevice: Boolean,
        continuous: Boolean,
        smartPunctuation: Boolean
    ) {
        mainHandler.post {
            if (isListening) return@post

            sessionToken++
            segmentToken++
            currentPauseMs = pauseLengthMs.coerceIn(2000L, 10000L)
            preferOnDeviceMode = preferOnDevice
            continuousMode = continuous
            smartPunctuationEnabled = smartPunctuation

            detectedLocale = "en-IN"
            sessionPrimaryLocale = "en-IN"
            lastPartialText = ""
            lastUnstableText = ""
            nextStartsNewSentence = true
            sessionChunks.clear()
            sessionStartMs = System.currentTimeMillis()
            lastSpeechActivityMs = sessionStartMs

            attemptQueue = buildAttemptQueue(preferOnDevice)
            attemptIndex = 0

            if (attemptQueue.isEmpty()) {
                onFriendlyError("No speech service found. Please install 'Speech Recognition & Synthesis from Google' from Play Store.")
                onListeningChanged(false)
                return@post
            }

            isListening = true
            onListeningChanged(true)
            onLivePartial("", "")
            runAttempt(primaryLocale = "en-IN", index = 0, token = sessionToken)
        }
    }

    fun stopListening() {
        mainHandler.post {
            if (!isListening) return@post
            val stoppingToken = sessionToken
            // Invalidate further automatic restarts
            sessionToken++

            val remainingPartial = combineStableAndUnstable(lastPartialText, lastUnstableText)
            lastPartialText = ""
            lastUnstableText = ""

            runCatching { recognizer?.stopListening() }
            cleanupRecognizer(notifyStopped = true)
            onLivePartial("", "")

            // Commit any partial words spoken right before tapping stop so nothing is lost
            if (remainingPartial.isNotEmpty()) {
                commitPhrase(remainingPartial, isSessionEnd = true)
            }

            finishSessionIfHasContent(stoppingToken)
        }
    }

    fun destroy() {
        mainHandler.post {
            sessionToken++
            segmentToken++
            cleanupRecognizer(notifyStopped = true)
            onLivePartial("", "")
        }
    }

    private fun buildAttemptQueue(preferOnDevice: Boolean): List<EngineAttempt> {
        val list = mutableListOf<EngineAttempt>()
        val online = hasInternet()
        val hasStandard = runCatching { SpeechRecognizer.isRecognitionAvailable(context) }.getOrDefault(false)
        val hasOnDevice = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            runCatching { SpeechRecognizer.isOnDeviceRecognitionAvailable(context) }.getOrDefault(false)
        val components = discoverRecognitionComponents()

        lastWorkingAttempt?.let { saved ->
            if (online || saved.backend == EngineBackend.ON_DEVICE_RECOGNIZER) {
                list.add(saved)
            }
        }

        if (!online && hasOnDevice) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                list.add(
                    EngineAttempt(
                        backend = EngineBackend.ON_DEVICE_RECOGNIZER,
                        enableAutoLangDetect = false,
                        enableFormatting = true,
                        preferOfflineExtra = true
                    )
                )
            }
            list.add(
                EngineAttempt(
                    backend = EngineBackend.ON_DEVICE_RECOGNIZER,
                    enableAutoLangDetect = false,
                    enableFormatting = false,
                    preferOfflineExtra = true
                )
            )
        }

        if (hasStandard) {
            // Tier 1: Full Android 13+ auto language detection + Google auto-formatting
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                list.add(
                    EngineAttempt(
                        backend = EngineBackend.DEFAULT_RECOGNIZER,
                        enableAutoLangDetect = true,
                        enableFormatting = true,
                        preferOfflineExtra = preferOnDevice
                    )
                )
                // Tier 2: Google auto-formatting WITHOUT multi-language detect (avoids OEM code 11 while keeping neural punctuation!)
                list.add(
                    EngineAttempt(
                        backend = EngineBackend.DEFAULT_RECOGNIZER,
                        enableAutoLangDetect = false,
                        enableFormatting = true,
                        preferOfflineExtra = false
                    )
                )
            }
            // Tier 3: Clean standard intent
            list.add(
                EngineAttempt(
                    backend = EngineBackend.DEFAULT_RECOGNIZER,
                    enableAutoLangDetect = false,
                    enableFormatting = false,
                    preferOfflineExtra = false
                )
            )
        }

        // Tier 4: Explicit Google/system RecognitionService components (try with formatting first, then clean)
        for (component in components) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                list.add(
                    EngineAttempt(
                        backend = EngineBackend.EXPLICIT_COMPONENT,
                        component = component,
                        enableAutoLangDetect = false,
                        enableFormatting = true,
                        preferOfflineExtra = false
                    )
                )
            }
            list.add(
                EngineAttempt(
                    backend = EngineBackend.EXPLICIT_COMPONENT,
                    component = component,
                    enableAutoLangDetect = false,
                    enableFormatting = false,
                    preferOfflineExtra = false
                )
            )
        }

        // Tier 5: On-device recognizer clean fallback
        if (hasOnDevice) {
            list.add(
                EngineAttempt(
                    backend = EngineBackend.ON_DEVICE_RECOGNIZER,
                    enableAutoLangDetect = false,
                    enableFormatting = false,
                    preferOfflineExtra = true
                )
            )
        }

        return list.distinct()
    }

    private fun discoverRecognitionComponents(): List<ComponentName> {
        return runCatching {
            val queryIntent = Intent(RecognitionService.SERVICE_INTERFACE)
            val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.packageManager.queryIntentServices(
                    queryIntent,
                    PackageManager.ResolveInfoFlags.of(0L)
                )
            } else {
                @Suppress("DEPRECATION")
                context.packageManager.queryIntentServices(queryIntent, 0)
            }

            resolved
                .mapNotNull { info ->
                    val si = info.serviceInfo ?: return@mapNotNull null
                    ComponentName(si.packageName, si.name)
                }
                .sortedBy { comp ->
                    when {
                        comp.packageName == "com.google.android.tts" -> 0
                        comp.packageName == "com.google.android.googlequicksearchbox" -> 1
                        comp.packageName == "com.google.android.as" -> 2
                        comp.packageName.startsWith("com.google.") -> 3
                        else -> 4
                    }
                }
        }.getOrDefault(emptyList())
    }

    private fun runAttempt(primaryLocale: String, index: Int, token: Int) {
        if (token != sessionToken || !isListening) return
        if (index >= attemptQueue.size) {
            finishSessionOrShowError(
                token,
                "Speech service couldn't connect. Open Play Store and update 'Speech Recognition & Synthesis from Google'."
            )
            return
        }

        attemptIndex = index
        segmentToken++
        val activeSegment = segmentToken
        val attempt = attemptQueue[index]
        cleanupRecognizer(notifyStopped = false)

        try {
            val sr = createRecognizerFor(attempt)
            if (sr == null) {
                advanceToNextAttempt(primaryLocale, token)
                return
            }

            recognizer = sr
            sr.setRecognitionListener(createListener(primaryLocale, attempt, token, activeSegment))
            val intent = buildRecognizerIntent(primaryLocale, attempt)
            sr.startListening(intent)
        } catch (_: SecurityException) {
            cleanupRecognizer(notifyStopped = true)
            onLivePartial("", "")
            onFriendlyError("Microphone permission is needed. Open VoiceBubble to turn it on.")
        } catch (_: Throwable) {
            advanceToNextAttempt(primaryLocale, token)
        }
    }

    private fun restartContinuousSegment(token: Int, delayMs: Long = 40L) {
        if (token != sessionToken || !isListening) return
        cleanupRecognizer(notifyStopped = false)
        mainHandler.postDelayed({
            if (token == sessionToken && isListening) {
                // Use the proven working attempt immediately on restart for minimal word gap
                val startIndex = lastWorkingAttempt?.let { saved ->
                    attemptQueue.indexOf(saved).takeIf { it >= 0 }
                } ?: attemptIndex.coerceIn(0, (attemptQueue.size - 1).coerceAtLeast(0))
                runAttempt(primaryLocale = "en-IN", index = startIndex, token = token)
            }
        }, delayMs)
    }

    private fun advanceToNextAttempt(primaryLocale: String, token: Int) {
        if (token != sessionToken || !isListening) return
        val nextIndex = attemptIndex + 1
        if (nextIndex < attemptQueue.size) {
            cleanupRecognizer(notifyStopped = false)
            mainHandler.postDelayed({
                if (token == sessionToken && isListening) {
                    runAttempt(primaryLocale, nextIndex, token)
                }
            }, 150L)
        } else {
            finishSessionOrShowError(
                token,
                "Voice service disconnected. Please enable 'Speech Recognition & Synthesis from Google' in Phone Settings."
            )
        }
    }

    private fun createRecognizerFor(attempt: EngineAttempt): SpeechRecognizer? {
        return runCatching {
            when (attempt.backend) {
                EngineBackend.ON_DEVICE_RECOGNIZER -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                        SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
                    } else {
                        null
                    }
                }
                EngineBackend.EXPLICIT_COMPONENT -> {
                    val comp = attempt.component ?: return@runCatching null
                    SpeechRecognizer.createSpeechRecognizer(context, comp)
                }
                EngineBackend.DEFAULT_RECOGNIZER -> {
                    SpeechRecognizer.createSpeechRecognizer(context)
                }
            }
        }.getOrNull()
    }

    private fun buildRecognizerIntent(primaryLocale: String, attempt: EngineAttempt): Intent {
        // Longer silence & minimum stream windows keep continuous fast speech uninterrupted
        val segmentSilenceMs = if (continuousMode) {
            currentPauseMs.coerceAtLeast(5000L)
        } else {
            currentPauseMs
        }

        return Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
            )
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, primaryLocale)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, primaryLocale)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)

            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,
                segmentSilenceMs
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,
                segmentSilenceMs
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS,
                if (continuousMode) 15000L else 1500L
            )

            if (attempt.preferOfflineExtra) {
                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && attempt.enableAutoLangDetect) {
                putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_DETECTION, true)
                putStringArrayListExtra(
                    RecognizerIntent.EXTRA_LANGUAGE_DETECTION_ALLOWED_LANGUAGES,
                    INDIAN_LOCALES
                )
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && attempt.enableFormatting) {
                putExtra(
                    RecognizerIntent.EXTRA_ENABLE_FORMATTING,
                    RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY
                )
            }
        }
    }

    private fun createListener(
        primaryLocale: String,
        attempt: EngineAttempt,
        token: Int,
        activeSegment: Int
    ): RecognitionListener {
        return object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                runCatching {
                    if (token != sessionToken || activeSegment != segmentToken) return@runCatching
                    lastWorkingAttempt = attempt
                }
            }

            override fun onBeginningOfSpeech() {
                runCatching {
                    if (token != sessionToken || activeSegment != segmentToken) return@runCatching
                    lastSpeechActivityMs = System.currentTimeMillis()
                }
            }

            override fun onRmsChanged(rmsdB: Float) {
                runCatching {
                    if (token != sessionToken || activeSegment != segmentToken) return@runCatching
                    if (rmsdB > 4.0f) {
                        lastSpeechActivityMs = System.currentTimeMillis()
                    }
                }
            }

            override fun onBufferReceived(buffer: ByteArray?) = Unit

            override fun onEndOfSpeech() = Unit

            override fun onLanguageDetection(results: Bundle) {
                runCatching {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        val lang = results.getString(SpeechRecognizer.DETECTED_LANGUAGE)
                        if (!lang.isNullOrBlank()) {
                            detectedLocale = lang
                        }
                    }
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {
                runCatching {
                    if (token != sessionToken || activeSegment != segmentToken) return@runCatching
                    val stable = partialResults
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()
                        ?.trim()
                        .orEmpty()
                    // Google Speech also streams live word-by-word UNSTABLE_TEXT ~1s faster than RESULTS_RECOGNITION
                    val unstable = runCatching {
                        partialResults
                            ?.getStringArrayList("android.speech.extra.UNSTABLE_TEXT")
                            ?.firstOrNull()
                            ?.trim()
                            .orEmpty()
                    }.getOrDefault("")

                    if (stable.isNotEmpty() || unstable.isNotEmpty()) {
                        lastSpeechActivityMs = System.currentTimeMillis()
                        if (stable.isNotEmpty()) lastPartialText = stable
                        lastUnstableText = unstable
                        onLivePartial(stable, unstable)
                    }
                }
            }

            override fun onResults(results: Bundle?) {
                runCatching {
                    if (token != sessionToken || activeSegment != segmentToken) return@runCatching
                    val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    val topText = matches?.firstOrNull()?.trim().orEmpty()
                    val phraseText = topText.ifEmpty { combineStableAndUnstable(lastPartialText, lastUnstableText) }
                    lastPartialText = ""
                    lastUnstableText = ""

                    if (phraseText.isNotEmpty()) {
                        lastSpeechActivityMs = System.currentTimeMillis()
                        commitPhrase(phraseText, isSessionEnd = !continuousMode)
                        onLivePartial("", "")
                    }

                    if (continuousMode) {
                        // Fast 40ms handover keeps continuous fast speech flowing with almost zero gap
                        restartContinuousSegment(token = token, delayMs = 40L)
                    } else {
                        cleanupRecognizer(notifyStopped = true)
                        onLivePartial("", "")
                        if (sessionChunks.isEmpty()) {
                            onFriendlyError("Didn't catch that. Tap the bubble and speak again.")
                        } else {
                            finishSessionIfHasContent(token)
                        }
                    }
                }.onFailure {
                    if (continuousMode && token == sessionToken) {
                        restartContinuousSegment(token = token, delayMs = 120L)
                    } else {
                        cleanupRecognizer(notifyStopped = true)
                        onLivePartial("", "")
                    }
                }
            }

            override fun onError(error: Int) {
                runCatching {
                    if (token != sessionToken || activeSegment != segmentToken) return@runCatching

                    // 1. Deliver any captured partial words first so speech is never lost
                    val capturedPartial = combineStableAndUnstable(lastPartialText, lastUnstableText)
                    if (capturedPartial.isNotEmpty() &&
                        (error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ||
                            error == SpeechRecognizer.ERROR_NO_MATCH ||
                            error == SpeechRecognizer.ERROR_CLIENT)
                    ) {
                        lastPartialText = ""
                        lastUnstableText = ""
                        lastSpeechActivityMs = System.currentTimeMillis()
                        commitPhrase(capturedPartial, isSessionEnd = !continuousMode)
                        onLivePartial("", "")
                        if (continuousMode) {
                            restartContinuousSegment(token = token, delayMs = 60L)
                            return@runCatching
                        }
                    }

                    // 2. In continuous mode, handle natural pauses / silence gracefully
                    if (continuousMode &&
                        (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)
                    ) {
                        val silentForMs = System.currentTimeMillis() - lastSpeechActivityMs
                        if (silentForMs < currentPauseMs) {
                            // Still within the user's allowed pause — keep listening seamlessly!
                            restartContinuousSegment(token = token, delayMs = 80L)
                            return@runCatching
                        } else {
                            // User stopped talking for longer than their Auto-Stop silence setting -> finish cleanly
                            cleanupRecognizer(notifyStopped = true)
                            onLivePartial("", "")
                            if (sessionChunks.isNotEmpty()) {
                                finishSessionIfHasContent(token)
                            } else {
                                onFriendlyError("No speech heard. Tap the bubble when you're ready.")
                            }
                            return@runCatching
                        }
                    }

                    // 3. If recognizer was momentarily busy during a fast continuous restart, wait briefly and retry
                    if (continuousMode && error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                        restartContinuousSegment(token = token, delayMs = 180L)
                        return@runCatching
                    }

                    // 4. Automatically recover from server disconnect (11), unsupported language (12/13),
                    //    client (5), or server (4) by advancing cleanly to the next tier
                    val isRecoverableBackendError =
                        error != SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS &&
                            error != SpeechRecognizer.ERROR_AUDIO &&
                            error != SpeechRecognizer.ERROR_NO_MATCH &&
                            error != SpeechRecognizer.ERROR_SPEECH_TIMEOUT

                    if (isRecoverableBackendError && attemptIndex + 1 < attemptQueue.size) {
                        if (lastWorkingAttempt == attempt) {
                            lastWorkingAttempt = null
                        }
                        advanceToNextAttempt(primaryLocale, token)
                        return@runCatching
                    }

                    cleanupRecognizer(notifyStopped = true)
                    onLivePartial("", "")

                    // If we already dictated valid sentences before a late error, save the session cleanly
                    if (sessionChunks.isNotEmpty()) {
                        finishSessionIfHasContent(token)
                        return@runCatching
                    }

                    val friendlyMessage = when (error) {
                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ->
                            "Microphone permission is off. Please enable it in VoiceBubble."
                        SpeechRecognizer.ERROR_NETWORK,
                        SpeechRecognizer.ERROR_NETWORK_TIMEOUT ->
                            "No internet right now. Download Hindi & Indian English offline packs in Google Settings."
                        SpeechRecognizer.ERROR_RECOGNIZER_BUSY ->
                            "Voice recognizer is busy for a moment. Please tap again."
                        SpeechRecognizer.ERROR_NO_MATCH,
                        SpeechRecognizer.ERROR_SPEECH_TIMEOUT ->
                            "No speech heard. Tap the bubble when you're ready."
                        SpeechRecognizer.ERROR_AUDIO ->
                            "Couldn't access the microphone. Another app may be using it."
                        else ->
                            "Speech service unavailable (code $error). Check that 'Speech Recognition & Synthesis from Google' is enabled."
                    }
                    onFriendlyError(friendlyMessage)
                }.onFailure {
                    cleanupRecognizer(notifyStopped = true)
                    onLivePartial("", "")
                }
            }

            override fun onEvent(eventType: Int, params: Bundle?) = Unit
        }
    }

    private fun combineStableAndUnstable(stable: String, unstable: String): String {
        val s = stable.trim()
        val u = unstable.trim()
        return when {
            s.isEmpty() -> u
            u.isEmpty() -> s
            s.endsWith(u, ignoreCase = true) -> s
            else -> "$s $u"
        }
    }

    private fun commitPhrase(rawText: String, isSessionEnd: Boolean) {
        val inferredLocale = inferLocaleFromScript(rawText, detectedLocale)
        sessionPrimaryLocale = inferredLocale
        val languageName = LOCALE_NAMES[inferredLocale]
            ?: Locale.forLanguageTag(inferredLocale).displayLanguage.ifBlank { "English (India)" }

        val polished = SmartPunctuator.formatPhrase(
            raw = rawText,
            localeCode = inferredLocale,
            enabled = smartPunctuationEnabled,
            startsNewSentence = nextStartsNewSentence,
            isSessionEnd = isSessionEnd
        )
        if (polished.isEmpty()) return

        // Only capitalize the next phrase if this phrase actually ended a sentence
        nextStartsNewSentence = SmartPunctuator.endsSentence(polished)
        sessionChunks.add(polished)

        val elapsedMs = (System.currentTimeMillis() - sessionStartMs).coerceAtLeast(1000L)
        onPhraseFinalized(
            SpeechResult(
                text = polished,
                languageCode = inferredLocale,
                languageName = languageName,
                speakingDurationMs = elapsedMs
            )
        )
    }

    private fun finishSessionIfHasContent(token: Int) {
        if (sessionChunks.isEmpty()) return
        val combined = buildString {
            for (chunk in sessionChunks) {
                if (isEmpty()) {
                    append(chunk)
                } else if (chunk.startsWith("\n") || endsWith("\n") || chunk.first() in setOf('.', ',', '?', '!', ':', ';', '।')) {
                    append(chunk)
                } else {
                    append(' ')
                    append(chunk)
                }
            }
        }.trim()
        sessionChunks.clear()

        if (combined.isEmpty()) return
        val totalDurationMs = (System.currentTimeMillis() - sessionStartMs).coerceAtLeast(1000L)
        val languageName = LOCALE_NAMES[sessionPrimaryLocale]
            ?: Locale.forLanguageTag(sessionPrimaryLocale).displayLanguage.ifBlank { "English (India)" }

        onSessionCompleted(
            SpeechResult(
                text = combined,
                languageCode = sessionPrimaryLocale,
                languageName = languageName,
                speakingDurationMs = totalDurationMs
            )
        )
    }

    private fun finishSessionOrShowError(token: Int, errorMessage: String) {
        cleanupRecognizer(notifyStopped = true)
        onLivePartial("", "")
        if (sessionChunks.isNotEmpty()) {
            finishSessionIfHasContent(token)
        } else {
            onFriendlyError(errorMessage)
        }
    }

    private fun inferLocaleFromScript(text: String, reportedLocale: String): String {
        for (ch in text) {
            val code = ch.code
            when (code) {
                in 0x0900..0x097F -> return if (reportedLocale == "mr-IN") "mr-IN" else "hi-IN"
                in 0x0B80..0x0BFF -> return "ta-IN"
                in 0x0C00..0x0C7F -> return "te-IN"
                in 0x0C80..0x0CFF -> return "kn-IN"
                in 0x0D00..0x0D7F -> return "ml-IN"
                in 0x0980..0x09FF -> return "bn-IN"
                in 0x0A80..0x0AFF -> return "gu-IN"
                in 0x0A00..0x0A7F -> return "pa-IN"
            }
        }
        return if (reportedLocale in LOCALE_NAMES) reportedLocale else "en-IN"
    }

    private fun cleanupRecognizer(notifyStopped: Boolean) {
        if (notifyStopped) {
            isListening = false
            onListeningChanged(false)
        }
        runCatching {
            recognizer?.cancel()
            recognizer?.destroy()
        }
        recognizer = null
    }

    private fun hasInternet(): Boolean {
        return runCatching {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                ?: return@runCatching true
            val network = cm.activeNetwork ?: return@runCatching false
            val caps = cm.getNetworkCapabilities(network) ?: return@runCatching false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        }.getOrDefault(true)
    }
}

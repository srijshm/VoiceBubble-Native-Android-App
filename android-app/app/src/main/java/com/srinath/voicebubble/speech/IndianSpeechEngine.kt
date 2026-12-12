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
 * 100% free speech-to-text engine built on Android's native SpeechRecognizer.
 * - Automatically self-heals from Android 13-15 code 11 (ERROR_SERVER_DISCONNECTED) by
 *   trying full Android 13+ Indian multi-language detection first, then clean standard intent,
 *   then explicit Google RecognitionService components discovered via PackageManager, then
 *   on-device recognition. Remembers the first working configuration for instant future taps.
 * - Supports Indian English, Hindi (Devanagari), Tamil, Telugu, Kannada, Malayalam, Marathi,
 *   Bengali, Gujarati, and Punjabi with gentle punctuation and configurable pause-to-stop.
 */
class IndianSpeechEngine(
    private val context: Context,
    private val onListeningChanged: (Boolean) -> Unit,
    private val onResult: (SpeechResult) -> Unit,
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
    private var detectedLocale = "en-IN"
    private var lastPartialText = ""
    private var currentPauseMs = 2000L
    private var retriedHindiFallback = false

    private var attemptQueue: List<EngineAttempt> = emptyList()
    private var attemptIndex = 0
    private var lastWorkingAttempt: EngineAttempt? = null
    private var sessionToken = 0

    private val silenceStopRunnable = Runnable {
        if (isListening) {
            stopListening()
        }
    }

    fun startListening(pauseLengthMs: Long, preferOnDevice: Boolean) {
        mainHandler.post {
            if (isListening) return@post

            sessionToken++
            currentPauseMs = pauseLengthMs.coerceIn(1000L, 4500L)
            retriedHindiFallback = false
            detectedLocale = "en-IN"
            lastPartialText = ""

            attemptQueue = buildAttemptQueue(preferOnDevice)
            attemptIndex = 0

            if (attemptQueue.isEmpty()) {
                onFriendlyError("No speech service found. Please install 'Speech Recognition & Synthesis from Google' from Play Store.")
                onListeningChanged(false)
                return@post
            }

            isListening = true
            onListeningChanged(true)
            runAttempt(primaryLocale = "en-IN", index = 0, token = sessionToken)
        }
    }

    fun stopListening() {
        mainHandler.post {
            cancelSilenceTimer()
            if (!isListening) return@post
            runCatching { recognizer?.stopListening() }
            val currentToken = sessionToken
            mainHandler.postDelayed({
                if (isListening && currentToken == sessionToken) {
                    val fallback = lastPartialText.trim()
                    cleanupRecognizer(notifyStopped = true)
                    if (fallback.isNotEmpty()) {
                        emitFormattedResult(fallback)
                    }
                }
            }, 1500L)
        }
    }

    fun destroy() {
        mainHandler.post {
            sessionToken++
            cancelSilenceTimer()
            cleanupRecognizer(notifyStopped = true)
        }
    }

    private fun buildAttemptQueue(preferOnDevice: Boolean): List<EngineAttempt> {
        val list = mutableListOf<EngineAttempt>()
        val online = hasInternet()
        val hasStandard = runCatching { SpeechRecognizer.isRecognitionAvailable(context) }.getOrDefault(false)
        val hasOnDevice = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            runCatching { SpeechRecognizer.isOnDeviceRecognitionAvailable(context) }.getOrDefault(false)
        val components = discoverRecognitionComponents()

        // If a configuration already connected cleanly in this session, put it first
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
                        enableAutoLangDetect = true,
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
            // Tier 1: Android 13+ automatic multi-language detection
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                list.add(
                    EngineAttempt(
                        backend = EngineBackend.DEFAULT_RECOGNIZER,
                        enableAutoLangDetect = true,
                        enableFormatting = true,
                        preferOfflineExtra = preferOnDevice
                    )
                )
            }
            // Tier 2: Clean standard intent (avoids Android 13-15 code 11 disconnect on many OEMs)
            list.add(
                EngineAttempt(
                    backend = EngineBackend.DEFAULT_RECOGNIZER,
                    enableAutoLangDetect = false,
                    enableFormatting = false,
                    preferOfflineExtra = false
                )
            )
        }

        // Tier 3: Explicitly bind to discovered Google/system RecognitionService components
        for (component in components) {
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

        // Tier 4: On-device recognizer clean fallback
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

            // Prioritize Google's official speech services first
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
        if (token != sessionToken) return
        if (index >= attemptQueue.size) {
            cleanupRecognizer(notifyStopped = true)
            onFriendlyError("Speech service couldn't connect. Open Play Store and update 'Speech Recognition & Synthesis from Google'.")
            return
        }

        attemptIndex = index
        val attempt = attemptQueue[index]
        cleanupRecognizer(notifyStopped = false)

        try {
            val sr = createRecognizerFor(attempt)
            if (sr == null) {
                advanceToNextAttempt(primaryLocale, token)
                return
            }

            recognizer = sr
            sr.setRecognitionListener(createListener(primaryLocale, attempt, token))
            val intent = buildRecognizerIntent(primaryLocale, attempt)
            sessionStartMs = System.currentTimeMillis()
            sr.startListening(intent)
        } catch (_: SecurityException) {
            cleanupRecognizer(notifyStopped = true)
            onFriendlyError("Microphone permission is needed. Open VoiceBubble to turn it on.")
        } catch (_: Throwable) {
            advanceToNextAttempt(primaryLocale, token)
        }
    }

    private fun advanceToNextAttempt(primaryLocale: String, token: Int) {
        if (token != sessionToken) return
        val nextIndex = attemptIndex + 1
        if (nextIndex < attemptQueue.size) {
            cleanupRecognizer(notifyStopped = false)
            // Brief 150ms delay lets the previous disconnected binder release cleanly
            mainHandler.postDelayed({
                if (token == sessionToken && isListening) {
                    runAttempt(primaryLocale, nextIndex, token)
                }
            }, 150L)
        } else {
            cleanupRecognizer(notifyStopped = true)
            onFriendlyError("Voice service disconnected. Please enable 'Speech Recognition & Synthesis from Google' in Phone Settings.")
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
                currentPauseMs
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,
                currentPauseMs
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
        token: Int
    ): RecognitionListener {
        return object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                runCatching {
                    if (token != sessionToken) return@runCatching
                    // Remember this working backend/config for instant future taps
                    lastWorkingAttempt = attempt
                    resetSilenceTimer(currentPauseMs + 3000L)
                }
            }

            override fun onBeginningOfSpeech() {
                runCatching {
                    if (token != sessionToken) return@runCatching
                    sessionStartMs = System.currentTimeMillis()
                    resetSilenceTimer(currentPauseMs + 4000L)
                }
            }

            override fun onRmsChanged(rmsdB: Float) {
                runCatching {
                    if (token != sessionToken) return@runCatching
                    if (rmsdB > 2.5f) {
                        resetSilenceTimer(currentPauseMs)
                    }
                }
            }

            override fun onBufferReceived(buffer: ByteArray?) = Unit

            override fun onEndOfSpeech() {
                runCatching { cancelSilenceTimer() }
            }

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
                    if (token != sessionToken) return@runCatching
                    val partials = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    val latest = partials?.firstOrNull()?.trim().orEmpty()
                    if (latest.isNotEmpty()) {
                        lastPartialText = latest
                        resetSilenceTimer(currentPauseMs)
                    }
                }
            }

            override fun onResults(results: Bundle?) {
                runCatching {
                    if (token != sessionToken) return@runCatching
                    cancelSilenceTimer()
                    val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    val confidences = results?.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES)
                    val topText = matches?.firstOrNull()?.trim().orEmpty()
                    val topConfidence = confidences?.firstOrNull() ?: 1.0f

                    // If auto language detection was disabled and en-IN looked very uncertain, retry once with hi-IN
                    if (!attempt.enableAutoLangDetect &&
                        primaryLocale == "en-IN" &&
                        !retriedHindiFallback &&
                        (topText.isEmpty() || (topConfidence in 0.01f..0.42f))
                    ) {
                        retriedHindiFallback = true
                        detectedLocale = "hi-IN"
                        runAttempt(primaryLocale = "hi-IN", index = attemptIndex, token = token)
                        return@runCatching
                    }

                    val finalText = topText.ifEmpty { lastPartialText.trim() }
                    cleanupRecognizer(notifyStopped = true)

                    if (finalText.isEmpty()) {
                        onFriendlyError("Didn't catch that. Tap the bubble and speak again.")
                    } else {
                        emitFormattedResult(finalText)
                    }
                }.onFailure {
                    cleanupRecognizer(notifyStopped = true)
                    onFriendlyError("Couldn't process that recording. Please tap again.")
                }
            }

            override fun onError(error: Int) {
                runCatching {
                    if (token != sessionToken) return@runCatching
                    cancelSilenceTimer()

                    // Automatically recover from server disconnect (11), unsupported language (12/13),
                    // client (5), or server (4) by advancing cleanly to the next tier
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

                    // Deliver any partial text already captured before timeout
                    val partialFallback = lastPartialText.trim()
                    if (partialFallback.isNotEmpty() &&
                        (error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT || error == SpeechRecognizer.ERROR_NO_MATCH)
                    ) {
                        cleanupRecognizer(notifyStopped = true)
                        emitFormattedResult(partialFallback)
                        return@runCatching
                    }

                    cleanupRecognizer(notifyStopped = true)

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
                }
            }

            override fun onEvent(eventType: Int, params: Bundle?) = Unit
        }
    }

    private fun emitFormattedResult(rawText: String) {
        val durationMs = (System.currentTimeMillis() - sessionStartMs).coerceAtLeast(1000L)
        val inferredLocale = inferLocaleFromScript(rawText, detectedLocale)
        val languageName = LOCALE_NAMES[inferredLocale]
            ?: Locale.forLanguageTag(inferredLocale).displayLanguage.ifBlank { "English (India)" }

        val polished = applyGentlePunctuation(rawText, inferredLocale)
        onResult(
            SpeechResult(
                text = polished,
                languageCode = inferredLocale,
                languageName = languageName,
                speakingDurationMs = durationMs
            )
        )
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

    private fun applyGentlePunctuation(input: String, localeCode: String): String {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) return trimmed

        val alreadyPunctuated = trimmed.last() in setOf('.', '?', '!', '।', ',', ';', ':')
        val capitalized = if (localeCode == "en-IN" && trimmed.first().isLowerCase()) {
            trimmed.replaceFirstChar { it.titlecase(Locale.forLanguageTag("en-IN")) }
        } else {
            trimmed
        }

        if (alreadyPunctuated) return capitalized

        val wordCount = capitalized.split(Regex("\\s+")).size
        if (wordCount < 4) return capitalized

        val lower = capitalized.lowercase(Locale.ROOT)
        val isQuestion = lower.startsWith("what ") ||
            lower.startsWith("why ") ||
            lower.startsWith("when ") ||
            lower.startsWith("where ") ||
            lower.startsWith("how ") ||
            lower.startsWith("who ") ||
            lower.startsWith("can ") ||
            lower.startsWith("could ") ||
            lower.startsWith("is ") ||
            lower.startsWith("are ") ||
            lower.startsWith("क्या ")

        return when {
            isQuestion -> "$capitalized?"
            localeCode == "hi-IN" || localeCode == "mr-IN" -> "$capitalized।"
            else -> "$capitalized."
        }
    }

    private fun resetSilenceTimer(delayMs: Long) {
        mainHandler.removeCallbacks(silenceStopRunnable)
        mainHandler.postDelayed(silenceStopRunnable, delayMs)
    }

    private fun cancelSilenceTimer() {
        mainHandler.removeCallbacks(silenceStopRunnable)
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

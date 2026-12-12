package com.srinath.voicebubble.speech

import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import java.util.Locale

data class SpeechResult(
    val text: String,
    val languageCode: String,
    val languageName: String,
    val speakingDurationMs: Long
)

/**
 * 100% free speech-to-text engine built on Android's native SpeechRecognizer.
 * - Android 13+: Uses EXTRA_ENABLE_LANGUAGE_DETECTION across 10 Indian locales (-IN).
 * - Android 8-12: Starts in en-IN and retries hi-IN when the result looks weak or non-English.
 * - Prefers on-device recognition automatically when available or when offline.
 * - Automatically adds gentle punctuation and stops after the configured pause length.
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
    private var currentPreferOffline = true
    private var retriedHindiFallback = false

    private val silenceStopRunnable = Runnable {
        if (isListening) {
            stopListening()
        }
    }

    fun startListening(pauseLengthMs: Long, preferOnDevice: Boolean) {
        mainHandler.post {
            if (isListening) return@post

            currentPauseMs = pauseLengthMs.coerceIn(1000L, 4500L)
            currentPreferOffline = preferOnDevice
            retriedHindiFallback = false
            detectedLocale = "en-IN"
            lastPartialText = ""

            startInternal(primaryLocale = "en-IN", forceOffline = !hasInternet() || preferOnDevice)
        }
    }

    fun stopListening() {
        mainHandler.post {
            cancelSilenceTimer()
            if (!isListening) return@post
            runCatching { recognizer?.stopListening() }
            // Safety timeout in case the engine hangs after stopListening
            mainHandler.postDelayed({
                if (isListening) {
                    val fallback = lastPartialText.trim()
                    cleanupRecognizer()
                    if (fallback.isNotEmpty()) {
                        emitFormattedResult(fallback)
                    } else {
                        onListeningChanged(false)
                    }
                }
            }, 1500L)
        }
    }

    fun destroy() {
        mainHandler.post {
            cancelSilenceTimer()
            cleanupRecognizer()
        }
    }

    private fun startInternal(primaryLocale: String, forceOffline: Boolean) {
        try {
            cleanupRecognizer()

            val isOfflineNow = !hasInternet()
            val canUseOnDeviceApi = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                runCatching { SpeechRecognizer.isOnDeviceRecognitionAvailable(context) }
                    .getOrDefault(false)

            // Use dedicated on-device recognizer when offline; when online use standard recognizer
            // (with EXTRA_PREFER_OFFLINE when enabled) for best Indian multi-language support on OEM phones.
            val useOnDeviceApi = canUseOnDeviceApi && isOfflineNow

            val sr = when {
                useOnDeviceApi && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
                    runCatching { SpeechRecognizer.createOnDeviceSpeechRecognizer(context) }
                        .getOrNull()
                        ?: runCatching { SpeechRecognizer.createSpeechRecognizer(context) }.getOrNull()
                }
                SpeechRecognizer.isRecognitionAvailable(context) -> {
                    runCatching { SpeechRecognizer.createSpeechRecognizer(context) }.getOrNull()
                }
                canUseOnDeviceApi && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
                    runCatching { SpeechRecognizer.createOnDeviceSpeechRecognizer(context) }.getOrNull()
                }
                else -> null
            }

            if (sr == null) {
                onFriendlyError("Speech recognition isn't available on this phone. Please enable Google Speech Services.")
                onListeningChanged(false)
                return
            }

            recognizer = sr
            sr.setRecognitionListener(createListener(primaryLocale, useOnDeviceApi || forceOffline))

            val intent = buildRecognizerIntent(primaryLocale, preferOffline = forceOffline)
            sessionStartMs = System.currentTimeMillis()
            isListening = true
            onListeningChanged(true)

            sr.startListening(intent)
        } catch (_: SecurityException) {
            cleanupRecognizer()
            onFriendlyError("Microphone permission is needed. Open VoiceBubble to turn it on.")
        } catch (_: Throwable) {
            if (forceOffline && hasInternet()) {
                startInternal(primaryLocale, forceOffline = false)
            } else {
                cleanupRecognizer()
                onFriendlyError("Couldn't start listening right now. Please tap again.")
            }
        }
    }

    private fun buildRecognizerIntent(primaryLocale: String, preferOffline: Boolean): Intent {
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

            // Pause-to-stop hint for Android's recognizer
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,
                currentPauseMs
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,
                currentPauseMs
            )
            putExtra(
                RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS,
                1200L
            )

            if (preferOffline) {
                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            }

            // Android 13+ automatic multi-language detection + auto punctuation
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_DETECTION, true)
                putStringArrayListExtra(
                    RecognizerIntent.EXTRA_LANGUAGE_DETECTION_ALLOWED_LANGUAGES,
                    INDIAN_LOCALES
                )
                putExtra(
                    RecognizerIntent.EXTRA_ENABLE_FORMATTING,
                    RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY
                )
            }
        }
    }

    private fun createListener(
        primaryLocale: String,
        usedOnDevice: Boolean
    ): RecognitionListener {
        return object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                runCatching { resetSilenceTimer(currentPauseMs + 2500L) }
            }

            override fun onBeginningOfSpeech() {
                runCatching {
                    sessionStartMs = System.currentTimeMillis()
                    resetSilenceTimer(currentPauseMs + 4000L)
                }
            }

            override fun onRmsChanged(rmsdB: Float) {
                runCatching {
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
                    cancelSilenceTimer()
                    val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    val confidences = results?.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES)
                    val topText = matches?.firstOrNull()?.trim().orEmpty()
                    val topConfidence = confidences?.firstOrNull() ?: 1.0f

                    // Older Android (< 13): if en-IN looked very uncertain and we haven't tried hi-IN yet, retry hi-IN
                    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU &&
                        primaryLocale == "en-IN" &&
                        !retriedHindiFallback &&
                        (topText.isEmpty() || (topConfidence in 0.01f..0.42f))
                    ) {
                        retriedHindiFallback = true
                        detectedLocale = "hi-IN"
                        startInternal(primaryLocale = "hi-IN", forceOffline = usedOnDevice)
                        return@runCatching
                    }

                    val finalText = topText.ifEmpty { lastPartialText.trim() }
                    cleanupRecognizer()

                    if (finalText.isEmpty()) {
                        onFriendlyError("Didn't catch that. Tap the bubble and speak again.")
                    } else {
                        emitFormattedResult(finalText)
                    }
                }.onFailure {
                    cleanupRecognizer()
                    onFriendlyError("Couldn't process that recording. Please tap again.")
                }
            }

            override fun onError(error: Int) {
                runCatching {
                    cancelSilenceTimer()

                    // If offline/on-device failed and internet is available, retry seamlessly online
                    if (usedOnDevice &&
                        hasInternet() &&
                        error != SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS &&
                        error != SpeechRecognizer.ERROR_AUDIO &&
                        error != SpeechRecognizer.ERROR_NO_MATCH &&
                        error != SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                    ) {
                        startInternal(primaryLocale = primaryLocale, forceOffline = false)
                        return@runCatching
                    }

                    // If we already captured partial words before timeout, deliver them instead of throwing away
                    val partialFallback = lastPartialText.trim()
                    if (partialFallback.isNotEmpty() &&
                        (error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT || error == SpeechRecognizer.ERROR_NO_MATCH)
                    ) {
                        cleanupRecognizer()
                        emitFormattedResult(partialFallback)
                        return@runCatching
                    }

                    cleanupRecognizer()

                    val friendlyMessage = when (error) {
                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ->
                            "Microphone permission is off. Please enable it in VoiceBubble."
                        SpeechRecognizer.ERROR_NETWORK,
                        SpeechRecognizer.ERROR_NETWORK_TIMEOUT ->
                            "No internet right now. Download Hindi & Indian English offline packs in Google Settings for offline use."
                        SpeechRecognizer.ERROR_RECOGNIZER_BUSY ->
                            "Voice recognizer is busy for a moment. Please tap again."
                        SpeechRecognizer.ERROR_NO_MATCH,
                        SpeechRecognizer.ERROR_SPEECH_TIMEOUT ->
                            "No speech heard. Tap the bubble when you're ready."
                        SpeechRecognizer.ERROR_AUDIO ->
                            "Couldn't access the microphone. Another app may be using it."
                        else ->
                            "Voice recognition paused (code $error). Please tap the bubble to try again."
                    }
                    onFriendlyError(friendlyMessage)
                }.onFailure {
                    cleanupRecognizer()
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

    /**
     * Identifies Indian scripts accurately directly from Unicode blocks so History
     * always displays the true script/language even on older Android versions.
     */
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

    /**
     * Adds subtle sentence capitalization and ending punctuation when older
     * recognizers return unpunctuated text, while preserving Android 13+ formatting.
     */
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

    private fun cleanupRecognizer() {
        isListening = false
        onListeningChanged(false)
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

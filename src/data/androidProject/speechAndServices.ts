import { AndroidProjectFile } from './types';

export const speechAndServiceFiles: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/srinath/voicebubble/util/PermissionHelper.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Checks all 4 required permissions and opens exact Android Settings deep-links for each.',
    content: `package com.srinath.voicebubble.util

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.text.TextUtils
import androidx.core.content.ContextCompat
import com.srinath.voicebubble.service.VoiceAccessibilityService

data class PermissionStatus(
    val hasOverlay: Boolean = false,
    val hasMicrophone: Boolean = false,
    val hasNotification: Boolean = false,
    val hasAccessibility: Boolean = false
) {
    val allGranted: Boolean
        get() = hasOverlay && hasMicrophone && hasNotification && hasAccessibility

    val readyForBubble: Boolean
        get() = hasOverlay && hasMicrophone
}

object PermissionHelper {

    fun checkAll(context: Context): PermissionStatus {
        return PermissionStatus(
            hasOverlay = hasOverlayPermission(context),
            hasMicrophone = hasMicrophonePermission(context),
            hasNotification = hasNotificationPermission(context),
            hasAccessibility = isAccessibilityServiceEnabled(context)
        )
    }

    fun hasOverlayPermission(context: Context): Boolean {
        return Settings.canDrawOverlays(context)
    }

    fun hasMicrophonePermission(context: Context): Boolean {
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
    }

    fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun isAccessibilityServiceEnabled(context: Context): Boolean {
        val expectedComponent = ComponentName(context, VoiceAccessibilityService::class.java)
        val enabledServices = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false

        val splitter = TextUtils.SimpleStringSplitter(':')
        splitter.setString(enabledServices)
        while (splitter.hasNext()) {
            val componentString = splitter.next()
            val enabledComponent = ComponentName.unflattenFromString(componentString)
            if (enabledComponent != null && enabledComponent == expectedComponent) {
                return true
            }
        }
        return false
    }

    fun openOverlaySettings(context: Context) {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:\${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    }

    fun openAppDetailsSettings(context: Context) {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:\${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    }

    fun openNotificationSettings(context: Context) {
        val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun openAccessibilitySettings(context: Context) {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    }

    fun openBatteryOptimizationSettings(context: Context) {
        val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { context.startActivity(intent) }
            .onFailure { openAppDetailsSettings(context) }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/speech/IndianSpeechEngine.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Free Android SpeechRecognizer with Android 13+ automatic Indian language detection, <13 hi-IN fallback, on-device preference, auto punctuation, and silence stop.',
    content: `package com.srinath.voicebubble.speech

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

        val wordCount = capitalized.split(Regex("\\\\s+")).size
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
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/service/VoiceAccessibilityService.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Finds the focused editable field in any app and inserts text at the cursor without overwriting, with clipboard fallback.',
    content: `package com.srinath.voicebubble.service

import android.accessibilityservice.AccessibilityService
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Toast

enum class InsertResult {
    INSERTED_AT_CURSOR,
    PASTED_AT_CURSOR,
    COPIED_FALLBACK
}

/**
 * Finds the currently focused editable field across WhatsApp, Gmail, Chrome, Word,
 * Google Docs, notes, and third-party apps, and inserts text right at the cursor
 * without overwriting existing text.
 */
class VoiceAccessibilityService : AccessibilityService() {

    private var lastFocusedEditableNode: AccessibilityNodeInfo? = null

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        when (event.eventType) {
            AccessibilityEvent.TYPE_VIEW_FOCUSED,
            AccessibilityEvent.TYPE_VIEW_TEXT_SELECTION_CHANGED -> {
                val source = event.source ?: return
                if (source.isEditable && !source.isPassword) {
                    lastFocusedEditableNode = source
                }
            }
        }
    }

    override fun onInterrupt() = Unit

    override fun onDestroy() {
        if (instance === this) {
            instance = null
        }
        lastFocusedEditableNode = null
        super.onDestroy()
    }

    private fun findFocusedEditableNode(): AccessibilityNodeInfo? {
        // 1. Check active window input focus first
        rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.let { node ->
            if (node.isEditable && !node.isPassword) return node
        }

        // 2. Search across interactive windows (helpful when floating overlay is on screen)
        for (window in windows) {
            val root = window.root ?: continue
            val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
            if (focused != null && focused.isEditable && !focused.isPassword) {
                return focused
            }
        }

        // 3. Fall back to the last tracked focused editable node if it is still refreshed & focused
        val cached = lastFocusedEditableNode
        if (cached != null && cached.refresh() && cached.isFocused && cached.isEditable && !cached.isPassword) {
            return cached
        }

        return null
    }

    private fun insertAtCursorInternal(rawText: String): InsertResult {
        val textToInsert = rawText.trim()
        if (textToInsert.isEmpty()) return InsertResult.COPIED_FALLBACK

        val node = findFocusedEditableNode()
        if (node == null) {
            copyToClipboardAndToast(this, textToInsert, "No text box selected — copied, tap Paste")
            return InsertResult.COPIED_FALLBACK
        }

        // Handle hint text cleanly so placeholder text is never appended onto
        val existingText = if (node.isShowingHintText) "" else (node.text?.toString() ?: "")
        val rawStart = node.textSelectionStart
        val rawEnd = node.textSelectionEnd

        val hasValidSelection = rawStart in 0..existingText.length && rawEnd in 0..existingText.length
        val selStart = if (hasValidSelection) minOf(rawStart, rawEnd) else existingText.length
        val selEnd = if (hasValidSelection) maxOf(rawStart, rawEnd) else existingText.length

        val before = existingText.substring(0, selStart)
        val after = existingText.substring(selEnd)

        val needsLeadingSpace = before.isNotEmpty() && !before.last().isWhitespace()
        val needsTrailingSpace = after.isNotEmpty() && !after.first().isWhitespace()
        val piece = buildString {
            if (needsLeadingSpace) append(' ')
            append(textToInsert)
            if (needsTrailingSpace) append(' ')
        }

        val combined = before + piece + after
        val newCursorPos = selStart + piece.length

        // Primary path: ACTION_SET_TEXT + restore cursor right after inserted text
        val setArgs = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, combined)
        }
        val setSucceeded = node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, setArgs)
        if (setSucceeded) {
            val selArgs = Bundle().apply {
                putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, newCursorPos)
                putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, newCursorPos)
            }
            node.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, selArgs)
            return InsertResult.INSERTED_AT_CURSOR
        }

        // Secondary path: paste via clipboard (works great in Google Docs, Chrome editors, Word)
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("VoiceBubble", piece))
        val pasted = node.performAction(AccessibilityNodeInfo.ACTION_PASTE)
        if (pasted) {
            return InsertResult.PASTED_AT_CURSOR
        }

        // Safe fallback (for banking or locked fields that block accessibility input)
        copyToClipboardAndToast(this, textToInsert, "Copied, tap Paste")
        return InsertResult.COPIED_FALLBACK
    }

    companion object {
        @Volatile
        private var instance: VoiceAccessibilityService? = null

        private val mainHandler = Handler(Looper.getMainLooper())

        fun insertTextAtCursor(context: Context, text: String): InsertResult {
            val service = instance
            if (service == null) {
                copyToClipboardAndToast(context, text, "Copied, tap Paste")
                return InsertResult.COPIED_FALLBACK
            }
            return runCatching {
                service.insertAtCursorInternal(text)
            }.getOrElse {
                copyToClipboardAndToast(context, text, "Copied, tap Paste")
                InsertResult.COPIED_FALLBACK
            }
        }

        private fun copyToClipboardAndToast(context: Context, text: String, message: String) {
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("VoiceBubble", text))
            mainHandler.post {
                Toast.makeText(context.applicationContext, message, Toast.LENGTH_SHORT).show()
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/service/BubbleView.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Pure vector Canvas-drawn floating mic bubble with calm soft-indigo look and gentle red listening pulse.',
    content: `package com.srinath.voicebubble.service

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.drawable.Drawable
import android.view.View
import android.view.animation.DecelerateInterpolator
import androidx.core.content.ContextCompat
import com.srinath.voicebubble.R

/**
 * Calm, vector-drawn floating microphone bubble.
 * - Idle: soft indigo (#4F5BE8) with subtle elevation halo.
 * - Listening: warm red (#E5484D) with a gentle breathing pulse ring.
 * - Zero image downloads; drawn entirely with Canvas + vector ic_mic.
 */
class BubbleView(context: Context) : View(context) {

    private var isListening = false
    private var pulseProgress = 0f
    private var bubbleAlpha = 0.90f
    private var pulseAnimator: ValueAnimator? = null

    private val idleColor = Color.parseColor("#4F5BE8")
    private val listeningColor = Color.parseColor("#E5484D")

    private val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(38, 15, 23, 42)
        style = Paint.Style.FILL
    }

    private val pulseRingPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = listeningColor
        style = Paint.Style.FILL
    }

    private val circlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = idleColor
        style = Paint.Style.FILL
    }

    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(70, 255, 255, 255)
        style = Paint.Style.STROKE
        strokeWidth = dp(1.5f)
    }

    private val micDrawable: Drawable? = ContextCompat.getDrawable(context, R.drawable.ic_mic)?.mutate()

    fun setBubbleOpacity(opacity: Float) {
        bubbleAlpha = opacity.coerceIn(0.10f, 1.0f)
        alpha = bubbleAlpha
        invalidate()
    }

    fun setListening(listening: Boolean) {
        if (isListening == listening) return
        isListening = listening
        circlePaint.color = if (listening) listeningColor else idleColor

        if (listening) {
            startPulse()
        } else {
            stopPulse()
        }
        invalidate()
    }

    private fun startPulse() {
        pulseAnimator?.cancel()
        pulseAnimator = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = 1400L
            repeatCount = ValueAnimator.INFINITE
            interpolator = DecelerateInterpolator()
            addUpdateListener {
                pulseProgress = it.animatedValue as Float
                invalidate()
            }
            start()
        }
    }

    private fun stopPulse() {
        pulseAnimator?.cancel()
        pulseAnimator = null
        pulseProgress = 0f
    }

    override fun onDetachedFromWindow() {
        stopPulse()
        super.onDetachedFromWindow()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        val cx = width / 2f
        val cy = height / 2f
        // Reserve outer ring space so the gentle pulse never clips
        val baseRadius = (minOf(width, height) * 0.36f)

        if (isListening) {
            val ringRadius = baseRadius + (baseRadius * 0.36f * pulseProgress)
            val ringAlpha = ((1f - pulseProgress) * 115).toInt().coerceIn(0, 255)
            pulseRingPaint.alpha = ringAlpha
            canvas.drawCircle(cx, cy, ringRadius, pulseRingPaint)
        }

        // Subtle soft elevation shadow
        canvas.drawCircle(cx, cy + dp(2f), baseRadius + dp(1f), shadowPaint)

        // Main circular bubble
        canvas.drawCircle(cx, cy, baseRadius, circlePaint)
        canvas.drawCircle(cx, cy, baseRadius - dp(0.75f), borderPaint)

        // Centered vector mic icon
        micDrawable?.let { icon ->
            val iconHalf = (baseRadius * 0.52f).toInt()
            icon.setBounds(
                (cx - iconHalf).toInt(),
                (cy - iconHalf).toInt(),
                (cx + iconHalf).toInt(),
                (cy + iconHalf).toInt()
            )
            icon.draw(canvas)
        }
    }

    private fun dp(value: Float): Float = value * resources.displayMetrics.density
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/service/FloatingBubbleService.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Foreground service managing the draggable edge-snapping overlay, live DataStore opacity/size updates, speech listening, and text insertion.',
    content: `package com.srinath.voicebubble.service

import android.animation.ValueAnimator
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.srinath.voicebubble.MainActivity
import com.srinath.voicebubble.R
import com.srinath.voicebubble.VoiceBubbleApp
import com.srinath.voicebubble.data.BubbleSettings
import com.srinath.voicebubble.speech.IndianSpeechEngine
import com.srinath.voicebubble.util.PermissionHelper
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlin.math.abs

class FloatingBubbleService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mainHandler = Handler(Looper.getMainLooper())

    private lateinit var windowManager: WindowManager
    private lateinit var speechEngine: IndianSpeechEngine
    private var bubbleView: BubbleView? = null
    private var layoutParams: WindowManager.LayoutParams? = null

    private var currentSettings = BubbleSettings()
    private var listening = false

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager

        val app = application as VoiceBubbleApp

        speechEngine = IndianSpeechEngine(
            context = applicationContext,
            onListeningChanged = { active ->
                mainHandler.post {
                    runCatching {
                        listening = active
                        _isListeningFlow.value = active
                        bubbleView?.setListening(active)
                    }
                }
            },
            onResult = { result ->
                runCatching {
                    VoiceAccessibilityService.insertTextAtCursor(applicationContext, result.text)
                }
                serviceScope.launch(Dispatchers.IO) {
                    runCatching {
                        app.dictationRepository.recordDictation(
                            text = result.text,
                            languageCode = result.languageCode,
                            languageName = result.languageName,
                            speakingDurationMs = result.speakingDurationMs
                        )
                    }
                }
            },
            onFriendlyError = { message ->
                mainHandler.post {
                    Toast.makeText(applicationContext, message, Toast.LENGTH_SHORT).show()
                }
            }
        )

        // Observe settings live so opacity & size sliders update the bubble immediately
        serviceScope.launch {
            app.settingsRepository.settingsFlow.collect { settings ->
                val sizeChanged = settings.bubbleSizeDp != currentSettings.bubbleSizeDp
                currentSettings = settings
                bubbleView?.setBubbleOpacity(settings.bubbleOpacity)
                if (sizeChanged) {
                    updateBubbleSize(settings.bubbleSizeDp)
                }
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }

        if (!PermissionHelper.hasOverlayPermission(this) || !PermissionHelper.hasMicrophonePermission(this)) {
            Toast.makeText(
                this,
                "Please grant Overlay and Microphone permissions in VoiceBubble first.",
                Toast.LENGTH_SHORT
            ).show()
            stopSelf()
            return START_NOT_STICKY
        }

        val foregroundStarted = startForegroundSafely()
        if (!foregroundStarted) {
            stopSelf()
            return START_NOT_STICKY
        }

        runCatching { ensureBubbleAttached() }.onFailure {
            Toast.makeText(
                applicationContext,
                "Couldn't display bubble. Please re-enable Display over apps.",
                Toast.LENGTH_SHORT
            ).show()
            stopSelf()
            return START_NOT_STICKY
        }

        _isRunningFlow.value = true
        return START_NOT_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        _isRunningFlow.value = false
        _isListeningFlow.value = false
        speechEngine.destroy()
        bubbleView?.let { view ->
            runCatching { windowManager.removeView(view) }
        }
        bubbleView = null
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun startForegroundSafely(): Boolean {
        return runCatching {
            createNotificationChannel()
            val notification = buildNotification()

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                )
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
            true
        }.getOrElse {
            mainHandler.post {
                Toast.makeText(
                    applicationContext,
                    "Please open VoiceBubble and tap Show floating bubble again.",
                    Toast.LENGTH_SHORT
                ).show()
            }
            false
        }
    }

    private fun createNotificationChannel() {
        val manager = getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(
            CHANNEL_ID,
            "VoiceBubble Floating Mic",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "Keeps the floating VoiceBubble mic ready above your apps."
            setShowBadge(false)
        }
        manager.createNotificationChannel(channel)
    }

    private fun buildNotification(): Notification {
        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val stopIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, FloatingBubbleService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_mic)
            .setContentTitle("VoiceBubble is ready")
            .setContentText("Tap the floating bubble anywhere to dictate.")
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(openIntent)
            .addAction(0, "Hide Bubble", stopIntent)
            .build()
    }

    private fun ensureBubbleAttached() {
        if (bubbleView != null) return

        val screenWidth = resources.displayMetrics.widthPixels
        val outerSizePx = bubbleOuterPx(currentSettings.bubbleSizeDp)
        val initialX = if (currentSettings.bubbleSnapRight) screenWidth - outerSizePx else 0

        val params = WindowManager.LayoutParams(
            outerSizePx,
            outerSizePx,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = initialX
            y = currentSettings.bubbleYPositionPx.coerceIn(dp(60), resources.displayMetrics.heightPixels - outerSizePx - dp(60))
        }

        val view = BubbleView(this).apply {
            setBubbleOpacity(currentSettings.bubbleOpacity)
            contentDescription = "VoiceBubble microphone"
            setOnTouchListener(createDragAndTapListener(params))
        }

        layoutParams = params
        bubbleView = view
        windowManager.addView(view, params)
    }

    private fun updateBubbleSize(sizeDp: Int) {
        val view = bubbleView ?: return
        val params = layoutParams ?: return
        val outerSizePx = bubbleOuterPx(sizeDp)
        params.width = outerSizePx
        params.height = outerSizePx
        if (currentSettings.bubbleSnapRight) {
            params.x = resources.displayMetrics.widthPixels - outerSizePx
        }
        runCatching { windowManager.updateViewLayout(view, params) }
    }

    private fun createDragAndTapListener(params: WindowManager.LayoutParams): View.OnTouchListener {
        return object : View.OnTouchListener {
            private var startX = 0
            private var startY = 0
            private var touchStartRawX = 0f
            private var touchStartRawY = 0f
            private var isDragging = false
            private var downTime = 0L

            override fun onTouch(v: View, event: MotionEvent): Boolean {
                val screenWidth = resources.displayMetrics.widthPixels
                val screenHeight = resources.displayMetrics.heightPixels
                val dragThreshold = dp(10)

                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        startX = params.x
                        startY = params.y
                        touchStartRawX = event.rawX
                        touchStartRawY = event.rawY
                        isDragging = false
                        downTime = System.currentTimeMillis()
                        return true
                    }

                    MotionEvent.ACTION_MOVE -> {
                        val dx = (event.rawX - touchStartRawX).toInt()
                        val dy = (event.rawY - touchStartRawY).toInt()
                        if (abs(dx) > dragThreshold || abs(dy) > dragThreshold) {
                            isDragging = true
                        }
                        if (isDragging) {
                            params.x = (startX + dx).coerceIn(0, screenWidth - params.width)
                            params.y = (startY + dy).coerceIn(dp(36), screenHeight - params.height - dp(36))
                            runCatching { windowManager.updateViewLayout(v, params) }
                        }
                        return true
                    }

                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        val elapsed = System.currentTimeMillis() - downTime
                        if (!isDragging && elapsed < 350L) {
                            onBubbleTapped()
                        } else {
                            snapToNearestEdge(v, params)
                        }
                        return true
                    }
                }
                return false
            }
        }
    }

    private fun onBubbleTapped() {
        runCatching {
            if (listening) {
                speechEngine.stopListening()
            } else {
                speechEngine.startListening(
                    pauseLengthMs = currentSettings.autoStopPauseMs,
                    preferOnDevice = currentSettings.preferOnDevice
                )
            }
        }.onFailure {
            listening = false
            _isListeningFlow.value = false
            bubbleView?.setListening(false)
            mainHandler.post {
                Toast.makeText(
                    applicationContext,
                    "Voice recognition couldn't start. Please try again.",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }

    private fun snapToNearestEdge(view: View, params: WindowManager.LayoutParams) {
        val screenWidth = resources.displayMetrics.widthPixels
        val center = params.x + params.width / 2
        val snapRight = center >= screenWidth / 2
        val targetX = if (snapRight) screenWidth - params.width else 0
        val startX = params.x

        ValueAnimator.ofInt(startX, targetX).apply {
            duration = 220L
            interpolator = DecelerateInterpolator()
            addUpdateListener { anim ->
                params.x = anim.animatedValue as Int
                runCatching { windowManager.updateViewLayout(view, params) }
            }
            start()
        }

        val app = application as VoiceBubbleApp
        serviceScope.launch(Dispatchers.IO) {
            app.settingsRepository.saveBubblePosition(params.y, snapRight)
        }
    }

    private fun bubbleOuterPx(sizeDp: Int): Int {
        // Extra 36% breathing room around the circle so the gentle pulse ring never clips
        return dp((sizeDp * 1.38f).toInt())
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    companion object {
        private const val CHANNEL_ID = "voicebubble_overlay_channel"
        private const val NOTIFICATION_ID = 1042
        private const val ACTION_STOP = "com.srinath.voicebubble.action.STOP_BUBBLE"

        private val _isRunningFlow = MutableStateFlow(false)
        val isRunningFlow: StateFlow<Boolean> = _isRunningFlow.asStateFlow()

        private val _isListeningFlow = MutableStateFlow(false)
        val isListeningFlow: StateFlow<Boolean> = _isListeningFlow.asStateFlow()

        fun start(context: Context) {
            val intent = Intent(context, FloatingBubbleService::class.java)
            ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            val intent = Intent(context, FloatingBubbleService::class.java).setAction(ACTION_STOP)
            context.startService(intent)
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/service/BootReceiver.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Automatically restarts the floating bubble on phone boot if enabled in Settings.',
    content: `package com.srinath.voicebubble.service

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.srinath.voicebubble.VoiceBubbleApp
import com.srinath.voicebubble.util.PermissionHelper
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class BootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_LOCKED_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            return
        }

        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val app = context.applicationContext as VoiceBubbleApp
                val settings = app.settingsRepository.getCurrent()
                if (settings.startOnBoot &&
                    PermissionHelper.hasOverlayPermission(context) &&
                    PermissionHelper.hasMicrophonePermission(context)
                ) {
                    FloatingBubbleService.start(context.applicationContext)
                }
            } finally {
                pendingResult.finish()
            }
        }
    }
}
`,
  },
];

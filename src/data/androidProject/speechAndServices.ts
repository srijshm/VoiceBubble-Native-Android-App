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
    path: 'app/src/main/java/com/srinath/voicebubble/speech/SmartPunctuator.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: '100% free on-device grammar, punctuation, spoken commands, contraction, and stray-hyphen cleaner for Indian English & Hindi.',
    content: `package com.srinath.voicebubble.speech

import java.util.Locale

/**
 * 100% free, on-device post-processor that turns raw Android speech recognition
 * into clean, readable sentences with proper full stops, commas, question marks,
 * capitalization, contractions, and spoken punctuation commands.
 */
object SmartPunctuator {

    private val STRAY_HYPHEN_REGEX = Regex("\\\\s+[-–—]+\\\\s+")
    private val MULTI_SPACE_REGEX = Regex("[ \\\\t]{2,}")
    private val SPACE_BEFORE_PUNCT_REGEX = Regex(" +([.,?!:;।])")
    private val DUPLICATE_WORD_REGEX = Regex("\\\\b(the|a|an|i|to|and|in|is|it|we|you|that|of|for)\\\\s+\\\\1\\\\b", RegexOption.IGNORE_CASE)
    private val FILLER_WORDS_REGEX = Regex("(^|\\\\s)(um+|uh+|er+|hmm+)(?=[\\\\s.,?!]|$)", RegexOption.IGNORE_CASE)

    private val CONTRACTION_MAP = listOf(
        Regex("\\\\bi\\\\b") to "I",
        Regex("\\\\bim\\\\b", RegexOption.IGNORE_CASE) to "I'm",
        Regex("\\\\bi'm\\\\b", RegexOption.IGNORE_CASE) to "I'm",
        Regex("\\\\bi've\\\\b", RegexOption.IGNORE_CASE) to "I've",
        Regex("\\\\bi'll\\\\b", RegexOption.IGNORE_CASE) to "I'll",
        Regex("\\\\bi'd\\\\b", RegexOption.IGNORE_CASE) to "I'd",
        Regex("\\\\bdont\\\\b", RegexOption.IGNORE_CASE) to "don't",
        Regex("\\\\bcant\\\\b", RegexOption.IGNORE_CASE) to "can't",
        Regex("\\\\bwont\\\\b", RegexOption.IGNORE_CASE) to "won't",
        Regex("\\\\bdidnt\\\\b", RegexOption.IGNORE_CASE) to "didn't",
        Regex("\\\\bdoesnt\\\\b", RegexOption.IGNORE_CASE) to "doesn't",
        Regex("\\\\bisnt\\\\b", RegexOption.IGNORE_CASE) to "isn't",
        Regex("\\\\barent\\\\b", RegexOption.IGNORE_CASE) to "aren't",
        Regex("\\\\bwasnt\\\\b", RegexOption.IGNORE_CASE) to "wasn't",
        Regex("\\\\bwerent\\\\b", RegexOption.IGNORE_CASE) to "weren't",
        Regex("\\\\bhavent\\\\b", RegexOption.IGNORE_CASE) to "haven't",
        Regex("\\\\bhasnt\\\\b", RegexOption.IGNORE_CASE) to "hasn't",
        Regex("\\\\bcouldnt\\\\b", RegexOption.IGNORE_CASE) to "couldn't",
        Regex("\\\\bwouldnt\\\\b", RegexOption.IGNORE_CASE) to "wouldn't",
        Regex("\\\\bshouldnt\\\\b", RegexOption.IGNORE_CASE) to "shouldn't"
    )

    private val SPOKEN_COMMANDS = listOf(
        Regex("\\\\b(?:new|next) paragraph\\\\b", RegexOption.IGNORE_CASE) to "\\n\\n",
        Regex("\\\\b(?:new|next) line\\\\b", RegexOption.IGNORE_CASE) to "\\n",
        Regex("\\\\b(?:full stop|period)\\\\b", RegexOption.IGNORE_CASE) to ".",
        Regex("\\\\bquestion mark\\\\b", RegexOption.IGNORE_CASE) to "?",
        Regex("\\\\bexclamation (?:mark|point)\\\\b", RegexOption.IGNORE_CASE) to "!",
        Regex("\\\\bsemicolon\\\\b", RegexOption.IGNORE_CASE) to ";",
        Regex("\\\\bcolon\\\\b", RegexOption.IGNORE_CASE) to ":",
        Regex("\\\\bcomma\\\\b", RegexOption.IGNORE_CASE) to ",",
        Regex("पूर्ण विराम") to "।",
        Regex("नई लाइन") to "\\n",
        Regex("कॉमा") to ","
    )

    private val INTRO_STARTERS = listOf(
        "first of all", "by the way", "for example", "in fact", "in addition",
        "on the other hand", "please note", "as a result", "at the moment",
        "actually", "basically", "however", "therefore", "meanwhile",
        "finally", "honestly", "unfortunately", "fortunately", "personally",
        "obviously", "certainly", "specifically", "otherwise", "instead",
        "well", "okay", "ok", "yes", "no", "sure", "thanks", "thank you"
    )

    private val CLAUSE_COMMA_CONJUNCTIONS = listOf(
        "however", "therefore", "although", "whereas", "otherwise", "meanwhile"
    )

    private val QUESTION_STARTERS = listOf(
        "what ", "why ", "when ", "where ", "who ", "whom ", "whose ", "which ", "how ",
        "can ", "could ", "would ", "will you ", "will it ", "will they ", "will we ",
        "do you ", "do we ", "do they ", "did you ", "did he ", "did she ", "did it ", "did they ",
        "does ", "have you ", "have we ", "have they ", "has ",
        "are you ", "are we ", "are they ", "is it ", "is this ", "is that ", "is there ", "is he ", "is she ",
        "shall ", "should ", "may i ", "am i ", "was it ", "were you ",
        "क्या ", "कब ", "कहाँ ", "कैसे ", "क्यों ", "कौन "
    )

    private val DANGLING_END_WORDS = setOf(
        "and", "or", "but", "so", "to", "for", "of", "in", "on", "at", "by", "with",
        "from", "into", "about", "that", "which", "who", "when", "where", "if",
        "because", "as", "like", "example", "know", "mean", "then", "also",
        "the", "a", "an", "my", "your", "our", "their", "this", "these", "those",
        "is", "are", "was", "were", "have", "has", "had", "will", "would",
        "can", "could", "should", "just", "very", "really", "actually", "basically"
    )

    fun formatPhrase(
        raw: String,
        localeCode: String,
        enabled: Boolean,
        startsNewSentence: Boolean = true,
        isSessionEnd: Boolean = false
    ): String {
        val initial = raw.trim()
        if (initial.isEmpty()) return ""
        if (!enabled) return initial

        var text = initial

        // 1. Replace Android's stray pause hyphens (" - ") with a clean space (never awkward hyphens)
        text = STRAY_HYPHEN_REGEX.replace(text, " ")

        // 2. Apply explicit spoken punctuation & line-break commands
        for ((pattern, replacement) in SPOKEN_COMMANDS) {
            text = pattern.replace(text, replacement)
        }

        // If user ONLY spoke a formatting command (e.g., "new line" or "full stop"), return it cleanly
        val trimmedForCheck = text.trim(' ', '\\t')
        if (trimmedForCheck.isEmpty()) return ""
        if (trimmedForCheck.all { it in setOf('\\n', '.', ',', '?', '!', ':', ';', '।') }) {
            return trimmedForCheck
        }

        // 3. Remove hesitation fillers & immediate accidental word stutters
        text = FILLER_WORDS_REGEX.replace(text) { it.groupValues[1] }
        text = DUPLICATE_WORD_REGEX.replace(text) { it.groupValues[1] }

        // 4. English pronoun & contraction polish
        if (localeCode.startsWith("en")) {
            for ((pattern, replacement) in CONTRACTION_MAP) {
                text = pattern.replace(text, replacement)
            }
        }

        // 5. Clean spacing around punctuation and newlines
        text = text.replace(Regex(" *\\\\n *"), "\\n")
        text = MULTI_SPACE_REGEX.replace(text, " ")
        text = SPACE_BEFORE_PUNCT_REGEX.replace(text) { it.groupValues[1] }
        text = text.replace(Regex("([.,?!:;।])([^\\\\s\\\\n.,?!:;।])")) { m ->
            "\${m.groupValues[1]} \${m.groupValues[2]}"
        }
        text = text.trim(' ', '\\t')

        if (text.isEmpty()) return ""

        // 6. Add gentle commas only when appropriate (intro starters only at true sentence starts)
        if (localeCode.startsWith("en")) {
            text = insertNaturalEnglishCommas(text, startsNewSentence)
        }

        // 7. Capitalize ONLY when starting a new sentence (or after explicit . ? ! or newline)
        if (localeCode.startsWith("en")) {
            text = capitalizeSentences(text, capitalizeFirst = startsNewSentence)
        }

        // 8. NEVER force a full stop mid-sentence during a short pause!
        //    Only add terminal punctuation when the user finishes speaking (isSessionEnd)
        //    and the final word is not a dangling mid-sentence connector.
        val lastChar = text.last()
        val alreadyEnded = lastChar in setOf('.', '?', '!', '।', ',', ':', ';', '\\n')
        if (!alreadyEnded && isSessionEnd) {
            val words = text.split(Regex("\\\\s+")).filter { it.isNotBlank() }
            val lastWordClean = words.lastOrNull()?.lowercase(Locale.ROOT)?.trimEnd('.', ',', '?', '!') ?: ""
            val endsIncomplete = lastWordClean in DANGLING_END_WORDS
            if (words.size >= 3 && !endsIncomplete) {
                val lower = text.lowercase(Locale.ROOT)
                val isQuestion = QUESTION_STARTERS.any { lower.startsWith(it) } ||
                    lower.endsWith(" right") ||
                    lower.endsWith(" isn't it") ||
                    lower.endsWith(" aren't they") ||
                    lower.endsWith(" can you") ||
                    lower.endsWith(" could you")

                text = when {
                    isQuestion -> "$text?"
                    localeCode == "hi-IN" || localeCode == "mr-IN" -> "$text।"
                    else -> "$text."
                }
            }
        }

        return text
    }

    fun endsSentence(text: String): Boolean {
        val trimmed = text.trimEnd(' ', '\\t')
        if (trimmed.isEmpty()) return false
        return trimmed.last() in setOf('.', '?', '!', '।', '\\n')
    }

    private fun insertNaturalEnglishCommas(input: String, startsNewSentence: Boolean): String {
        var result = input

        if (startsNewSentence) {
            // Introductory words at start of a new sentence ("Actually I think..." -> "Actually, I think...")
            val lower = result.lowercase(Locale.ROOT)
            for (starter in INTRO_STARTERS) {
                if (lower.startsWith("$starter ") && result.length > starter.length + 3) {
                    val afterStarter = result.substring(starter.length)
                    if (!afterStarter.startsWith(",")) {
                        result = result.substring(0, starter.length) + "," + afterStarter
                    }
                    break
                }
            }

            // Greeting with a name ("Hi Rajesh how are you" -> "Hi Rajesh, how are you")
            val greetingRegex = Regex("^(Hi|Hello|Hey|Dear)\\\\s+([A-Z][a-z]{1,18})\\\\s+(?!,)(.+)$", RegexOption.IGNORE_CASE)
            greetingRegex.matchEntire(result)?.let { m ->
                val greet = m.groupValues[1]
                val name = m.groupValues[2].replaceFirstChar { it.titlecase(Locale.US) }
                val rest = m.groupValues[3]
                result = "$greet $name, $rest"
            }
        }

        // Mid-sentence transition words in longer phrases
        val wordCount = result.split(Regex("\\\\s+")).size
        if (wordCount >= 8) {
            for (conj in CLAUSE_COMMA_CONJUNCTIONS) {
                val regex = Regex("(?<![.,?!:;])\\\\s+($conj)\\\\s+", RegexOption.IGNORE_CASE)
                result = regex.replace(result) { m -> ", \${m.groupValues[1]} " }
            }
            if (wordCount >= 12 && !result.contains(',')) {
                val butSoRegex = Regex("(?<![.,?!:;])\\\\s+(but|so)\\\\s+", RegexOption.IGNORE_CASE)
                val match = butSoRegex.find(result)
                if (match != null) {
                    result = result.replaceRange(match.range, ", \${match.groupValues[1]} ")
                }
            }
        }

        return result
    }

    private fun capitalizeSentences(input: String, capitalizeFirst: Boolean): String {
        val sb = StringBuilder(input.length)
        var capitalizeNext = capitalizeFirst
        for (ch in input) {
            if (capitalizeNext && ch.isLetter()) {
                sb.append(ch.titlecaseChar())
                capitalizeNext = false
            } else {
                sb.append(ch)
                if (ch == '.' || ch == '?' || ch == '!' || ch == '\\n') {
                    capitalizeNext = true
                } else if (!ch.isWhitespace()) {
                    capitalizeNext = false
                }
            }
        }
        return sb.toString()
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/speech/IndianSpeechEngine.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Continuous free Android SpeechRecognizer with live partial streaming, seamless multi-sentence listening, self-healing backend discovery, and SmartPunctuator.',
    content: `package com.srinath.voicebubble.speech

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
                } else if (chunk.startsWith("\\n") || endsWith("\\n") || chunk.first() in setOf('.', ',', '?', '!', ':', ';', '।')) {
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
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/service/VoiceAccessibilityService.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Finds the focused editable field in any app and inserts live continuous phrases at the cursor without overwriting, with clipboard fallback.',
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
 * Google Docs, notes, and third-party apps, and inserts live dictated phrases right
 * at the cursor without overwriting existing text.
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
            if (node.isEditable && !node.isPassword) {
                node.refresh()
                return node
            }
        }

        // 2. Search across interactive windows (helpful when floating overlay is on screen)
        for (window in windows) {
            val root = window.root ?: continue
            val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
            if (focused != null && focused.isEditable && !focused.isPassword) {
                focused.refresh()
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
        // Preserve intentional leading/trailing newlines while stripping stray spaces
        val textToInsert = rawText.trim(' ', '\\t')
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

        val startsWithPunctOrNewline = textToInsert.first() in setOf('\\n', '.', ',', '?', '!', ':', ';', '।')
        val endsWithNewline = textToInsert.endsWith("\\n")

        val needsLeadingSpace = before.isNotEmpty() &&
            !before.last().isWhitespace() &&
            !startsWithPunctOrNewline
        val needsTrailingSpace = after.isNotEmpty() &&
            !after.first().isWhitespace() &&
            !endsWithNewline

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
    path: 'app/src/main/java/com/srinath/voicebubble/service/LivePreviewView.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Non-touch-blocking floating card showing fast word-by-word live speech (stable ink + live indigo UNSTABLE_TEXT) while dictating.',
    content: `package com.srinath.voicebubble.service

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.text.Spannable
import android.text.SpannableStringBuilder
import android.text.TextUtils
import android.text.style.ForegroundColorSpan
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Sleek, touch-transparent floating live-caption bar shown only while listening.
 * Streams stable + live UNSTABLE_TEXT words smoothly word-by-word as you speak,
 * never steals cursor focus, and disappears the instant listening stops.
 */
class LivePreviewView(context: Context) : LinearLayout(context) {

    private val statusText: TextView
    private val captionText: TextView
    private val uiHandler = Handler(Looper.getMainLooper())

    private var targetWords: List<String> = emptyList()
    private var displayedWordCount = 0
    private var currentStableWordCount = 0

    private val wordRevealRunnable = object : Runnable {
        override fun run() {
            if (displayedWordCount < targetWords.size) {
                displayedWordCount++
                renderWords(displayedWordCount)
                if (displayedWordCount < targetWords.size) {
                    uiHandler.postDelayed(this, 38L)
                }
            }
        }
    }

    init {
        orientation = VERTICAL
        val padH = dp(16)
        val padV = dp(11)
        setPadding(padH, padV, padH, padV)

        background = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(18).toFloat()
            setColor(Color.argb(246, 255, 255, 255))
            setStroke(dp(1), Color.parseColor("#DCE1F2"))
        }
        elevation = dp(8).toFloat()

        val headerRow = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val redDot = View(context).apply {
            val dotSize = dp(8)
            layoutParams = LayoutParams(dotSize, dotSize).apply {
                marginEnd = dp(7)
            }
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#E5484D"))
            }
        }

        statusText = TextView(context).apply {
            text = "Listening · tap bubble to finish"
            setTextColor(Color.parseColor("#5D647A"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        }

        headerRow.addView(redDot)
        headerRow.addView(statusText)

        captionText = TextView(context).apply {
            text = "Speak naturally..."
            setTextColor(Color.parseColor("#15192C"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
            typeface = Typeface.create("sans-serif", Typeface.NORMAL)
            maxLines = 3
            ellipsize = TextUtils.TruncateAt.START
            setPadding(0, dp(4), 0, 0)
        }

        addView(headerRow)
        addView(captionText)
    }

    override fun onDetachedFromWindow() {
        uiHandler.removeCallbacks(wordRevealRunnable)
        super.onDetachedFromWindow()
    }

    fun updateLiveCaption(stable: String, unstable: String, lastCommitted: String) {
        val cleanStable = stable.trim()
        val cleanUnstable = unstable.trim()
        val cleanCommitted = lastCommitted.trim()

        val stableWords = if (cleanStable.isEmpty()) emptyList() else cleanStable.split(Regex("\\\\s+"))
        val unstableWords = if (cleanUnstable.isEmpty()) {
            emptyList()
        } else if (cleanStable.endsWith(cleanUnstable, ignoreCase = true)) {
            emptyList()
        } else {
            cleanUnstable.split(Regex("\\\\s+"))
        }

        val combinedWords = stableWords + unstableWords

        if (combinedWords.isNotEmpty()) {
            statusText.text = "Listening live · tap bubble to finish"
            currentStableWordCount = stableWords.size

            // Keep previously shown word count so newly arriving words reveal smoothly one by one
            val previousShown = displayedWordCount.coerceAtMost(combinedWords.size)
            targetWords = combinedWords

            uiHandler.removeCallbacks(wordRevealRunnable)
            if (previousShown < targetWords.size) {
                displayedWordCount = (previousShown + 1).coerceAtMost(targetWords.size)
                renderWords(displayedWordCount)
                if (displayedWordCount < targetWords.size) {
                    uiHandler.postDelayed(wordRevealRunnable, 38L)
                }
            } else {
                displayedWordCount = targetWords.size
                renderWords(displayedWordCount)
            }
            return
        }

        uiHandler.removeCallbacks(wordRevealRunnable)
        targetWords = emptyList()
        displayedWordCount = 0
        currentStableWordCount = 0

        if (cleanCommitted.isNotEmpty()) {
            statusText.text = "Typed · keep speaking or tap bubble to finish"
            captionText.setTextColor(Color.parseColor("#4F5BE8"))
            captionText.text = cleanCommitted
        } else {
            statusText.text = "Listening · tap bubble to finish"
            captionText.setTextColor(Color.parseColor("#5D647A"))
            captionText.text = "Speak naturally..."
        }
    }

    private fun renderWords(count: Int) {
        val shown = targetWords.take(count)
        val stablePart = shown.take(currentStableWordCount.coerceAtMost(shown.size)).joinToString(" ")
        val livePart = if (shown.size > currentStableWordCount) {
            shown.drop(currentStableWordCount).joinToString(" ")
        } else {
            ""
        }

        val builder = SpannableStringBuilder()
        if (stablePart.isNotEmpty()) {
            val start = builder.length
            builder.append(stablePart)
            builder.setSpan(
                ForegroundColorSpan(Color.parseColor("#15192C")),
                start,
                builder.length,
                Spannable.SPAN_EXCLUSIVE_EXCLUSIVE
            )
        }
        if (livePart.isNotEmpty()) {
            if (builder.isNotEmpty()) builder.append(' ')
            val start = builder.length
            builder.append(livePart)
            builder.setSpan(
                ForegroundColorSpan(Color.parseColor("#4F5BE8")),
                start,
                builder.length,
                Spannable.SPAN_EXCLUSIVE_EXCLUSIVE
            )
        }
        captionText.text = builder
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/service/FloatingBubbleService.kt',
    category: 'Speech & Services',
    language: 'kotlin',
    summary: 'Foreground service managing the draggable edge-snapping overlay, word-by-word live preview, live cursor insertion, and combined stats/history logging.',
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
    private var livePreviewView: LivePreviewView? = null

    private var currentSettings = BubbleSettings()
    private var listening = false
    private var lastCommittedPreview = ""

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
                        if (active) {
                            lastCommittedPreview = ""
                            if (currentSettings.showLivePreview) {
                                showLivePreviewOverlay()
                            }
                        } else {
                            hideLivePreviewOverlay()
                        }
                    }
                }
            },
            onLivePartial = { stable, unstable ->
                mainHandler.post {
                    runCatching {
                        if (listening && currentSettings.showLivePreview) {
                            showLivePreviewOverlay()
                            livePreviewView?.updateLiveCaption(stable, unstable, lastCommittedPreview)
                        }
                    }
                }
            },
            onPhraseFinalized = { phrase ->
                mainHandler.post {
                    runCatching {
                        VoiceAccessibilityService.insertTextAtCursor(applicationContext, phrase.text)
                        lastCommittedPreview = phrase.text
                        if (listening && currentSettings.showLivePreview) {
                            livePreviewView?.updateLiveCaption("", "", lastCommittedPreview)
                        }
                    }
                }
            },
            onSessionCompleted = { fullSession ->
                serviceScope.launch(Dispatchers.IO) {
                    runCatching {
                        app.dictationRepository.recordDictation(
                            text = fullSession.text,
                            languageCode = fullSession.languageCode,
                            languageName = fullSession.languageName,
                            speakingDurationMs = fullSession.speakingDurationMs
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

        // Observe settings live so opacity, size, and preview toggles update immediately
        serviceScope.launch {
            app.settingsRepository.settingsFlow.collect { settings ->
                val sizeChanged = settings.bubbleSizeDp != currentSettings.bubbleSizeDp
                currentSettings = settings
                bubbleView?.setBubbleOpacity(settings.bubbleOpacity)
                if (sizeChanged) {
                    updateBubbleSize(settings.bubbleSizeDp)
                }
                if (!settings.showLivePreview) {
                    hideLivePreviewOverlay()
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
        hideLivePreviewOverlay()
        bubbleView?.let { view ->
            runCatching { windowManager.removeView(view) }
        }
        bubbleView = null
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun showLivePreviewOverlay() {
        if (livePreviewView != null) return
        runCatching {
            val screenWidth = resources.displayMetrics.widthPixels
            val cardWidth = (screenWidth - dp(32)).coerceAtLeast(dp(220))
            val previewParams = WindowManager.LayoutParams(
                cardWidth,
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
                y = dp(48)
            }
            val view = LivePreviewView(this)
            view.updateLiveCaption("", "", "")
            windowManager.addView(view, previewParams)
            livePreviewView = view
        }
    }

    private fun hideLivePreviewOverlay() {
        livePreviewView?.let { view ->
            runCatching { windowManager.removeView(view) }
        }
        livePreviewView = null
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
                    preferOnDevice = currentSettings.preferOnDevice,
                    continuous = currentSettings.continuousListening,
                    smartPunctuation = currentSettings.smartPunctuation
                )
            }
        }.onFailure {
            listening = false
            _isListeningFlow.value = false
            bubbleView?.setListening(false)
            hideLivePreviewOverlay()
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

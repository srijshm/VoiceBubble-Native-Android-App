package com.srinath.voicebubble.speech

import java.util.Locale

/**
 * 100% free, on-device post-processor that turns raw Android speech recognition
 * into clean, readable sentences with proper full stops, commas, question marks,
 * capitalization, contractions, and spoken punctuation commands.
 */
object SmartPunctuator {

    private val STRAY_HYPHEN_REGEX = Regex("\\s+[-–—]+\\s+")
    private val MULTI_SPACE_REGEX = Regex("[ \\t]{2,}")
    private val SPACE_BEFORE_PUNCT_REGEX = Regex(" +([.,?!:;।])")
    private val DUPLICATE_WORD_REGEX = Regex("\\b(the|a|an|i|to|and|in|is|it|we|you|that|of|for)\\s+\\1\\b", RegexOption.IGNORE_CASE)
    private val FILLER_WORDS_REGEX = Regex("(^|\\s)(um+|uh+|er+|hmm+)(?=[\\s.,?!]|$)", RegexOption.IGNORE_CASE)

    private val CONTRACTION_MAP = listOf(
        Regex("\\bi\\b") to "I",
        Regex("\\bim\\b", RegexOption.IGNORE_CASE) to "I'm",
        Regex("\\bi'm\\b", RegexOption.IGNORE_CASE) to "I'm",
        Regex("\\bi've\\b", RegexOption.IGNORE_CASE) to "I've",
        Regex("\\bi'll\\b", RegexOption.IGNORE_CASE) to "I'll",
        Regex("\\bi'd\\b", RegexOption.IGNORE_CASE) to "I'd",
        Regex("\\bdont\\b", RegexOption.IGNORE_CASE) to "don't",
        Regex("\\bcant\\b", RegexOption.IGNORE_CASE) to "can't",
        Regex("\\bwont\\b", RegexOption.IGNORE_CASE) to "won't",
        Regex("\\bdidnt\\b", RegexOption.IGNORE_CASE) to "didn't",
        Regex("\\bdoesnt\\b", RegexOption.IGNORE_CASE) to "doesn't",
        Regex("\\bisnt\\b", RegexOption.IGNORE_CASE) to "isn't",
        Regex("\\barent\\b", RegexOption.IGNORE_CASE) to "aren't",
        Regex("\\bwasnt\\b", RegexOption.IGNORE_CASE) to "wasn't",
        Regex("\\bwerent\\b", RegexOption.IGNORE_CASE) to "weren't",
        Regex("\\bhavent\\b", RegexOption.IGNORE_CASE) to "haven't",
        Regex("\\bhasnt\\b", RegexOption.IGNORE_CASE) to "hasn't",
        Regex("\\bcouldnt\\b", RegexOption.IGNORE_CASE) to "couldn't",
        Regex("\\bwouldnt\\b", RegexOption.IGNORE_CASE) to "wouldn't",
        Regex("\\bshouldnt\\b", RegexOption.IGNORE_CASE) to "shouldn't"
    )

    private val SPOKEN_COMMANDS = listOf(
        Regex("\\b(?:new|next) paragraph\\b", RegexOption.IGNORE_CASE) to "\n\n",
        Regex("\\b(?:new|next) line\\b", RegexOption.IGNORE_CASE) to "\n",
        Regex("\\b(?:full stop|period)\\b", RegexOption.IGNORE_CASE) to ".",
        Regex("\\bquestion mark\\b", RegexOption.IGNORE_CASE) to "?",
        Regex("\\bexclamation (?:mark|point)\\b", RegexOption.IGNORE_CASE) to "!",
        Regex("\\bsemicolon\\b", RegexOption.IGNORE_CASE) to ";",
        Regex("\\bcolon\\b", RegexOption.IGNORE_CASE) to ":",
        Regex("\\bcomma\\b", RegexOption.IGNORE_CASE) to ",",
        Regex("पूर्ण विराम") to "।",
        Regex("नई लाइन") to "\n",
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

    fun formatPhrase(raw: String, localeCode: String, enabled: Boolean): String {
        val initial = raw.trim()
        if (initial.isEmpty()) return ""
        if (!enabled) return initial

        var text = initial

        // 1. Replace Android's stray pause hyphens (" - ") with clean commas/spaces
        text = STRAY_HYPHEN_REGEX.replace(text, ", ")

        // 2. Apply spoken punctuation & line-break commands
        for ((pattern, replacement) in SPOKEN_COMMANDS) {
            text = pattern.replace(text, replacement)
        }

        // If user ONLY spoke a formatting command (e.g., "new line" or "full stop"), return it cleanly
        val trimmedForCheck = text.trim(' ', '\t')
        if (trimmedForCheck.isEmpty()) return ""
        if (trimmedForCheck.all { it in setOf('\n', '.', ',', '?', '!', ':', ';', '।') }) {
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
        text = text.replace(Regex(" *\\n *"), "\n")
        text = MULTI_SPACE_REGEX.replace(text, " ")
        text = SPACE_BEFORE_PUNCT_REGEX.replace(text) { it.groupValues[1] }
        text = text.replace(Regex("([.,?!:;।])([^\\s\\n.,?!:;।])")) { m ->
            "${m.groupValues[1]} ${m.groupValues[2]}"
        }
        text = text.trim(' ', '\t')

        if (text.isEmpty()) return ""

        // 6. Add natural commas for English phrases when recognizer didn't already punctuate
        if (localeCode.startsWith("en")) {
            text = insertNaturalEnglishCommas(text)
        }

        // 7. Capitalize sentence starts (beginning + after . ? ! or newline)
        if (localeCode.startsWith("en")) {
            text = capitalizeSentences(text)
        }

        // 8. Add terminal full stop / question mark / Hindi purna viram if missing
        val lastChar = text.last()
        val alreadyEnded = lastChar in setOf('.', '?', '!', '।', ',', ':', ';', '\n')
        if (!alreadyEnded) {
            val words = text.split(Regex("\\s+")).filter { it.isNotBlank() }
            if (words.size >= 2) {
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

    private fun insertNaturalEnglishCommas(input: String): String {
        var result = input

        // Introductory words at start of phrase ("Actually I think..." -> "Actually, I think...")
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
        val greetingRegex = Regex("^(Hi|Hello|Hey|Dear)\\s+([A-Z][a-z]{1,18})\\s+(?!,)(.+)$", RegexOption.IGNORE_CASE)
        greetingRegex.matchEntire(result)?.let { m ->
            val greet = m.groupValues[1]
            val name = m.groupValues[2].replaceFirstChar { it.titlecase(Locale.US) }
            val rest = m.groupValues[3]
            // Avoid matching "Hi there" or "Hello everyone" poorly — still looks great with comma!
            result = "$greet $name, $rest"
        }

        // Mid-sentence transition words in longer phrases
        val wordCount = result.split(Regex("\\s+")).size
        if (wordCount >= 7) {
            for (conj in CLAUSE_COMMA_CONJUNCTIONS) {
                val regex = Regex("(?<![.,?!:;])\\s+($conj)\\s+", RegexOption.IGNORE_CASE)
                result = regex.replace(result) { m -> ", ${m.groupValues[1]} " }
            }
            // Add comma before "but" or "so" in long unpunctuated run-on sentences (>= 10 words)
            if (wordCount >= 10 && !result.contains(',')) {
                val butSoRegex = Regex("(?<![.,?!:;])\\s+(but|so)\\s+", RegexOption.IGNORE_CASE)
                val match = butSoRegex.find(result)
                if (match != null) {
                    result = result.replaceRange(match.range, ", ${match.groupValues[1]} ")
                }
            }
        }

        return result
    }

    private fun capitalizeSentences(input: String): String {
        val sb = StringBuilder(input.length)
        var capitalizeNext = true
        for (ch in input) {
            if (capitalizeNext && ch.isLetter()) {
                sb.append(ch.titlecaseChar())
                capitalizeNext = false
            } else {
                sb.append(ch)
                if (ch == '.' || ch == '?' || ch == '!' || ch == '\n') {
                    capitalizeNext = true
                } else if (!ch.isWhitespace()) {
                    capitalizeNext = false
                }
            }
        }
        return sb.toString()
    }
}

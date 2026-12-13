package com.srinath.voicebubble.service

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

        val stableWords = if (cleanStable.isEmpty()) emptyList() else cleanStable.split(Regex("\\s+"))
        val unstableWords = if (cleanUnstable.isEmpty()) {
            emptyList()
        } else if (cleanStable.endsWith(cleanUnstable, ignoreCase = true)) {
            emptyList()
        } else {
            cleanUnstable.split(Regex("\\s+"))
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

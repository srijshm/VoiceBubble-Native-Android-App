package com.srinath.voicebubble.service

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Sleek, touch-transparent floating live-caption bar shown only while listening.
 * Never steals cursor focus or blocks keyboard taps.
 */
class LivePreviewView(context: Context) : LinearLayout(context) {

    private val statusText: TextView
    private val captionText: TextView

    init {
        orientation = VERTICAL
        val padH = dp(16)
        val padV = dp(11)
        setPadding(padH, padV, padH, padV)

        background = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(18).toFloat()
            setColor(Color.argb(245, 255, 255, 255))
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
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            typeface = Typeface.create("sans-serif", Typeface.NORMAL)
            maxLines = 3
            ellipsize = TextUtils.TruncateAt.START
            setPadding(0, dp(4), 0, 0)
        }

        addView(headerRow)
        addView(captionText)
    }

    fun updateCaption(livePartial: String, lastCommitted: String) {
        val cleanPartial = livePartial.trim()
        val cleanCommitted = lastCommitted.trim()
        when {
            cleanPartial.isNotEmpty() -> {
                statusText.text = "Listening live · tap bubble to finish"
                captionText.setTextColor(Color.parseColor("#15192C"))
                captionText.text = cleanPartial
            }
            cleanCommitted.isNotEmpty() -> {
                statusText.text = "Typed · keep speaking or tap bubble to finish"
                captionText.setTextColor(Color.parseColor("#4F5BE8"))
                captionText.text = cleanCommitted
            }
            else -> {
                statusText.text = "Listening · tap bubble to finish"
                captionText.setTextColor(Color.parseColor("#5D647A"))
                captionText.text = "Speak naturally..."
            }
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}

package com.srinath.voicebubble.service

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

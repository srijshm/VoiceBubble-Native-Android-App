package com.srinath.voicebubble.service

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

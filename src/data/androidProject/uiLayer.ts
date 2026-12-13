import { AndroidProjectFile } from './types';

export const uiLayerFiles: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/srinath/voicebubble/ui/theme/VoiceBubbleTheme.kt',
    category: 'Compose UI',
    language: 'kotlin',
    summary: 'Calm soft-indigo and crisp white Material 3 color scheme with friendly rounded shapes.',
    content: `package com.srinath.voicebubble.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

val IndigoPrimary = Color(0xFF4F5BE8)
val IndigoSoft = Color(0xFFEEF0FF)
val IndigoDeep = Color(0xFF333CB5)
val CanvasWhite = Color(0xFFF8F9FC)
val SurfaceWhite = Color(0xFFFFFFFF)
val SlateInk = Color(0xFF15192C)
val SlateMuted = Color(0xFF5D647A)
val HairlineBorder = Color(0xFFE4E7F2)
val ListenRed = Color(0xFFE5484D)
val SuccessGreen = Color(0xFF1F8A5B)
val SuccessSoft = Color(0xFFE8F7F0)

private val VoiceBubbleColorScheme = lightColorScheme(
    primary = IndigoPrimary,
    onPrimary = Color.White,
    primaryContainer = IndigoSoft,
    onPrimaryContainer = IndigoDeep,
    background = CanvasWhite,
    onBackground = SlateInk,
    surface = SurfaceWhite,
    onSurface = SlateInk,
    surfaceVariant = Color(0xFFF1F3FA),
    onSurfaceVariant = SlateMuted,
    outline = HairlineBorder,
    error = ListenRed,
    onError = Color.White
)

private val VoiceBubbleTypography = Typography(
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 24.sp,
        lineHeight = 31.sp,
        letterSpacing = (-0.3).sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 19.sp,
        lineHeight = 25.sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp
    )
)

private val VoiceBubbleShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp)
)

@Composable
fun VoiceBubbleTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = VoiceBubbleColorScheme,
        typography = VoiceBubbleTypography,
        shapes = VoiceBubbleShapes,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/ui/VoiceBubbleViewModel.kt',
    category: 'Compose UI',
    language: 'kotlin',
    summary: 'Connects DataStore settings, Room history, live stats calculations, and FloatingBubbleService state to Compose.',
    content: `package com.srinath.voicebubble.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.srinath.voicebubble.VoiceBubbleApp
import com.srinath.voicebubble.data.BubbleSettings
import com.srinath.voicebubble.data.DictationHistoryEntity
import com.srinath.voicebubble.data.UsageStatsSummary
import com.srinath.voicebubble.service.FloatingBubbleService
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class VoiceBubbleViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as VoiceBubbleApp
    private val settingsRepo = app.settingsRepository
    private val dictationRepo = app.dictationRepository

    val settings: StateFlow<BubbleSettings> = settingsRepo.settingsFlow.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = BubbleSettings()
    )

    val history: StateFlow<List<DictationHistoryEntity>> = dictationRepo.historyFlow.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = emptyList()
    )

    val stats: StateFlow<UsageStatsSummary> = combine(
        dictationRepo.dailyStatsFlow,
        settingsRepo.settingsFlow
    ) { dailyList, currentSettings ->
        dictationRepo.buildSummary(dailyList, currentSettings.typingSpeedWpm)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = UsageStatsSummary()
    )

    val isBubbleRunning: StateFlow<Boolean> = FloatingBubbleService.isRunningFlow
    val isBubbleListening: StateFlow<Boolean> = FloatingBubbleService.isListeningFlow

    fun setBubbleOpacity(value: Float) = viewModelScope.launch {
        settingsRepo.setBubbleOpacity(value)
    }

    fun setBubbleSizeDp(sizeDp: Int) = viewModelScope.launch {
        settingsRepo.setBubbleSizeDp(sizeDp)
    }

    fun setTypingSpeedWpm(wpm: Int) = viewModelScope.launch {
        settingsRepo.setTypingSpeedWpm(wpm)
    }

    fun setAutoStopPauseMs(ms: Long) = viewModelScope.launch {
        settingsRepo.setAutoStopPauseMs(ms)
    }

    fun setContinuousListening(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setContinuousListening(enabled)
    }

    fun setShowLivePreview(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setShowLivePreview(enabled)
    }

    fun setSmartPunctuation(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setSmartPunctuation(enabled)
    }

    fun setStartOnBoot(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setStartOnBoot(enabled)
    }

    fun setPreferOnDevice(enabled: Boolean) = viewModelScope.launch {
        settingsRepo.setPreferOnDevice(enabled)
    }

    fun deleteHistoryItem(id: Long) = viewModelScope.launch {
        dictationRepo.deleteHistoryItem(id)
    }

    fun clearHistory() = viewModelScope.launch {
        dictationRepo.clearHistory()
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/ui/screens/HomeScreen.kt',
    category: 'Compose UI',
    language: 'kotlin',
    summary: 'Main screen with Srinath greeting, privacy guarantee, guided permission deep-links, bubble toggle, My stats button, and Test it here box.',
    content: `package com.srinath.voicebubble.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.MicOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.widget.Toast
import androidx.compose.ui.platform.LocalContext
import com.srinath.voicebubble.CrashLogger
import com.srinath.voicebubble.ui.theme.HairlineBorder
import com.srinath.voicebubble.ui.theme.IndigoPrimary
import com.srinath.voicebubble.ui.theme.IndigoSoft
import com.srinath.voicebubble.ui.theme.ListenRed
import com.srinath.voicebubble.ui.theme.SlateInk
import com.srinath.voicebubble.ui.theme.SlateMuted
import com.srinath.voicebubble.ui.theme.SuccessGreen
import com.srinath.voicebubble.ui.theme.SuccessSoft
import com.srinath.voicebubble.util.PermissionStatus

@Composable
fun HomeScreen(
    permissions: PermissionStatus,
    isBubbleRunning: Boolean,
    isBubbleListening: Boolean,
    onToggleBubble: () -> Unit,
    onOpenStats: () -> Unit,
    onRequestOverlay: () -> Unit,
    onRequestMic: () -> Unit,
    onRequestNotifications: () -> Unit,
    onRequestAccessibility: () -> Unit
) {
    val context = LocalContext.current
    var testText by rememberSaveable { mutableStateOf("") }
    var lastCrash by rememberSaveable { mutableStateOf(CrashLogger.getLastError(context)) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        // Greeting & My Stats entry
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Hi Srinath",
                    style = MaterialTheme.typography.headlineMedium,
                    color = SlateInk
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = "Speak naturally in English, Hindi, or Indian languages · v1.0.5",
                    style = MaterialTheme.typography.bodyMedium,
                    color = SlateMuted
                )
            }
            Spacer(modifier = Modifier.width(12.dp))
            OutlinedButton(
                onClick = onOpenStats,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, HairlineBorder)
            ) {
                Icon(
                    imageVector = Icons.Rounded.BarChart,
                    contentDescription = null,
                    tint = IndigoPrimary,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text("My stats", color = SlateInk)
            }
        }

        // Only appears if an unexpected crash occurred previously, making remote troubleshooting instant
        if (!lastCrash.isNullOrBlank()) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = Color(0xFFFFF4F4),
                border = BorderStroke(1.dp, ListenRed.copy(alpha = 0.35f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Last error recorded",
                        style = MaterialTheme.typography.titleMedium,
                        color = ListenRed
                    )
                    Text(
                        text = lastCrash.orEmpty(),
                        style = MaterialTheme.typography.labelMedium,
                        color = SlateInk
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TextButton(
                            onClick = {
                                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                cm.setPrimaryClip(ClipData.newPlainText("VoiceBubble Error", lastCrash.orEmpty()))
                                Toast.makeText(context, "Error copied", Toast.LENGTH_SHORT).show()
                            }
                        ) {
                            Text("Copy error", color = IndigoPrimary)
                        }
                        TextButton(
                            onClick = {
                                CrashLogger.clear(context)
                                lastCrash = null
                            }
                        ) {
                            Text("Dismiss", color = SlateMuted)
                        }
                    }
                }
            }
        }

        // Primary Floating Bubble control card
        Surface(
            shape = RoundedCornerShape(22.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(52.dp)
                            .clip(CircleShape)
                            .background(
                                when {
                                    isBubbleListening -> ListenRed
                                    isBubbleRunning -> IndigoPrimary
                                    else -> IndigoSoft
                                }
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (isBubbleRunning) Icons.Rounded.Mic else Icons.Rounded.MicOff,
                            contentDescription = null,
                            tint = if (isBubbleRunning) Color.White else IndigoPrimary,
                            modifier = Modifier.size(26.dp)
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = when {
                                isBubbleListening -> "Listening right now..."
                                isBubbleRunning -> "Floating bubble is active"
                                else -> "Floating bubble is off"
                            },
                            style = MaterialTheme.typography.titleMedium,
                            color = SlateInk
                        )
                        Text(
                            text = if (isBubbleRunning) {
                                "Drag it to any edge. Tap once to speak continuously with live text, tap again when finished."
                            } else {
                                "Turn it on to dictate into WhatsApp, Gmail, Chrome, Docs, and any app."
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = SlateMuted
                        )
                    }
                }

                Button(
                    onClick = onToggleBubble,
                    enabled = permissions.readyForBubble || isBubbleRunning,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isBubbleRunning) SlateInk else IndigoPrimary
                    )
                ) {
                    Text(
                        text = if (isBubbleRunning) "Hide floating bubble" else "Show floating bubble",
                        style = MaterialTheme.typography.titleMedium,
                        color = Color.White
                    )
                }

                if (!permissions.readyForBubble) {
                    Text(
                        text = "Grant Display over apps and Microphone below to turn on the bubble.",
                        style = MaterialTheme.typography.labelMedium,
                        color = SlateMuted
                    )
                }
            }
        }

        // 100% On-device privacy statement
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = IndigoSoft.copy(alpha = 0.65f),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Lock,
                    contentDescription = null,
                    tint = IndigoPrimary,
                    modifier = Modifier
                        .padding(top = 2.dp)
                        .size(18.dp)
                )
                Text(
                    text = "100% free & private. All settings, history, and stats stay on your phone only. No sign-in, no ads, and no data is sent anywhere.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = SlateInk
                )
            }
        }

        // Guided 4-permission checklist (with Settings deep-links)
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = if (permissions.allGranted) "All permissions ready" else "Quick first-time setup",
                    style = MaterialTheme.typography.titleMedium,
                    color = SlateInk
                )

                PermissionRow(
                    title = "1. Float over other apps",
                    subtitle = "Lets the round mic bubble stay visible in any app.",
                    granted = permissions.hasOverlay,
                    buttonLabel = "Open setting",
                    onAction = onRequestOverlay
                )
                PermissionRow(
                    title = "2. Microphone",
                    subtitle = "Listens only when you tap the bubble.",
                    granted = permissions.hasMicrophone,
                    buttonLabel = "Allow mic",
                    onAction = onRequestMic
                )
                PermissionRow(
                    title = "3. Notification",
                    subtitle = "Keeps Android from closing the bubble in the background.",
                    granted = permissions.hasNotification,
                    buttonLabel = "Allow",
                    onAction = onRequestNotifications
                )
                PermissionRow(
                    title = "4. Typing helper (Accessibility)",
                    subtitle = "Tap Installed apps → VoiceBubble → Turn on so text types at your cursor.",
                    granted = permissions.hasAccessibility,
                    buttonLabel = "Open setting",
                    onAction = onRequestAccessibility
                )
            }
        }

        // Built-in "Test it here" box
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Test it here",
                        style = MaterialTheme.typography.titleMedium,
                        color = SlateInk
                    )
                    if (testText.isNotEmpty()) {
                        TextButton(onClick = { testText = "" }) {
                            Text("Clear", color = IndigoPrimary)
                        }
                    }
                }
                Text(
                    text = "Tap inside the box below so your cursor appears, then tap the floating bubble and speak in English or Hindi.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = SlateMuted
                )
                OutlinedTextField(
                    value = testText,
                    onValueChange = { testText = it },
                    placeholder = { Text("Tap here, then tap the bubble and speak...") },
                    minLines = 3,
                    maxLines = 6,
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = IndigoPrimary,
                        unfocusedBorderColor = HairlineBorder
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun PermissionRow(
    title: String,
    subtitle: String,
    granted: Boolean,
    buttonLabel: String,
    onAction: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyLarge,
                color = SlateInk
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.labelMedium,
                color = SlateMuted
            )
        }
        if (granted) {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(SuccessSoft)
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.CheckCircle,
                    contentDescription = "Enabled",
                    tint = SuccessGreen,
                    modifier = Modifier.size(16.dp)
                )
                Text("Done", style = MaterialTheme.typography.labelMedium, color = SuccessGreen)
            }
        } else {
            OutlinedButton(
                onClick = onAction,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, IndigoPrimary)
            ) {
                Text(buttonLabel, color = IndigoPrimary, style = MaterialTheme.typography.labelMedium)
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/ui/screens/StatsScreen.kt',
    category: 'Compose UI',
    language: 'kotlin',
    summary: 'My stats screen showing days used, sessions, words, speaking time, time saved (today/week/month/all-time), and 7-day Compose Canvas bar chart.',
    content: `package com.srinath.voicebubble.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.srinath.voicebubble.data.DayChartBar
import com.srinath.voicebubble.data.DictationRepository
import com.srinath.voicebubble.data.UsageStatsSummary
import com.srinath.voicebubble.ui.theme.HairlineBorder
import com.srinath.voicebubble.ui.theme.IndigoPrimary
import com.srinath.voicebubble.ui.theme.IndigoSoft
import com.srinath.voicebubble.ui.theme.SlateInk
import com.srinath.voicebubble.ui.theme.SlateMuted

@Composable
fun StatsScreen(
    stats: UsageStatsSummary,
    typingSpeedWpm: Int,
    onBack: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                    contentDescription = "Back",
                    tint = SlateInk
                )
            }
            Column {
                Text(
                    text = "My stats",
                    style = MaterialTheme.typography.headlineMedium,
                    color = SlateInk
                )
                Text(
                    text = "Based on $typingSpeedWpm words/min phone typing speed",
                    style = MaterialTheme.typography.labelMedium,
                    color = SlateMuted
                )
            }
        }

        // Highlight: All-time savings
        Surface(
            shape = RoundedCornerShape(22.dp),
            color = IndigoPrimary,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(22.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "Total time saved",
                    style = MaterialTheme.typography.labelMedium,
                    color = Color.White.copy(alpha = 0.85f)
                )
                Text(
                    text = DictationRepository.formatDurationFriendly(stats.timeSavedAllTimeSeconds),
                    style = MaterialTheme.typography.headlineMedium,
                    color = Color.White,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Stored only on your phone.",
                    style = MaterialTheme.typography.labelMedium,
                    color = Color.White.copy(alpha = 0.75f)
                )
            }
        }

        // Time saved breakdown (Today, This week, This month, All time)
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                Text(
                    text = "Time saved",
                    style = MaterialTheme.typography.titleMedium,
                    color = SlateInk
                )
                Spacer(modifier = Modifier.height(10.dp))
                StatRow("Today", DictationRepository.formatDurationFriendly(stats.timeSavedTodaySeconds))
                HorizontalDivider(color = HairlineBorder, modifier = Modifier.padding(vertical = 10.dp))
                StatRow("This week", DictationRepository.formatDurationFriendly(stats.timeSavedWeekSeconds))
                HorizontalDivider(color = HairlineBorder, modifier = Modifier.padding(vertical = 10.dp))
                StatRow("This month", DictationRepository.formatDurationFriendly(stats.timeSavedMonthSeconds))
                HorizontalDivider(color = HairlineBorder, modifier = Modifier.padding(vertical = 10.dp))
                StatRow("All time", DictationRepository.formatDurationFriendly(stats.timeSavedAllTimeSeconds))
            }
        }

        // Last 7 days bar chart
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    text = "Last 7 days (minutes saved)",
                    style = MaterialTheme.typography.titleMedium,
                    color = SlateInk
                )
                SevenDayBarChart(days = stats.last7Days)
            }
        }

        // Activity totals
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(18.dp)) {
                Text(
                    text = "Activity summary",
                    style = MaterialTheme.typography.titleMedium,
                    color = SlateInk
                )
                Spacer(modifier = Modifier.height(10.dp))
                StatRow("Days used", "\${stats.daysUsed}")
                HorizontalDivider(color = HairlineBorder, modifier = Modifier.padding(vertical = 10.dp))
                StatRow("Total dictation sessions", "\${stats.totalSessions}")
                HorizontalDivider(color = HairlineBorder, modifier = Modifier.padding(vertical = 10.dp))
                StatRow("Total words dictated", "\${stats.totalWords}")
                HorizontalDivider(color = HairlineBorder, modifier = Modifier.padding(vertical = 10.dp))
                StatRow(
                    "Total time spent speaking",
                    DictationRepository.formatDurationFriendly(stats.totalSpeakingSeconds)
                )
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun StatRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, style = MaterialTheme.typography.bodyMedium, color = SlateMuted)
        Text(
            text = value,
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = FontWeight.SemiBold,
            color = SlateInk
        )
    }
}

@Composable
private fun SevenDayBarChart(days: List<DayChartBar>) {
    if (days.isEmpty()) {
        Text(
            text = "Start dictating with the bubble to see your 7-day chart here.",
            style = MaterialTheme.typography.bodyMedium,
            color = SlateMuted
        )
        return
    }

    val maxSeconds = (days.maxOfOrNull { it.timeSavedSeconds } ?: 60L).coerceAtLeast(60L)

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(140.dp)
        ) {
            val count = days.size
            val slotWidth = size.width / count
            val barWidth = slotWidth * 0.48f
            val maxBarHeight = size.height - 8.dp.toPx()

            days.forEachIndexed { index, item ->
                val ratio = (item.timeSavedSeconds.toFloat() / maxSeconds.toFloat()).coerceIn(0f, 1f)
                val left = slotWidth * index + (slotWidth - barWidth) / 2f

                // Track background
                drawRoundRect(
                    color = IndigoSoft,
                    topLeft = Offset(left, 4.dp.toPx()),
                    size = Size(barWidth, maxBarHeight),
                    cornerRadius = CornerRadius(10.dp.toPx(), 10.dp.toPx())
                )

                // Filled bar
                val filledHeight = if (item.timeSavedSeconds > 0L) {
                    (maxBarHeight * ratio).coerceAtLeast(10.dp.toPx())
                } else {
                    0f
                }
                if (filledHeight > 0f) {
                    drawRoundRect(
                        color = IndigoPrimary,
                        topLeft = Offset(left, 4.dp.toPx() + (maxBarHeight - filledHeight)),
                        size = Size(barWidth, filledHeight),
                        cornerRadius = CornerRadius(10.dp.toPx(), 10.dp.toPx())
                    )
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceAround
        ) {
            days.forEach { day ->
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = day.shortLabel,
                        style = MaterialTheme.typography.labelMedium,
                        color = SlateMuted
                    )
                    Text(
                        text = "\${day.timeSavedSeconds / 60}m",
                        style = MaterialTheme.typography.labelMedium,
                        color = SlateInk
                    )
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/ui/screens/HistoryScreen.kt',
    category: 'Compose UI',
    language: 'kotlin',
    summary: 'In-app history of the last 50 dictations with detected language, timestamp, one-tap copy, and delete.',
    content: `package com.srinath.voicebubble.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.srinath.voicebubble.data.DictationHistoryEntity
import com.srinath.voicebubble.ui.theme.HairlineBorder
import com.srinath.voicebubble.ui.theme.IndigoPrimary
import com.srinath.voicebubble.ui.theme.SlateInk
import com.srinath.voicebubble.ui.theme.SlateMuted
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun HistoryScreen(
    items: List<DictationHistoryEntity>,
    onDeleteItem: (Long) -> Unit,
    onClearAll: () -> Unit
) {
    val context = LocalContext.current
    val timeFormatter = remember { SimpleDateFormat("d MMM, h:mm a", Locale.getDefault()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 20.dp, vertical = 16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Recent dictations",
                    style = MaterialTheme.typography.headlineMedium,
                    color = SlateInk
                )
                Text(
                    text = "Keeps your last 50 dictations on this phone",
                    style = MaterialTheme.typography.labelMedium,
                    color = SlateMuted
                )
            }
            if (items.isNotEmpty()) {
                TextButton(onClick = onClearAll) {
                    Text("Clear all", color = IndigoPrimary)
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        if (items.isEmpty()) {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = Color.White,
                border = BorderStroke(1.dp, HairlineBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "No dictations yet",
                        style = MaterialTheme.typography.titleMedium,
                        color = SlateInk
                    )
                    Text(
                        text = "Every time you dictate from the floating bubble, it appears here so you can copy or review it anytime.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SlateMuted
                    )
                }
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(bottom = 16.dp)
            ) {
                items(items, key = { it.id }) { entry ->
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = Color.White,
                        border = BorderStroke(1.dp, HairlineBorder),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = entry.text,
                                style = MaterialTheme.typography.bodyLarge,
                                color = SlateInk
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "\${entry.languageName}  ·  \${timeFormatter.format(Date(entry.timestampMs))}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = SlateMuted
                                )
                                Row {
                                    IconButton(
                                        onClick = {
                                            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                            cm.setPrimaryClip(ClipData.newPlainText("VoiceBubble", entry.text))
                                            Toast.makeText(context, "Copied to clipboard", Toast.LENGTH_SHORT).show()
                                        },
                                        modifier = Modifier.size(36.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.ContentCopy,
                                            contentDescription = "Copy",
                                            tint = IndigoPrimary,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                    IconButton(
                                        onClick = { onDeleteItem(entry.id) },
                                        modifier = Modifier.size(36.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.DeleteOutline,
                                            contentDescription = "Delete",
                                            tint = SlateMuted,
                                            modifier = Modifier.size(19.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/ui/screens/SettingsScreen.kt',
    category: 'Compose UI',
    language: 'kotlin',
    summary: 'Settings for live bubble opacity (10-100%), bubble size, typing speed WPM, auto-stop pause, boot toggle, offline preference, and battery optimization link.',
    content: `package com.srinath.voicebubble.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.srinath.voicebubble.data.BubbleSettings
import com.srinath.voicebubble.ui.theme.HairlineBorder
import com.srinath.voicebubble.ui.theme.IndigoPrimary
import com.srinath.voicebubble.ui.theme.IndigoSoft
import com.srinath.voicebubble.ui.theme.SlateInk
import com.srinath.voicebubble.ui.theme.SlateMuted
import kotlin.math.roundToInt

@Composable
fun SettingsScreen(
    settings: BubbleSettings,
    onOpacityChange: (Float) -> Unit,
    onSizeChange: (Int) -> Unit,
    onTypingSpeedChange: (Int) -> Unit,
    onAutoStopChange: (Long) -> Unit,
    onContinuousChange: (Boolean) -> Unit,
    onLivePreviewChange: (Boolean) -> Unit,
    onSmartPunctuationChange: (Boolean) -> Unit,
    onStartOnBootChange: (Boolean) -> Unit,
    onPreferOnDeviceChange: (Boolean) -> Unit,
    onOpenBatterySettings: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "Settings",
            style = MaterialTheme.typography.headlineMedium,
            color = SlateInk
        )

        // Appearance sliders (live update on floating bubble)
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    text = "Bubble appearance",
                    style = MaterialTheme.typography.titleMedium,
                    color = SlateInk
                )

                // Opacity 10% - 100%
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Bubble opacity", style = MaterialTheme.typography.bodyLarge, color = SlateInk)
                        Text(
                            "\${(settings.bubbleOpacity * 100).roundToInt()}%",
                            style = MaterialTheme.typography.bodyLarge,
                            color = IndigoPrimary
                        )
                    }
                    Slider(
                        value = settings.bubbleOpacity,
                        onValueChange = onOpacityChange,
                        valueRange = 0.10f..1.0f,
                        colors = SliderDefaults.colors(
                            thumbColor = IndigoPrimary,
                            activeTrackColor = IndigoPrimary,
                            inactiveTrackColor = IndigoSoft
                        )
                    )
                    Text(
                        text = "Updates the floating bubble live while you slide.",
                        style = MaterialTheme.typography.labelMedium,
                        color = SlateMuted
                    )
                }

                HorizontalDivider(color = HairlineBorder)

                // Bubble size 44dp - 76dp
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Bubble size", style = MaterialTheme.typography.bodyLarge, color = SlateInk)
                        Text(
                            "\${settings.bubbleSizeDp} dp",
                            style = MaterialTheme.typography.bodyLarge,
                            color = IndigoPrimary
                        )
                    }
                    Slider(
                        value = settings.bubbleSizeDp.toFloat(),
                        onValueChange = { onSizeChange(it.roundToInt()) },
                        valueRange = 44f..76f,
                        colors = SliderDefaults.colors(
                            thumbColor = IndigoPrimary,
                            activeTrackColor = IndigoPrimary,
                            inactiveTrackColor = IndigoSoft
                        )
                    )
                }
            }
        }

        // Speech & Time Saved settings
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    text = "Dictation & stats",
                    style = MaterialTheme.typography.titleMedium,
                    color = SlateInk
                )

                ToggleRow(
                    title = "Continuous dictation",
                    subtitle = "Keeps listening across pauses and long speeches until you tap the bubble or stay silent.",
                    checked = settings.continuousListening,
                    onCheckedChange = onContinuousChange
                )

                HorizontalDivider(color = HairlineBorder)

                ToggleRow(
                    title = "Show live text while speaking",
                    subtitle = "Displays a floating live caption bar at the top while typing each sentence at your cursor.",
                    checked = settings.showLivePreview,
                    onCheckedChange = onLivePreviewChange
                )

                HorizontalDivider(color = HairlineBorder)

                ToggleRow(
                    title = "Smart punctuation & grammar",
                    subtitle = "Cleans speech, fixes capitalization & contractions, and supports spoken commands ('comma', 'full stop', 'question mark', 'new line') without forcing mid-sentence full stops.",
                    checked = settings.smartPunctuation,
                    onCheckedChange = onSmartPunctuationChange
                )

                HorizontalDivider(color = HairlineBorder)

                // Auto-stop silence length (2s - 10s)
                Column {
                    val pauseSeconds = settings.autoStopPauseMs / 1000.0
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Auto-stop after silence", style = MaterialTheme.typography.bodyLarge, color = SlateInk)
                        Text(
                            String.format(java.util.Locale.US, "%.1f sec", pauseSeconds),
                            style = MaterialTheme.typography.bodyLarge,
                            color = IndigoPrimary
                        )
                    }
                    Slider(
                        value = settings.autoStopPauseMs.toFloat(),
                        onValueChange = { onAutoStopChange((it / 500f).roundToInt() * 500L) },
                        valueRange = 2000f..10000f,
                        colors = SliderDefaults.colors(
                            thumbColor = IndigoPrimary,
                            activeTrackColor = IndigoPrimary,
                            inactiveTrackColor = IndigoSoft
                        )
                    )
                    Text(
                        text = "Stops automatically only after this many seconds of complete silence.",
                        style = MaterialTheme.typography.labelMedium,
                        color = SlateMuted
                    )
                }

                HorizontalDivider(color = HairlineBorder)

                // Typing speed WPM
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Your phone typing speed", style = MaterialTheme.typography.bodyLarge, color = SlateInk)
                        Text(
                            "\${settings.typingSpeedWpm} WPM",
                            style = MaterialTheme.typography.bodyLarge,
                            color = IndigoPrimary
                        )
                    }
                    Slider(
                        value = settings.typingSpeedWpm.toFloat(),
                        onValueChange = { onTypingSpeedChange(it.roundToInt()) },
                        valueRange = 15f..80f,
                        colors = SliderDefaults.colors(
                            thumbColor = IndigoPrimary,
                            activeTrackColor = IndigoPrimary,
                            inactiveTrackColor = IndigoSoft
                        )
                    )
                    Text(
                        text = "Used only to calculate your time saved on the My stats screen.",
                        style = MaterialTheme.typography.labelMedium,
                        color = SlateMuted
                    )
                }

                HorizontalDivider(color = HairlineBorder)

                ToggleRow(
                    title = "Prefer on-device recognition",
                    subtitle = "Faster & private when Google offline speech packs are installed. Falls back automatically if needed.",
                    checked = settings.preferOnDevice,
                    onCheckedChange = onPreferOnDeviceChange
                )

                HorizontalDivider(color = HairlineBorder)

                ToggleRow(
                    title = "Start bubble when phone turns on",
                    subtitle = "Automatically shows your floating mic after a reboot.",
                    checked = settings.startOnBoot,
                    onCheckedChange = onStartOnBootChange
                )
            }
        }

        // Keep bubble alive helper
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.White,
            border = BorderStroke(1.dp, HairlineBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Keep bubble running smoothly",
                    style = MaterialTheme.typography.titleMedium,
                    color = SlateInk
                )
                Text(
                    text = "If Android hides the bubble after a few hours, set VoiceBubble's battery usage to Unrestricted.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = SlateMuted
                )
                OutlinedButton(
                    onClick = onOpenBatterySettings,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, HairlineBorder)
                ) {
                    Text("Open battery settings", color = SlateInk)
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun ToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(text = title, style = MaterialTheme.typography.bodyLarge, color = SlateInk)
            Text(text = subtitle, style = MaterialTheme.typography.labelMedium, color = SlateMuted)
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = IndigoPrimary
            )
        )
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/srinath/voicebubble/MainActivity.kt',
    category: 'Compose UI',
    language: 'kotlin',
    summary: 'Main Compose Activity wiring bottom navigation (Home, History, Settings), My Stats screen, lifecycle permission refresh, and runtime permission launchers.',
    content: `package com.srinath.voicebubble

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.srinath.voicebubble.service.FloatingBubbleService
import com.srinath.voicebubble.ui.VoiceBubbleViewModel
import com.srinath.voicebubble.ui.screens.HistoryScreen
import com.srinath.voicebubble.ui.screens.HomeScreen
import com.srinath.voicebubble.ui.screens.SettingsScreen
import com.srinath.voicebubble.ui.screens.StatsScreen
import com.srinath.voicebubble.ui.theme.CanvasWhite
import com.srinath.voicebubble.ui.theme.IndigoPrimary
import com.srinath.voicebubble.ui.theme.IndigoSoft
import com.srinath.voicebubble.ui.theme.SlateMuted
import com.srinath.voicebubble.ui.theme.VoiceBubbleTheme
import com.srinath.voicebubble.util.PermissionHelper

private enum class AppTab { HOME, HISTORY, SETTINGS }

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            VoiceBubbleTheme {
                VoiceBubbleRoot()
            }
        }
    }
}

@Composable
private fun VoiceBubbleRoot(vm: VoiceBubbleViewModel = viewModel()) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    val settings by vm.settings.collectAsStateWithLifecycle()
    val history by vm.history.collectAsStateWithLifecycle()
    val stats by vm.stats.collectAsStateWithLifecycle()
    val isBubbleRunning by vm.isBubbleRunning.collectAsStateWithLifecycle()
    val isBubbleListening by vm.isBubbleListening.collectAsStateWithLifecycle()

    var permissions by remember { mutableStateOf(PermissionHelper.checkAll(context)) }
    var currentTab by rememberSaveable { mutableStateOf(AppTab.HOME) }
    var showingStats by rememberSaveable { mutableStateOf(false) }

    // Refresh permission states every time Srinath returns from Android Settings
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                permissions = PermissionHelper.checkAll(context)
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val micLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        permissions = PermissionHelper.checkAll(context)
    }

    val notifLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        permissions = PermissionHelper.checkAll(context)
    }

    if (showingStats) {
        Scaffold(containerColor = CanvasWhite) { innerPadding ->
            Box(modifier = Modifier.padding(innerPadding)) {
                StatsScreen(
                    stats = stats,
                    typingSpeedWpm = settings.typingSpeedWpm,
                    onBack = { showingStats = false }
                )
            }
        }
        return
    }

    Scaffold(
        containerColor = CanvasWhite,
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                NavigationBarItem(
                    selected = currentTab == AppTab.HOME,
                    onClick = { currentTab = AppTab.HOME },
                    icon = { Icon(Icons.Rounded.Home, contentDescription = "Home") },
                    label = { Text("Home") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = IndigoPrimary,
                        selectedTextColor = IndigoPrimary,
                        indicatorColor = IndigoSoft,
                        unselectedIconColor = SlateMuted,
                        unselectedTextColor = SlateMuted
                    )
                )
                NavigationBarItem(
                    selected = currentTab == AppTab.HISTORY,
                    onClick = { currentTab = AppTab.HISTORY },
                    icon = { Icon(Icons.Rounded.History, contentDescription = "History") },
                    label = { Text("History") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = IndigoPrimary,
                        selectedTextColor = IndigoPrimary,
                        indicatorColor = IndigoSoft,
                        unselectedIconColor = SlateMuted,
                        unselectedTextColor = SlateMuted
                    )
                )
                NavigationBarItem(
                    selected = currentTab == AppTab.SETTINGS,
                    onClick = { currentTab = AppTab.SETTINGS },
                    icon = { Icon(Icons.Rounded.Settings, contentDescription = "Settings") },
                    label = { Text("Settings") },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = IndigoPrimary,
                        selectedTextColor = IndigoPrimary,
                        indicatorColor = IndigoSoft,
                        unselectedIconColor = SlateMuted,
                        unselectedTextColor = SlateMuted
                    )
                )
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.padding(innerPadding)) {
            when (currentTab) {
                AppTab.HOME -> HomeScreen(
                    permissions = permissions,
                    isBubbleRunning = isBubbleRunning,
                    isBubbleListening = isBubbleListening,
                    onToggleBubble = {
                        if (isBubbleRunning) {
                            FloatingBubbleService.stop(context)
                        } else {
                            FloatingBubbleService.start(context)
                        }
                    },
                    onOpenStats = { showingStats = true },
                    onRequestOverlay = { PermissionHelper.openOverlaySettings(context) },
                    onRequestMic = { micLauncher.launch(Manifest.permission.RECORD_AUDIO) },
                    onRequestNotifications = {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                        } else {
                            PermissionHelper.openNotificationSettings(context)
                        }
                    },
                    onRequestAccessibility = { PermissionHelper.openAccessibilitySettings(context) }
                )

                AppTab.HISTORY -> HistoryScreen(
                    items = history,
                    onDeleteItem = vm::deleteHistoryItem,
                    onClearAll = vm::clearHistory
                )

                AppTab.SETTINGS -> SettingsScreen(
                    settings = settings,
                    onOpacityChange = vm::setBubbleOpacity,
                    onSizeChange = vm::setBubbleSizeDp,
                    onTypingSpeedChange = vm::setTypingSpeedWpm,
                    onAutoStopChange = vm::setAutoStopPauseMs,
                    onContinuousChange = vm::setContinuousListening,
                    onLivePreviewChange = vm::setShowLivePreview,
                    onSmartPunctuationChange = vm::setSmartPunctuation,
                    onStartOnBootChange = vm::setStartOnBoot,
                    onPreferOnDeviceChange = vm::setPreferOnDevice,
                    onOpenBatterySettings = { PermissionHelper.openBatteryOptimizationSettings(context) }
                )
            }
        }
    }
}
`,
  },
];

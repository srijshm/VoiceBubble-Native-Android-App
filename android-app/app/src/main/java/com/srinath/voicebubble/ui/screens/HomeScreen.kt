package com.srinath.voicebubble.ui.screens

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

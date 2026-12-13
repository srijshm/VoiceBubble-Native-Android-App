package com.srinath.voicebubble.ui.screens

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
                            "${(settings.bubbleOpacity * 100).roundToInt()}%",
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
                            "${settings.bubbleSizeDp} dp",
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
                            "${settings.typingSpeedWpm} WPM",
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

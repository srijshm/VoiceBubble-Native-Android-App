package com.srinath.voicebubble.ui.screens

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
                StatRow("Days used", "${stats.daysUsed}")
                HorizontalDivider(color = HairlineBorder, modifier = Modifier.padding(vertical = 10.dp))
                StatRow("Total dictation sessions", "${stats.totalSessions}")
                HorizontalDivider(color = HairlineBorder, modifier = Modifier.padding(vertical = 10.dp))
                StatRow("Total words dictated", "${stats.totalWords}")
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
                        text = "${day.timeSavedSeconds / 60}m",
                        style = MaterialTheme.typography.labelMedium,
                        color = SlateInk
                    )
                }
            }
        }
    }
}

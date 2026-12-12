package com.srinath.voicebubble.ui.theme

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

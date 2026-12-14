package `in`.devijewels.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val IvoryBg = Color(0xFFFAF7F0)
val CreamSurface = Color(0xFFF5EFE4)
val CardWhite = Color(0xFFFFFFFF)
val BorderSand = Color(0xFFE6DEC8)
val GoldPrimary = Color(0xFFC5A059)
val GoldDeep = Color(0xFF8B6D38)
val GoldSoft = Color(0xFFF5EAD4)
val InkText = Color(0xFF1F1A14)
val MutedText = Color(0xFF6E6356)
val VelvetMaroon = Color(0xFF4A141C)
val EmeraldGreen = Color(0xFF216B42)
val EmeraldSoft = Color(0xFFE6F3EA)

private val DeviColorScheme = lightColorScheme(
    primary = GoldPrimary,
    onPrimary = InkText,
    secondary = GoldDeep,
    background = IvoryBg,
    surface = CardWhite,
    surfaceVariant = CreamSurface,
    onBackground = InkText,
    onSurface = InkText,
    outline = BorderSand
)

val DeviTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Medium,
        fontSize = 32.sp,
        lineHeight = 36.sp,
        color = InkText
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Medium,
        fontSize = 24.sp,
        lineHeight = 30.sp,
        color = InkText
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        color = InkText
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        color = InkText
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.5.sp,
        lineHeight = 20.sp,
        color = InkText
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp,
        color = GoldDeep
    )
)

@Composable
fun DeviJewelsTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = DeviColorScheme,
        typography = DeviTypography,
        content = content
    )
}

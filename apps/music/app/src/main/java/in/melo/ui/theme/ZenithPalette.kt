/*
 * Copyright (C) 2026 Zenith Music, a fork of Melo
 *
 * Licensed under the GNU General Public License, version 3 or later.
 * You may obtain a copy of the License at
 *
 *      https://www.gnu.org/licenses/gpl-3.0.html
 */
package `in`.melo.ui.theme

import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

/**
 * Zenith Music: one theme's colours. The theme follows the app icon (Settings › Appearance ›
 * App icon), as Melo's icon colours did, so there is one choice to make, not two.
 *
 * @property accentDark the accent on the dark pages: play buttons, selected tab, progress.
 * @property accentLight the same accent deepened to read on light pages.
 * @property background the dark page.
 * @property surfaceLadder the four steps a dark surface rises off the page (Melo's grey ladder,
 *   tinted with the theme): surfaceContainerLow, surfaceContainer, surfaceContainerHigh, surfaceContainerHighest.
 * @property glow the light behind Home when nothing is playing.
 * @property glassBase the near-black the dark glass is laid in, before the user's own tint.
 */
data class ZenithPalette(
    val accentDark: Color,
    val accentLight: Color,
    val background: Color,
    val surfaceLadder: List<Color>,
    val glow: Color,
    val glassBase: Color,
) {
    companion object {
        val Zenith = ZenithPalette(
            accentDark = Color(0xFF4FD1C5),
            accentLight = Color(0xFF0F766E),
            background = Color(0xFF07090A),
            surfaceLadder = listOf(Color(0xFF0E1314), Color(0xFF151C1D), Color(0xFF1F2829), Color(0xFF2B3537)),
            glow = Color(0xFF2FB7AA),
            glassBase = Color(0xFF0E1415),
        )
        val NightSky = ZenithPalette(
            accentDark = Color(0xFFB9A6FF),
            accentLight = Color(0xFF5B3FD1),
            background = Color(0xFF0A0718),
            surfaceLadder = listOf(Color(0xFF120D25), Color(0xFF1A1431), Color(0xFF251D40), Color(0xFF312851)),
            glow = Color(0xFF7C5CFF),
            glassBase = Color(0xFF130E28),
        )
        val Solar = ZenithPalette(
            accentDark = Color(0xFFFFB86B),
            accentLight = Color(0xFFB45309),
            background = Color(0xFF0D0A08),
            surfaceLadder = listOf(Color(0xFF15110E), Color(0xFF1D1915), Color(0xFF29231D), Color(0xFF352E26)),
            glow = Color(0xFFFF9F43),
            glassBase = Color(0xFF17120E),
        )
    }
}

/** The theme in use, for code that colours itself outside the Material roles (the glass). */
val LocalZenithPalette = staticCompositionLocalOf { ZenithPalette.Zenith }
